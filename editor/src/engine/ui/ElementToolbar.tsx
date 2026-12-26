import { useState } from "react";
import type { UIElementType } from "../../engine/ui/types";

type ElementToolbarProps = {
  selectedId: string | null;
  onAdd: (type: UIElementType, parentId: string | null) => void;
};

const elementGroups: {
  title: string;
  elements: UIElementType[];
}[] = [
  {
    title: "Scenes",
    elements: ["scene"],
  },
  {
    title: "Navigation",
    elements: ["link"],
  },
  {
    title: "Layout",
    elements: ["div", "section", "header", "footer"],
  },
  {
    title: "Text",
    elements: ["h1", "h2", "h3", "h4", "h5", "h6", "p", "span"],
  },
  {
    title: "Interactive",
    elements: ["button", "input"],
  },
  {
    title: "Media",
    elements: ["img"],
  },
];

export default function ElementToolbar({
  selectedId,
  onAdd,
}: ElementToolbarProps) {
  const [selectedType, setSelectedType] = useState<UIElementType>("div");

  const [menuOpen, setMenuOpen] = useState(false);

  function addElement(parentId: string | null) {
    onAdd(selectedType, parentId);
    setMenuOpen(false);
  }

  const isScene = selectedType === "scene";

  return (
    <div className="element-toolbar">
      <div className="element-toolbar-left">
        <span className="toolbar-label">UI ELEMENTS</span>

        <div className="element-dropdown">
          <button
            className="element-dropdown-trigger"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            + Add Element
            <span>⌄</span>
          </button>

          {menuOpen && (
            <div className="element-dropdown-menu">
              {elementGroups.map((group) => (
                <div key={group.title}>
                  <p className="element-group-title">{group.title}</p>

                  <div className="element-group-items">
                    {group.elements.map((element) => (
                      <button
                        key={element}
                        onClick={() => setSelectedType(element)}
                        className={
                          selectedType === element
                            ? "element-type selected"
                            : "element-type"
                        }
                      >
                        &lt;{element}&gt;
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <span className="selected-element-type">&lt;{selectedType}&gt;</span>
      </div>

      <div className="element-toolbar-actions">
        <button onClick={() => addElement(null)}>
          {isScene ? "Add Scene" : "Add to Scene"}
        </button>

        <button
          disabled={!selectedId || isScene}
          onClick={() => addElement(selectedId)}
        >
          Add Child
        </button>
      </div>
    </div>
  );
}
