export const isTauri = "__TAURI_INTERNALS__" in window;

/**
 * URL scheme that serves local images (image files only), registered in
 * src-tauri/src/lib.rs. Also listed in the CSP's img-src in tauri.conf.json.
 */
export const IMAGE_SCHEME = "jmdimage";
