// Code blocks with syntax highlighting: Milkdown's code-block component,
// which puts a CodeMirror editor in each block. Languages load on demand.
import { codeBlockComponent, codeBlockConfig } from "@milkdown/kit/component/code-block";
import type { Ctx } from "@milkdown/kit/ctx";
import { $prose } from "@milkdown/kit/utils";
import { Plugin, type Transaction } from "@milkdown/kit/prose/state";
import { languages } from "@codemirror/language-data";
import { bracketMatching, indentOnInput, syntaxHighlighting } from "@codemirror/language";
import { defaultKeymap, indentWithTab } from "@codemirror/commands";
import { keymap } from "@codemirror/view";
import { classHighlighter } from "@lezer/highlight";

const icon = (body: string) =>
  `<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export function configureCodeBlocks(ctx: Ctx) {
  ctx.update(codeBlockConfig.key, (defaults) => ({
    ...defaults,
    languages,
    extensions: [
      keymap.of([indentWithTab, ...defaultKeymap]),
      // Emits tok-* classes; the colours live in styles.css so they follow the theme.
      syntaxHighlighting(classHighlighter),
      bracketMatching(),
      indentOnInput(),
    ],
    expandIcon: icon('<path d="m6 8 4 4 4-4"/>'),
    searchIcon: icon('<circle cx="9" cy="9" r="5"/><path d="m13 13 4 4"/>'),
    clearSearchIcon: icon('<path d="m6 6 8 8M14 6l-8 8"/>'),
    searchPlaceholder: "Search language",
    noResultText: "No match",
    copyIcon: icon('<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M13 4H5a1 1 0 0 0-1 1v8"/>'),
    copyText: "Copy",
    renderLanguage: (language: string) => language || "Plain text",
  }));
}

/**
 * The fence name to write for a language: the language picker sets display
 * names ("JavaScript", "C++"); files usually say "javascript", "cpp".
 */
export function fenceName(language: string): string {
  const desc = languages.find((l) => l.name === language);
  if (!desc) return language;
  const plain = /^[a-z0-9_-]+$/;
  const lower = desc.name.toLowerCase();
  return plain.test(lower) ? lower : (desc.alias.find((a) => plain.test(a)) ?? lower);
}

const normalizeLanguages = $prose(
  () =>
    new Plugin({
      appendTransaction: (trs, _old, state) => {
        if (!trs.some((tr) => tr.docChanged)) return null;
        let tr: Transaction | null = null;
        state.doc.descendants((node, pos) => {
          if (node.type.name !== "code_block") return !node.isTextblock;
          const name = node.attrs.language as string;
          const fixed = name ? fenceName(name) : name;
          if (fixed !== name) tr = (tr ?? state.tr).setNodeAttribute(pos, "language", fixed);
          return false;
        });
        return tr;
      },
    }),
);

export const codeBlocks = [codeBlockComponent, normalizeLanguages].flat();
