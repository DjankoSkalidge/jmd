# JMD

A lightweight markdown editor for Linux and Windows. You edit the formatted
document directly, Typora-style: there is no separate source view. Formatting
tools sit in an MS Paint-style panel on the side. Files are saved as plain
`.md`.

## Features

- **Live editing:** type `## `, `- `, `> `, `**bold**`, `` `code` `` … and it
  formats as you type.
- **Tool panel:** undo/redo, bold, italic, strikethrough, inline code, links,
  headings, quotes, code blocks, bulleted/numbered/task lists, indent/outdent,
  images, tables, horizontal lines and math. The tools that apply at the cursor
  show as pressed. Table tools (add/delete rows and columns) appear when the
  cursor is in a table.
- **Math:** `$…$` inline and `$$…$$` block formulas, rendered with KaTeX. Click
  a formula (or arrow into it) to edit its LaTeX with a live preview.
- **Punctuation marks:** the ‽ tool opens a picker with rare marks
  (interrobang ‽, irony mark ⸮, asterism ⁂, manicule ☞, …) and everyday ones
  that are hard to type (— – … § † « »). Hover a mark to see what it's for.
  They're saved as plain Unicode.
- **Code blocks** with syntax highlighting for ~140 languages, a language picker
  and a copy button.
- **Templates:** File → New from Template: *Project idea* and *Agent skill
  (SKILL.md)*.
- **YAML front matter** (`---` block at the top of a file) is kept and editable.
- **File and Edit menus**, including Paste as Plain Text and Copy as
  Markdown / HTML / Plain Text.
- **Export as HTML:** File → Export as HTML… writes a standalone page with a
  clean style (light and dark), rendered math (fonts embedded, works offline),
  task checkboxes and tables. The page title comes from the front matter
  `title:`, the first `# heading`, or the file name. Relative image paths are adjusted to the
  export's folder; the images themselves are not copied.
- **Print and PDF:** File → Print… (Ctrl+P) prints the same clean page as the
  HTML export, always in light colours. To make a PDF, choose "Print to File"
  (Linux) or "Microsoft Print to PDF" (Windows) in the print dialog.
- **Light and dark theme:** follows the system, or pick one in the top bar.
- Images with relative paths are shown from the document's folder.
- Asks before discarding unsaved changes. Word and character count.

## Install

