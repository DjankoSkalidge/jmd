// The MS Paint-style tool panel: a 2-column grid of tool buttons, grouped,
// with the tools that apply at the cursor shown as pressed.
import {
  createCodeBlockCommand,
  getCommonmarkFormat,
  insertHrCommand,
  insertImageCommand,
  liftListItemCommand,
  removeLinkCommand,
  setLinkCommand,
  sinkListItemCommand,
  toggleBlockquoteCommand,
  toggleBulletListCommand,
  toggleEmphasisCommand,
  toggleInlineCodeCommand,
  toggleOrderedListCommand,
  toggleStrongCommand,
  turnIntoTextCommand,
  wrapInHeadingCommand,
} from "@milkdown/kit/preset/commonmark";
import {
  getGfmFormat,
  insertTableCommand,
  toggleStrikethroughCommand,
  toggleTaskListCommand,
} from "@milkdown/kit/preset/gfm";
import { redoCommand, undoCommand } from "@milkdown/kit/plugin/history";
import {
  addColumnAfter,
  addRowAfter,
  deleteColumn,
  deleteRow,
  deleteTable,
  isInTable,
} from "@milkdown/kit/prose/tables";
import { redoDepth, undoDepth } from "@milkdown/kit/prose/history";
import { Selection, type Command, type EditorState } from "@milkdown/kit/prose/state";
import { MATH_BLOCK, MATH_INLINE, insertMathBlock, insertMathInline } from "./math";
import type { DocEditor } from "./editor";
import { icons } from "./icons";
import { formDialog } from "./form-dialog";
import { openPunctuationPicker } from "./punctuation";

type Format = ReturnType<typeof getGfmFormat>;

interface Tool {
  id: string;
  label: string;
  /** Icon SVG, or short text such as "B" or "H1". */
  icon: string;
  textIcon?: boolean;
  /** CSS class to style a text icon (bold, italic, ...). */
  iconClass?: string;
  run: () => void;
  active?: (f: Format, state: EditorState) => boolean;
  enabled?: (f: Format, inTable: boolean) => boolean;
}

interface Group {
  title: string;
  tools: Tool[];
  /** Hide the whole group unless this holds (e.g. table tools). */
  visible?: (inTable: boolean) => boolean;
}

export interface PanelHooks {
  pickImage: () => Promise<string | null>;
}

