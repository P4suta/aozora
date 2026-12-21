# Aozora playground

Use the [playground](https://p4suta.github.io/aozora/playground/) to write and preview Aozora Bunko notation.
React 19, Adobe Spectrum 2, and CodeMirror 6 run alongside the WebAssembly parser.
The private `../playground-ui/` package provides the app shell that Aozora Flavored Markdown shares byte for byte.

## Import and export

Open the command palette with Ctrl+Shift+P or Command+Shift+P.
The commands process text locally.

Select complete lines and search for Markdown or reStructuredText to convert simple headings and emphasis.
The importer recognizes [Markdown headings](https://spec.commonmark.org/0.31.2/#atx-headings) with one to three leading hash marks.
It also recognizes [reStructuredText titles](https://docutils.sourceforge.io/docs/ref/rst/restructuredtext.html#sections) underlined with `=`, `-`, `~`, or `^`.
Use `*text*` for italic text and `**text**` for bold text.
Review the selection before saving because the importer only handles simple markup.
Undo restores the selection in one step.

Choose `Save as LaTeX` for LuaLaTeX with [LuaTeX-ja](https://ctan.org/pkg/luatexja).
For [electronic publications](https://www.w3.org/TR/epub-33/), choose `Save as EPUB`.
Choose `Print document or save as PDF` and select a PDF destination if your device offers one.
Rendered exports keep ruby readings and use alternative text for images.
Some layout and annotations change during conversion.

For other formats, choose `Save source for Pandoc`.
Run the following commands in the download directory with `aozora` and [Pandoc](https://pandoc.org/MANUAL.html) installed locally.

```sh
pandoc --list-output-formats
aozora pandoc --to html aozora.txt > book.html
```

## Local development

```sh
./bootstrap
just playground-wasm
cd playground && bun run dev
```

Open `http://localhost:5173/aozora/playground/`.
Vite resolves `aozora-wasm` to `../crates/aozora-wasm/pkg/`.
Run `just playground-wasm` again and reload the page after changing the Rust parser.

Run `just playground-ci` to check types, unit tests, coverage, style, and migration rules.
Run `just playground-e2e` to test the production bundle with WebAssembly in Chromium, Firefox, and WebKit.
Run `just playground-lighthouse` to check desktop and mobile performance and accessibility budgets for `index.html` and `gallery.html`.

## Build

Run `just playground-build` to create `playground/dist/`.
The production build uses `vite.config.ts` to add a strict content security policy in a `<meta>` element.
During development, hot module replacement requires a WebSocket connection that the production policy blocks.
