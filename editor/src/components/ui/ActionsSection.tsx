import { useEffect, useState } from "react";

import type { UIAction, UIActionType, UIElement } from "../../engine/ui/types";
import { listAssetNames } from "../../engine/assets/assetUrls";
import { ASSETS_CHANGED } from "../../engine/scripts/scriptFiles";

const TYPES: { id: UIActionType; label: string }[] = [
  { id: "scene", label: "Sahnaga o't" },
  { id: "show", label: "Ko'rsat" },
  { id: "hide", label: "Yashir" },
  { id: "toggle", label: "Ko'rsat / yashir" },
  { id: "color", label: "Matn rangi" },
  { id: "background", label: "Fon rangi" },
  { id: "text", label: "Matnni o'zgartir" },
  { id: "sound", label: "Ovoz chal" },
];

const isColor = (type: UIActionType) => type === "color" || type === "background";

type Props = {
  element: UIElement;
  elements: UIElement[];
  onChange: (actions: UIAction[]) => void;
};

export default function ActionsSection({ element, elements, onChange }: Props) {
  const [sounds, setSounds] = useState<string[]>([]);
  const actions = element.actions ?? [];

  useEffect(() => {
    const refresh = () => {
      listAssetNames()
        .then((names) => setSounds(names.filter((n) => /\.(mp3|wav|ogg)$/i.test(n))))
        .catch(console.error);
    };

    refresh();
    window.addEventListener(ASSETS_CHANGED, refresh);
    return () => window.removeEventListener(ASSETS_CHANGED, refresh);
  }, []);

  const scenes = elements.filter((item) => item.type === "scene");
  const others = elements.filter((item) => item.type !== "scene");

  function change(index: number, patch: Partial<UIAction>) {
    onChange(actions.map((a, i) => (i === index ? { ...a, ...patch } : a)));
  }

  function changeType(index: number, type: UIActionType) {
    change(index, {
      type,
      target: type === "scene" ? (scenes[0]?.id ?? "") : element.id,
      value: isColor(type) ? "#3b82f6" : type === "sound" ? (sounds[0] ?? "") : "",
    });
  }

  return (
    <div className="ui-inspector-section">
      <h4>On Click</h4>

      {actions.map((action, index) => (
        <div
          key={index}
          style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 10 }}
        >
          <div style={{ display: "flex", gap: 4 }}>
            <select
              style={{ flex: 1 }}
              value={action.type}
              onChange={(e) => changeType(index, e.target.value as UIActionType)}
            >
              {TYPES.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              title="O'chirish"
              onClick={() => onChange(actions.filter((_, i) => i !== index))}
            >
              ✕
            </button>
          </div>

          {action.type !== "sound" && (
            <select
              value={action.target}
              onChange={(e) => change(index, { target: e.target.value })}
            >
              <option value="">Tanlang...</option>
              {(action.type === "scene" ? scenes : others).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id === element.id
                    ? "Shu element"
                    : `${item.name}${item.text && item.type !== "scene" ? ` — ${item.text.slice(0, 20)}` : ""}`}
                </option>
              ))}
            </select>
          )}

          {isColor(action.type) && (
            <input
              type="color"
              value={action.value || "#3b82f6"}
              onChange={(e) => change(index, { value: e.target.value })}
            />
          )}

          {action.type === "text" && (
            <input
              placeholder="Yangi matn"
              value={action.value}
              onChange={(e) => change(index, { value: e.target.value })}
            />
          )}

          {action.type === "sound" && (
            <select
              value={action.value}
              onChange={(e) => change(index, { value: e.target.value })}
            >
              <option value="">Assets'dan ovoz tanlang</option>
              {sounds.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </div>
      ))}

      <button
        type="button"
        onClick={() =>
          onChange([...actions, { type: "toggle", target: element.id, value: "" }])
        }
      >
        + Amal qo'shish
      </button>
    </div>
  );
}
