# JMD user guide

JMD edits the formatted document directly: there is no separate source view.
What you type is saved as plain markdown (`.md`).

## Opening files

Open a file from the File menu, from your file manager (right-click a `.md`
file → Open With → JMD), or from a terminal:

```sh
jmd notes.md
```

If the file doesn't exist yet, JMD starts with an empty page under that name,
and the first save creates it.

Ctrl+click a link to a `.md` file to open it in JMD. Web links open in your
browser.

JMD asks before discarding unsaved changes. A dot next to the file name in
the top bar means there are unsaved changes.

## Writing

Markdown formats as you type: start a line with `## `, `- ` or `> `, or wrap
words in `**bold**` or `` `code` ``.

The **tool panel** on the left does the same with a click: undo/redo, bold,
italic, strikethrough, inline code, links, headings, quotes, code blocks,
bulleted, numbered and task lists, indent/outdent, images, tables, horizontal
lines and math. The tools that apply at the cursor show as pressed. Table
tools (add and delete rows and columns) appear when the cursor is in a table.

### Code blocks

Code blocks have syntax highlighting for about 140 languages, a language
picker and a copy button. Ctrl+Enter leaves the block.

### Math

Write `$…$` for an inline formula and `$$…$$` for a block. Formulas are
rendered with KaTeX. Click a formula, or move into it with the arrow keys, to
edit its LaTeX with a live preview.

### Punctuation marks

The ‽ tool opens a picker with rare marks (interrobang ‽, irony mark ⸮,
asterism ⁂, manicule ☞, …) and everyday ones that are hard to type
(— – … § † « »). Hover a mark to see what it's for. They're saved as plain
Unicode.

### Images

Images with relative paths are shown from the document's folder.

### Front matter

A YAML front matter block (`---` at the top of a file) is kept and can be
edited.

## Templates

File → New from Template offers *Project idea* and *Agent skill (SKILL.md)*.

## Copy, export and print

- **Edit menu:** Paste as Plain Text, and Copy as Markdown, HTML or Plain Text.
- **Export as HTML** (File menu) writes a standalone page with a clean style
  (light and dark), rendered math (fonts embedded, works offline), task
  checkboxes and tables. The page title comes from the front matter `title:`,
  the first `# heading`, or the file name. Relative image paths are adjusted
  to the export's folder; the images themselves are not copied.
- **Print** (Ctrl+P) prints the same clean page, always in light colours. To
  make a PDF, choose "Print to File" (Linux) or "Microsoft Print to PDF"
  (Windows) in the print dialog.

## Theme and font

JMD follows your system's light or dark theme. The button in the top right
switches between System, Light and Dark.

The Fonts menu picks the font for the document: System (your desktop's
font), Literata (serif), Inter (sans), or the monospace fonts JetBrains Mono,
IBM Plex Mono and VT323 (a retro terminal font). With a monospace font, code
uses it too. The font is a setting of the app, not of the file: the markdown
is unchanged, and HTML export and printing keep their own clean style.

The status bar shows the word and character count.

## Shortcuts

| Keys | Action |
|---|---|
| Ctrl+N / Ctrl+Shift+N | New / New from template |
| Ctrl+O | Open |
| Ctrl+S / Ctrl+Shift+S | Save / Save As |
| Ctrl+P | Print (or save as PDF) |
| Ctrl+Q | Quit |
| Ctrl+Z / Ctrl+Shift+Z | Undo / Redo |
| Ctrl+Shift+V | Paste as plain text |
| Ctrl+B / Ctrl+I / Ctrl+E | Bold / Italic / Inline code |
| Ctrl+Alt+X | Strikethrough |
| Ctrl+K | Insert or edit link |
| Ctrl+Alt+1…6 / Ctrl+Alt+0 | Heading 1–6 / Normal text |
| Ctrl+Shift+B | Quote |
| Ctrl+Alt+C | Code block |
| Ctrl+Alt+8 / Ctrl+Alt+7 | Bulleted / Numbered list |
| Tab / Shift+Tab | Indent / outdent list item |
| `$x$` | Inline math |
| `$$` then Enter | Math block |
| Ctrl+Enter in a code or math block | Leave the block |
| Ctrl+click a link | Open a web link in the browser, or a linked `.md` file in JMD |
