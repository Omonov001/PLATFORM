import { useMemo, useRef } from "react";
import type { CSSProperties, ReactNode, MouseEvent } from "react";

import type { UIElement } from "../../engine/ui/types";
import SelectionOverlay, { type TransformHandler } from "./SelectionOverlay";

import { getAllStyleProperties } from "../../engine/styles/styleManager";
import { compileAllStyleRules } from "../../engine/styles/styleCompiler";
import { resolveSrc, useAssetUrls } from "../../engine/assets/assetUrls";

type UIRendererProps = {
  elements: UIElement[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNavigateScene?: (sceneId: string) => void;
  isPlaying?: boolean;
  onTransform?: TransformHandler;
};

const DEFAULT_STYLES = {
  width: "auto",
  height: "auto",
  position: "static",
  top: "0px",
  left: "0px",
  rotation: "0deg",
  display: "block",
  flexDirection: "row",
  justifyContent: "flex-start",
  alignItems: "stretch",
  gap: "0px",
  color: "#ffffff",
  backgroundColor: "#ffffff",
  fontSize: "16px",
  fontWeight: "400",
  lineHeight: "normal",
  textAlign: "left",
  padding: "0px",
  margin: "0px",
  borderRadius: "0px",
  borderWidth: "0px",
  borderStyle: "none",
  borderColor: "#000000",
  boxShadow: "none",
  opacity: "1",
};

function cssToReactKey(cssProperty: string): string {
  return cssProperty.replace(/-([a-z])/g, (_, letter: string) =>
    letter.toUpperCase(),
  );
}

export default function UIRenderer({
  elements,
  selectedId,
  onSelect,
  onNavigateScene,
  isPlaying = false,
  onTransform,
}: UIRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const elementsMap = useMemo(
    () => new Map(elements.map((element) => [element.id, element])),
    [elements],
  );

  const assetUrls = useAssetUrls();

  const styleProperties = useMemo(() => getAllStyleProperties(), []);

  const advancedCSS = useMemo(
    () => (isPlaying ? compileAllStyleRules(elements) : ""),
    [elements, isPlaying],
  );

  function renderElement(element: UIElement, visited: Set<string>): ReactNode {
    if (visited.has(element.id)) return null;
    if (element.type === "scene") return null;

    const nextVisited = new Set(visited);
    nextVisited.add(element.id);

    const elementStyles = {
      ...DEFAULT_STYLES,
      ...(element.styles ?? {}),
    } as Record<string, string>;

    const opacityValue = Number(elementStyles.opacity);

    const safeOpacity = Number.isFinite(opacityValue)
      ? Math.min(1, Math.max(0, opacityValue))
      : 1;

    const style: CSSProperties = {
      boxSizing: "border-box",

      width: elementStyles.width || "auto",
      height: elementStyles.height || "auto",

      position: elementStyles.position as CSSProperties["position"],
      top: elementStyles.top,
      left: elementStyles.left,
      transform: `rotate(${elementStyles.rotation || "0deg"})`,

      display: elementStyles.display as CSSProperties["display"],
      flexDirection:
        elementStyles.flexDirection as CSSProperties["flexDirection"],
      justifyContent:
        elementStyles.justifyContent as CSSProperties["justifyContent"],
      alignItems: elementStyles.alignItems as CSSProperties["alignItems"],
      gap: elementStyles.gap,

      color: elementStyles.color,
      backgroundColor: elementStyles.backgroundColor,
      fontSize: elementStyles.fontSize,
      fontWeight: elementStyles.fontWeight,
      lineHeight: elementStyles.lineHeight,
      textAlign: elementStyles.textAlign as CSSProperties["textAlign"],

      padding: elementStyles.padding,
      margin: elementStyles.margin,

      borderRadius: elementStyles.borderRadius,
      borderWidth: elementStyles.borderWidth,
      borderStyle: elementStyles.borderStyle as CSSProperties["borderStyle"],
      borderColor: elementStyles.borderColor,
      boxShadow: elementStyles.boxShadow,
      opacity: safeOpacity,

      zIndex: 0,
      outline:
        !isPlaying && selectedId === element.id
          ? "2px solid #3b82f6"
          : undefined,
      outlineOffset: "2px",
      cursor: isPlaying ? undefined : "pointer",
    };

    const dynamicStyles: Record<string, string> = {};

    for (const property of styleProperties) {
      const value = elementStyles[property.key];

      if (value === undefined || value === "") continue;

      dynamicStyles[cssToReactKey(property.css)] = value;
    }

    Object.assign(style, dynamicStyles);

    const children = (element.children ?? [])
      .map((childId) => elementsMap.get(childId))
      .filter((child): child is UIElement => Boolean(child))
      .map((child) => renderElement(child, nextVisited));

    const commonProps = {
      style,
      "data-platform-element": element.id,
      onClick: (event: MouseEvent<HTMLElement>) => {
        if (isPlaying) return;

        event.stopPropagation();
        onSelect(element.id);
      },
    };

    if (element.type === "link") {
      return (
        <a
          key={element.id}
          href="#"
          {...commonProps}
          style={{
            ...style,
            textDecoration: "underline",
            color: elementStyles.color,
          }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();

            if (isPlaying) {
              if (element.targetSceneId) {
                onNavigateScene?.(element.targetSceneId);
              }
              return;
            }

            onSelect(element.id);
          }}
        >
          {element.text || "Link"}
          {children}
        </a>
      );
    }

    if (element.type === "input") {
      return (
        <input
          key={element.id}
          {...commonProps}
          placeholder={element.text || "Input"}
          readOnly={!isPlaying}
        />
      );
    }

    if (element.type === "img") {
      return element.src ? (
        <img
          key={element.id}
          {...commonProps}
          src={resolveSrc(element.src, assetUrls)}
          alt={element.text || "Image"}
          draggable={false}
        />
      ) : (
        <div key={element.id} {...commonProps} className="ui-image-placeholder">
          Image
        </div>
      );
    }

    return (
      <ElementTag
        key={element.id}
        element={element}
        props={commonProps}
        children={children}
      />
    );
  }

  const rootElements = elements.filter((element) => element.parentId === null);

  return (
    <div
      ref={containerRef}
      className={`ui-renderer ${isPlaying ? "ui-renderer-playing" : "ui-renderer-editing"}`}
      style={{
        position: "relative",
        boxSizing: "border-box",
        width: "100%",
        height: "100%",
        minWidth: 0,
        minHeight: 0,
      }}
    >
      {advancedCSS && <style>{advancedCSS}</style>}

      {rootElements.length === 0 ? (
        <div className="ui-renderer-empty">
          <span>＋</span>
          <h3>Your Scene is empty</h3>
          <p>Hierarchy oynasida o'ng tugmani bosing.</p>
        </div>
      ) : (
        rootElements.map((element) => renderElement(element, new Set<string>()))
      )}

      {!isPlaying && onTransform && (
        <SelectionOverlay
          containerRef={containerRef}
          selectedId={selectedId}
          onSelect={onSelect}
          onTransform={onTransform}
        />
      )}
    </div>
  );
}

