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
