import { Editor, rootCtx, editorViewCtx, remarkStringifyOptionsCtx } from "@milkdown/kit/core";
import type { Ctx } from "@milkdown/kit/ctx";
import { commonmark, htmlSchema, imageSchema } from "@milkdown/kit/preset/commonmark";
import { gfm, taskCheckboxPlugin } from "@milkdown/kit/preset/gfm";
import { history } from "@milkdown/kit/plugin/history";
import { clipboard } from "@milkdown/kit/plugin/clipboard";
import { cursor } from "@milkdown/kit/plugin/cursor";
import { trailing } from "@milkdown/kit/plugin/trailing";
import { indent } from "@milkdown/kit/plugin/indent";
import { $prose, callCommand, getMarkdown, insert, replaceAll } from "@milkdown/kit/utils";
import { Plugin } from "@milkdown/kit/prose/state";
import type { EditorView } from "@milkdown/kit/prose/view";
import type { Node } from "@milkdown/kit/prose/model";
import { convertFileSrc } from "@tauri-apps/api/core";
import { fromFileUrl, isAbsolute, isUrl, resolve } from "./paths";

export { isTauri } from "./env";
import { IMAGE_SCHEME, isTauri } from "./env";
import { codeBlocks, configureCodeBlocks } from "./code-blocks";
import { math } from "./math";
import { frontmatter } from "./frontmatter";
import { renderHtmlSnippet } from "./html-snippets";

/**
 * The editor plus the bits of document state the app cares about:
 * which file the text belongs to, and whether it changed since the last
 * load or save.
 */
export class DocEditor {
  /** Directory of the open file, used to show images with relative paths. */
  baseDir: string | null = null;
  private savedDoc: Node | null = null;
  private listeners: Array<(view: EditorView) => void> = [];

  private constructor(private readonly editor: Editor) {}

  static async create(root: HTMLElement): Promise<DocEditor> {
    let self: DocEditor | null = null;
    const resolveImage = (src: string) => self?.imageUrl(src) ?? src;

    // Show local images: rewrite the <img> src while keeping the markdown
    // source path untouched in the document.
    const image = imageSchema.extendSchema((prev) => (ctx) => {
      const base = prev(ctx);
      return {
        ...base,
        // Read the original path back when our own HTML is pasted.
        parseDOM: base.parseDOM?.map((rule) => ({
          ...rule,
          getAttrs: (dom: HTMLElement) => {
            const attrs = (rule as { getAttrs?: (d: HTMLElement) => Record<string, unknown> | false | null }).getAttrs?.(dom);
            if (attrs && dom.dataset.src) attrs.src = dom.dataset.src;
            return attrs ?? null;
          },
        })),
        toDOM: (node) => {
          const dom = base.toDOM!(node) as [string, Record<string, unknown>];
          // data-src keeps the original path for "Copy as HTML".
          return [dom[0], { ...dom[1], src: resolveImage(node.attrs.src), "data-src": node.attrs.src }];
        },
      };
    });

    // Raw HTML with images in it: show the images, not the source text.
    // The source stays in `data-value` (and in the markdown) unchanged.
    const html = htmlSchema.extendSchema((prev) => (ctx) => {
      const base = prev(ctx);
      return {
        ...base,
        toDOM: (node) => {
          const preview = renderHtmlSnippet(node.attrs.value, resolveImage);
          if (!preview) return base.toDOM!(node);
          const span = document.createElement("span");
          span.dataset.type = "html";
          span.dataset.value = node.attrs.value;
          span.className = "html-preview";
          span.title = node.attrs.value;
          span.append(preview);
          return span;
        },
      };
    });

    const notify = $prose(
      () =>
        new Plugin({
          view: () => ({ update: (view) => self?.emit(view) }),
        }),
    );

    const editor = await Editor.make()
      .config((ctx) => {
        ctx.set(rootCtx, root);
        // Write the more common styles: "- item" lists and "---" rules (not "*" / "***").
        ctx.update(remarkStringifyOptionsCtx, (opts) => ({ ...opts, bullet: "-" as const, rule: "-" as const }));
        configureCodeBlocks(ctx);
      })
      .use(commonmark)
      .use(image)
      .use(html)
      .use(gfm)
      .use(taskCheckboxPlugin)
      .use(history)
      .use(clipboard)
      .use(cursor)
      .use(trailing)
      .use(indent)
      .use(codeBlocks)
      .use(math)
      .use(frontmatter)
      .use(notify)
      .create();

    self = new DocEditor(editor);
    self.markSaved();
    return self;
  }

  get view(): EditorView {
    return this.editor.ctx.get(editorViewCtx);
  }

  get ctx(): Ctx {
    return this.editor.ctx;
  }

  /** Called after every change to the document or the selection. */
  onUpdate(fn: (view: EditorView) => void) {
    this.listeners.push(fn);
    fn(this.view);
  }

  private emit(view: EditorView) {
    for (const fn of this.listeners) fn(view);
  }

  get dirty(): boolean {
    return !this.savedDoc || !this.view.state.doc.eq(this.savedDoc);
  }

  /**
   * Record `doc` as what is on disk. Pass the document that was actually
   * written: edits made while the write was in flight must stay unsaved.
   */
  markSaved(doc: Node = this.view.state.doc) {
    this.savedDoc = doc;
    this.emit(this.view);
  }

  /** The document as markdown, or only the part between `range.from` and `range.to`. */
  getMarkdown(range?: { from: number; to: number }): string {
    return this.editor.action(getMarkdown(range));
  }

  insertMarkdown(markdown: string) {
    this.editor.action(insert(markdown));
  }

  /** Replace the whole document; also clears undo history. */
  load(markdown: string, baseDir: string | null) {
    this.baseDir = baseDir;
    this.editor.action(replaceAll(markdown, true));
    this.markSaved();
    this.focus();
  }

  run<T>(command: { key: unknown }, payload?: T): boolean {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ok = this.editor.action(callCommand(command.key as any, payload));
    this.focus();
    return ok;
  }

  focus() {
    this.view.focus();
  }

  /** URL the webview can show for an image path from the markdown. */
  imageUrl(src: string): string {
    if (!src || isUrl(src) || !isTauri) return src;
    let path = src.startsWith("file://") ? fromFileUrl(src) : src;
    try {
      path = decodeURI(path);
    } catch {
      /* keep as-is */
    }
    if (!isAbsolute(path)) {
      if (!this.baseDir) return src;
      path = resolve(this.baseDir, path);
    }
    return convertFileSrc(path, IMAGE_SCHEME);
  }
}
