// The document font, picked in the Fonts menu and remembered between runs.
// The fonts are bundled (SIL Open Font License), so they look the same everywhere;
// a font file is only loaded when its font is in use.
import "@fontsource-variable/literata/wght.css";
import "@fontsource-variable/literata/wght-italic.css";
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/inter/wght-italic.css";
import "@fontsource-variable/jetbrains-mono/wght.css";
import "@fontsource-variable/jetbrains-mono/wght-italic.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/400-italic.css";
import "@fontsource/ibm-plex-mono/700.css";
import "@fontsource/ibm-plex-mono/700-italic.css";
import "./fonts.css"; // VT323, enlarged

export interface DocFont {
  id: string;
  name: string;
  /** CSS font-family; null means the system's interface font. */
  family: string | null;
  /** Monospace fonts are used for code too. */
  mono?: boolean;
}

export const FONTS: DocFont[] = [
  { id: "system", name: "System", family: null },
  { id: "literata", name: "Literata", family: '"Literata Variable", Georgia, serif' },
  { id: "inter", name: "Inter", family: '"Inter Variable", system-ui, sans-serif' },
  { id: "jetbrains-mono", name: "JetBrains Mono", family: '"JetBrains Mono Variable", monospace', mono: true },
  { id: "ibm-plex-mono", name: "IBM Plex Mono", family: '"IBM Plex Mono", monospace', mono: true },
  { id: "vt323", name: "VT323", family: '"VT323 Scaled", monospace', mono: true },
];

const KEY = "jmd.font";
let current = FONTS.find((f) => f.id === localStorage.getItem(KEY)) ?? FONTS[0];

export const currentFont = () => current;

export function setFont(id: string) {
  current = FONTS.find((f) => f.id === id) ?? FONTS[0];
  localStorage.setItem(KEY, current.id);
  apply();
}

function apply() {
  const style = document.documentElement.style;
  const set = (name: string, value: string | null) => (value ? style.setProperty(name, value) : style.removeProperty(name));
  set("--doc-font", current.family);
  set("--code-font", current.mono ? current.family : null);
}

apply();
