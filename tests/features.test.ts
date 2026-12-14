import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Clipboard } from "../src/clipboard";
import { createMenuBar } from "../src/menu";
import { fenceName, languages } from "../src/code-blocks";
import { pageBody } from "../src/export";
import { cursorAt, setup } from "./helpers";

describe("code blocks", () => {
  it("round-trips fenced code with a language", async () => {
    const { ed } = await setup();
    const md = "```rust\nfn main() {}\n```\n";
    ed.load(md, null);
    expect(ed.getMarkdown()).toBe(md);
    expect(document.querySelector("#editor .milkdown-code-block")).toBeTruthy();
  });

  it("writes short fence names for languages picked by display name", () => {
    expect(fenceName("JavaScript")).toBe("javascript");
    expect(fenceName("C++")).toBe("cpp");
    expect(fenceName("Shell")).toBe("shell");
    expect(fenceName("rust")).toBe("rust");
    expect(fenceName("unknown-lang")).toBe("unknown-lang");
  });

  it("normalises a language set by the picker", async () => {
    const { ed } = await setup();
    ed.load("```\nx\n```\n", null);
    let pos = -1;
    ed.view.state.doc.descendants((n, p) => {
      if (n.type.name === "code_block") pos = p;
    });
    ed.view.dispatch(ed.view.state.tr.setNodeAttribute(pos, "language", "TypeScript"));
    expect(ed.getMarkdown()).toBe("```typescript\nx\n```\n");
  });

  it("gives every language a one-word fence name that finds the language again", () => {
    for (const desc of languages) {
      const name = fenceName(desc.name);
      expect(name, desc.name).toMatch(/^[a-z0-9_-]+$/);
      // The code block looks languages up by alias (lower case).
      expect(desc.alias, desc.name).toContain(name);
    }
  });

  it("writes languages whose names have spaces as one word, and exports them", async () => {
    const { ed } = await setup();
    ed.load("```\nselect 1\n```\n", null);
    ed.view.dispatch(ed.view.state.tr.setNodeAttribute(0, "language", "MS SQL"));
    expect(ed.getMarkdown()).toBe("```ms-sql\nselect 1\n```\n");
    const { schema, doc } = ed.view.state;
    expect(pageBody(schema, doc.content)).toContain('<code class="language-ms-sql">');
  });

  it("upgrades a fence name with a space, from files saved by older versions, on the first edit", async () => {
    const { ed } = await setup();
    ed.load("```web&#x20;idl\nx\n```\n", null);
    expect(ed.dirty).toBe(false); // opening alone doesn't change the file
    ed.view.dispatch(ed.view.state.tr.insertText("y", 1));
    expect(ed.getMarkdown()).toBe("```web-idl\nyx\n```\n");
    expect(fenceName("js")).toBe("js"); // one-word aliases stay as written
  });
});

describe("clipboard", () => {
  let clipboard = "";
  beforeEach(() => {
    clipboard = "";
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (t: string) => void (clipboard = t),
        readText: async () => clipboard,
      },
    });
  });

  it("copies the selection as markdown, HTML and plain text", async () => {
    const { ed } = await setup();
    const clip = new Clipboard(ed);
    ed.load("Some **bold** text and $x^2$.\n", null);
    const { state } = ed.view;
    ed.view.dispatch(state.tr.setSelection((state.selection.constructor as any).create(state.doc, 1, 15)));
    await clip.copyAsMarkdown();
    expect(clipboard).toBe("Some **bold** text\n");
    await clip.copyAsHtml();
    expect(clipboard).toBe("Some <strong>bold</strong> text"); // inline selection → inline HTML
    await clip.copyAsPlainText();
    expect(clipboard).toBe("Some bold text");
  });

  it("copies the whole document when nothing is selected, with math rendered in HTML", async () => {
    const { ed } = await setup();
    const clip = new Clipboard(ed);
    ed.load("# T\n\n$x$\n", null);
    await clip.copyAsMarkdown();
    expect(clipboard).toBe("# T\n\n$x$\n");
    await clip.copyAsHtml();
    expect(clipboard).toContain("<h1");
    expect(clipboard).toContain('class="katex"');
    expect(clipboard).not.toContain('data-type="math_inline"');
  });

  it("pastes markdown as formatting, and plain text as-is", async () => {
    const { ed } = await setup();
    const clip = new Clipboard(ed);
    ed.load("\n", null);
    clipboard = "**hi** there";
    await clip.paste();
    expect(ed.getMarkdown()).toBe("**hi** there\n");
    ed.load("\n", null);
    await clip.paste(true);
    expect(ed.getMarkdown()).toBe("\\*\\*hi\\*\\* there\n");
  });
});