function ElementTag({
  element,
  props,
  children,
}: {
  element: UIElement;
  props: {
    style: CSSProperties;
    "data-platform-element": string;
    onClick: (event: MouseEvent<HTMLElement>) => void;
  };
  children: ReactNode[];
}) {
  switch (element.type) {
    case "div":
      return (
        <div {...props}>
          {element.text}
          {children}
        </div>
      );

    case "h1":
      return (
        <h1 {...props}>
          {element.text}
          {children}
        </h1>
      );

    case "h2":
      return (
        <h2 {...props}>
          {element.text}
          {children}
        </h2>
      );

    case "h3":
      return (
        <h3 {...props}>
          {element.text}
          {children}
        </h3>
      );

    case "h4":
      return (
        <h4 {...props}>
          {element.text}
          {children}
        </h4>
      );

    case "h5":
      return (
        <h5 {...props}>
          {element.text}
          {children}
        </h5>
      );

    case "h6":
      return (
        <h6 {...props}>
          {element.text}
          {children}
        </h6>
      );

    case "p":
      return (
        <p {...props}>
          {element.text}
          {children}
        </p>
      );

    case "span":
      return (
        <span {...props}>
          {element.text}
          {children}
        </span>
      );

    case "button":
      return (
        <button {...props} type="button">
          {element.text}
          {children}
        </button>
      );

    case "section":
      return (
        <section {...props}>
          {element.text}
          {children}
        </section>
      );

    case "header":
      return (
        <header {...props}>
          {element.text}
          {children}
        </header>
      );

    case "footer":
      return (
        <footer {...props}>
          {element.text}
          {children}
        </footer>
      );

    default:
      return null;
  }
}
