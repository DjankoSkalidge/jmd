import { describe, expect, it } from "vitest";
import { Files, documentTitle } from "../src/files";
import { katexCss } from "../src/katex-embed";
import { setup } from "./helpers";

const DOC = `---
title: Notes
---

# Trip & plan

- [x] book train
- [ ] pack

\`\`\`js
let a = 1;
\`\`\`

| a | b |
|---|---|
| 1 | 2 |

![map](img/the%20map.png) ![web](https://example.com/x.png)
`;

describe("HTML export", () => {
  it("writes a standalone page", async () => {
    const { ed } = await setup();
    ed.load(DOC, "/home/me/notes");
    const html = await new Files(ed).htmlFor("/home/me/site/trip.html");
    expect(html).toMatch(/^<!DOCTYPE html>/);
    expect(html).toContain("<title>Notes</title>"); // front matter title wins
    expect(html).not.toContain("title: Notes"); // front matter left out
    expect(html).toContain('<input type="checkbox" disabled="" checked="">');
    expect(html).toContain('<code class="language-js">');
    expect(html).toContain("<thead><tr><th>");
    expect(html).not.toContain("data-");
    expect(html).not.toContain("<p></p>");
    // Relative images point from the export's folder; URLs stay as they are.
    expect(html).toContain('src="../notes/img/the%20map.png"');
    expect(html).toContain('src="https://example.com/x.png"');
    // No math, no KaTeX CSS.
    expect(html).not.toContain("@font-face");
  });

  it("embeds KaTeX CSS and fonts only when there is math", async () => {
    const { ed } = await setup();
    ed.load("Area: $\\pi r^2$\n", null);
    const html = await new Files(ed).htmlFor("/tmp/a.html");
    expect(html).toContain('class="katex"');
    expect(html).toContain("@font-face");
    expect(html).toContain("<title>a</title>");
  });

  it("replaces every KaTeX font with an embedded woff2", () => {
    expect(katexCss).not.toMatch(/url\(fonts\//);
    expect(katexCss.match(/url\(data:font\/woff2;base64,/g)?.length).toBe(20);
  });

  it("titles the page: front matter, then first # heading, then the export file name", async () => {
    const { ed } = await setup();
    ed.load("## Sub\n\n# Main & more\n", null);
    expect(documentTitle(ed.view.state.doc)).toBe("Main & more");
    ed.load('---\nauthor: me\ntitle: "Quoted"\n---\n\n# Heading\n', null);
    expect(documentTitle(ed.view.state.doc)).toBe("Quoted");
    ed.load("## Only a subheading\n", null);
    expect(documentTitle(ed.view.state.doc)).toBeNull();
    expect(await new Files(ed).htmlFor("/home/me/My notes.html")).toContain("<title>My notes</title>");
  });
});
