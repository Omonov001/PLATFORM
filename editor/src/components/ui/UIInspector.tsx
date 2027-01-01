import type { UIElement } from "../../engine/ui/types";
import ScriptsSection from "../scripts/ScriptsSection";
import AssetImageSelect from "../build/AssetImageSelect";
import ActionsSection from "./ActionsSection";

type UIInspectorProps = {
  element: UIElement | null;
  elements: UIElement[];

  onUpdate: (id: string, updates: Partial<UIElement>) => void;

  onOpenStyleEditor: () => void;

  onCreatePrefab: (id: string) => void;
  onDetachPrefab: (id: string) => void;
  onDuplicatePrefab: (id: string) => void;
};

export default function UIInspector({
  element,
  elements,
  onUpdate,
  onOpenStyleEditor,
  onCreatePrefab,
  onDetachPrefab,
  onDuplicatePrefab,
}: UIInspectorProps) {
  if (!element) {
    return (
      <aside className="ui-inspector">
        <div className="ui-panel-heading">
          <h3>Inspector</h3>
        </div>

        <div className="ui-inspector-empty">
          Select an element to edit its properties.
        </div>
      </aside>
    );
  }

  const currentElement = element;

  const scenes = elements.filter((item) => item.type === "scene");

  function updateElement(updates: Partial<UIElement>) {
    onUpdate(currentElement.id, updates);
  }

  function renderInput(
    label: string,
    property: "width" | "height" | "position" | "top" | "left" | "rotation",
    placeholder = "",
  ) {
    const value = currentElement.styles?.[property] ?? "";

    return (
      <div className="inspector-field" key={property}>
        <label htmlFor={`inspector-${property}`}>{label}</label>

        <input
          id={`inspector-${property}`}
          value={value}
          placeholder={placeholder}
          onChange={(event) =>
            updateElement({
              styles: {
                ...currentElement.styles,
                [property]: event.target.value,
              },
            })
          }
        />
      </div>
    );
  }

  function renderSelect(
    label: string,
    property: "position",
    options: { label: string; value: string }[],
  ) {
    const value = currentElement.styles?.[property] ?? "static";

    return (
      <div className="inspector-field" key={property}>
        <label htmlFor={`inspector-${property}`}>{label}</label>

        <select
          id={`inspector-${property}`}
          value={value}
          onChange={(event) =>
            updateElement({
              styles: {
                ...currentElement.styles,
                [property]: event.target.value,
              },
            })
          }
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <aside className="ui-inspector">
      <div className="ui-panel-heading">
        <h3>Inspector</h3>
        <span>{currentElement.type}</span>
      </div>

      <div className="ui-inspector-section">
        <h4>General</h4>

        <div className="inspector-field">
          <label htmlFor="inspector-name">Element Name</label>

          <input
            id="inspector-name"
            value={currentElement.name ?? ""}
            onChange={(event) =>
              updateElement({
                name: event.target.value,
              })
            }
          />
        </div>

        {currentElement.type !== "scene" && (
          <div className="inspector-field">
            <label htmlFor="inspector-text">Text Content</label>

            <textarea
              id="inspector-text"
              value={currentElement.text ?? ""}
              onChange={(event) =>
                updateElement({
                  text: event.target.value,
                })
              }
            />
          </div>
        )}

        {currentElement.type === "img" && (
          <div className="inspector-field">
            <AssetImageSelect
              value={currentElement.src ?? ""}
              onChange={(src) => updateElement({ src })}
            />

            <label htmlFor="inspector-src">Image URL</label>

            <input
              id="inspector-src"
              value={currentElement.src ?? ""}
              placeholder="https://example.com/image.png"
              onChange={(event) =>
                updateElement({
                  src: event.target.value,
                })
              }
            />
          </div>
        )}
      </div>

      {currentElement.type === "link" && (
        <div className="ui-inspector-section">
          <h4>Navigation</h4>

          <div className="inspector-field">
            <label htmlFor="inspector-target-scene">Target Scene</label>

            <select
              id="inspector-target-scene"
              value={currentElement.targetSceneId ?? ""}
              onChange={(event) =>
                updateElement({
                  targetSceneId: event.target.value || null,
                })
              }
            >
              <option value="">Select a Scene</option>

              {scenes.map((scene) => (
                <option key={scene.id} value={scene.id}>
                  {scene.name || "Untitled Scene"}
                </option>
              ))}
            </select>
          </div>

          {scenes.length === 0 && (
            <p
              style={{
                color: "#94a3b8",
                fontSize: 12,
              }}
            >
              Create a Scene before configuring navigation.
            </p>
          )}

          {currentElement.targetSceneId &&
            !scenes.some(
              (scene) => scene.id === currentElement.targetSceneId,
            ) && (
              <p
                style={{
                  color: "#f87171",
                  fontSize: 12,
                }}
              >
                The selected target Scene no longer exists.
              </p>
            )}
        </div>
      )}

      {currentElement.type !== "scene" && (
        <div className="ui-inspector-section">
          <h4>Transform</h4>

          {renderInput("Width", "width", "auto")}
          {renderInput("Height", "height", "auto")}

          {renderSelect("Position", "position", [
            { label: "Static", value: "static" },
            { label: "Relative", value: "relative" },
            { label: "Absolute", value: "absolute" },
            { label: "Fixed", value: "fixed" },
          ])}

          <div className="inspector-two-columns">
            {renderInput("X Position", "left", "0px")}
            {renderInput("Y Position", "top", "0px")}
          </div>

          {renderInput("Rotation", "rotation", "0deg")}
        </div>
      )}

      {currentElement.type !== "scene" && (
        <div className="ui-inspector-section">
          <h4>Appearance</h4>

          <p
            style={{
              color: "#94a3b8",
              fontSize: 11,
              lineHeight: 1.6,
              margin: "0 0 12px",
            }}
          >
            Customize CSS properties, hover states, responsive styles and
            animations.
          </p>

          <button
            type="button"
            onClick={onOpenStyleEditor}
            style={{ width: "100%" }}
          >
            Open Style Editor →
          </button>
        </div>
      )}

      {currentElement.type !== "scene" && (
        <ActionsSection
          element={currentElement}
          elements={elements}
          onChange={(actions) => updateElement({ actions })}
        />
      )}

      {currentElement.type !== "scene" && (
        <div className="ui-inspector-section">
          <h4>Prefab</h4>

          {currentElement.prefab?.root ? (
            <>
              <p style={{ color: "#94a3b8", fontSize: 11 }}>
                {elements.filter(
                  (item) =>
                    item.prefab?.root && item.prefab.id === currentElement.prefab?.id,
                ).length}{" "}
                ta nusxa. Bittasini o'zgartirsangiz, hammasi o'zgaradi.
              </p>
              <button type="button" onClick={() => onDuplicatePrefab(currentElement.id)}>
                + Yana nusxa
              </button>{" "}
              <button type="button" onClick={() => onDetachPrefab(currentElement.id)}>
                Bog'lanishni uzish
              </button>
            </>
          ) : currentElement.prefab ? (
            <p style={{ color: "#94a3b8", fontSize: 11 }}>
              Bu element prefab ichida: o'zgarish barcha nusxalarga tushadi.
            </p>
          ) : (
            <button type="button" onClick={() => onCreatePrefab(currentElement.id)}>
              Prefab qilish
            </button>
          )}
        </div>
      )}

      <ScriptsSection
        key={currentElement.id}
        scripts={currentElement.scripts ?? []}
        onChange={(scripts) => updateElement({ scripts })}
      />
    </aside>
  );
}
