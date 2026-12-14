// Special punctuation marks (‽, ⸮, ⁂, …) and the popover that inserts them.
// Marks are saved as plain Unicode, so the markdown stays portable.

export interface Mark {
  char: string;
  name: string;
  /** One line on what the mark is for. */
  note: string;
}

export const markSections: Array<{ title: string; marks: Mark[] }> = [
  {
    title: "Rare",
    marks: [
      { char: "‽", name: "Interrobang", note: "a question and an exclamation in one mark (?!)" },
      { char: "⸘", name: "Inverted interrobang", note: "opens an interrobang sentence, Spanish style" },
      { char: "⸮", name: "Irony mark", note: "marks a sentence as ironic or rhetorical (percontation point)" },
      { char: "⁂", name: "Asterism", note: "separates sections, or marks a minor break" },
      { char: "☞", name: "Manicule", note: "a pointing hand that draws attention to a passage" },
      { char: "※", name: "Reference mark", note: "points to a note, used in East Asian texts" },
      { char: "❦", name: "Hedera", note: "an ivy leaf used as a decorative paragraph break" },
      { char: "⸎", name: "Editorial coronis", note: "marks the end of a section or text" },
      { char: "⁋", name: "Reversed pilcrow", note: "a paragraph mark, sometimes used in place of ¶" },
    ],
  },
  {
    title: "Everyday",
    marks: [
      { char: "—", name: "Em dash", note: "a break in a sentence — like this" },
      { char: "–", name: "En dash", note: "ranges such as 1990–2000" },
      { char: "…", name: "Ellipsis", note: "something left out, or a trailing thought" },
      { char: "§", name: "Section sign", note: "refers to a numbered section (§ 4)" },
      { char: "¶", name: "Pilcrow", note: "refers to a paragraph" },
      { char: "†", name: "Dagger", note: "a second footnote marker after *" },
      { char: "‡", name: "Double dagger", note: "a third footnote marker" },
      { char: "«", name: "Left guillemet", note: "opening quote in French and other languages" },
      { char: "»", name: "Right guillemet", note: "closing quote in French and other languages" },
      { char: "·", name: "Interpunct", note: "a middle dot that separates words or items" },
      { char: "′", name: "Prime", note: "feet, minutes of arc (5′)" },
      { char: "″", name: "Double prime", note: "inches, seconds of arc (11″)" },
    ],
  },
];

export const markLabel = (m: Mark) => `${m.name} (${m.char}): ${m.note}`;

/**
 * Open the picker next to `anchor`. `onPick` gets the chosen mark;
 * `onClose` runs however the picker closes (pick, Escape, click outside).
 */
export function openPunctuationPicker(anchor: HTMLElement, onPick: (char: string) => void, onClose: () => void) {
  const pop = document.createElement("div");
  pop.className = "punct-popover";
  pop.setAttribute("role", "dialog");
  pop.setAttribute("aria-label", "Punctuation marks");

  const cells: HTMLButtonElement[] = [];
  for (const section of markSections) {
    const title = document.createElement("h3");
    title.textContent = section.title;
    const grid = document.createElement("div");
    grid.className = "punct-grid";
    for (const mark of section.marks) {
      const btn = document.createElement("button");
      btn.className = "punct-cell";
      btn.textContent = mark.char;
      btn.title = markLabel(mark);
      btn.setAttribute("aria-label", markLabel(mark));
      // Keep the editor's selection.
      btn.addEventListener("mousedown", (e) => e.preventDefault());
      btn.addEventListener("click", () => {
        close();
        onPick(mark.char);
      });
      grid.append(btn);
      cells.push(btn);
    }
    pop.append(title, grid);
  }

  const columns = 6;
  pop.addEventListener("keydown", (e) => {
    const i = cells.indexOf(document.activeElement as HTMLButtonElement);
    const step: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns };
    if (e.key in step) {
      e.preventDefault();
      const next = Math.min(cells.length - 1, Math.max(0, i < 0 ? 0 : i + step[e.key]));
      cells[next].focus();
    }
  });

  const onOutside = (e: MouseEvent) => {
    if (!pop.contains(e.target as Node) && !anchor.contains(e.target as Node)) close();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") close();
  };

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    pop.remove();
    document.removeEventListener("mousedown", onOutside, true);
    document.removeEventListener("keydown", onKey, true);
    onClose();
  }

  document.body.append(pop);
  const r = anchor.getBoundingClientRect();
  pop.style.left = `${r.right + 6}px`;
  pop.style.top = `${Math.max(4, Math.min(r.top, window.innerHeight - pop.offsetHeight - 4))}px`;
  document.addEventListener("mousedown", onOutside, true);
  document.addEventListener("keydown", onKey, true);

  return { close, element: pop };
}
