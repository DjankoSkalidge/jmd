// A small in-app modal form, used for inserting links and images.

export interface Field {
  name: string;
  label: string;
  value?: string;
  placeholder?: string;
  /** Adds a "Browse…" button that fills the field from a returned value. */
  browse?: () => Promise<string | null>;
}

export function formDialog(
  title: string,
  fields: Field[],
  submitLabel = "OK",
): Promise<Record<string, string> | null> {
  const dialog = document.createElement("dialog");
  dialog.className = "form-dialog";
  const form = document.createElement("form");
  form.method = "dialog";

  const h = document.createElement("h3");
  h.textContent = title;
  form.append(h);

  const inputs: Record<string, HTMLInputElement> = {};
  for (const f of fields) {
    const label = document.createElement("label");
    label.textContent = f.label;
    const row = document.createElement("div");
    row.className = "form-row";
    const input = document.createElement("input");
    input.name = f.name;
    input.value = f.value ?? "";
    input.placeholder = f.placeholder ?? "";
    input.spellcheck = false;
    inputs[f.name] = input;
    row.append(input);
    if (f.browse) {
      const browse = f.browse;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "Browse…";
      btn.addEventListener("click", async () => {
        const v = await browse();
        if (v != null) input.value = v;
      });
      row.append(btn);
    }
    label.append(row);
    form.append(label);
  }

  const actions = document.createElement("div");
  actions.className = "form-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "Cancel";
  const ok = document.createElement("button");
  ok.type = "submit";
  ok.className = "primary";
  ok.textContent = submitLabel;
  actions.append(cancel, ok);
  form.append(actions);
  dialog.append(form);
  document.body.append(dialog);

  return new Promise((done) => {
    let result: Record<string, string> | null = null;
    form.addEventListener("submit", () => {
      result = Object.fromEntries(Object.entries(inputs).map(([k, i]) => [k, i.value.trim()]));
    });
    cancel.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      dialog.remove();
      done(result);
    });
    dialog.showModal();
    const first = Object.values(inputs).find((i) => !i.value) ?? Object.values(inputs)[0];
    first?.focus();
    first?.select();
  });
}

export interface Choice<T extends string> {
  value: T;
  label: string;
  primary?: boolean;
  /** Sits apart on the left, for the choice that loses work. */
  aside?: boolean;
}

/**
 * An in-app question with a row of buttons. Resolves with the picked value,
 * or null when dismissed (Escape).
 */
export function choiceDialog<T extends string>(title: string, text: string, choices: Choice<T>[]): Promise<T | null> {
  const dialog = document.createElement("dialog");
  dialog.className = "form-dialog choice-dialog";
  dialog.setAttribute("role", "alertdialog");
  const h = document.createElement("h3");
  h.textContent = title;
  const p = document.createElement("p");
  p.textContent = text;
  const actions = document.createElement("div");
  actions.className = "form-actions";
  dialog.append(h, p, actions);

  return new Promise((done) => {
    // Answer as soon as a button or Escape is pressed: some engines send
    // "close" a moment later, and a shortcut in between would see a stale question.
    const answer = (value: T | null) => {
      done(value);
      dialog.close();
    };
    let focus: HTMLButtonElement | null = null;
    for (const c of choices) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = c.label;
      if (c.primary) btn.className = "primary";
      if (c.aside) btn.classList.add("aside");
      btn.addEventListener("click", () => answer(c.value));
      actions.append(btn);
      if (c.primary) focus = btn;
    }
    // Keep Tab cycling through the buttons; the browser would let it out.
    dialog.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const buttons = [...actions.querySelectorAll("button")];
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = (at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
      buttons[next].focus();
      e.preventDefault();
    });
    dialog.addEventListener("cancel", () => done(null));
    dialog.addEventListener("close", () => {
      dialog.remove();
      done(null); // no-op if already answered
    });
    document.body.append(dialog);
    dialog.showModal();
    focus?.focus();
  });
}
