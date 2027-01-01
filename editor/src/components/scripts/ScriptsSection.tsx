import { useEffect, useState } from "react";

import {
  ASSETS_CHANGED,
  createScript,
  editScript,
  listScripts,
} from "../../engine/scripts/scriptFiles";

type Props = {
  scripts: string[];
  onChange: (scripts: string[]) => void;
  game?: boolean;
};

/** Inspector ichidagi "Scripts" bo'limi. */
export default function ScriptsSection({ scripts, onChange, game }: Props) {
  const [available, setAvailable] = useState<string[]>([]);

  useEffect(() => {
    const refresh = () => {
      listScripts().then(setAvailable).catch(console.error);
    };

    refresh();
    window.addEventListener(ASSETS_CHANGED, refresh);
    return () => window.removeEventListener(ASSETS_CHANGED, refresh);
  }, []);

  function createAndAttach(extension: "ts" | "js") {
    createScript({
      extension,
      game,
      onCreated: (name) => onChange([...scripts, name]),
    });
  }

  return (
    <div className="ui-inspector-section">
      <h4>Scripts</h4>

      {scripts.map((name) => (
        <div key={name} style={{ display: "flex", gap: 6, marginBottom: 6 }}>
          <button type="button" style={{ flex: 1 }} onClick={() => editScript(name)}>
            {name}
            {available.length > 0 && !available.includes(name) ? " (topilmadi)" : ""}
          </button>
          <button
            type="button"
            title="Uzish"
            onClick={() => onChange(scripts.filter((item) => item !== name))}
          >
            ×
          </button>
        </div>
      ))}

      <div className="inspector-field">
        <select
          value=""
          onChange={(event) =>
            event.target.value && onChange([...scripts, event.target.value])
          }
        >
          <option value="">Script ulash...</option>
          {available
            .filter((name) => !scripts.includes(name))
            .map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
        </select>
      </div>

      <div style={{ display: "flex", gap: 6 }}>
        <button type="button" onClick={() => createAndAttach("ts")}>
          + TypeScript
        </button>
        <button type="button" onClick={() => createAndAttach("js")}>
          + JavaScript
        </button>
      </div>
    </div>
  );
}
