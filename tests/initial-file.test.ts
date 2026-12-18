import { describe, expect, it, vi } from "vitest";

// Pretend to run inside Tauri, so the command-line file is asked for.
vi.hoisted(() => {
  (window as any).__TAURI_INTERNALS__ = {};
});
vi.mock("@tauri-apps/api/core", async (orig) => ({ ...(await orig<object>()), invoke: vi.fn() }));
vi.mock("@tauri-apps/plugin-fs", () => ({ readTextFile: vi.fn(), writeTextFile: vi.fn() }));

const { invoke } = await import("@tauri-apps/api/core");
const { readTextFile, writeTextFile } = await import("@tauri-apps/plugin-fs");
const { Files } = await import("../src/files");
const { setup } = await import("./helpers");

describe("file from the command line", () => {
  it("opens a file that exists", async () => {
    vi.mocked(invoke).mockResolvedValue({ path: "/home/me/notes.md", exists: true });
    vi.mocked(readTextFile).mockResolvedValue("# Notes\n");
    const { ed } = await setup();
    const files = new Files(ed);
    await files.openInitial();
    expect(files.path).toBe("/home/me/notes.md");
    expect(ed.getMarkdown()).toBe("# Notes\n");
  });

  it("starts a new file empty and creates it on the first save", async () => {
    vi.mocked(invoke).mockResolvedValue({ path: "/home/me/ideas.md", exists: false });
    vi.mocked(readTextFile).mockClear();
    vi.mocked(writeTextFile).mockResolvedValue();
    const { ed } = await setup();
    const files = new Files(ed);
    await files.openInitial();
    expect(readTextFile).not.toHaveBeenCalled();
    expect(files.path).toBe("/home/me/ideas.md");
    expect(files.name).toBe("ideas.md");
    expect(ed.baseDir).toBe("/home/me");
    expect(ed.dirty).toBe(false);

    ed.view.dispatch(ed.view.state.tr.insertText("Idea", 1));
    expect(await files.save()).toBe(true);
    expect(writeTextFile).toHaveBeenLastCalledWith("/home/me/ideas.md", "Idea\n");
  });

  it("starts untitled without a file", async () => {
    vi.mocked(invoke).mockResolvedValue(null);
    const { ed } = await setup();
    const files = new Files(ed);
    await files.openInitial();
    expect(files.path).toBeNull();
  });
});
