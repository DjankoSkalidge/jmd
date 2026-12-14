// KaTeX's stylesheet with its fonts embedded as data URLs, so exported HTML
// shows math correctly offline. Loaded only when an export has math.
import css from "katex/dist/katex.min.css?raw";

const fonts = import.meta.glob<string>("/node_modules/katex/dist/fonts/*.woff2", {
  query: "?inline",
  import: "default",
  eager: true,
});

const byName = new Map(Object.entries(fonts).map(([path, url]) => [path.split("/").pop()!, url]));

/** Each `src:` list becomes a single embedded woff2 font. */
export const katexCss = css.replace(/src:url\(fonts\/([^)]+\.woff2)\)[^;}]*/g, (whole, file: string) => {
  const url = byName.get(file);
  return url ? `src:url(${url}) format("woff2")` : whole;
});
