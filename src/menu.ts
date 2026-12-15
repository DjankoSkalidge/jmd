// A small menu bar with drop-down menus (File, Edit, …), styled with the app.

export type MenuItem =
  | "separator"
  | {
      label: string;
      shortcut?: string;
      action: () => void;
      enabled?: () => boolean;
      /** Makes it a checkable item; shown with a check mark when true. */
      checked?: () => boolean;
      /** CSS font-family for the label, e.g. to show a font in itself. */
      labelFont?: string;
    };

export interface Menu {
  label: string;
  items: MenuItem[];
}

export function createMenuBar(root: HTMLElement, menus: Menu[]) {
  let openIndex = -1;
  const buttons: HTMLButtonElement[] = [];
  const panels: HTMLElement[] = [];

  function close() {
    if (openIndex < 0) return;
    panels[openIndex].hidden = true;
    buttons[openIndex].classList.remove("open");
    buttons[openIndex].setAttribute("aria-expanded", "false");
    openIndex = -1;
  }

  function open(i: number) {
    close();
    openIndex = i;
    buttons[i].classList.add("open");
    buttons[i].setAttribute("aria-expanded", "true");
    const panel = panels[i];
    // Refresh enabled state each time the menu opens.
    panel.querySelectorAll<HTMLButtonElement>(".menu-item").forEach((el) => {
      const item = itemsByEl.get(el)!;
      el.disabled = item.enabled ? !item.enabled() : false;
      if (item.checked) el.setAttribute("aria-checked", String(item.checked()));
    });
    panel.hidden = false;
  }

  const itemsByEl = new Map<HTMLButtonElement, Exclude<MenuItem, "separator">>();

  menus.forEach((menu, i) => {
    const wrap = document.createElement("div");
    wrap.className = "menu";
    const btn = document.createElement("button");
    btn.className = "menu-button";
    btn.textContent = menu.label;
    btn.setAttribute("aria-haspopup", "menu");
    btn.setAttribute("aria-expanded", "false");
    const panel = document.createElement("div");
    panel.className = "menu-panel";
    panel.setAttribute("role", "menu");
    panel.hidden = true;

    for (const item of menu.items) {
      if (item === "separator") {
        const hr = document.createElement("div");
        hr.className = "menu-separator";
        panel.append(hr);
        continue;
      }
      const el = document.createElement("button");
      el.className = "menu-item";
      el.setAttribute("role", "menuitem");
      el.innerHTML = `<span></span><kbd></kbd>`;
      el.firstElementChild!.textContent = item.label;
      el.lastElementChild!.textContent = item.shortcut ?? "";
      if (item.checked) el.setAttribute("role", "menuitemradio");
      if (item.labelFont) (el.firstElementChild as HTMLElement).style.fontFamily = item.labelFont;
      el.addEventListener("click", () => {
        close();
        item.action();
      });
      el.addEventListener("mouseenter", () => el.focus({ preventScroll: true }));
      itemsByEl.set(el, item);
      panel.append(el);
    }

    btn.addEventListener("click", () => (openIndex === i ? close() : open(i)));
    // Moving across the bar while a menu is open switches menus, like a native menu bar.
    btn.addEventListener("mouseenter", () => openIndex >= 0 && openIndex !== i && open(i));

    wrap.append(btn, panel);
    root.append(wrap);
    buttons.push(btn);
    panels.push(panel);
  });

  // Keep the editor's focus and selection while using the menus, so that
  // Copy/Cut act on what was selected.
  root.addEventListener("mousedown", (e) => e.preventDefault());

  document.addEventListener("mousedown", (e) => {
    if (!root.contains(e.target as Node)) close();
  });

  document.addEventListener("keydown", (e) => {
    if (openIndex < 0) return;
    const items = [...panels[openIndex].querySelectorAll<HTMLButtonElement>(".menu-item:not(:disabled)")];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown") items[(at + 1) % items.length]?.focus();
    else if (e.key === "ArrowUp") items[(at - 1 + items.length) % items.length]?.focus();
    else if (e.key === "ArrowRight") open((openIndex + 1) % menus.length);
    else if (e.key === "ArrowLeft") open((openIndex - 1 + menus.length) % menus.length);
    else if (e.key === "Enter" && at >= 0) items[at].click();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  return { close };
}
