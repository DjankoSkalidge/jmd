import { describe, expect, it } from "vitest";
import { cursorAt, press, setup, type } from "./helpers";

describe("math", () => {
  it("round-trips inline and block math", async () => {
    const { ed } = await setup();
    const md = "Energy $E = mc^2$ here.\n\n$$\n\\int_0^1 x\\,dx\n$$\n";
    ed.load(md, null);
    expect(ed.getMarkdown()).toBe(md);
    expect(ed.dirty).toBe(false);
  });

  it("renders formulas with KaTeX", async () => {
    const { ed } = await setup();
    ed.load("$x^2$\n\n$$\ny\n$$\n", null);
    expect(document.querySelectorAll("#editor .math-inline .katex").length).toBe(1);
    expect(document.querySelectorAll("#editor .math-block .katex-display").length).toBe(1);
  });

  it("shows the source only while the cursor is inside", async () => {
    const { ed } = await setup();
    ed.load("a $x$ b\n", null);
    const el = () => document.querySelector("#editor .math-inline")!;
    expect(el().classList.contains("editing")).toBe(false);
    cursorAt(ed, 4); // inside the formula's text
    expect(el().classList.contains("editing")).toBe(true);
  });

  it("turns $…$ into inline math as you type", async () => {
    const { ed } = await setup();
    ed.load("\n", null);
    cursorAt(ed, 1);
    type(ed, "so $a+b$ ok");
    expect(ed.getMarkdown()).toBe("so $a+b$ ok\n");
    expect(document.querySelector("#editor .math-inline")).toBeTruthy();
  });

  it("leaves prices alone", async () => {
    const { ed } = await setup();
    ed.load("\n", null);
    cursorAt(ed, 1);
    type(ed, "costs $5 or $ 6");
    expect(document.querySelector("#editor .math-inline")).toBeNull();
  });

  it("turns $$ + Enter into a math block", async () => {
    const { ed } = await setup();
    ed.load("\n", null);
    cursorAt(ed, 1);
    type(ed, "$$");
    expect(press(ed, "Enter")).toBe(true);
    type(ed, "a^2");
    expect(ed.getMarkdown()).toBe("$$\na^2\n$$\n");
  });

  it("inserts math from the panel", async () => {
    const { ed, tool } = await setup();
    ed.load("\n", null);
    cursorAt(ed, 1);
    tool("Math block").click();
    type(ed, "x");
    expect(ed.getMarkdown()).toBe("$$\nx\n$$\n");
    expect(tool("Math block").classList.contains("active")).toBe(true);

    ed.load("hello world\n", null);
    const { state } = ed.view;
    ed.view.dispatch(state.tr.setSelection((state.selection.constructor as any).create(state.doc, 7, 12)));
    tool("Inline math").click();
    expect(ed.getMarkdown()).toBe("hello $world$\n");
    expect(tool("Inline math").classList.contains("active")).toBe(true);
  });

  it("steps into a formula with the arrow keys", async () => {
    const { ed } = await setup();
    ed.load("a$x$\n", null);
    cursorAt(ed, 2); // after "a", before the formula
    expect(press(ed, "ArrowRight")).toBe(true);
    expect(ed.view.state.selection.$from.parent.type.name).toBe("math_inline");
  });
});

describe("leaving a math block", () => {
  it("Ctrl+Enter moves to a new paragraph below", async () => {
    const { ed } = await setup();
    ed.load("$$\nx\n$$\n", null);
    cursorAt(ed, 2);
    const view = ed.view;
    const event = new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true });
    expect(view.someProp("handleKeyDown", (f) => f(view, event))).toBe(true);
    expect(view.state.selection.$from.parent.type.name).toBe("paragraph");
  });
});

describe("inline math at the end of a line", () => {
  it("→ at the end of the source moves the cursor after the formula", async () => {
    const { ed } = await setup();
    ed.load("a $x$\n", null);
    // doc: <p> a, space, <math>x</math> </p>; the source "x" spans 4..5
    cursorAt(ed, 5);
    expect(ed.view.state.selection.$from.parent.type.name).toBe("math_inline");
    expect(press(ed, "ArrowRight")).toBe(true);
    const { $from } = ed.view.state.selection;
    expect($from.parent.type.name).toBe("paragraph");
    expect($from.pos).toBe($from.end());
    type(ed, " after");
    expect(ed.getMarkdown()).toBe("a $x$ after\n");
  });

  it("← at the start of the source moves the cursor before the formula", async () => {
    const { ed } = await setup();
    ed.load("$x$ b\n", null);
    cursorAt(ed, 2);
    expect(press(ed, "ArrowLeft")).toBe(true);
    expect(ed.view.state.selection.from).toBe(1);
    expect(ed.view.state.selection.$from.parent.type.name).toBe("paragraph");
  });

  it("→ in the middle of the source moves within it as usual", async () => {
    const { ed } = await setup();
    ed.load("a $xy$\n", null);
    cursorAt(ed, 5);
    expect(press(ed, "ArrowRight")).toBe(false);
  });

  it("a click right of a formula that ends the line puts the cursor after it", async () => {
    const { ed } = await setup();
    ed.load("a $x$\n", null);
    const view = ed.view;
    const event = new MouseEvent("click", { clientX: 500 });
    Object.defineProperty(event, "target", { value: view.dom.querySelector("p") });
    // The browser reported a position inside the formula's source.
    const handled = view.someProp("handleClick", (f) => f(view, 5, event));
    expect(handled).toBe(true);
    const { $from } = view.state.selection;
    expect($from.parent.type.name).toBe("paragraph");
    expect($from.pos).toBe($from.end());
  });
});
