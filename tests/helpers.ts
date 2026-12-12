import { TextSelection } from "@milkdown/kit/prose/state";
import { DocEditor } from "../src/editor";
import { createPanel } from "../src/panel";

export async function setup() {
  document.body.innerHTML = '<nav id="menubar"></nav><aside id="panel"></aside><div id="editor"></div>';
  const panel = document.getElementById("panel")!;
  const ed = await DocEditor.create(document.getElementById("editor")!);
  createPanel(panel, ed, { pickImage: async () => null });
  const tool = (label: string) => {
    const el = panel.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`);
    if (!el) throw new Error(`no tool ${label}`);
    return el;
  };
  return { ed, panel, tool };
}

/** Type text the way a user would, so input rules run. */
export function type(ed: DocEditor, text: string) {
  const view = ed.view;
  for (const ch of text) {
    const { from, to } = view.state.selection;
    const handled = view.someProp("handleTextInput", (f) => f(view, from, to, ch, () => view.state.tr.insertText(ch, from, to)));
    if (!handled) view.dispatch(view.state.tr.insertText(ch, from, to));
  }
}

export function press(ed: DocEditor, key: string) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true });
  const view = ed.view;
  return view.someProp("handleKeyDown", (f) => f(view, event)) ?? false;
}

export function cursorAt(ed: DocEditor, pos: number) {
  const { state } = ed.view;
  ed.view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, pos)));
}

/** Put the cursor inside / select the first occurrence of `text`. */
export function select(ed: DocEditor, text: string, whole = false) {
  const { state } = ed.view;
  let found = -1;
  state.doc.descendants((node, pos) => {
    if (found < 0 && node.isText && node.text!.includes(text)) found = pos + node.text!.indexOf(text);
  });
  if (found < 0) throw new Error(`text not found: ${text}`);
  const sel = TextSelection.create(state.doc, found + (whole ? 0 : 1), whole ? found + text.length : found + 1);
  ed.view.dispatch(state.tr.setSelection(sel));
}
