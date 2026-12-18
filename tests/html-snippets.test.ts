import { beforeEach, describe, expect, it, vi } from "vitest";

// Pretend to run inside Tauri so local image paths get rewritten.
vi.hoisted(() => {
  (window as any).__TAURI_INTERNALS__ = {
    convertFileSrc: (path: string, protocol: string) => `${protocol}://localhost${encodeURI(path)}`,
  };
});

const { DocEditor } = await import("../src/editor");
const { toHtml } = await import("../src/export");
const { renderHtmlSnippet } = await import("../src/html-snippets");

type Editor = Awaited<ReturnType<typeof DocEditor.create>>;
let ed: Editor;

beforeEach(async () => {
  document.body.innerHTML = '<div id="editor"></div>';
  ed = await DocEditor.create(document.getElementById("editor")!);
});

const images = () => [...document.querySelectorAll<HTMLImageElement>("#editor img:not(.ProseMirror-separator)")];

describe("images in HTML snippets", () => {
  it("shows an <img> tag as an image from the document's folder", () => {
    const md = '<img src="pics/cat photo.png" width="300" alt="cat">\n';
    ed.load(md, "/home/me/notes");
    const [img] = images();
    expect(img.getAttribute("src")).toBe("jmdimage://localhost/home/me/notes/pics/cat%20photo.png");
    expect(img.getAttribute("width")).toBe("300");
    expect(img.getAttribute("alt")).toBe("cat");
    expect(ed.getMarkdown()).toBe(md);
  });

  it("shows an inline <img> between text", () => {
    ed.load('Logo <img src="logo.png" height="20"> here\n', "/d");
    expect(images()).toHaveLength(1);
    expect(document.querySelector("#editor p")!.textContent).toBe("Logo  here");
  });

  it("keeps the wrapper of a centered image", () => {
    const md = '<p align="center">\n  <img src="a.png" width="200">\n</p>\n';
    ed.load(md, "/d");
    const [img] = images();
    expect(img.parentElement!.tagName).toBe("DIV");
    expect(img.parentElement!.getAttribute("align")).toBe("center");
    expect(ed.getMarkdown()).toBe(md);
  });

  it("leaves other HTML as source text", () => {
    ed.load("a <kbd>Ctrl</kbd> b\n", "/d");
    expect(images()).toHaveLength(0);
    expect(document.querySelector("#editor p")!.textContent).toContain("<kbd>");
  });

  it("exports the snippet with the original image path", () => {
    ed.load('<p align="center"><img src="a.png" width="200"></p>\n', "/d");
    const html = toHtml(ed.view.state.schema, ed.view.state.doc.content);
    expect(html).toContain('<div align="center"><img width="200" src="a.png"></div>');
    expect(html).not.toContain("html-preview");
    expect(html).not.toContain("jmdimage");
  });
});

describe("renderHtmlSnippet", () => {
  const render = (html: string) => {
    const div = document.createElement("div");
    const out = renderHtmlSnippet(html, (s) => s);
    if (out) div.append(out);
    return out ? div.innerHTML : null;
  };

  it("drops scripts, event handlers and unsafe links", () => {
    expect(render('<img src="a.png" onerror="alert(1)"><script>alert(2)</script>')).toBe('<img src="a.png" data-src="a.png">');
    expect(render('<a href="javascript:alert(1)"><img src="a.png"></a>')).toBe('<a><img src="a.png" data-src="a.png"></a>');
    expect(render('<a href="https://x.org"><img src="a.png"></a>')).toBe('<a href="https://x.org"><img src="a.png" data-src="a.png"></a>');
  });

  it("returns null without an image", () => {
    expect(render("<b>hi</b>")).toBeNull();
    expect(render("<!-- <img src=a.png> -->")).toBeNull();
  });
});