export function createPanel(root: HTMLElement, ed: DocEditor, hooks: PanelHooks) {
  const prose = (cmd: Command) => () => {
    cmd(ed.view.state, ed.view.dispatch);
    ed.focus();
  };

  const heading = (level: number): Tool => ({
    id: `h${level}`,
    label: `Heading ${level} (Ctrl+Alt+${level})`,
    icon: `H${level}`,
    textIcon: true,
    run: () => {
      const f = getGfmFormat(ed.ctx);
      if (f.headingLevel === level) ed.run(turnIntoTextCommand);
      else ed.run(wrapInHeadingCommand, level);
    },
    active: (f) => f.headingLevel === level,
  });

  const inList = (f: Format) => f.list !== null;
  const inCodeOrMath = (f: Format) =>
    f.block === "code_block" || f.block === MATH_BLOCK || ed.view.state.selection.$from.parent.type.name === MATH_INLINE;

  const groups: Group[] = [
    {
      title: "Edit",
      tools: [
        { id: "undo", label: "Undo (Ctrl+Z)", icon: icons.undo, run: () => ed.run(undoCommand), enabled: () => undoDepth(ed.view.state) > 0 },
        { id: "redo", label: "Redo (Ctrl+Shift+Z)", icon: icons.redo, run: () => ed.run(redoCommand), enabled: () => redoDepth(ed.view.state) > 0 },
      ],
    },
    {
      title: "Text",
      tools: [
        { id: "bold", label: "Bold (Ctrl+B)", icon: "B", textIcon: true, iconClass: "i-bold", run: () => ed.run(toggleStrongCommand), active: (f) => f.strong },
        { id: "italic", label: "Italic (Ctrl+I)", icon: "I", textIcon: true, iconClass: "i-italic", run: () => ed.run(toggleEmphasisCommand), active: (f) => f.emphasis },
        { id: "strike", label: "Strikethrough (Ctrl+Alt+X)", icon: "S", textIcon: true, iconClass: "i-strike", run: () => ed.run(toggleStrikethroughCommand), active: (f) => f.strikethrough },
        { id: "code", label: "Inline code (Ctrl+E)", icon: "&lt;/&gt;", textIcon: true, iconClass: "i-code", run: () => ed.run(toggleInlineCodeCommand), active: (f) => f.inlineCode },
        { id: "link", label: "Link (Ctrl+K)", icon: icons.link, run: () => editLink(), active: (f) => f.link !== null },
      ],
    },
    {
      title: "Paragraph",
      tools: [
        { id: "p", label: "Normal text (Ctrl+Alt+0)", icon: "¶", textIcon: true, run: () => ed.run(turnIntoTextCommand), active: (f) => f.block === "paragraph" && !f.blockquote && f.list === null },
        heading(1),
        heading(2),
        heading(3),
        heading(4),
        { id: "quote", label: "Quote (Ctrl+Shift+B)", icon: icons.quote, run: () => ed.run(toggleBlockquoteCommand), active: (f) => f.blockquote },
        { id: "codeblock", label: "Code block (Ctrl+Alt+C)", icon: icons.codeBlock, run: () => (getGfmFormat(ed.ctx).block === "code_block" ? ed.run(turnIntoTextCommand) : ed.run(createCodeBlockCommand)), active: (f) => f.block === "code_block" },
      ],
    },
    {
      title: "Lists",
      tools: [
        { id: "ul", label: "Bulleted list (Ctrl+Alt+8)", icon: icons.bullet, run: () => ed.run(toggleBulletListCommand), active: (f) => f.list === "bullet" },
        { id: "ol", label: "Numbered list (Ctrl+Alt+7)", icon: icons.ordered, run: () => ed.run(toggleOrderedListCommand), active: (f) => f.list === "ordered" },
        { id: "task", label: "Task list", icon: icons.task, run: () => ed.run(toggleTaskListCommand), active: (f) => f.list === "task" },
        { id: "indent", label: "Indent list item (Tab)", icon: icons.indent, run: () => ed.run(sinkListItemCommand), enabled: inList },
        { id: "outdent", label: "Outdent list item (Shift+Tab)", icon: icons.outdent, run: () => ed.run(liftListItemCommand), enabled: inList },
      ],
    },
    {
      title: "Insert",
      tools: [
        { id: "image", label: "Image", icon: icons.image, run: () => insertImage() },
        { id: "table", label: "Table", icon: icons.table, run: () => insertTable(), enabled: (_f, t) => !t },
        { id: "hr", label: "Horizontal line", icon: icons.hr, run: () => ed.run(insertHrCommand) },
        { id: "math", label: "Math block ($$ + Enter)", icon: icons.mathBlock, run: prose(insertMathBlock(ed.ctx)), active: (f) => f.block === MATH_BLOCK },
        { id: "punct", label: "Punctuation marks (‽ ⸮ ⁂ …)", icon: "‽", textIcon: true, run: () => togglePunctuation(), enabled: (f) => !inCodeOrMath(f) },
        { id: "math-inline", label: "Inline math ($…$)", icon: icons.mathInline, run: prose(insertMathInline(ed.ctx)), active: (_f, st) => st.selection.$from.parent.type.name === MATH_INLINE },
      ],
    },
    {
      title: "Table",
      visible: (t) => t,
      tools: [
        { id: "row+", label: "Add row below", icon: icons.rowAdd, run: prose(addRowAfter) },
        { id: "col+", label: "Add column right", icon: icons.colAdd, run: prose(addColumnAfter) },
        { id: "row-", label: "Delete row", icon: icons.rowDel, run: prose(deleteRow) },
        { id: "col-", label: "Delete column", icon: icons.colDel, run: prose(deleteColumn) },
        { id: "table-", label: "Delete table", icon: icons.tableDel, run: prose(deleteTable) },
      ],
    },
  ];

  let picker: { close: () => void } | null = null;
  function togglePunctuation() {
    if (picker) return picker.close();
    picker = openPunctuationPicker(
      buttons.get("punct")!.el,
      (char) => {
        const { state, dispatch } = ed.view;
        dispatch(state.tr.insertText(char).scrollIntoView());
      },
      () => {
        picker = null;
        ed.focus();
      },
    );
  }

  function insertTable() {
    // Milkdown's command leaves the cursor before the new table; move it
    // into the first cell so the table tools show up and typing goes there.
    const from = ed.view.state.selection.from;
    ed.run(insertTableCommand, { row: 3, col: 3 });
    const { state, dispatch } = ed.view;
    let tablePos = -1;
    state.doc.descendants((node, pos) => {
      if (tablePos >= 0) return false;
      if (node.type.name === "table" && pos + node.nodeSize > from) tablePos = pos;
    });
    const sel = tablePos >= 0 && Selection.findFrom(state.doc.resolve(tablePos + 1), 1, true);
    if (sel) dispatch(state.tr.setSelection(sel).scrollIntoView());
  }

  async function editLink() {
    const f = getCommonmarkFormat(ed.ctx);
    const { empty } = ed.view.state.selection;
    const result = await formDialog(
      f.link ? "Edit link" : "Insert link",
      [
        ...(empty && !f.link ? [{ name: "text", label: "Text", placeholder: "Link text" }] : []),
        { name: "href", label: "URL", value: f.link?.href ?? "", placeholder: "https://…" },
      ],
      f.link ? "Update" : "Insert",
    );
    if (!result) return ed.focus();
    if (!result.href) ed.run(removeLinkCommand);
    else ed.run(setLinkCommand, { href: result.href, text: result.text });
  }

  async function insertImage() {
    const result = await formDialog(
      "Insert image",
      [
        { name: "src", label: "File or URL", placeholder: "images/picture.png", browse: hooks.pickImage },
        { name: "alt", label: "Description", placeholder: "What the image shows" },
      ],
      "Insert",
    );
    if (!result?.src) return ed.focus();
    ed.run(insertImageCommand, { src: result.src, alt: result.alt });
  }

  // --- render ---
  const buttons = new Map<string, { tool: Tool; el: HTMLButtonElement }>();
  const groupEls: Array<{ group: Group; el: HTMLElement }> = [];

  for (const group of groups) {
    const section = document.createElement("section");
    section.className = "tool-group";
    const title = document.createElement("h2");
    title.textContent = group.title;
    const grid = document.createElement("div");
    grid.className = "tool-grid";
    for (const tool of group.tools) {
      const btn = document.createElement("button");
      btn.className = "tool" + (tool.textIcon ? " text-icon" : "");
      btn.title = tool.label;
      btn.setAttribute("aria-label", tool.label);
      btn.innerHTML = tool.textIcon ? `<span class="${tool.iconClass ?? ""}">${tool.icon}</span>` : tool.icon;
      // Keep the editor's selection: don't let the button take focus.
      btn.addEventListener("mousedown", (e) => e.preventDefault());
      btn.addEventListener("click", () => tool.run());
      grid.append(btn);
      buttons.set(tool.id, { tool, el: btn });
    }
    section.append(title, grid);
    root.append(section);
    groupEls.push({ group, el: section });
  }

  ed.onUpdate((view) => {
    const f = getGfmFormat(ed.ctx, view.state);
    const inTable = isInTable(view.state);
    for (const { group, el } of groupEls) el.hidden = group.visible ? !group.visible(inTable) : false;
    for (const { tool, el } of buttons.values()) {
      const active = tool.active?.(f, view.state) ?? false;
      el.classList.toggle("active", active);
      el.setAttribute("aria-pressed", String(active));
      el.disabled = tool.enabled ? !tool.enabled(f, inTable) : false;
    }
  });

  return { editLink, insertImage };
}
