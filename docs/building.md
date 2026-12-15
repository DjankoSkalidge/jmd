# Building JMD

JMD is built with [Tauri 2](https://tauri.app) (Rust) and a TypeScript
frontend using [Milkdown](https://milkdown.dev) (on ProseMirror), Vite,
CodeMirror and KaTeX.

## On Linux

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

## On Windows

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
| `src/fonts.ts`, `src/fonts.css` | the bundled document fonts and the Fonts menu |
| `src/paths.ts` | Linux and Windows path helpers |
| `src-tauri/` | Rust app shell, window config, permissions (`capabilities/default.json`) |
| `tests/` | Vitest tests (run in jsdom) |

To add a template, put a `.md` file in `src/templates/` and add it to
`src/templates/index.ts`.
