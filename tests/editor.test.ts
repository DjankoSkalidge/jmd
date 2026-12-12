import { beforeEach, describe, expect, it } from "vitest";
import { TextSelection } from "@milkdown/kit/prose/state";
import { DocEditor } from "../src/editor";
import { createPanel } from "../src/panel";

let ed: DocEditor;
let panel: HTMLElement;

const tool = (label: string) => {
  const el = panel.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`);
  if (!el) throw new Error(`no tool ${label}`);
  return el;
};

/** Put the cursor inside the first occurrence of `text`, or select it. */
function select(text: string, whole = false) {
  const { state } = ed.view;
  let found = -1;
  state.doc.descendants((node, pos) => {
    if (found < 0 && node.isText && node.text!.includes(text)) found = pos + node.text!.indexOf(text);
  });
  if (found < 0) throw new Error(`text not found: ${text}`);
  const sel = TextSelection.create(state.doc, found + (whole ? 0 : 1), whole ? found + text.length : found + 1);
  ed.view.dispatch(state.tr.setSelection(sel));
}

beforeEach(async () => {
  document.body.innerHTML = '<aside id="panel"></aside><div id="editor"></div>';
  panel = document.getElementById("panel")!;
  ed = await DocEditor.create(document.getElementById("editor")!);
  createPanel(panel, ed, { pickImage: async () => null });
});

describe("loading and saving", () => {
  it("round-trips markdown and is clean after load", () => {
    ed.load("# Title\n\nSome *text* and **bold**.\n\n- [ ] todo\n- [x] done\n", "/tmp");
    expect(ed.dirty).toBe(false);
    expect(ed.getMarkdown()).toBe("# Title\n\nSome *text* and **bold**.\n\n- [ ] todo\n- [x] done\n");
  });

  it("tracks unsaved changes, and undoing back clears them", () => {
    ed.load("hello\n", null);
    ed.view.dispatch(ed.view.state.tr.insertText("X", 1));
    expect(ed.dirty).toBe(true);
    tool("Undo").click();
    expect(ed.dirty).toBe(false);
  });
});

describe("tool panel", () => {
  it("makes a heading and toggles it back", () => {
    ed.load("hello\n", null);
    select("hello");
    tool("Heading 2").click();
    expect(ed.getMarkdown()).toBe("## hello\n");
    expect(tool("Heading 2").classList.contains("active")).toBe(true);
    tool("Heading 2").click();
    expect(ed.getMarkdown()).toBe("hello\n");
  });

  it("bolds a selection and shows it as active", () => {
    ed.load("make this bold\n", null);
    select("this", true);
    tool("Bold").click();
    expect(ed.getMarkdown()).toBe("make **this** bold\n");
    expect(tool("Bold").getAttribute("aria-pressed")).toBe("true");
  });

  it("strikes through and makes inline code", () => {
    ed.load("one two\n", null);
    select("one", true);
    tool("Strikethrough").click();
    select("two", true);
    tool("Inline code").click();
    expect(ed.getMarkdown()).toBe("~~one~~ `two`\n");
  });

  it("makes lists and enables indent only inside them", () => {
    ed.load("a\n\nb\n", null);
    expect(tool("Indent").disabled).toBe(true);
    select("a");
    tool("Bulleted list").click();
    expect(ed.getMarkdown()).toBe("- a\n\nb\n");
    expect(tool("Indent").disabled).toBe(false);
    select("b");
    tool("Numbered list").click();
    expect(ed.getMarkdown()).toContain("1. b");
    select("a");
    tool("Task list").click();
    expect(ed.getMarkdown()).toContain("- [ ] a");
  });

  it("quotes, code blocks and rules", () => {
    ed.load("q\n\nc\n", null);
    select("q");
    tool("Quote").click();
    select("c");
    tool("Code block").click();
    expect(ed.getMarkdown()).toBe("> q\n\n```\nc\n```\n");
  });

  it("inserts a table and shows table tools only inside it", () => {
    ed.load("x\n", null);
    const tableGroup = () => tool("Add row below").closest("section") as HTMLElement;
    expect(tableGroup().hidden).toBe(true);
    select("x");
    tool("Table").click();
    expect(ed.getMarkdown()).toContain("|");
    expect(tableGroup().hidden).toBe(false);
    tool("Add row below").click();
    const rows = ed.getMarkdown().split("\n").filter((l) => l.startsWith("|"));
    expect(rows.length).toBe(5); // header + separator + 3 rows
    tool("Delete table").click();
    expect(ed.getMarkdown()).not.toContain("|");
  });
});
