import { useState } from "react";
import type { CSSProperties } from "react";
import type {
  UIElement,
  UIElementStyles,
  UIElementStyleRules,
} from "../../engine/ui/types";
import { getAllStyleProperties } from "../../engine/styles/styleManager";
import { normalizeStyleRules } from "../../engine/styles/styleFunctions";

type Props = {
  element: UIElement;
  onUpdate: (id: string, updates: Partial<UIElement>) => void;
};

type RuleId =
  | "hover"
  | "focus"
  | "active"
  | "before"
  | "after"
  | "media"
  | "keyframes"
  | "animation";

const ruleOptions: {
  id: RuleId;
  label: string;
  group: string;
}[] = [
  { id: "hover", label: ":hover", group: "States" },
  { id: "focus", label: ":focus", group: "States" },
  { id: "active", label: ":active", group: "States" },
  { id: "before", label: "::before", group: "Pseudo Elements" },
  { id: "after", label: "::after", group: "Pseudo Elements" },
  { id: "media", label: "@media", group: "Responsive" },
  { id: "keyframes", label: "@keyframes", group: "Animations" },
  { id: "animation", label: "Animation", group: "Animations" },
];

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "9px 10px",
  border: "1px solid #354258",
  borderRadius: 6,
  background: "#0f172a",
  color: "#e2e8f0",
  outline: "none",
};

const buttonStyle: CSSProperties = {
  border: "1px solid #354258",
  borderRadius: 6,
  padding: "7px 10px",
  background: "#1e293b",
  color: "#cbd5e1",
  cursor: "pointer",
};

