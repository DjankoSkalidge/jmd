// Small path helpers for Linux and Windows paths. They are synchronous
// because the editor needs them while rendering images; Tauri's own path
// API is async.
//
// Paths that come from the system (open/save dialogs) keep their own style:
// `/home/me/doc.md` or `C:\Users\me\doc.md`. Paths written into markdown
// (image links) always use `/`.

const SEP = /[\\/]/;

/** `/`, `C:\`, `C:/`, `\\server\share\` … or "" for a relative path. */
function rootOf(path: string): string {
  const unc = /^[\\/]{2}[^\\/]+[\\/][^\\/]+[\\/]?/.exec(path);
  if (unc) return unc[0];
  const drive = /^[A-Za-z]:[\\/]?/.exec(path);
  if (drive) return drive[0];
  return SEP.test(path[0] ?? "") ? path[0] : "";
}

const isWindowsStyle = (path: string) => /^[A-Za-z]:/.test(path) || path.includes("\\");

export function isAbsolute(path: string): boolean {
  return rootOf(path) !== "";
}

export function dirname(path: string): string {
  const root = rootOf(path);
  const rest = path.slice(root.length);
  const i = Math.max(rest.lastIndexOf("/"), rest.lastIndexOf("\\"));
  if (i < 0) return root || ".";
  return root + rest.slice(0, i);
}

export function basename(path: string): string {
  return path.slice(Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\")) + 1);
}

function normalize(path: string, sep: string): string {
  const root = rootOf(path);
  const out: string[] = [];
  for (const part of path.slice(root.length).split(SEP)) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (out.length && out[out.length - 1] !== "..") out.pop();
      else if (!root) out.push("..");
    } else out.push(part);
  }
  const fixedRoot = root ? root.replace(/[\\/]+$/, "").replace(/[\\/]/g, sep) + sep : "";
  return (fixedRoot + out.join(sep)) || (root ? fixedRoot : ".");
}

/** Resolve `target` against directory `base`, unless it is already absolute. */
export function resolve(base: string, target: string): string {
  const sep = isWindowsStyle(base) || isWindowsStyle(target) ? "\\" : "/";
  return normalize(isAbsolute(target) ? target : `${base}/${target}`, sep);
}

/**
 * Path to `target` relative to directory `from`, with `/` separators, for
 * use in markdown. Both must be absolute. On another drive there is no
 * relative path, so the absolute one is returned.
 */
export function relative(from: string, target: string): string {
  const windows = isWindowsStyle(from) || isWindowsStyle(target);
  const key = (p: string) => (windows ? p.toLowerCase() : p);
  const rootA = rootOf(from);
  const rootB = rootOf(target);
  if (key(rootA.replace(/[\\/]/g, "/")) !== key(rootB.replace(/[\\/]/g, "/"))) return target.replace(/\\/g, "/");
  const a = from.slice(rootA.length).split(SEP).filter(Boolean);
  const b = target.slice(rootB.length).split(SEP).filter(Boolean);
  let i = 0;
  while (i < a.length && i < b.length && key(a[i]) === key(b[i])) i++;
  const up = a.slice(i).map(() => "..");
  return [...up, ...b.slice(i)].join("/") || ".";
}

/** A `file://` URL as a system path. */
export function fromFileUrl(url: string): string {
  let path = url.replace(/^file:\/\//, "");
  if (/^\/[A-Za-z]:/.test(path)) path = path.slice(1); // file:///C:/x → C:/x
  return path;
}

/** True for URLs that the webview can load as-is (http, data, blob, ...). */
export function isUrl(src: string): boolean {
  return /^[a-z][a-z0-9+.-]+:/i.test(src) && !src.startsWith("file:");
}
