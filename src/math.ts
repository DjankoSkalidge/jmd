// Math: `$…$` inline and `$$…$$` block formulas, rendered with KaTeX.
//
// Both nodes hold the raw LaTeX as their text, so ProseMirror handles
// typing, undo and the cursor in it. Their views show the KaTeX rendering;
// while the cursor is inside, the LaTeX source shows as well (Typora-style).
import katex from "katex";
import "katex/dist/katex.min.css";
import remarkMath from "remark-math";
import { $inputRule, $nodeSchema, $prose, $remark, $shortcut, $view } from "@milkdown/kit/utils";
import { InputRule } from "@milkdown/kit/prose/inputrules";
import { Plugin, PluginKey, Selection, TextSelection, type EditorState, type Command } from "@milkdown/kit/prose/state";
import { Decoration, DecorationSet, type EditorView, type NodeView } from "@milkdown/kit/prose/view";
import type { Node, NodeType } from "@milkdown/kit/prose/model";
import type { Ctx } from "@milkdown/kit/ctx";

export const MATH_BLOCK = "math_block";
export const MATH_INLINE = "math_inline";

export function renderMath(tex: string, displayMode: boolean): string {
  return katex.renderToString(tex, { displayMode, throwOnError: false, output: "htmlAndMathml" });
}

// --- markdown ---
const remarkMathPlugin = $remark("remarkMath", () => remarkMath);

// --- schema ---
export const mathBlockSchema = $nodeSchema(MATH_BLOCK, () => ({
  group: "block",
  content: "text*",
  marks: "",
  code: true,
  defining: true,
  isolating: true,
  parseDOM: [{ tag: `div[data-type="${MATH_BLOCK}"]`, preserveWhitespace: "full" }],
  toDOM: () => ["div", { "data-type": MATH_BLOCK }, 0],
  parseMarkdown: {
    match: ({ type }) => type === "math",
    runner: (state, node, type) => {
      state.openNode(type);
      if (node.value) state.addText(node.value as string);
      state.closeNode();
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === MATH_BLOCK,
    runner: (state, node) => {
      state.addNode("math", undefined, node.textContent);
    },
  },
}));

export const mathInlineSchema = $nodeSchema(MATH_INLINE, () => ({
  group: "inline",
  inline: true,
  content: "text*",
  marks: "",
  code: true,
  parseDOM: [{ tag: `span[data-type="${MATH_INLINE}"]`, preserveWhitespace: "full" }],
  toDOM: () => ["span", { "data-type": MATH_INLINE }, 0],
  parseMarkdown: {
    match: ({ type }) => type === "inlineMath",
    runner: (state, node, type) => {
      state.openNode(type);
      if (node.value) state.addText(node.value as string);
      state.closeNode();
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === MATH_INLINE,
    runner: (state, node) => {
      state.addNode("inlineMath", undefined, node.textContent);
    },
  },
}));

// --- views ---
class MathView implements NodeView {
  dom: HTMLElement;
  contentDOM: HTMLElement;
  private preview: HTMLElement;
  private tex: string | null = null;

  constructor(
    private node: Node,
    private readonly view: EditorView,
    private readonly getPos: () => number | undefined,
    private readonly block: boolean,
  ) {
    const tag = block ? "div" : "span";
    this.dom = document.createElement(tag);
    this.dom.className = block ? "math-block" : "math-inline";
    this.dom.dataset.type = node.type.name;
    this.contentDOM = document.createElement(block ? "pre" : "code");
    this.contentDOM.className = "math-source";
    this.contentDOM.spellcheck = false;
    this.preview = document.createElement(tag);
    this.preview.className = "math-preview";
    this.preview.contentEditable = "false";
    this.preview.addEventListener("mousedown", this.enter);
    this.dom.append(this.contentDOM, this.preview);
    this.render();
  }

  /** Clicking the rendered formula puts the cursor at the end of its source. */
  private enter = (e: MouseEvent) => {
    const pos = this.getPos();
    if (pos == null) return;
    e.preventDefault();
    const { state } = this.view;
    const end = pos + 1 + this.node.content.size;
    this.view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, end)));
    this.view.focus();
  };

  private render() {
    const tex = this.node.textContent;
    if (tex === this.tex) return;
    this.tex = tex;
    if (!tex.trim()) {
      this.preview.innerHTML = `<span class="math-empty">${this.block ? "Empty equation — type LaTeX above" : "$…$"}</span>`;
    } else {
      this.preview.innerHTML = renderMath(tex, this.block);
    }
  }

  update(node: Node) {
    if (node.type !== this.node.type) return false;
    this.node = node;
    this.render();
    return true;
  }

  ignoreMutation(m: MutationRecord | { type: "selection"; target: globalThis.Node }) {
    return m.type !== "selection" && !this.contentDOM.contains(m.target);
  }

  stopEvent(e: Event) {
    return this.preview.contains(e.target as globalThis.Node);
  }

  destroy() {
    this.preview.removeEventListener("mousedown", this.enter);
  }
}

