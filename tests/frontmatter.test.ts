import { describe, expect, it } from "vitest";
import { cursorAt, press, setup, type } from "./helpers";

describe("front matter", () => {
  it("round-trips YAML front matter", async () => {
    const { ed } = await setup();
    const md = "---\nname: my-skill\ndescription: Does a thing.\n---\n\n# Title\n";
    ed.load(md, null);
    expect(ed.getMarkdown()).toBe(md);
    expect(document.querySelector("#editor pre.frontmatter")?.textContent).toBe("name: my-skill\ndescription: Does a thing.");
  });

  it("keeps a horizontal rule that isn't at the top a rule", async () => {
    const { ed } = await setup();
    const md = "Intro\n\n---\n\nMore\n";
    ed.load(md, null);
    expect(ed.getMarkdown()).toBe(md);
    expect(document.querySelector("#editor pre.frontmatter")).toBeNull();
  });

  it("Enter adds a new line inside the front matter", async () => {
    const { ed } = await setup();
    ed.load("---\na: 1\n---\n", null);
    cursorAt(ed, 5); // end of "a: 1"
    const view = ed.view;
    const event = new KeyboardEvent("keydown", { key: "Enter" });
    expect(view.someProp("handleKeyDown", (f) => f(view, event))).toBe(true);
    type(ed, "b: 2");
    expect(ed.getMarkdown()).toBe("---\na: 1\nb: 2\n---\n");
  });
});

describe("math block Enter", () => {
  it("Enter adds a new line inside a math block", async () => {
    const { ed } = await setup();
    ed.load("$$\nx\n$$\n", null);
    cursorAt(ed, 2);
    expect(press(ed, "Enter")).toBe(true);
    type(ed, "y");
    expect(ed.getMarkdown()).toBe("$$\nx\ny\n$$\n");
  });
});
