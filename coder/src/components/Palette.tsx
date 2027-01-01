// Ctrl+P (fayl ochish) va Ctrl+Shift+P (buyruqlar).
import { useState } from "react";

export type PaletteItem = { id: string; label: string; hint?: string; run: () => void };

type Props = {
  placeholder: string;
  items: PaletteItem[];
  onClose: () => void;
};

// Harflar tartib bilan uchrasa mos; ketma-ket bo'lsa yuqoriroq turadi
function score(text: string, query: string): number {
  const lower = text.toLowerCase();
  if (lower.includes(query)) return 1000 - lower.indexOf(query);

  let at = 0;
  for (const letter of query) {
    at = lower.indexOf(letter, at) + 1;
    if (!at) return -1;
  }
  return 1;
}

export default function Palette({ placeholder, items, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);

  const needle = query.toLowerCase().trim();
  const found = items
    .map((item) => ({ item, rank: score(item.label, needle) }))
    .filter((entry) => entry.rank >= 0)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 50)
    .map((entry) => entry.item);

  function choose(item?: PaletteItem) {
    if (!item) return;
    onClose();
    item.run();
  }

  return (
    <div className="palette-back" onMouseDown={onClose}>
      <div className="palette" onMouseDown={(event) => event.stopPropagation()}>
        <input
          autoFocus
          placeholder={placeholder}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") onClose();
            if (event.key === "Enter") choose(found[index]);
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setIndex(Math.min(index + 1, found.length - 1));
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              setIndex(Math.max(index - 1, 0));
            }
          }}
        />
        <div className="palette-list">
          {found.map((item, i) => (
            <button
              key={item.id}
              ref={i === index ? (node) => node?.scrollIntoView({ block: "nearest" }) : undefined}
              className={i === index ? "on" : ""}
              onClick={() => choose(item)}
            >
              <span>{item.label}</span>
              <small>{item.hint}</small>
            </button>
          ))}
          {!found.length && <p>Hech narsa topilmadi</p>}
        </div>
      </div>
    </div>
  );
}
