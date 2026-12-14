import { describe, expect, it, vi } from "vitest";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { Files } from "../src/files";
import { setup } from "./helpers";

vi.mock("@tauri-apps/plugin-fs", () => ({ readTextFile: vi.fn(), writeTextFile: vi.fn() }));

describe("saving", () => {
  it("marks the document clean once written", async () => {
    vi.mocked(writeTextFile).mockResolvedValue();
    const { ed } = await setup();
    const files = new Files(ed);
    files.path = "/home/me/notes.md";
    ed.load("hello\n", "/home/me");
    ed.view.dispatch(ed.view.state.tr.insertText("A", 1));
    expect(await files.save()).toBe(true);
    expect(writeTextFile).toHaveBeenLastCalledWith("/home/me/notes.md", "Ahello\n");
    expect(ed.dirty).toBe(false);
  });

  it("keeps edits made while the file is being written unsaved", async () => {
    let finishWrite!: () => void;
    vi.mocked(writeTextFile).mockImplementation(() => new Promise<void>((done) => (finishWrite = done)));
    const { ed } = await setup();
    const files = new Files(ed);
    files.path = "/home/me/notes.md";
    ed.load("hello\n", "/home/me");
    ed.view.dispatch(ed.view.state.tr.insertText("A", 1));

    const saving = files.save();
    ed.view.dispatch(ed.view.state.tr.insertText("B", 1)); // typed during the write
    finishWrite();
    await saving;

    expect(writeTextFile).toHaveBeenLastCalledWith("/home/me/notes.md", "Ahello\n");
    expect(ed.getMarkdown()).toBe("BAhello\n");
    expect(ed.dirty).toBe(true);
  });
});

describe("unsaved changes", () => {
  async function dirtyFiles() {
    vi.mocked(writeTextFile).mockResolvedValue();
    const { ed } = await setup();
    const files = new Files(ed);
    files.path = "/home/me/notes.md";
    ed.load("hello\n", "/home/me");
    ed.view.dispatch(ed.view.state.tr.insertText("A", 1));
    return { ed, files };
  }
  const button = (label: string) =>
    [...document.querySelectorAll<HTMLButtonElement>("dialog.choice-dialog button")].find((b) => b.textContent === label)!;

  it("asks in an in-app dialog, and Save writes the file", async () => {
    const { ed, files } = await dirtyFiles();
    const answer = files.confirmDiscard();
    expect(document.querySelector("dialog.choice-dialog h3")!.textContent).toBe("Save changes to “notes.md”?");
    button("Save").click();
    expect(await answer).toBe(true);
    expect(writeTextFile).toHaveBeenLastCalledWith("/home/me/notes.md", "Ahello\n");
    expect(ed.dirty).toBe(false);
    expect(document.querySelector("dialog")).toBeNull();
  });

  it("Don't Save continues and Cancel stops", async () => {
    const { files } = await dirtyFiles();
    let answer = files.confirmDiscard();
    button("Don't Save").click();
    expect(await answer).toBe(true);
    answer = files.confirmDiscard();
    button("Cancel").click();
    expect(await answer).toBe(false);
  });

  it("Escape counts as Cancel", async () => {
    const { files } = await dirtyFiles();
    const answer = files.confirmDiscard();
    document.querySelector("dialog")!.close();
    expect(await answer).toBe(false);
  });

  it("shows one dialog for repeated close requests", async () => {
    const { files } = await dirtyFiles();
    const first = files.confirmDiscard();
    const second = files.confirmDiscard();
    expect(document.querySelectorAll("dialog").length).toBe(1);
    button("Don't Save").click();
    expect(await first).toBe(true);
    expect(await second).toBe(true);
  });

  it("keeps Tab cycling through the buttons", async () => {
    const { files } = await dirtyFiles();
    const answer = files.confirmDiscard();
    const dialog = document.querySelector("dialog")!;
    const tab = (shiftKey = false) =>
      dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(button("Save"));
    tab();
    expect(document.activeElement).toBe(button("Don't Save"));
    tab(true);
    expect(document.activeElement).toBe(button("Save"));
    button("Cancel").click();
    expect(await answer).toBe(false);
  });

  it("doesn't ask when there is nothing to save", async () => {
    const { ed } = await setup();
    ed.load("hello\n", null);
    expect(await new Files(ed).confirmDiscard()).toBe(true);
    expect(document.querySelector("dialog")).toBeNull();
  });
});
