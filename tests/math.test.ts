import { describe, expect, it } from "vitest";
import { TextSelection } from "@milkdown/kit/prose/state";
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

describe("inline math from the panel and by clicking", () => {
  const inMath = (ed: Awaited<ReturnType<typeof setup>>["ed"]) => ed.view.state.selection.$from.parent.type.name === "math_inline";

  it("the tool puts the cursor inside a new formula, with a placeholder that typing replaces", async () => {
    const { ed, tool } = await setup();
    ed.load("say it\n", null);
    cursorAt(ed, 5); // after "say "
    tool("Inline math").click();
    const { state } = ed.view;
    expect(inMath(ed)).toBe(true);
    expect(state.doc.textBetween(state.selection.from, state.selection.to)).toBe("x");
    expect(document.querySelector("#editor .math-inline")!.classList.contains("editing")).toBe(true);
    expect(tool("Inline math").classList.contains("active")).toBe(true);

    type(ed, "a+b");
    expect(inMath(ed)).toBe(true);
    expect(ed.getMarkdown()).toBe("say $a+b$it\n");
  });

  it("never leaves an empty formula, which the browser couldn't put a cursor in", async () => {
    const { ed, tool } = await setup();
    ed.load("ab\n", null);
    cursorAt(ed, 2); // between a and b
    tool("Inline math").click();
    // Delete the placeholder: the formula goes, the cursor stays where it was.
    ed.view.dispatch(ed.view.state.tr.deleteSelection());
    expect(document.querySelector("#editor .math-inline")).toBeNull();
    expect(ed.view.state.selection.from).toBe(2);
    type(ed, "-");
    expect(ed.getMarkdown()).toBe("a-b\n");
  });

  it("removes an inline formula when its last character is deleted", async () => {
    const { ed } = await setup();
    ed.load("a $x$ b\n", null);
    cursorAt(ed, 5); // after the x, inside the formula
    ed.view.dispatch(ed.view.state.tr.delete(4, 5));
    expect(document.querySelector("#editor .math-inline")).toBeNull();
    expect(ed.getMarkdown()).toBe("a  b\n");
  });

  it("clicking the rendered formula puts the cursor at the end of its source", async () => {
    const { ed } = await setup();
    ed.load("a $xy$ b\n", null);
    const preview = document.querySelector<HTMLElement>("#editor .math-inline .math-preview")!;
    preview.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    expect(inMath(ed)).toBe(true);
    expect(ed.view.state.selection.from).toBe(6); // "a", " ", open, x, y → after y
    expect(document.querySelector("#editor .math-inline")!.classList.contains("editing")).toBe(true);
    type(ed, "z");
    expect(ed.getMarkdown()).toBe("a $xyz$ b\n");
  });

  it("undo after inserting from the tool removes the formula in one step", async () => {
    const { ed, tool } = await setup();
    ed.load("hi\n", null);
    cursorAt(ed, 3);
    tool("Inline math").click();
    tool("Undo").click();
    expect(ed.getMarkdown()).toBe("hi\n");
  });

  it("→ right after inserting leaves the formula, to its right", async () => {
    const { ed, tool } = await setup();
    ed.load("say it\n", null);
    cursorAt(ed, 5);
    tool("Inline math").click(); // placeholder selected
    expect(press(ed, "ArrowRight")).toBe(true);
    const { selection } = ed.view.state;
    expect(selection.empty).toBe(true);
    expect(selection.$from.parent.type.name).toBe("paragraph");
    type(ed, " ");
    expect(ed.getMarkdown()).toBe("say $x$ it\n");
  });

  it("← with the placeholder selected leaves the formula, to its left", async () => {
    const { ed, tool } = await setup();
    ed.load("say it\n", null);
    cursorAt(ed, 5);
    tool("Inline math").click();
    expect(press(ed, "ArrowLeft")).toBe(true);
    expect(ed.view.state.selection.from).toBe(5);
    expect(ed.view.state.selection.$from.parent.type.name).toBe("paragraph");
  });

  it("→ with a selection that stops short of the end moves within the formula as usual", async () => {
    const { ed } = await setup();
    ed.load("a $xyz$\n", null);
    const { state } = ed.view;
    ed.view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, 4, 5))); // "x"
    expect(press(ed, "ArrowRight")).toBe(false);
  });

  it("marks a formula that ends a line, so WebKit can keep the cursor after it", async () => {
    const { ed } = await setup();
    ed.load("end $x$\n\n$y$ middle\n", null);
    const [first, second] = document.querySelectorAll("#editor p");
    // ProseMirror adds its separator after the (non-editable) marker.
    expect(first.querySelector(".math-inline + .math-line-end.ProseMirror-widget + img.ProseMirror-separator")).toBeTruthy();
    expect(second.querySelector(".math-line-end")).toBeNull();
    expect(ed.getMarkdown()).toBe("end $x$\n\n$y$ middle\n");
  });
});

describe("math block tool (Paragraph group)", () => {
  it("math tools sit next to their code counterparts: block in Paragraph, inline in Text", async () => {
    const { panel } = await setup();
    const labels = (title: string) => {
      const group = [...panel.querySelectorAll("section")].find((g) => g.querySelector("h2")!.textContent === title)!;
      return [...group.querySelectorAll("button")].map((b) => b.getAttribute("aria-label")!);
    };
    const after = (title: string, first: string, second: string) =>
      expect(labels(title).findIndex((l) => l.startsWith(second))).toBe(labels(title).findIndex((l) => l.startsWith(first)) + 1);
    after("Paragraph", "Code block", "Math block");
    after("Text", "Inline code", "Inline math");
    expect(labels("Insert").some((l) => l.includes("math"))).toBe(false);
  });

  it("turns the current line into a math block and back, like Code block", async () => {
    const { ed, tool } = await setup();
    ed.load("before\n\nE = mc^2\n\nafter\n", null);
    cursorAt(ed, 12); // in "E = mc^2"
    tool("Math block").click();
    expect(ed.getMarkdown()).toBe("before\n\n$$\nE = mc^2\n$$\n\nafter\n");
    expect(tool("Math block").classList.contains("active")).toBe(true);

    tool("Math block").click();
    expect(ed.getMarkdown()).toBe("before\n\nE = mc^2\n\nafter\n");
    expect(tool("Math block").classList.contains("active")).toBe(false);
  });

  it("drops formatting and inline formulas that a math block can't hold", async () => {
    const { ed, tool } = await setup();
    ed.load("**big** x\n", null);
    cursorAt(ed, 2);
    tool("Math block").click();
    expect(ed.getMarkdown()).toBe("$$\nbig x\n$$\n");
  });

  it("turns a multi-line math block back into one line of text", async () => {
    const { ed, tool } = await setup();
    ed.load("$$\na\nb\n$$\n", null);
    cursorAt(ed, 2);
    tool("Math block").click();
    expect(ed.view.state.doc.firstChild!.type.name).toBe("paragraph");
    expect(ed.view.state.doc.firstChild!.textContent).toBe("a b");
  });
});

