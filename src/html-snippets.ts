// Show images in raw HTML snippets (`<img src="pic.png" width="300">`,
// `<p align="center"><img …></p>`) as images, not as their source text.
//
// The snippet is rebuilt from an allowlist of tags and attributes, so
// nothing in it can run code or load anything but images.

/** Tags kept as they are. Others are dropped, but their content is kept. */
const TAGS = new Set(["img", "a", "div", "span", "center", "br", "picture", "figure", "figcaption"]);
/** `<p>` would nest inside the editor's paragraph: show it as a `<div>`. */
const RENAME: Record<string, string> = { p: "div" };
const ATTRS = new Set(["alt", "title", "width", "height", "align", "style"]);
/** Link targets that are safe to keep: web, mail and relative links. */
const SAFE_HREF = /^(https?:|mailto:|#|[^:]*$)/i;

/**
 * The snippet as DOM to show, with each image's `src` passed through
 * `imageUrl` (the original path goes in `data-src`). `null` when the
 * snippet has no image, so the editor keeps showing its source.
 */
export function renderHtmlSnippet(html: string, imageUrl: (src: string) => string): DocumentFragment | null {
  if (!/<img\b/i.test(html)) return null;
  // A <template> parses without loading images or running anything.
  const template = document.createElement("template");
  template.innerHTML = html;
  const out = document.createDocumentFragment();
  copyChildren(template.content, out, imageUrl);
  return out.querySelector("img") ? out : null;
}

function copyChildren(from: Node, to: Node, imageUrl: (src: string) => string) {
  for (const child of from.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      to.appendChild(document.createTextNode(child.textContent ?? ""));
    } else if (child instanceof Element) {
      const tag = child.tagName.toLowerCase();
      const name = RENAME[tag] ?? tag;
      if (!TAGS.has(name)) {
        // Unknown tags: keep what's inside. <script>, <style> etc. are dropped whole.
        if (!["script", "style", "iframe", "object", "embed", "template", "svg", "math"].includes(tag)) {
          copyChildren(child, to, imageUrl);
        }
        continue;
      }
      const el = document.createElement(name);
      for (const attr of child.attributes) {
        if (ATTRS.has(attr.name)) el.setAttribute(attr.name, attr.value);
      }
      if (name === "img") {
        const src = child.getAttribute("src") ?? "";
        el.setAttribute("src", imageUrl(src));
        el.setAttribute("data-src", src);
      }
      const href = child.getAttribute("href");
      if (name === "a" && href && SAFE_HREF.test(href.trim())) el.setAttribute("href", href);
      copyChildren(child, el, imageUrl);
      to.appendChild(el);
    }
  }
}
