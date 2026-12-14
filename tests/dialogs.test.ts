import { beforeEach, describe, expect, it, vi } from "vitest";
import { TextSelection } from "@milkdown/kit/prose/state";

// Pretend to run inside Tauri so local image paths get rewritten.
vi.hoisted(() => {
  (window as any).__TAURI_INTERNALS__ = {
    convertFileSrc: (path: string, protocol: string) => `${protocol}://localhost${encodeURI(path)}`,
  };
});

const { DocEditor } = await import("../src/editor");
const { createPanel } = await import("../src/panel");

let ed: InstanceType<typeof DocEditor>;
let panel: HTMLElement;

beforeEach(async () => {
  document.body.innerHTML = '<aside id="panel"></aside><div id="editor"></div>';
  panel = document.getElementById("panel")!;
  ed = await DocEditor.create(document.getElementById("editor")!);
  createPanel(panel, ed, { pickImage: async () => "pics/cat%20photo.png" });
});

/** Fill the open dialog's fields and submit it. */
async function fill(values: Record<string, string>) {
  await Promise.resolve();
  const dialog = document.querySelector("dialog")!;
  expect(dialog).toBeTruthy();
  for (const [name, value] of Object.entries(values))
    dialog.querySelector<HTMLInputElement>(`input[name="${name}"]`)!.value = value;
  dialog.querySelector("form")!.dispatchEvent(new Event("submit"));
  dialog.close();
  await new Promise((r) => setTimeout(r));
}

const tool = (label: string) => panel.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`)!;

describe("link dialog", () => {
  it("links the selected text", async () => {
    ed.load("see the docs\n", null);
    const { doc } = ed.view.state;
    ed.view.dispatch(ed.view.state.tr.setSelection(TextSelection.create(doc, 9, 13)));
    tool("Link").click();
    await fill({ href: "https://example.org" });
    expect(ed.getMarkdown()).toBe("see the [docs](https://example.org)\n");
  });

  it("inserts a new link at the cursor", async () => {
    ed.load("go\n", null);
    ed.view.dispatch(ed.view.state.tr.setSelection(TextSelection.create(ed.view.state.doc, 3)));
    tool("Link").click();
    await fill({ text: "home", href: "https://example.org" });
    expect(ed.getMarkdown()).toBe("go[home](https://example.org)\n");
  });

  it("removes a link when the URL is cleared", async () => {
    ed.load("[x](https://a.b)\n", null);
    ed.view.dispatch(ed.view.state.tr.setSelection(TextSelection.create(ed.view.state.doc, 1)));
    tool("Link").click();
    await fill({ href: "" });
    expect(ed.getMarkdown()).toBe("x\n");
  });
});

describe("images", () => {
  it("shows a relative image from the document's folder but keeps the markdown path", () => {
    ed.load("![a cat](pics/cat%20photo.png)\n", "/home/me/notes");
    const img = document.querySelector<HTMLImageElement>("#editor img:not(.ProseMirror-separator)")!;
    expect(img.getAttribute("src")).toBe("jmdimage://localhost/home/me/notes/pics/cat%20photo.png");
    expect(ed.getMarkdown()).toBe("![a cat](pics/cat%20photo.png)\n");
  });

  it("leaves web images alone", () => {
    ed.load("![](https://example.org/x.png)\n", "/home/me");
    expect(document.querySelector("#editor img:not(.ProseMirror-separator)")!.getAttribute("src")).toBe("https://example.org/x.png");
  });

  it("inserts an image from the dialog", async () => {
    ed.load("\n", "/home/me/notes");
    tool("Image").click();
    await fill({ src: "pics/cat%20photo.png", alt: "cat" });
    expect(ed.getMarkdown()).toBe("![cat](pics/cat%20photo.png)\n");
  });
});
