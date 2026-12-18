// The document as HTML: for "Copy as HTML" (a fragment) and
// File → Export as HTML (a standalone page).
import { DOMSerializer, type Fragment, type Schema } from "@milkdown/kit/prose/model";
import { MATH_BLOCK, MATH_INLINE, renderMath } from "./math";
import { FRONTMATTER } from "./frontmatter";

/** Editor content as clean HTML: rendered math, original image paths, no editor-only attributes. */
export function toHtml(schema: Schema, content: Fragment): string {
  return serialize(schema, content).innerHTML;
}

function serialize(schema: Schema, content: Fragment): HTMLElement {
  const div = document.createElement("div");
  div.append(DOMSerializer.fromSchema(schema).serializeFragment(content));
  // Images: use the path from the markdown, not the app-internal URL.
  div.querySelectorAll<HTMLImageElement>("img[data-src]").forEach((img) => {
    img.setAttribute("src", img.dataset.src!);
    img.removeAttribute("data-src");
  });
  // HTML snippets with images: the snippet itself, without the editor's wrapper.
  div.querySelectorAll<HTMLElement>("span.html-preview").forEach((el) => el.replaceWith(...el.childNodes));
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
  return div;
}

export interface ExportOptions {
  /** Page title, shown in the browser tab. */
  title: string;
  /** Rewrite each image path (from the markdown) for where the page will be shown. */
  imagePath?: (src: string) => string;
  /** KaTeX CSS to embed; only needed when the document has math. */
  mathCss?: string;
}

/** Whether the content has math, so the caller knows to load the KaTeX CSS. */
export function hasMath(content: Fragment): boolean {
  let found = false;
  content.descendants((node) => {
    if (node.type.name === MATH_BLOCK || node.type.name === MATH_INLINE) found = true;
    return !found;
  });
  return found;
}

/** A complete, self-contained HTML page for the document. */
export function toHtmlDocument(schema: Schema, content: Fragment, opts: ExportOptions): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="JMD">
<title>${escapeHtml(opts.title)}</title>
<style>
${pageCss("body")}${opts.mathCss ? `\n${opts.mathCss}` : ""}
</style>
</head>
<body>
<main>
${pageBody(schema, content, opts.imagePath)}
</main>
</body>
</html>
`;
}

/** The page's content (what goes in <main>), shared by HTML export and Print. */
export function pageBody(schema: Schema, content: Fragment, imagePath?: (src: string) => string): string {
  const div = serialize(schema, content);

  div.querySelectorAll(`pre[data-type="${FRONTMATTER}"]`).forEach((el) => el.remove());

  // Task lists: real (read-only) checkboxes.
  div.querySelectorAll<HTMLElement>('li[data-item-type="task"]').forEach((li) => {
    const box = document.createElement("input");
    box.type = "checkbox";
    box.setAttribute("disabled", "");
    if (li.dataset.checked === "true") box.setAttribute("checked", "");
    li.classList.add("task");
    (li.firstElementChild ?? li).prepend(box, " ");
  });

  // Code blocks: the usual `language-…` class, for highlighters and styling.
  // A class can't contain spaces (classList.add would throw), so join words with "-".
  div.querySelectorAll<HTMLElement>("pre[data-language]").forEach((pre) => {
    const language = (pre.dataset.language ?? "").trim().replace(/\s+/g, "-");
    if (language) pre.querySelector("code")?.classList.add(`language-${language}`);
  });

  // Tables: header row in <thead>.
  div.querySelectorAll("table").forEach((table) => {
    const head = table.querySelector('tr[data-is-header="true"]');
    if (!head) return;
    const thead = document.createElement("thead");
    thead.append(head);
    table.prepend(thead);
  });

  if (imagePath) {
    div.querySelectorAll("img").forEach((img) => {
      const src = img.getAttribute("src");
      if (src) img.setAttribute("src", imagePath(src));
    });
  }

  // Editor-only attributes.
  div.querySelectorAll("*").forEach((el) => {
    for (const attr of [...el.attributes]) {
      if (attr.name.startsWith("data-") && !el.closest(".katex")) el.removeAttribute(attr.name);
    }
  });

  // The editor's trailing empty paragraph.
  while (div.lastElementChild?.matches("p:empty")) div.lastElementChild.remove();

  return div.innerHTML;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

/**
 * The page style. `scope` is the element that carries the colours and font:
 * `body` in an exported page, `:host` for the shadow root used by Print.
 * Dark colours apply on screen only; paper is always light.
 */
export function pageCss(scope: "body" | ":host"): string {
  return `${scope} { color-scheme: light; --fg: #1f2328; --bg: #fff; --muted: #6a737d; --border: #d9dce0; --code-bg: #f3f4f5; --accent: #2f6feb; }
@media screen and (prefers-color-scheme: dark) { ${scope} { color-scheme: dark; --fg: #d8dadd; --bg: #1e1f22; --muted: #8b9097; --border: #3a3d42; --code-bg: #2b2d31; --accent: #6ea2ff; } }
${scope} { display: block; margin: 0; color: var(--fg); background: var(--bg); font: 16px/1.6 system-ui, -apple-system, "Segoe UI", Ubuntu, Cantarell, sans-serif; }
main { max-width: 46em; margin: 0 auto; padding: 2.5em 1.5em 4em; }
h1, h2, h3, h4, h5, h6 { line-height: 1.25; margin: 1.4em 0 0.5em; }
main > :first-child { margin-top: 0; }
h1 { font-size: 2em; } h2 { font-size: 1.5em; } h1, h2 { padding-bottom: 0.2em; border-bottom: 1px solid var(--border); }
a { color: var(--accent); }
img { max-width: 100%; }
hr { border: none; border-top: 1px solid var(--border); margin: 2em 0; }
blockquote { margin: 1em 0; padding: 0 1em; color: var(--muted); border-left: 4px solid var(--border); }
code { font-family: ui-monospace, "DejaVu Sans Mono", Consolas, monospace; font-size: 0.9em; padding: 0.1em 0.3em; background: var(--code-bg); border-radius: 4px; }
pre { padding: 0.9em 1em; overflow-x: auto; background: var(--code-bg); border-radius: 6px; line-height: 1.45; }
pre code { padding: 0; background: none; }
table { border-collapse: collapse; margin: 1em 0; }
th, td { padding: 0.35em 0.8em; border: 1px solid var(--border); }
th { background: var(--code-bg); }
th p, td p { margin: 0; }
li.task { list-style: none; }
li.task input { margin: 0 0.4em 0 -1.4em; }
.katex-display { overflow-x: auto; overflow-y: hidden; }
@media print {
  ${scope} { font-size: 11pt; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  main { max-width: none; padding: 0; }
  a { color: inherit; }
  pre { white-space: pre-wrap; overflow-wrap: anywhere; }
  pre, blockquote, tr, img, .katex-display { break-inside: avoid; }
  h1, h2, h3, h4, h5, h6 { break-after: avoid; }
}`;
}
