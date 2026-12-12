import { describe, expect, it } from "vitest";
import { templates } from "../src/templates";
import { Files } from "../src/files";
import { setup } from "./helpers";

describe("templates", () => {
  for (const t of templates) {
    it(`"${t.name}" saves back unchanged`, async () => {
      const { ed } = await setup();
      ed.load(t.content, null);
      expect(ed.getMarkdown()).toBe(t.content);
    });
  }

  it("the skill template has front matter with name and description", async () => {
    const { ed } = await setup();
    ed.load(templates.find((t) => t.id === "skill")!.content, null);
    const fm = document.querySelector("#editor pre.frontmatter")!.textContent!;
    expect(fm).toMatch(/^name: [a-z0-9-]+$/m);
    expect(fm).toMatch(/^description: .+$/m);
  });

  it("New from Template loads the picked template as a new, unsaved file", async () => {
    const { ed } = await setup();
    ed.load("old text\n", "/home/me");
    const files = new Files(ed);
    files.path = "/home/me/old.md";
    const pending = files.newFromTemplate();
    await Promise.resolve();
    const items = document.querySelectorAll<HTMLButtonElement>("dialog .template-item");
    expect([...items].map((i) => i.dataset.id)).toEqual(templates.map((t) => t.id));
    items[0].click();
    await pending;
    expect(files.path).toBeNull();
    expect(files.name).toBe("Untitled");
    expect(ed.getMarkdown()).toBe(templates[0].content);
    expect(document.querySelector("dialog")).toBeNull();
  });

  it("cancelling the picker keeps the current document", async () => {
    const { ed } = await setup();
    ed.load("keep me\n", null);
    const files = new Files(ed);
    const pending = files.newFromTemplate();
    await Promise.resolve();
    document.querySelector<HTMLButtonElement>("dialog .cancel")!.click();
    await pending;
    expect(ed.getMarkdown()).toBe("keep me\n");
  });
});
