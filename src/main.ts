import "./styles.css";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { DocEditor, isTauri } from "./editor";
import { Files } from "./files";
import { createPanel } from "./panel";
import { createMenuBar } from "./menu";
import { Clipboard } from "./clipboard";
import { cycleTheme, onThemeChange, type ThemeMode } from "./theme";
import { redoCommand, undoCommand } from "@milkdown/kit/plugin/history";
import { redoDepth, undoDepth } from "@milkdown/kit/prose/history";
import { isUrl, resolve } from "./paths";
import { openUrl } from "@tauri-apps/plugin-opener";
import { choiceDialog } from "./form-dialog";
import { FONTS, currentFont, setFont } from "./fonts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const ed = await DocEditor.create($("editor"));
const files = new Files(ed);
const panel = createPanel($("panel"), ed, { pickImage: () => files.pickImage() });

function run(action: () => Promise<unknown>) {
  action().catch((err) => {
    console.error(err);
    choiceDialog("Something went wrong", String(err), [{ value: "ok", label: "OK", primary: true }]);
  });
}

// --- title, file name and status bar ---
let lastTitle = "";
ed.onUpdate((view) => {
  const dirty = ed.dirty;
  $("file-name").textContent = files.name;
  $("file-name").title = files.path ?? "Not saved yet";
  $("dirty").hidden = !dirty;

  const title = `${dirty ? "• " : ""}${files.name} — JMD`;
  if (title !== lastTitle) {
    lastTitle = title;
    document.title = title;
    if (isTauri) getCurrentWindow().setTitle(title);
  }

  const text = view.state.doc.textBetween(0, view.state.doc.content.size, " ", " ");
  const words = text.match(/\S+/g)?.length ?? 0;
  $("stats").textContent = `${words} ${words === 1 ? "word" : "words"} · ${text.length} characters`;
});

// --- menus ---
const clip = new Clipboard(ed);
const canUndo = () => undoDepth(ed.view.state) > 0;
const canRedo = () => redoDepth(ed.view.state) > 0;
const hasSelection = () => !ed.view.state.selection.empty;

createMenuBar($("menubar"), [
  {
    label: "File",
    items: [
      { label: "New", shortcut: "Ctrl+N", action: () => run(() => files.newFile()) },
      { label: "New from Template…", shortcut: "Ctrl+Shift+N", action: () => run(() => files.newFromTemplate()) },
      { label: "Open…", shortcut: "Ctrl+O", action: () => run(() => files.open()) },
      "separator",
      { label: "Save", shortcut: "Ctrl+S", action: () => run(() => files.save()) },
      { label: "Save As…", shortcut: "Ctrl+Shift+S", action: () => run(() => files.save(true)) },
      { label: "Export as HTML…", action: () => run(() => files.exportHtml()) },
      { label: "Print…", shortcut: "Ctrl+P", action: () => run(() => files.print()) },
      "separator",
      { label: "Quit", shortcut: "Ctrl+Q", action: () => run(() => quit()) },
    ],
  },
  {
    label: "Edit",
    items: [
      { label: "Undo", shortcut: "Ctrl+Z", action: () => ed.run(undoCommand), enabled: canUndo },
      { label: "Redo", shortcut: "Ctrl+Shift+Z", action: () => ed.run(redoCommand), enabled: canRedo },
      "separator",
      { label: "Cut", shortcut: "Ctrl+X", action: () => run(() => clip.copy(true)), enabled: hasSelection },
      { label: "Copy", shortcut: "Ctrl+C", action: () => run(() => clip.copy()), enabled: hasSelection },
      { label: "Paste", shortcut: "Ctrl+V", action: () => run(() => clip.paste()) },
      { label: "Paste as Plain Text", shortcut: "Ctrl+Shift+V", action: () => run(() => clip.paste(true)) },
      "separator",
      { label: "Copy as Markdown", action: () => run(() => clip.copyAsMarkdown()) },
      { label: "Copy as HTML", action: () => run(() => clip.copyAsHtml()) },
      { label: "Copy as Plain Text", action: () => run(() => clip.copyAsPlainText()) },
      "separator",
      { label: "Select All", shortcut: "Ctrl+A", action: () => clip.selectAll() },
    ],
  },
  {
    label: "Fonts",
    items: FONTS.map((font) => ({
      label: font.name,
      labelFont: font.family ?? undefined,
      action: () => {
        setFont(font.id);
        ed.focus();
      },
      checked: () => currentFont().id === font.id,
    })),
  },
]);

async function quit() {
  if (isTauri) await getCurrentWindow().close(); // goes through the unsaved-changes guard
  else window.close();
}

// --- theme toggle ---
const themeIcons: Record<ThemeMode, string> = {
  system: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10" cy="10" r="6.5"/><path d="M10 3.5a6.5 6.5 0 0 1 0 13z" fill="currentColor"/></svg>',
  light: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10" cy="10" r="3.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4"/></svg>',
  dark: '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M16.5 12.5A7 7 0 0 1 7.5 3.5a7 7 0 1 0 9 9z"/></svg>',
};
const themeNames: Record<ThemeMode, string> = { system: "System", light: "Light", dark: "Dark" };
$("btn-theme").addEventListener("mousedown", (e) => e.preventDefault());
$("btn-theme").addEventListener("click", cycleTheme);
onThemeChange((mode) => {
  $("btn-theme").innerHTML = themeIcons[mode];
  $("btn-theme").title = `Theme: ${themeNames[mode]} (click to change)`;
});

// --- shortcuts that Milkdown doesn't already handle ---
window.addEventListener("keydown", (e) => {
  if (!e.ctrlKey || e.altKey) return;
  // A dialog is asking something: answer it first.
  if (document.querySelector("dialog[open]")) return;
  const key = e.key.toLowerCase();
  const plain: Record<string, () => Promise<unknown>> = {
    n: () => files.newFile(),
    o: () => files.open(),
    s: () => files.save(),
    k: () => panel.editLink(),
    p: () => files.print(),
    q: () => quit(),
  };
  const shifted: Record<string, () => Promise<unknown>> = {
    n: () => files.newFromTemplate(),
    s: () => files.save(true),
    v: () => clip.paste(true),
  };
  const action = (e.shiftKey ? shifted : plain)[key];
  if (action) {
    e.preventDefault();
    run(action);
  }
});

// Ctrl+click on a link: web links open in the browser, links to other
// markdown files open in JMD.
$("editor").addEventListener("click", (e) => {
  const a = (e.target as HTMLElement).closest("a");
  const href = a?.getAttribute("href");
  if (!href || !e.ctrlKey) return;
  e.preventDefault();
  if (isUrl(href)) {
    if (isTauri) run(() => openUrl(href));
    else window.open(href, "_blank");
  } else if (ed.baseDir && /\.(md|markdown|mdown)$/i.test(href.split("#")[0])) {
    run(() => files.open(resolve(ed.baseDir!, decodeURI(href.split("#")[0]))));
  }
});

await files.guardWindowClose();
run(() => files.openInitial());
ed.focus();
