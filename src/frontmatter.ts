// YAML front matter (`---` … `---` at the top of a file), as used by
// SKILL.md, static site generators, etc. Shown as an editable grey block.
import remarkFrontmatter from "remark-frontmatter";
import { $nodeSchema, $remark } from "@milkdown/kit/utils";

export const FRONTMATTER = "frontmatter";

const remarkFrontmatterPlugin = $remark("remarkFrontmatter", () => remarkFrontmatter, ["yaml"]);

export const frontmatterSchema = $nodeSchema(FRONTMATTER, () => ({
  group: "block",
  content: "text*",
  marks: "",
  code: true,
  defining: true,
  isolating: true,
  parseDOM: [{ tag: `pre[data-type="${FRONTMATTER}"]`, preserveWhitespace: "full" }],
  toDOM: () => ["pre", { "data-type": FRONTMATTER, class: "frontmatter", spellcheck: "false" }, 0],
  parseMarkdown: {
    match: ({ type }) => type === "yaml",
    runner: (state, node, type) => {
      state.openNode(type);
      if (node.value) state.addText(node.value as string);
      state.closeNode();
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === FRONTMATTER,
    runner: (state, node) => {
      state.addNode("yaml", undefined, node.textContent);
    },
  },
}));

export const frontmatter = [remarkFrontmatterPlugin, frontmatterSchema].flat();