Download the package for your system from the
[Releases page](https://github.com/DjankoSkalidge/jmd/releases).
If there is no release for the version you want, [build it yourself](#build-from-source).

### Linux

| Distribution | File | Install |
|---|---|---|
| Debian, Ubuntu, Mint, Pop!_OS | `JMD_<version>_amd64.deb` | `sudo apt install ./JMD_*_amd64.deb` |
| Fedora, RHEL | `JMD-<version>-1.x86_64.rpm` | `sudo dnf install ./JMD-*.x86_64.rpm` |
| openSUSE | `JMD-<version>-1.x86_64.rpm` | `sudo zypper install ./JMD-*.x86_64.rpm` |
| Arch, Manjaro | `JMD-<version>-1-x86_64.pkg.tar.zst` | `sudo pacman -U ./JMD-*.pkg.tar.zst` |
| Any distribution | `JMD_<version>_amd64.AppImage` | see below |

The `.deb`, `.rpm` and Arch packages add JMD to your app menu and to the
"Open with" list for `.md` files. They use your system's WebKitGTK, which
the package manager installs if needed.

**AppImage:** no installation needed. Make it executable and run it:

```sh
chmod +x JMD_*_amd64.AppImage
./JMD_*_amd64.AppImage
```

AppImages need FUSE 2. If it doesn't start, install it
(`sudo apt install libfuse2t64` on Ubuntu 24.04+, `sudo apt install libfuse2`
on older Ubuntu/Debian), or run it with `--appimage-extract-and-run`.

**Uninstall:** `sudo apt remove jmd`, `sudo dnf remove jmd`,
`sudo zypper remove jmd` or `sudo pacman -R jmd`. For the AppImage, delete
the file.

### Windows

Requires Windows 10 or 11 (64-bit).

1. Download `JMD_<version>_x64-setup.exe`.
2. Run it. It installs for your user account, so no administrator rights are
   needed, and adds JMD to the Start menu.
3. The installer isn't code-signed yet, so Windows SmartScreen may show
   **"Windows protected your PC"**. Click **More info → Run anyway**.

JMD uses Microsoft Edge WebView2, which comes with Windows 11 and up-to-date
Windows 10. If it's missing, the installer downloads it (this needs an
internet connection).

**Uninstall:** Settings → Apps → Installed apps → JMD → Uninstall.

## Usage

Open a file from the File menu, from your file manager (right-click a `.md`
file → Open With → JMD), or from a terminal:

```sh
jmd notes.md
```

### Shortcuts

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

## Build from source

JMD is built with [Tauri 2](https://tauri.app) (Rust) and a TypeScript
frontend using [Milkdown](https://milkdown.dev) (on ProseMirror), Vite,
CodeMirror and KaTeX.

### On Linux

Install Node.js (20 or newer), Rust ([rustup](https://rustup.rs)) and the
Tauri system libraries. On Debian/Ubuntu:

```sh
sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
```

For other distributions, see
[Tauri's prerequisites](https://tauri.app/start/prerequisites/#linux). Then:

```sh
git clone https://github.com/DjankoSkalidge/jmd.git
cd jmd
make dev     # run the app with hot reload
make deb     # or: make rpm / make appimage / make linux
```

Run `make` to list all targets. Finished packages are copied to `packages/`.

| Command | Output |
|---|---|
| `make deb` | `.deb` for Debian/Ubuntu/Mint (~5 MB) |
| `make rpm` | `.rpm` for Fedora/openSUSE |
| `make pacman` | package for Arch/Manjaro |
| `make appimage` | AppImage for any distribution (~80 MB; bundles WebKitGTK) |
| `make linux` | `.deb`, `.rpm` and AppImage in one go |
| `make exe` | Windows installer (`.exe`), cross-compiled from Linux |
| `make all` | all of the above |
| `make test` / `make check` | tests / typecheck + tests + Rust check |
| `make icons ICON=logo.png` | every app icon size from one square image |

**Windows installer from Linux:** run `make setup-windows` once. It installs
NSIS, LLVM/lld, the `x86_64-pc-windows-msvc` Rust target and `cargo-xwin`.
After that, `make exe` works. On the first build, cargo-xwin downloads
Microsoft's Windows SDK and C runtime, which means accepting Microsoft's
license for them.

### On Windows

1. Install [Node.js](https://nodejs.org) (20 or newer).
2. Install [Rust](https://rustup.rs) with the default MSVC toolchain.
3. Install [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
   with the **Desktop development with C++** workload.
4. WebView2 is already present on Windows 10 (up to date) and 11.

Then, in a terminal:

```powershell
git clone https://github.com/DjankoSkalidge/jmd.git
cd jmd
npm install
npm run tauri dev      # run the app with hot reload
npm run tauri build    # build the .exe and .msi installers
```

The installers end up in `src-tauri\target\release\bundle\nsis\` and
`src-tauri\target\release\bundle\msi\`.

## Project layout

| Path | What |
|---|---|
| `src/main.ts` | wiring: menus, top bar, status bar, shortcuts, links |
| `src/editor.ts` | Milkdown setup, image paths, unsaved-change tracking |
| `src/panel.ts`, `src/icons.ts` | the tool panel |
| `src/files.ts` | new/open/save, unsaved-changes prompt, command-line file |
| `src/menu.ts`, `src/clipboard.ts` | File/Edit menus and clipboard actions |
| `src/export.ts`, `src/katex-embed.ts` | HTML for Copy as HTML, Export as HTML and Print |
| `src/print.ts` | File → Print: prints the clean page instead of the editor |
| `src/math.ts` | math nodes, KaTeX rendering, typing shortcuts |
| `src/punctuation.ts` | punctuation marks and their picker |
| `src/code-blocks.ts` | CodeMirror code blocks and language names |
| `src/frontmatter.ts` | YAML front matter block |
| `src/templates/`, `src/template-picker.ts` | built-in templates and the picker |
| `src/theme.ts` | light/dark/system theme |
| `src/paths.ts` | Linux and Windows path helpers |
| `src-tauri/` | Rust app shell, window config, permissions (`capabilities/default.json`) |
| `tests/` | Vitest tests (run in jsdom) |

To add a template, put a `.md` file in `src/templates/` and add it to
`src/templates/index.ts`.

## License

[MIT](LICENSE)