const mathBlockView = $view(mathBlockSchema.node, () => (node, view, getPos) => new MathView(node, view, getPos, true));
const mathInlineView = $view(mathInlineSchema.node, () => (node, view, getPos) => new MathView(node, view, getPos, false));

// --- "editing" state: show the source of the formula the cursor is in ---
const editingKey = new PluginKey("MATH_EDITING");

function mathAround(state: EditorState): { pos: number; node: Node } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const node = $from.node(d);
    if (node.type.name === MATH_BLOCK || node.type.name === MATH_INLINE) return { pos: $from.before(d), node };
  }
  return null;
}

/**
 * A zero-width, non-editable marker after an inline formula that ends its
 * line. WebKit (Safari, and WebKitGTK on Linux) can't draw or keep the
 * cursor right after an editable inline element at the end of a line: it
 * moves it back into the formula. With a non-editable element there,
 * ProseMirror adds its own fix (an invisible separator), and the cursor
 * stays after the formula.
 */
function lineEndMarkers(state: EditorState): Decoration[] {
  const markers: Decoration[] = [];
  state.doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    if (node.lastChild?.type.name === MATH_INLINE) {
      const end = pos + node.nodeSize - 1;
      markers.push(Decoration.widget(end, lineEndMarker, { side: -1, key: "math-line-end", ignoreSelection: true }));
    }
    return false;
  });
  return markers;
}

function lineEndMarker(): HTMLElement {
  const el = document.createElement("span");
  el.className = "math-line-end";
  return el;
}

const editingPlugin = $prose(
  () =>
    new Plugin({
      key: editingKey,
      props: {
        decorations(state) {
          const decos = lineEndMarkers(state);
          const found = mathAround(state);
          if (found) decos.push(Decoration.node(found.pos, found.pos + found.node.nodeSize, { class: "editing" }));
          return decos.length ? DecorationSet.create(state.doc, decos) : null;
        },
      },
    }),
);

// --- moving into formulas with the arrow keys ---
// The source is hidden until the cursor is inside, so the browser would
// skip over a formula. These keys step into it instead.
const isMath = (node: Node | null | undefined) =>
  !!node && (node.type.name === MATH_INLINE || node.type.name === MATH_BLOCK);

