// Edit-menu clipboard actions: cut, copy, paste, and "copy as".
import { DOMSerializer, Fragment, Slice } from "@milkdown/kit/prose/model";
import { readText, writeText } from "@tauri-apps/plugin-clipboard-manager";
import type { DocEditor } from "./editor";
import { isTauri } from "./env";
import { MATH_BLOCK, MATH_INLINE, renderMath } from "./math";

async function write(text: string) {
  if (isTauri) await writeText(text);
  else await navigator.clipboard.writeText(text);
}

async function read(): Promise<string> {
  return isTauri ? ((await readText()) ?? "") : navigator.clipboard.readText();
}

export class Clipboard {
  constructor(private readonly ed: DocEditor) {}

  /** The selection, or the whole document when nothing is selected. */
  private range() {
    const { selection, doc } = this.ed.view.state;
    return selection.empty ? { from: 0, to: doc.content.size, all: true } : { from: selection.from, to: selection.to, all: false };
  }

  private slice(): Slice {
    const { from, to } = this.range();
    return this.ed.view.state.doc.slice(from, to);
  }

  /** Copy or cut through the webview, which gives the same result as Ctrl+C / Ctrl+X. */
  async copy(cut = false) {
    this.ed.focus();
    if (document.execCommand(cut ? "cut" : "copy")) return;
    // Fallback: put the selection on the clipboard as markdown.
    const { selection } = this.ed.view.state;
    if (selection.empty) return;
    await write(this.ed.getMarkdown({ from: selection.from, to: selection.to }));
    if (cut) this.ed.view.dispatch(this.ed.view.state.tr.deleteSelection());
  }

  /** Paste like Ctrl+V: markdown in the clipboard becomes formatted text. */
  async paste(plain = false) {
    const text = await read();
    if (!text) return;
    const view = this.ed.view;
    this.ed.focus();
    if (plain || typeof DataTransfer === "undefined" || typeof ClipboardEvent === "undefined") {
      if (plain) view.pasteText(text);
      else this.ed.insertMarkdown(text);
      return;
    }
    const data = new DataTransfer();
    data.setData("text/plain", text);
    view.pasteText(text, new ClipboardEvent("paste", { clipboardData: data }));
  }

  async copyAsMarkdown() {
    const { from, to, all } = this.range();
    await write(all ? this.ed.getMarkdown() : this.ed.getMarkdown({ from, to }));
  }

  async copyAsPlainText() {
    const { from, to } = this.range();
    await write(this.ed.view.state.doc.textBetween(from, to, "\n\n", "\n"));
  }

  async copyAsHtml() {
    await write(this.toHtml(this.slice().content));
  }

  toHtml(content: Fragment): string {
    const serializer = DOMSerializer.fromSchema(this.ed.view.state.schema);
    const div = document.createElement("div");
    div.append(serializer.serializeFragment(content));
    // Images: use the path from the markdown, not the app-internal URL.
    div.querySelectorAll<HTMLImageElement>("img[data-src]").forEach((img) => {
      img.setAttribute("src", img.dataset.src!);
      img.removeAttribute("data-src");
    });
    // Math: rendered KaTeX instead of the LaTeX source.
    div.querySelectorAll<HTMLElement>(`[data-type="${MATH_BLOCK}"], [data-type="${MATH_INLINE}"]`).forEach((el) => {
      const wrap = document.createElement(el.dataset.type === MATH_BLOCK ? "div" : "span");
      wrap.innerHTML = renderMath(el.textContent ?? "", el.dataset.type === MATH_BLOCK);
      el.replaceWith(...wrap.childNodes);
    });
    // Drop empty attributes that the editor adds (title="", …).
    div.querySelectorAll("*").forEach((el) => {
      for (const attr of [...el.attributes]) if (attr.value === "" && attr.name !== "alt") el.removeAttribute(attr.name);
    });
    return div.innerHTML;
  }

  selectAll() {
    const { state, dispatch } = this.ed.view;
    this.ed.focus();
    import("@milkdown/kit/prose/commands").then(({ selectAll }) => selectAll(state, dispatch));
  }
}
