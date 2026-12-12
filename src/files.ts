// Opening, saving and the "unsaved changes" guard.
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { message, open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { isTauri, type DocEditor } from "./editor";
import { basename, dirname, relative } from "./paths";
import { pickTemplate } from "./template-picker";
import { templates } from "./templates";

const MD_FILTER = [{ name: "Markdown", extensions: ["md", "markdown", "mdown", "txt"] }];
const IMAGE_FILTER = [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "avif"] }];

export class Files {
  path: string | null = null;
  /** File name to suggest on the first save (set by templates). */
  private suggestedName: string | null = null;

  constructor(private readonly ed: DocEditor) {}

  get name(): string {
    return this.path ? basename(this.path) : "Untitled";
  }

  /** Ask what to do with unsaved changes. Resolves true if it's OK to continue. */
  async confirmDiscard(): Promise<boolean> {
    if (!this.ed.dirty) return true;
    const question = `Save changes to “${this.name}” before closing it?`;
    if (!isTauri) return window.confirm(`${question}\n\nOK discards the changes.`);
    const answer = await message(question, {
      title: "Unsaved changes",
      kind: "warning",
      buttons: { yes: "Save", no: "Don't Save", cancel: "Cancel" },
    });
    if (answer === "Save" || answer === "Yes") return this.save();
    if (answer === "Don't Save" || answer === "No") return true;
    return false;
  }

  async newFile() {
    if (!(await this.confirmDiscard())) return;
    this.path = null;
    this.suggestedName = null;
    this.ed.load("", null);
  }

  async newFromTemplate() {
    const template = await pickTemplate(templates);
    if (!template || !(await this.confirmDiscard())) return this.ed.focus();
    this.path = null;
    this.suggestedName = template.fileName;
    this.ed.load(template.content, null);
  }

  async open(path?: string) {
    if (!(await this.confirmDiscard())) return;
    if (!path) {
      const picked = await open({ multiple: false, directory: false, filters: MD_FILTER });
      if (typeof picked !== "string") return;
      path = picked;
    }
    const text = await readTextFile(path);
    this.path = path;
    this.suggestedName = null;
    this.ed.load(text, dirname(path));
  }

  /** Resolves true when the document was written. */
  async save(saveAs = false): Promise<boolean> {
    let path = this.path;
    if (!path || saveAs) {
      path = await save({ filters: MD_FILTER, defaultPath: this.path ?? this.suggestedName ?? "Untitled.md" });
      if (!path) return false;
      if (!/\.[a-z0-9]+$/i.test(basename(path))) path += ".md";
    }
    await writeTextFile(path, this.ed.getMarkdown());
    this.path = path;
    this.ed.baseDir = dirname(path);
    this.ed.markSaved();
    return true;
  }

  /** Pick an image file; returns a path relative to the document when possible. */
  async pickImage(): Promise<string | null> {
    const picked = await open({ multiple: false, directory: false, filters: IMAGE_FILTER });
    if (typeof picked !== "string") return null;
    const rel = this.path ? relative(dirname(this.path), picked) : picked;
    return encodeURI(rel);
  }

  /** Open the file given on the command line (e.g. `jmd notes.md`), if any. */
  async openInitial() {
    if (!isTauri) return;
    const path = await invoke<string | null>("initial_file");
    if (path) await this.open(path);
  }

  /** Ask before the window closes with unsaved changes. */
  async guardWindowClose() {
    if (!isTauri) {
      window.addEventListener("beforeunload", (e) => {
        if (this.ed.dirty) e.preventDefault();
      });
      return;
    }
    await getCurrentWindow().onCloseRequested(async (event) => {
      if (!(await this.confirmDiscard())) event.preventDefault();
    });
  }
}
