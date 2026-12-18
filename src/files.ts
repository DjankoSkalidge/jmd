// Opening, saving and the "unsaved changes" guard.
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { isTauri, type DocEditor } from "./editor";
import { basename, dirname, isAbsolute, isUrl, relative, resolve } from "./paths";
import { hasMath, pageBody, pageCss, toHtmlDocument } from "./export";
import { printPage } from "./print";
import { FRONTMATTER } from "./frontmatter";
import type { Node as ProseNode } from "@milkdown/kit/prose/model";
import { pickTemplate } from "./template-picker";
import { choiceDialog } from "./form-dialog";
import { templates } from "./templates";

const MD_FILTER = [{ name: "Markdown", extensions: ["md", "markdown", "mdown", "txt"] }];
const HTML_FILTER = [{ name: "HTML page", extensions: ["html", "htm"] }];
const IMAGE_FILTER = [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"] }];

/** The front matter `title:`, or else the first level-1 heading. */
export function documentTitle(doc: ProseNode): string | null {
  let fromFrontmatter: string | null = null;
  let fromHeading: string | null = null;
  doc.forEach((node) => {
    if (node.type.name === FRONTMATTER) {
      const m = node.textContent.match(/^title:[ \t]*(.+?)[ \t]*$/m);
      if (m) fromFrontmatter = m[1].replace(/^(["'])(.*)\1$/, "$2").trim() || null;
    } else if (!fromHeading && node.type.name === "heading" && node.attrs.level === 1) {
      fromHeading = node.textContent.trim() || null;
    }
  });
  return fromFrontmatter ?? fromHeading;
}

export class Files {
  path: string | null = null;
  /** File name to suggest on the first save (set by templates). */
  private suggestedName: string | null = null;

  constructor(private readonly ed: DocEditor) {}

  get name(): string {
    return this.path ? basename(this.path) : "Untitled";
  }

  /** Ask what to do with unsaved changes. Resolves true if it's OK to continue. */
  confirmDiscard(): Promise<boolean> {
    if (!this.ed.dirty) return Promise.resolve(true);
    // A second close request while the question is up gets the same answer.
    this.asking ??= this.askDiscard().finally(() => (this.asking = null));
    return this.asking;
  }

  private asking: Promise<boolean> | null = null;

  private async askDiscard(): Promise<boolean> {
    const answer = await choiceDialog(
      `Save changes to “${this.name}”?`,
      "Your changes will be lost if you don't save them.",
      [
        { value: "discard", label: "Don't Save", aside: true },
        { value: "cancel", label: "Cancel" },
        { value: "save", label: "Save", primary: true },
      ],
    );
    if (answer === "save") return this.save();
    return answer === "discard";
  }

  async newFile() {
    if (!(await this.confirmDiscard())) return;
    this.path = null;
    this.suggestedName = null;
    this.ed.load("", null);
  }

  async newFromTemplate() {
    const template = await pickTemplate(templates);
    if (!template || !(await this.confirmDiscard())) return this.ed.focus();
    this.path = null;
    this.suggestedName = template.fileName;
    this.ed.load(template.content, null);
  }

  async open(path?: string) {
    if (!(await this.confirmDiscard())) return;
    if (!path) {
      // The dialog gives the app access to the file it returns.
      const picked = await open({ multiple: false, directory: false, filters: MD_FILTER });
      if (typeof picked !== "string") return;
      path = picked;
    } else if (isTauri) {
      // A path from a link or the command line: ask for access (markdown files only).
      await invoke("allow_linked_file", { path });
    }
    const text = await readTextFile(path);
    this.path = path;
    this.suggestedName = null;
    this.ed.load(text, dirname(path));
  }

  /** Resolves true when the document was written. */
  async save(saveAs = false): Promise<boolean> {
    let path = this.path;
    if (!path || saveAs) {
      path = await save({ filters: MD_FILTER, defaultPath: this.path ?? this.suggestedName ?? "Untitled.md" });
      if (!path) return false;
      if (!/\.[a-z0-9]+$/i.test(basename(path))) path += ".md";
    }
    // Take the document now: the user may keep typing while the file is written.
    const doc = this.ed.view.state.doc;
    await writeTextFile(path, this.ed.getMarkdown());
    this.path = path;
    this.ed.baseDir = dirname(path);
    this.ed.markSaved(doc);
    return true;
  }

  /** Save the document as a standalone HTML page. Resolves true when written. */
  async exportHtml(): Promise<boolean> {
    const stem = (this.path ? basename(this.path) : (this.suggestedName ?? "Untitled.md")).replace(/\.[^.]+$/, "");
    const defaultPath = this.path ? resolve(dirname(this.path), `${stem}.html`) : `${stem}.html`;
    let path = await save({ filters: HTML_FILTER, defaultPath });
    if (!path) return false;
    if (!/\.html?$/i.test(path)) path += ".html";
    await writeTextFile(path, await this.htmlFor(path));
    return true;
  }

  /** Print the document as a clean page; the print dialog can save it as PDF. */
  async print() {
    const { doc, schema } = this.ed.view.state;
    const mathCss = hasMath(doc.content) ? (await import("./katex-embed")).katexCss : "";
    printPage({
      html: pageBody(schema, doc.content, (src) => this.ed.imageUrl(src)),
      css: `${pageCss(":host")}\n${mathCss}`,
      title: documentTitle(doc) ?? this.name.replace(/\.[^.]+$/, ""),
    });
  }

  /** The page written by exportHtml, for a file at `exportPath`. */
  async htmlFor(exportPath: string): Promise<string> {
    const { doc, schema } = this.ed.view.state;
    const baseDir = this.ed.baseDir;
    const exportDir = dirname(exportPath);
    return toHtmlDocument(schema, doc.content, {
      title: documentTitle(doc) ?? basename(exportPath).replace(/\.html?$/i, ""),
      mathCss: hasMath(doc.content) ? (await import("./katex-embed")).katexCss : undefined,
      // Relative image paths point from the document's folder; make them work from the export's.
      imagePath: baseDir
        ? (src) => {
            if (isUrl(src) || src.startsWith("data:") || isAbsolute(src)) return src;
            let decoded = src;
            try {
              decoded = decodeURI(src);
            } catch {
              /* keep as-is */
            }
            return encodeURI(relative(exportDir, resolve(baseDir, decoded)));
          }
        : undefined,
    });
  }

  /** Pick an image file; returns a path relative to the document when possible. */
  async pickImage(): Promise<string | null> {
    const picked = await open({ multiple: false, directory: false, filters: IMAGE_FILTER });
    if (typeof picked !== "string") return null;
    const rel = this.path ? relative(dirname(this.path), picked) : picked;
    return encodeURI(rel);
  }

  /**
   * Open the file given on the command line (e.g. `jmd notes.md`), if any.
   * A file that doesn't exist yet starts empty; the first save creates it.
   */
  async openInitial() {
    if (!isTauri) return;
    const file = await invoke<{ path: string; exists: boolean } | null>("initial_file");
    if (!file) return;
    if (file.exists) return this.open(file.path);
    this.path = file.path;
    this.suggestedName = null;
    this.ed.load("", dirname(file.path));
  }

  /** Ask before the window closes with unsaved changes. */
  async guardWindowClose() {
    if (!isTauri) {
      window.addEventListener("beforeunload", (e) => {
        if (this.ed.dirty) e.preventDefault();
      });
      return;
    }
    await getCurrentWindow().onCloseRequested(async (event) => {
      if (!(await this.confirmDiscard())) event.preventDefault();
    });
  }
}
