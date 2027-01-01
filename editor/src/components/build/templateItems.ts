import { create2DGame, createFromTemplate, TEMPLATES } from "../../engine/templates/templates";
import type { UIElement } from "../../engine/ui/types";
import type { MenuItem } from "../common/ContextMenu";

/** File > New from Template menyusi. */
export function templateItems(onAdd: (elements: UIElement[]) => void): MenuItem[] {
  const add = (create: () => Promise<UIElement[]>) => () =>
    void create()
      .then(onAdd)
      .catch((error) => window.alert(String(error)));

  return [
    { label: "2D Platformer", onClick: add(create2DGame) },
    ...TEMPLATES.map((template) => ({
      label: template.label,
      onClick: add(() => createFromTemplate(template)),
    })),
  ];
}
