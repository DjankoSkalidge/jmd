// The "New from Template" picker: a modal list of templates.
import type { Template } from "./templates";

export function pickTemplate(templates: Template[]): Promise<Template | null> {
  const dialog = document.createElement("dialog");
  dialog.className = "form-dialog template-picker";
  dialog.innerHTML = `<h3>New from template</h3><div class="template-list" role="listbox"></div>
    <div class="form-actions"><button type="button" class="cancel">Cancel</button></div>`;
  const list = dialog.querySelector(".template-list")!;

  return new Promise((done) => {
    let chosen: Template | null = null;
    for (const t of templates) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "template-item";
      item.setAttribute("role", "option");
      item.dataset.id = t.id;
      item.innerHTML = `<span class="template-name"></span><span class="template-desc"></span><span class="template-file"></span>`;
      item.querySelector(".template-name")!.textContent = t.name;
      item.querySelector(".template-desc")!.textContent = t.description;
      item.querySelector(".template-file")!.textContent = t.fileName;
      item.addEventListener("click", () => {
        chosen = t;
        dialog.close();
      });
      list.append(item);
    }
    dialog.querySelector(".cancel")!.addEventListener("click", () => dialog.close());
    dialog.addEventListener("keydown", (e) => {
      const items = [...list.querySelectorAll<HTMLButtonElement>(".template-item")];
      const at = items.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === "ArrowDown") items[(at + 1) % items.length].focus();
      else if (e.key === "ArrowUp") items[(at - 1 + items.length) % items.length].focus();
      else return;
      e.preventDefault();
    });
    dialog.addEventListener("close", () => {
      dialog.remove();
      done(chosen);
    });
    document.body.append(dialog);
    dialog.showModal();
    list.querySelector<HTMLButtonElement>(".template-item")?.focus();
  });
}
