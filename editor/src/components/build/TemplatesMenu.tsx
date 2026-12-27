import { createFromTemplate, TEMPLATES } from "../../engine/templates/templates";
import type { UIElement } from "../../engine/ui/types";

type Props = {
  disabled: boolean;
  onAdd: (elements: UIElement[]) => void;
};

export default function TemplatesMenu({ disabled, onAdd }: Props) {
  async function add(id: string) {
    const template = TEMPLATES.find((item) => item.id === id);
    if (!template) return;

    try {
      onAdd(await createFromTemplate(template));
    } catch (error) {
      window.alert(String(error));
    }
  }

  return (
    <select
      value=""
      disabled={disabled}
      onChange={(event) => void add(event.target.value)}
      style={{ padding: 6, background: "#1e293b", color: "#fff" }}
    >
      <option value="">+ Shablon</option>
      {TEMPLATES.map((template) => (
        <option key={template.id} value={template.id}>
          {template.label}
        </option>
      ))}
    </select>
  );
}
