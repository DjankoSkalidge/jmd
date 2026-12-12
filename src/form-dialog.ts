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