export default function AdvancedStyleRules({ element, onUpdate }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [rule, setRule] = useState<RuleId>("hover");
  const [mediaId, setMediaId] = useState("");
  const [keyframeId, setKeyframeId] = useState("");
  const [frameId, setFrameId] = useState("");
  const [search, setSearch] = useState("");

  const properties = getAllStyleProperties();
  const rules = normalizeStyleRules(element.styleRules);

  const activeMedia =
    rules.mediaQueries.find((item) => item.id === mediaId) ??
    rules.mediaQueries[rules.mediaQueries.length - 1];

  // Faqat foydalanuvchi tanlagan keyframe tahrirlanadi.
  // Boshqa keyframes ro'yxatda saqlanib qoladi.
  const activeKeyframe = rules.keyframes?.find(
    (item) => item.id === keyframeId,
  );

  const activeFrame =
    activeKeyframe?.frames.find((item) => item.id === frameId) ??
    activeKeyframe?.frames[0];

  let currentStyles: UIElementStyles = {};

  if (rule === "hover" || rule === "focus" || rule === "active") {
    currentStyles = rules.states[rule] ?? {};
  } else if (rule === "before" || rule === "after") {
    currentStyles = rules.pseudoElements[rule] ?? {};
  } else if (rule === "media" && activeMedia) {
    currentStyles = activeMedia.styles;
  } else if (rule === "keyframes" && activeKeyframe && activeFrame) {
    currentStyles = activeFrame.styles;
  }

  const availableProperties = properties.filter((property) => {
    const query =
      `${property.label} ${property.css} ${property.key}`.toLowerCase();

    return (
      query.includes(search.toLowerCase()) &&
      currentStyles[property.key] === undefined
    );
  });

  function save(next: UIElementStyleRules) {
    onUpdate(element.id, { styleRules: next });
  }

  function updateStyles(styles: UIElementStyles) {
    const next = normalizeStyleRules(rules);

    if (rule === "hover" || rule === "focus" || rule === "active") {
      next.states[rule] = styles;
    } else if (rule === "before" || rule === "after") {
      next.pseudoElements[rule] = styles;
    } else if (rule === "media" && activeMedia) {
      next.mediaQueries = next.mediaQueries.map((item) =>
        item.id === activeMedia.id ? { ...item, styles } : item,
      );
    } else if (rule === "keyframes" && activeKeyframe && activeFrame) {
      next.keyframes = (next.keyframes ?? []).map((item) =>
        item.id === activeKeyframe.id
          ? {
              ...item,
              frames: item.frames.map((frame) =>
                frame.id === activeFrame.id ? { ...frame, styles } : frame,
              ),
            }
          : item,
      );
    }

    save(next);
  }

  function addProperty(key: string) {
    const property = properties.find((item) => item.key === key);

    if (!property || currentStyles[key] !== undefined) return;

    updateStyles({
      ...currentStyles,
      [key]: property.default,
    });

    setSearch("");
  }

  function updateProperty(key: string, value: string) {
    updateStyles({
      ...currentStyles,
      [key]: value,
    });
  }

  function removeProperty(key: string) {
    const next = { ...currentStyles };
    delete next[key];
    updateStyles(next);
  }

  function addMedia() {
    const id = crypto.randomUUID();

    save({
      ...rules,
      mediaQueries: [
        ...rules.mediaQueries,
        {
          id,
          query: "(max-width: 768px)",
          styles: {},
        },
      ],
    });

    setMediaId(id);
    setRule("media");
  }

  function updateMediaQuery(query: string) {
    if (!activeMedia) return;

    save({
      ...rules,
      mediaQueries: rules.mediaQueries.map((item) =>
        item.id === activeMedia.id ? { ...item, query } : item,
      ),
    });
  }

  function removeMedia() {
    if (!activeMedia) return;

    const remaining = rules.mediaQueries.filter(
      (item) => item.id !== activeMedia.id,
    );

    save({ ...rules, mediaQueries: remaining });
    setMediaId(remaining[remaining.length - 1]?.id ?? "");
  }

  // KEYFRAMES MANAGER

  function addKeyframe() {
    const id = crypto.randomUUID();
    const count = (rules.keyframes ?? []).length + 1;

    const keyframe = {
      id,
      name: `animation-${count}`,
      frames: [
        {
          id: crypto.randomUUID(),
          selector: "0%",
          styles: {},
        },
        {
          id: crypto.randomUUID(),
          selector: "100%",
          styles: {},
        },
      ],
    };

    save({
      ...rules,
      keyframes: [...(rules.keyframes ?? []), keyframe],
    });

    setKeyframeId(id);
    setFrameId(keyframe.frames[0].id);
    setSearch("");
  }

  function editKeyframe(id: string) {
    const selected = rules.keyframes?.find((item) => item.id === id);

    if (!selected) return;

    setKeyframeId(id);
    setFrameId(selected.frames[0]?.id ?? "");
    setSearch("");
  }

  function updateKeyframeName(name: string) {
    if (!activeKeyframe) return;

    save({
      ...rules,
      keyframes: (rules.keyframes ?? []).map((item) =>
        item.id === activeKeyframe.id ? { ...item, name } : item,
      ),
    });
  }

  function removeKeyframe() {
    if (!activeKeyframe) return;

    const removedName = activeKeyframe.name;
    const remaining = (rules.keyframes ?? []).filter(
      (item) => item.id !== activeKeyframe.id,
    );

    const animation = { ...(rules.animation ?? {}) };

    if (animation.animationName === removedName) {
      delete animation.animationName;
    }

    save({
      ...rules,
      keyframes: remaining,
      animation,
    });

    setKeyframeId("");
    setFrameId("");
  }

  function addKeyframeStep() {
    if (!activeKeyframe) return;

    const id = crypto.randomUUID();

    save({
      ...rules,
      keyframes: (rules.keyframes ?? []).map((item) =>
        item.id === activeKeyframe.id
          ? {
              ...item,
              frames: [
                ...item.frames,
                {
                  id,
                  selector: "50%",
                  styles: {},
                },
              ],
            }
          : item,
      ),
    });

    setFrameId(id);
  }

  function updateFrameSelector(selector: string) {
    if (!activeKeyframe || !activeFrame) return;

    save({
      ...rules,
      keyframes: (rules.keyframes ?? []).map((item) =>
        item.id === activeKeyframe.id
          ? {
              ...item,
              frames: item.frames.map((frame) =>
                frame.id === activeFrame.id ? { ...frame, selector } : frame,
              ),
            }
          : item,
      ),
    });
  }

  function removeFrame() {
    if (!activeKeyframe || !activeFrame || activeKeyframe.frames.length <= 1) {
      return;
    }

    const remaining = activeKeyframe.frames.filter(
      (frame) => frame.id !== activeFrame.id,
    );

    save({
      ...rules,
      keyframes: (rules.keyframes ?? []).map((item) =>
        item.id === activeKeyframe.id ? { ...item, frames: remaining } : item,
      ),
    });

    setFrameId(remaining[0]?.id ?? "");
  }

  function updateAnimation(key: string, value: string) {
    save({
      ...rules,
      animation: {
        ...(rules.animation ?? {}),
        [key]: value,
      },
    });
  }

  // function getFrameSummary(
  //   frames: {
  //     selector: string;
  //     styles: UIElementStyles;
  //   }[],
  // ) {
  //   return frames
  //     .map((frame) => {
  //       const values = Object.entries(frame.styles)
  //         .map(([key, value]) => {
  //           const property = properties.find((item) => item.key === key);

  //           return `${property?.css ?? key}: ${value}`;
  //         })
  //         .join("; ");

  //       return `${frame.selector}: ${values || "No styles"}`;
  //     })
  //     .join("  |  ");
  // }

  function renderPropertyEditor() {
    return (
      <>
        <div style={{ marginBottom: 14 }}>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search CSS properties..."
            style={inputStyle}
          />

          <div
            style={{
              marginTop: 6,
              maxHeight: 180,
              overflowY: "auto",
              border: "1px solid #354258",
              borderRadius: 6,
              background: "#0f172a",
            }}
          >
            {availableProperties.map((property) => (
              <button
                key={property.key}
                type="button"
                onClick={() => addProperty(property.key)}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  width: "100%",
                  padding: "9px 10px",
                  textAlign: "left",
                  border: "none",
                  borderBottom: "1px solid #263244",
                  background: "transparent",
                  color: "#e2e8f0",
                  cursor: "pointer",
                }}
              >
                <span>{property.label}</span>
                <span style={{ color: "#64748b", fontSize: 11 }}>
                  {property.css}
                </span>
              </button>
            ))}

            {availableProperties.length === 0 && (
              <div style={{ padding: 12, color: "#94a3b8", fontSize: 12 }}>
                No properties found.
              </div>
            )}
          </div>
        </div>

        <div style={{ borderTop: "1px solid #30394a", paddingTop: 12 }}>
          <div
            style={{
              color: "#94a3b8",
              fontSize: 11,
              marginBottom: 10,
            }}
          >
            Current CSS Values
          </div>

          {Object.entries(currentStyles)
            .filter(
              ([key]) =>
                key !== "content" || (rule !== "before" && rule !== "after"),
            )
            .map(([key, value]) => {
              const property = properties.find((item) => item.key === key);

              return (
                <div
                  key={key}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 1fr) 32px",
                    gap: 7,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <label
                      style={{
                        display: "block",
                        color: "#94a3b8",
                        fontSize: 11,
                        marginBottom: 4,
                      }}
                    >
                      {property?.label ?? key}
                      <span style={{ color: "#64748b", marginLeft: 7 }}>
                        {property?.css ?? key}
                      </span>
                    </label>

                    <input
                      value={value}
                      onChange={(event) =>
                        updateProperty(key, event.target.value)
                      }
                      style={inputStyle}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => removeProperty(key)}
                    title="Remove property"
                    style={{
                      alignSelf: "end",
                      height: 34,
                      border: "none",
                      borderRadius: 6,
                      background: "#293548",
                      color: "#f87171",
                      cursor: "pointer",
                      fontSize: 18,
                    }}
                  >
                    ×
                  </button>
                </div>
              );
            })}

          {Object.keys(currentStyles).filter(
            (key) =>
              key !== "content" || (rule !== "before" && rule !== "after"),
          ).length === 0 && (
            <p style={{ color: "#64748b", fontSize: 12 }}>
              No properties added yet. Select a property above.
            </p>
          )}
        </div>
      </>
    );
  }

  function renderAnimationEditor() {
    const animation = rules.animation ?? {};

    const fields: {
      key: string;
      label: string;
      type: "text" | "select";
      options?: string[];
      placeholder?: string;
    }[] = [
      {
        key: "animationDuration",
        label: "Duration",
        type: "text",
        placeholder: "1s",
      },
      {
        key: "animationDelay",
        label: "Delay",
        type: "text",
        placeholder: "0s",
      },
      {
        key: "animationTimingFunction",
        label: "Timing Function",
        type: "select",
        options: [
          "ease",
          "linear",
          "ease-in",
          "ease-out",
          "ease-in-out",
          "step-start",
          "step-end",
        ],
      },
      {
        key: "animationIterationCount",
        label: "Iteration Count",
        type: "text",
        placeholder: "infinite or 1",
      },
      {
        key: "animationDirection",
        label: "Direction",
        type: "select",
        options: ["normal", "reverse", "alternate", "alternate-reverse"],
      },
      {
        key: "animationFillMode",
        label: "Fill Mode",
        type: "select",
        options: ["none", "forwards", "backwards", "both"],
      },
      {
        key: "animationPlayState",
        label: "Play State",
        type: "select",
        options: ["running", "paused"],
      },
    ];

    return (
      <div>
        <div style={{ marginBottom: 14 }}>
          <label
            style={{
              display: "block",
              color: "#94a3b8",
              fontSize: 11,
              marginBottom: 5,
            }}
          >
            Keyframes
          </label>

          <select
            value={animation.animationName ?? ""}
            onChange={(event) =>
              updateAnimation("animationName", event.target.value)
            }
            style={{ ...inputStyle, colorScheme: "dark" }}
          >
            <option value="">Select animation</option>

            {(rules.keyframes ?? []).map((item) => (
              <option key={item.id} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: 12,
          }}
        >
          {fields.map((field) => (
            <div key={field.key}>
              <label
                style={{
                  display: "block",
                  color: "#94a3b8",
                  fontSize: 11,
                  marginBottom: 5,
                }}
              >
                {field.label}
              </label>

              {field.type === "select" ? (
                <select
                  value={animation[field.key] ?? ""}
                  onChange={(event) =>
                    updateAnimation(field.key, event.target.value)
                  }
                  style={{ ...inputStyle, colorScheme: "dark" }}
                >
                  <option value="">Default</option>
                  {field.options?.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={animation[field.key] ?? ""}
                  onChange={(event) =>
                    updateAnimation(field.key, event.target.value)
                  }
                  placeholder={field.placeholder}
                  style={inputStyle}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="ui-inspector-section">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          style={{
            width: "100%",
            padding: 10,
            border: "1px dashed #475569",
            borderRadius: 7,
            background: "#1e293b",
            color: "#e2e8f0",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          + Advanced CSS
        </button>
      </div>

      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2000,
            background: "rgba(0,0,0,0.72)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            style={{
              width: "min(760px, 100%)",
              maxHeight: "85vh",
              display: "flex",
              flexDirection: "column",
              background: "#151c28",
              border: "1px solid #354258",
              borderRadius: 12,
              color: "#e2e8f0",
              overflow: "hidden",
              boxShadow: "0 20px 70px rgba(0,0,0,0.5)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: 16,
                borderBottom: "1px solid #30394a",
              }}
            >
              <div>
                <strong style={{ fontSize: 15 }}>Advanced CSS Rules</strong>
                <div style={{ color: "#94a3b8", fontSize: 11, marginTop: 4 }}>
                  States, responsive rules and animations
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "#94a3b8",
                  fontSize: 24,
                  cursor: "pointer",
                }}
              >
                ×
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "180px minmax(0, 1fr)",
                minHeight: 0,
                overflow: "hidden",
                flex: 1,
              }}
            >
              <div
                style={{
                  padding: 12,
                  borderRight: "1px solid #30394a",
                  overflowY: "auto",
                }}
              >
                {["States", "Pseudo Elements", "Responsive", "Animations"].map(
                  (group) => (
                    <div key={group} style={{ marginBottom: 16 }}>
                      <div
                        style={{
                          color: "#64748b",
                          fontSize: 10,
                          fontWeight: 700,
                          textTransform: "uppercase",
                          margin: "4px 8px 7px",
                        }}
                      >
                        {group}
                      </div>

                      {ruleOptions
                        .filter((item) => item.group === group)
                        .map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setRule(item.id);
                              setSearch("");
                            }}
                            style={{
                              display: "block",
                              width: "100%",
                              textAlign: "left",
                              padding: "9px 10px",
                              marginBottom: 3,
                              border: "none",
                              borderRadius: 6,
                              background:
                                rule === item.id ? "#263d63" : "transparent",
                              color: rule === item.id ? "#93c5fd" : "#cbd5e1",
                              cursor: "pointer",
                              fontSize: 12,
                            }}
                          >
                            {item.label}
                          </button>
                        ))}
                    </div>
                  ),
                )}
              </div>

              <div style={{ padding: 16, overflowY: "auto", minWidth: 0 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 14,
                  }}
                >
                  <strong style={{ fontSize: 14 }}>
                    {ruleOptions.find((item) => item.id === rule)?.label}
                  </strong>

                  {rule === "media" && (
                    <button
                      type="button"
                      onClick={addMedia}
                      style={{
                        ...buttonStyle,
                        background: "#2563eb",
                        borderColor: "#2563eb",
                        color: "white",
                      }}
                    >
                      + Add Query
                    </button>
                  )}

                  {rule === "keyframes" && (
                    <button
                      type="button"
                      onClick={addKeyframe}
                      style={{
                        ...buttonStyle,
                        background: "#2563eb",
                        borderColor: "#2563eb",
                        color: "white",
                      }}
                    >
                      + Create Keyframes
                    </button>
                  )}
                </div>

                {/* MEDIA */}

                {rule === "media" && (
                  <>
                    {rules.mediaQueries.length > 0 ? (
                      <div style={{ marginBottom: 12 }}>
                        <label
                          style={{
                            display: "block",
                            color: "#94a3b8",
                            fontSize: 11,
                            marginBottom: 5,
                          }}
                        >
                          Media Query
                        </label>

                        <div style={{ display: "flex", gap: 6 }}>
                          <select
                            value={activeMedia?.id ?? ""}
                            onChange={(event) => setMediaId(event.target.value)}
                            style={{
                              ...inputStyle,
                              flex: 1,
                              colorScheme: "dark",
                            }}
                          >
                            {rules.mediaQueries.map((item, index) => (
                              <option key={item.id} value={item.id}>
                                Query {index + 1}: {item.query}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={removeMedia}
                            style={{ ...buttonStyle, color: "#f87171" }}
                          >
                            Delete
                          </button>
                        </div>

                        {activeMedia && (
                          <input
                            value={activeMedia.query}
                            onChange={(event) =>
                              updateMediaQuery(event.target.value)
                            }
                            placeholder="(max-width: 768px)"
                            style={{ ...inputStyle, marginTop: 8 }}
                          />
                        )}
                      </div>
                    ) : (
                      <p style={{ color: "#94a3b8", fontSize: 12 }}>
                        No media queries yet. Click Add Query.
                      </p>
                    )}
                  </>
                )}

                {/* KEYFRAMES MANAGER */}

                {rule === "keyframes" && (
                  <div>
                    {(rules.keyframes ?? []).length === 0 && (
                      <div
                        style={{
                          padding: 18,
                          textAlign: "center",
                          border: "1px dashed #354258",
                          borderRadius: 8,
                          color: "#94a3b8",
                          fontSize: 12,
                          marginBottom: 14,
                        }}
                      >
                        No keyframes created yet.
                        <div style={{ marginTop: 5 }}>
                          Create your first animation.
                        </div>
                      </div>
                    )}

                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 9,
                      }}
                    >
                      {(rules.keyframes ?? []).map((item) => {
                        const selected = item.id === keyframeId;

                        return (
                          <div
                            key={item.id}
                            style={{
                              border: `1px solid ${
                                selected ? "#3b82f6" : "#354258"
                              }`,
                              background: selected ? "#1b2b43" : "#101827",
                              borderRadius: 8,
                              padding: 11,
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 8,
                                marginBottom: 9,
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <strong
                                  style={{
                                    fontSize: 13,
                                    color: "#e2e8f0",
                                    overflowWrap: "anywhere",
                                  }}
                                >
                                  {item.name}
                                </strong>

                                <div
                                  style={{
                                    color: "#64748b",
                                    fontSize: 10,
                                    marginTop: 3,
                                  }}
                                >
                                  {item.frames.length} steps
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => editKeyframe(item.id)}
                                style={{
                                  ...buttonStyle,
                                  background: selected ? "#2563eb" : "#263449",
                                  borderColor: selected ? "#2563eb" : "#354258",
                                  color: "white",
                                  flexShrink: 0,
                                }}
                              >
                                Edit
                              </button>
                            </div>

                            <div
                              style={{
                                display: "flex",
                                flexDirection: "column",
                                gap: 5,
                              }}
                            >
                              {item.frames.map((frame) => {
                                const values = Object.entries(frame.styles).map(
                                  ([key, value]) => {
                                    const property = properties.find(
                                      (entry) => entry.key === key,
                                    );

                                    return `${property?.css ?? key}: ${value}`;
                                  },
                                );

                                return (
                                  <div
                                    key={frame.id}
                                    style={{
                                      background: "#0b1220",
                                      borderRadius: 5,
                                      padding: "7px 9px",
                                      fontSize: 11,
                                    }}
                                  >
                                    <div
                                      style={{
                                        color: "#93c5fd",
                                        fontWeight: 700,
                                        marginBottom: 3,
                                      }}
                                    >
                                      {frame.selector}
                                    </div>

                                    <div
                                      style={{
                                        color: "#94a3b8",
                                        overflowWrap: "anywhere",
                                      }}
                                    >
                                      {values.length > 0
                                        ? values.join("  ·  ")
                                        : "No styles configured"}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* SELECTED KEYFRAME EDITOR */}

                    {activeKeyframe && (
                      <div
                        style={{
                          marginTop: 18,
                          paddingTop: 15,
                          borderTop: "1px solid #354258",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            marginBottom: 12,
                          }}
                        >
                          <strong style={{ fontSize: 13 }}>
                            Editing: {activeKeyframe.name}
                          </strong>

                          <button
                            type="button"
                            onClick={removeKeyframe}
                            style={{
                              ...buttonStyle,
                              color: "#f87171",
                            }}
                          >
                            Delete Keyframes
                          </button>
                        </div>

                        <label
                          style={{
                            display: "block",
                            color: "#94a3b8",
                            fontSize: 11,
                            marginBottom: 5,
                          }}
                        >
                          Animation Name
                        </label>

                        <input
                          value={activeKeyframe.name}
                          onChange={(event) =>
                            updateKeyframeName(event.target.value)
                          }
                          style={{ ...inputStyle, marginBottom: 13 }}
                        />

                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            marginBottom: 7,
                          }}
                        >
                          <label style={{ color: "#94a3b8", fontSize: 11 }}>
                            Animation Steps
                          </label>

                          <button
                            type="button"
                            onClick={addKeyframeStep}
                            style={buttonStyle}
                          >
                            + Add Step
                          </button>
                        </div>

                        <select
                          value={activeFrame?.id ?? ""}
                          onChange={(event) => setFrameId(event.target.value)}
                          style={{
                            ...inputStyle,
                            colorScheme: "dark",
                            marginBottom: 8,
                          }}
                        >
                          {activeKeyframe.frames.map((frame) => (
                            <option key={frame.id} value={frame.id}>
                              {frame.selector}
                            </option>
                          ))}
                        </select>

                        {activeFrame && (
                          <>
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "minmax(0, 1fr) auto",
                                gap: 7,
                                marginBottom: 14,
                              }}
                            >
                              <input
                                value={activeFrame.selector}
                                onChange={(event) =>
                                  updateFrameSelector(event.target.value)
                                }
                                placeholder="50%"
                                style={inputStyle}
                              />

                              <button
                                type="button"
                                onClick={removeFrame}
                                disabled={activeKeyframe.frames.length <= 1}
                                style={{
                                  ...buttonStyle,
                                  color: "#f87171",
                                  opacity:
                                    activeKeyframe.frames.length <= 1 ? 0.4 : 1,
                                }}
                              >
                                Delete Step
                              </button>
                            </div>

                            <div
                              style={{
                                fontSize: 11,
                                color: "#64748b",
                                marginBottom: 10,
                              }}
                            >
                              Edit CSS properties for {activeFrame.selector}
                            </div>

                            {renderPropertyEditor()}
                          </>
                        )}
                      </div>
                    )}

                    {!activeKeyframe && (rules.keyframes ?? []).length > 0 && (
                      <p
                        style={{
                          color: "#64748b",
                          fontSize: 12,
                          marginTop: 14,
                        }}
                      >
                        Select a keyframe and click Edit to modify it.
                      </p>
                    )}
                  </div>
                )}

                {/* ANIMATION SETTINGS */}

                {rule === "animation" && renderAnimationEditor()}

                {/* OTHER CSS RULES */}

                {(rule === "hover" ||
                  rule === "focus" ||
                  rule === "active" ||
                  rule === "before" ||
                  rule === "after" ||
                  (rule === "media" && !!activeMedia)) && (
                  <>
                    {(rule === "before" || rule === "after") && (
                      <div style={{ marginBottom: 12 }}>
                        <label
                          style={{
                            display: "block",
                            color: "#94a3b8",
                            fontSize: 11,
                            marginBottom: 5,
                          }}
                        >
                          Content
                        </label>

                        <input
                          value={currentStyles.content ?? '""'}
                          onChange={(event) =>
                            updateProperty("content", event.target.value)
                          }
                          placeholder={'"Hello"'}
                          style={inputStyle}
                        />
                      </div>
                    )}

                    {renderPropertyEditor()}
                  </>
                )}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                padding: 12,
                borderTop: "1px solid #30394a",
              }}
            >
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                style={{
                  padding: "8px 18px",
                  border: "none",
                  borderRadius: 6,
                  background: "#2563eb",
                  color: "white",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