describe("menu bar", () => {
  afterEach(() => (document.body.innerHTML = ""));

  it("opens, runs an item, disables items, and closes", () => {
    document.body.innerHTML = '<nav id="bar"></nav>';
    const ran = vi.fn();
    createMenuBar(document.getElementById("bar")!, [
      { label: "File", items: [{ label: "New", shortcut: "Ctrl+N", action: ran }, "separator", { label: "Off", action: ran, enabled: () => false }] },
      { label: "Edit", items: [{ label: "Copy", action: ran }] },
    ]);
    const [file, edit] = document.querySelectorAll<HTMLButtonElement>(".menu-button");
    const panels = document.querySelectorAll<HTMLElement>(".menu-panel");
    file.click();
    expect(panels[0].hidden).toBe(false);
    expect(panels[0].querySelector("kbd")!.textContent).toBe("Ctrl+N");
    const items = panels[0].querySelectorAll<HTMLButtonElement>(".menu-item");
    expect(items[1].disabled).toBe(true);
    edit.dispatchEvent(new MouseEvent("mouseenter"));
    expect(panels[0].hidden).toBe(true);
    expect(panels[1].hidden).toBe(false);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(panels[1].hidden).toBe(true);
    file.click();
    items[0].click();
    expect(ran).toHaveBeenCalledTimes(1);
    expect(panels[0].hidden).toBe(true);
  });
});

describe("theme", () => {
  it("cycles system → light → dark and remembers it", async () => {
    localStorage.clear();
    const { cycleTheme, onThemeChange } = await import("../src/theme");
    const seen: string[] = [];
    onThemeChange((mode) => seen.push(mode));
    cycleTheme();
    expect(document.documentElement.dataset.theme).toBe("light");
    cycleTheme();
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("jmd.theme")).toBe("dark");
    cycleTheme();
    expect(seen).toEqual(["system", "light", "dark", "system"]);
  });
});

describe("punctuation picker", () => {
  const cell = (name: string) => document.querySelector<HTMLButtonElement>(`.punct-popover button[aria-label^="${name}"]`);

  it("inserts a mark at the cursor and saves it as plain Unicode", async () => {
    const { ed, tool } = await setup();
    ed.load("Really\n", null);
    cursorAt(ed, 7);
    tool("Punctuation marks").click();
    expect(document.querySelector(".punct-popover")).toBeTruthy();
    cell("Interrobang (")!.click();
    expect(document.querySelector(".punct-popover")).toBeNull();
    expect(ed.getMarkdown()).toBe("Really‽\n");
  });

  it("closes on Escape and toggles from the tool", async () => {
    const { tool } = await setup();
    tool("Punctuation marks").click();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(document.querySelector(".punct-popover")).toBeNull();
    tool("Punctuation marks").click();
    tool("Punctuation marks").click();
    expect(document.querySelector(".punct-popover")).toBeNull();
  });

  it("is disabled inside a code block", async () => {
    const { ed, tool } = await setup();
    ed.load("```\nx\n```\n", null);
    cursorAt(ed, 1);
    expect(tool("Punctuation marks").disabled).toBe(true);
  });
});