function arrow(dir: "left" | "right" | "up" | "down"): Command {
  return (state, dispatch, view) => {
    const sel = state.selection;
    const { $from } = sel;
    let target: number | null = null;

    // Inside an inline formula: step out at either end. The browser can't,
    // because past the end of the source there's no text to move to when
    // the formula ends the line. A selection that reaches the end (like the
    // placeholder of a new formula) steps out too, instead of collapsing.
    const around = mathAround(state);
    if (around) {
      if (around.node.type.name !== MATH_INLINE || !sel.$to.sameParent($from)) return false;
      const start = around.pos + 1;
      const end = start + around.node.content.size;
      if (dir === "right" && sel.to === end) target = around.pos + around.node.nodeSize;
      else if (dir === "left" && sel.from === start) target = around.pos;
      else return false;
      dispatch?.(state.tr.setSelection(TextSelection.create(state.doc, target)).scrollIntoView());
      return true;
    }

    if (!sel.empty) return false;
    if (dir === "right" && isMath($from.nodeAfter)) target = $from.pos + 1;
    else if (dir === "left" && isMath($from.nodeBefore)) target = $from.pos - 1;
    else if ((dir === "down" || dir === "up") && view?.endOfTextblock(dir)) {
      const blockDepth = $from.depth;
      if (blockDepth < 1) return false;
      const edge = dir === "down" ? $from.after(blockDepth) : $from.before(blockDepth);
      const $edge = state.doc.resolve(edge);
      const next = dir === "down" ? $edge.nodeAfter : $edge.nodeBefore;
      if (next?.type.name === MATH_BLOCK) target = dir === "down" ? edge + 1 : edge - 1;
    }
    if (target == null) return false;
    dispatch?.(state.tr.setSelection(TextSelection.create(state.doc, target)).scrollIntoView());
    return true;
  };
}

/**
 * A click to the right of an inline formula (e.g. one that ends the line)
 * puts the cursor after it. The browser would put it inside the formula.
 */
function clickAfterFormula(view: EditorView, pos: number, event: MouseEvent): boolean {
  const $pos = view.state.doc.resolve(pos);
  const inside = $pos.parent.type.name === MATH_INLINE;
  const before = inside ? null : $pos.nodeBefore;
  const formulaPos = inside ? $pos.before() : before?.type.name === MATH_INLINE ? pos - before.nodeSize : -1;
  if (formulaPos < 0) return false;
  const dom = view.nodeDOM(formulaPos) as HTMLElement | null;
  if (!dom || dom.contains(event.target as globalThis.Node)) return false;
  const rect = dom.getBoundingClientRect();
  if (event.clientX < rect.right) return false;
  const after = formulaPos + view.state.doc.nodeAt(formulaPos)!.nodeSize;
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, after)));
  return true;
}

