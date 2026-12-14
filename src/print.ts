// File → Print: prints the document as a clean page (the same one HTML export
// writes), not the editor. The system print dialog can save it as a PDF.
//
// The page is put in a shadow root, so its style and the app's don't mix,
// and the app is hidden while printing (see `html.printing` in styles.css).

export interface PrintPage {
  /** The page content, from `pageBody`. */
  html: string;
  /** The page style, from `pageCss(":host")`, plus KaTeX's when there is math. */
  css: string;
  /** Used as the document title while printing; print dialogs suggest it as the PDF name. */
  title: string;
}

const ROOT_ID = "print-root";

export function printPage(page: PrintPage) {
  cleanup(); // a previous print that never reported it was done

  const host = document.createElement("div");
  host.id = ROOT_ID;
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `<style>${page.css}</style><main>${page.html}</main>`;
  document.body.append(host);

  const appTitle = document.title;
  host.dataset.appTitle = appTitle;
  document.title = page.title;
  document.documentElement.classList.add("printing");

  // Clean up when the dialog closes. Some engines return from print() at
  // once and print later, so wait for "afterprint" rather than for print().
  window.addEventListener("afterprint", cleanup, { once: true });
  window.print();
}

function cleanup() {
  const host = document.getElementById(ROOT_ID);
  if (!host) return;
  document.title = host.dataset.appTitle ?? document.title;
  host.remove();
  document.documentElement.classList.remove("printing");
  window.removeEventListener("afterprint", cleanup);
}
