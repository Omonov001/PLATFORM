import { useMemo, useState } from "react";
import type { CSSProperties } from "react";

import type { UIElement, UIElementStyles } from "../../engine/ui/types";

import {
  getAllStyleProperties,
  getStyleCategories,
  getCategoryByProperty,
} from "../../engine/styles/styleManager";

import AdvancedStyleRules from "./AdvancedStyleRules";

type Props = {
  element: UIElement;
  onUpdate: (id: string, updates: Partial<UIElement>) => void;
};

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "6px 8px",
  border: "1px solid #354258",
  borderRadius: 5,
  background: "#0f172a",
  color: "#e2e8f0",
  outline: "none",
  fontSize: 11,
};

const buttonStyle: CSSProperties = {
  padding: "6px 9px",
  border: "1px solid #354258",
  borderRadius: 5,
  background: "#1e293b",
  color: "#cbd5e1",
  cursor: "pointer",
  fontSize: 11,
};

export default function StyleEditor({ element, onUpdate }: Props) {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [isAddStyleOpen, setIsAddStyleOpen] = useState(false);

  const properties = useMemo(() => getAllStyleProperties(), []);
  const categories = useMemo(() => getStyleCategories(), []);

  const styles: UIElementStyles = element.styles ?? {};

  const availableProperties = properties.filter((property) => {
    const query = [
      property.label,
      property.css,
      property.key,
      property.description,
      ...(property.keywords ?? []),
    ]
      .join(" ")
      .toLowerCase();

    const matchesSearch = query.includes(search.trim().toLowerCase());

    const category = getCategoryByProperty(property.key);

    const matchesCategory =
      activeCategory === "All" || category?.id === activeCategory;

    return (
      matchesSearch && matchesCategory && styles[property.key] === undefined
    );
  });

  function saveStyles(next: UIElementStyles) {
    onUpdate(element.id, {
      styles: next,
    });
  }

  function addStyle(key: string) {
    const property = properties.find((item) => item.key === key);

    if (!property || styles[key] !== undefined) return;

    saveStyles({
      ...styles,
      [key]: property.default,
    });

    setSearch("");
  }

  function updateStyle(key: string, value: string) {
    saveStyles({
      ...styles,
      [key]: value,
    });
  }

  function removeStyle(key: string) {
    const next = { ...styles };
    delete next[key];
    saveStyles(next);
  }

  return (
    <div
      style={{
        height: "100%",
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        background: "#151c28",
        color: "#e2e8f0",
        overflow: "hidden",
        paddingRight: "60px",
      }}
    >
      {/* HEADER */}
      <div
        style={{
          padding: "10px 12px",
          borderBottom: "1px solid #30394a",
          flexShrink: 0,
        }}
      >
        <strong style={{ fontSize: 13 }}>Style Editor</strong>

        <div
          style={{
            marginTop: 3,
            color: "#64748b",
            fontSize: 10,
          }}
        >
          Editing: {element.name || element.id}
        </div>
      </div>

      {/* CONTENT */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          padding: 10,
        }}
      >
        {/* ADDED STYLES */}
        <section>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingBottom: 7,
              borderBottom: "1px solid #30394a",
              marginBottom: 10,
            }}
          >
            <strong style={{ fontSize: 11 }}>Styles</strong>

            <span style={{ color: "#64748b", fontSize: 10 }}>
              {Object.keys(styles).length} active
            </span>
          </div>

          {Object.entries(styles).map(([key, value]) => {
            const property = properties.find((item) => item.key === key);

            return (
              <div
                key={key}
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1fr) 28px",
                  gap: 6,
                  marginBottom: 9,
                }}
              >
                <div>
                  <label
                    style={{
                      display: "block",
                      marginBottom: 4,
                      color: "#94a3b8",
                      fontSize: 10,
                    }}
                  >
                    {property?.label ?? key}

                    <span
                      style={{
                        marginLeft: 6,
                        color: "#64748b",
                        fontSize: 9,
                      }}
                    >
                      {property?.css ?? key}
                    </span>
                  </label>

                  <input
                    value={String(value ?? "")}
                    onChange={(event) => updateStyle(key, event.target.value)}
                    style={inputStyle}
                  />
                </div>

                <button
                  type="button"
                  title="Remove style"
                  onClick={() => removeStyle(key)}
                  style={{
                    alignSelf: "end",
                    height: 29,
                    border: "none",
                    borderRadius: 5,
                    background: "#293548",
                    color: "#f87171",
                    cursor: "pointer",
                    fontSize: 17,
                  }}
                >
                  ×
                </button>
              </div>
            );
          })}

          {Object.keys(styles).length === 0 && (
            <p
              style={{
                color: "#64748b",
                fontSize: 11,
                margin: "12px 0",
              }}
            >
              No styles added yet.
            </p>
          )}
        </section>

        {/* ADD STYLE BUTTON */}
        <button
          type="button"
          onClick={() => setIsAddStyleOpen((prev) => !prev)}
          style={{
            ...buttonStyle,
            width: "100%",
            marginTop: 5,
            background: isAddStyleOpen ? "#293548" : "#2563eb",
            color: "white",
            borderColor: isAddStyleOpen ? "#475569" : "#2563eb",
            textAlign: "center",
          }}
        >
          {isAddStyleOpen ? "− Close Style List" : "+ Add Style"}
        </button>

        {/* ADD STYLE PANEL */}
        {isAddStyleOpen && (
          <section
            style={{
              marginTop: 9,
              padding: 9,
              border: "1px solid #354258",
              borderRadius: 6,
              background: "#111827",
            }}
          >
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search CSS properties..."
              style={inputStyle}
            />

            {/* CATEGORIES */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 4,
                marginTop: 8,
                marginBottom: 9,
              }}
            >
              <button
                type="button"
                onClick={() => setActiveCategory("All")}
                style={{
                  ...buttonStyle,
                  background: activeCategory === "All" ? "#2563eb" : "#1e293b",
                  color: "white",
                }}
              >
                All
              </button>

              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  title={category.description}
                  onClick={() => setActiveCategory(category.id)}
                  style={{
                    ...buttonStyle,
                    background:
                      activeCategory === category.id ? "#2563eb" : "#1e293b",
                    color: "white",
                  }}
                >
                  {category.label}
                </button>
              ))}
            </div>

            {/* AVAILABLE PROPERTIES */}
            <div
              style={{
                maxHeight: 210,
                overflowY: "auto",
                border: "1px solid #354258",
                borderRadius: 5,
                background: "#0f172a",
              }}
            >
              {availableProperties.map((property) => (
                <button
                  key={property.key}
                  type="button"
                  onClick={() => addStyle(property.key)}
                  title={property.description}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 7,
                    width: "100%",
                    padding: "7px 9px",
                    border: "none",
                    borderBottom: "1px solid #263244",
                    background: "transparent",
                    color: "#e2e8f0",
                    textAlign: "left",
                    cursor: "pointer",
                    fontSize: 11,
                  }}
                >
                  <span>{property.label}</span>

                  <span
                    style={{
                      color: "#64748b",
                      fontSize: 9,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {property.css}
                  </span>
                </button>
              ))}

              {availableProperties.length === 0 && (
                <div
                  style={{
                    padding: 12,
                    color: "#64748b",
                    fontSize: 11,
                    textAlign: "center",
                  }}
                >
                  No properties found.
                </div>
              )}
            </div>
          </section>
        )}

        {/* ADVANCED CSS */}
        <section style={{ marginTop: 17 }}>
          <div
            style={{
              paddingBottom: 8,
              marginBottom: 9,
              borderBottom: "1px solid #30394a",
            }}
          >
            <strong style={{ fontSize: 11 }}>Advanced CSS</strong>

            <p
              style={{
                color: "#64748b",
                fontSize: 10,
                marginTop: 4,
                marginBottom: 0,
              }}
            >
              States, responsive rules and animations.
            </p>
          </div>

          <AdvancedStyleRules element={element} onUpdate={onUpdate} />
        </section>
      </div>
    </div>
  );
}