const arrowKeys = $prose(
  () =>
    new Plugin({
      props: {
        handleClick: clickAfterFormula,
        handleKeyDown(view, e) {
          if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return false;
          const dir = ({ ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" } as const)[e.key as string];
          return dir ? arrow(dir)(view.state, view.dispatch, view) : false;
        },
      },
    }),
);

// --- typing shortcuts ---
// `$x^2$` → inline formula.
const inlineRule = $inputRule(
  (ctx) =>
    new InputRule(/(?:^|[^\\$])(\$([^$\s](?:[^$]*[^$\s])?)\$)$/, (state, match, start, end) => {
      const [full, withDollars, tex] = match;
      const from = start + (full.length - withDollars.length);
      const type = mathInlineSchema.type(ctx);
      // `end` excludes the `$` being typed; the rule replaces up to it.
      return state.tr.replaceWith(from, end, type.create(null, state.schema.text(tex)));
    }),
);

// `$$ ` at the start of an empty paragraph → math block.
const blockRule = $inputRule(
  (ctx) =>
    new InputRule(/^\$\$\s$/, (state, _match, start, end) => {
      const $start = state.doc.resolve(start);
      if ($start.parent.type.name !== "paragraph" || $start.parent.textContent.trim() !== "$$") return null;
      const tr = state.tr.delete(start, end).setBlockType(start, start, mathBlockSchema.type(ctx));
      return tr;
    }),
);

/** Enter on a line that is just `$$` → math block (like Typora). */
const enterRule = $shortcut((ctx) => ({
  Enter: (state, dispatch) => {
    const { $from, empty } = state.selection;
    if (!empty || $from.parent.type.name !== "paragraph" || $from.parent.textContent !== "$$") return false;
    if (dispatch) {
      const start = $from.start();
      const tr = state.tr.delete(start, start + 2).setBlockType(start, start, mathBlockSchema.type(ctx));
      dispatch(tr.scrollIntoView());
    }
    return true;
  },
}));

// --- commands for the tool panel ---
export function insertMathBlock(ctx: Ctx): Command {
  return (state, dispatch) => {
    const type: NodeType = mathBlockSchema.type(ctx);
    const { $from } = state.selection;
    let tr = state.tr;
    if ($from.parent.isTextblock && $from.parent.content.size === 0 && $from.parent.type.name === "paragraph") {
      tr = tr.setBlockType($from.pos, $from.pos, type);
      dispatch?.(tr.scrollIntoView());
      return true;
    }
    const at = $from.depth > 0 ? $from.after(1) : $from.pos;
    tr = tr.insert(at, type.create());
    tr = tr.setSelection(Selection.near(tr.doc.resolve(at + 1)));
    dispatch?.(tr.scrollIntoView());
    return true;
  };
}

/** Text of a formula inserted with nothing selected; it starts selected, so typing replaces it. */
export const INLINE_PLACEHOLDER = "x";

/**
 * The Paragraph-group tool, like Code block: turn the current line into a
 * math block (its text becomes the LaTeX), or a math block back into text.
 */
export function toggleMathBlock(ctx: Ctx): Command {
  return (state, dispatch, view) => {
    const mathType: NodeType = mathBlockSchema.type(ctx);
    const paragraph = state.schema.nodes.paragraph;
    const { $from, $to } = state.selection;
    const inMath = $from.parent.type === mathType;
    if ($from.parent.isTextblock && $from.sameParent($to)) {
      const target = inMath ? paragraph : mathType;
      const pos = $from.before();
      if ($from.node(-1).canReplaceWith($from.index(-1), $from.index(-1) + 1, target)) {
        dispatch?.(state.tr.setBlockType(pos, pos + $from.parent.nodeSize, target).scrollIntoView());
        return true;
      }
    }
    return inMath ? false : insertMathBlock(ctx)(state, dispatch, view);
  };
}

export function insertMathInline(ctx: Ctx): Command {
  return (state, dispatch) => {
    const type = mathInlineSchema.type(ctx);
    const { from, to } = state.selection;
    if (!state.selection.$from.parent.inlineContent || !state.selection.$from.sameParent(state.selection.$to)) return false;
    // Never empty: a browser can't show a cursor inside an empty inline element.
    const text = state.doc.textBetween(from, to, " ");
    const node = type.create(null, state.schema.text(text || INLINE_PLACEHOLDER));
    const tr = state.tr.replaceSelectionWith(node, false);
    const start = from + 1;
    const end = start + node.content.size;
    // Selected text becomes the formula, cursor at its end; otherwise the placeholder is selected.
    const sel = text ? TextSelection.create(tr.doc, end) : TextSelection.create(tr.doc, start, end);
    dispatch?.(tr.setSelection(sel).scrollIntoView());
    return true;
  };
}

/**
 * Remove inline formulas that become empty (e.g. after deleting their last
 * character). The browser can't put a cursor in an empty inline element, so
 * an empty formula could not be typed or clicked into.
 */
const dropEmptyInline = $prose(
  () =>
    new Plugin({
      appendTransaction(trs, _old, state) {
        if (!trs.some((tr) => tr.docChanged)) return null;
        const empty: Array<{ pos: number; size: number }> = [];
        state.doc.descendants((node, pos) => {
          if (node.type.name === MATH_INLINE && node.content.size === 0) empty.push({ pos, size: node.nodeSize });
          return !node.isInline; // inline nodes hold only text
        });
        if (!empty.length) return null;
        const tr = state.tr;
        for (const { pos, size } of empty.reverse()) tr.delete(pos, pos + size);
        return tr;
      },
    }),
);

export const math = [
  remarkMathPlugin,
  mathBlockSchema,
  mathInlineSchema,
  mathBlockView,
  mathInlineView,
  editingPlugin,
  dropEmptyInline,
  arrowKeys,
  inlineRule,
  blockRule,
  enterRule,
].flat();
