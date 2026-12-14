import { afterEach, describe, expect, it, vi } from "vitest";
import { Files } from "../src/files";
import { pageCss } from "../src/export";
import { setup } from "./helpers";

describe("Print", () => {
  afterEach(() => vi.restoreAllMocks());

  const printRoot = () => document.getElementById("print-root");

  it("prints a clean page instead of the editor, then cleans up", async () => {
    const { ed } = await setup();
    document.title = "• notes.md — JMD";
    ed.load("---\ntitle: Report\n---\n\n# Results\n\nArea $\\pi r^2$\n\n- [x] done\n", null);
    let during: { title: string; printing: boolean; html: string; css: string } | null = null;
    const print = vi.spyOn(window, "print").mockImplementation(() => {
      const shadow = printRoot()!.shadowRoot!;
      during = {
        title: document.title,
        printing: document.documentElement.classList.contains("printing"),
        html: shadow.querySelector("main")!.innerHTML,
        css: shadow.querySelector("style")!.textContent!,
      };
    });

    await new Files(ed).print();
    expect(print).toHaveBeenCalledTimes(1);
    expect(during!.title).toBe("Report"); // suggested PDF name
    expect(during!.printing).toBe(true);
    expect(during!.html).toContain("<h1");
    expect(during!.html).toContain('class="katex"');
    expect(during!.html).toContain('type="checkbox"');
    expect(during!.html).not.toContain("title: Report"); // no front matter
    expect(during!.css).toContain(":host");
    expect(during!.css).toContain(".katex"); // KaTeX styles, since there is math

    // The engine reports the dialog closed.
    window.dispatchEvent(new Event("afterprint"));
    expect(printRoot()).toBeNull();
    expect(document.title).toBe("• notes.md — JMD");
    expect(document.documentElement.classList.contains("printing")).toBe(false);
  });

  it("titles an untitled page after the file", async () => {
    const { ed } = await setup();
    ed.load("Just text\n", null);
    const files = new Files(ed);
    files.path = "/home/me/shopping list.md";
    let title = "";
    vi.spyOn(window, "print").mockImplementation(() => void (title = document.title));
    await files.print();
    expect(title).toBe("shopping list");
    window.dispatchEvent(new Event("afterprint"));
  });

  it("replaces a print page that was never cleaned up", async () => {
    const { ed } = await setup();
    ed.load("one\n", null);
    vi.spyOn(window, "print").mockImplementation(() => {});
    const files = new Files(ed);
    await files.print(); // no afterprint
    await files.print();
    expect(document.querySelectorAll("#print-root").length).toBe(1);
    window.dispatchEvent(new Event("afterprint"));
    expect(printRoot()).toBeNull();
  });

  it("prints light colours even in dark mode", () => {
    const css = pageCss(":host");
    expect(css).toContain("@media screen and (prefers-color-scheme: dark)");
    expect(css).not.toMatch(/@media \(prefers-color-scheme: dark\)/);
  });
});
