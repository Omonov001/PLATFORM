import type { UIElement } from "../ui/types";
import { getAllStyleProperties } from "../styles/styleManager";
import { compileAllStyleRules } from "../styles/styleCompiler";
import { compileScripts } from "../scripts/compileScripts";
import { resolveSrc } from "../assets/assetUrls";

export type CompiledUI = {
  html: string;
  css: string;
};

const ALLOWED_TAGS = new Set([
  "div",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "span",
  "button",
  "input",
  "img",
  "section",
  "header",
  "footer",
]);

// UIRenderer bilan bir xil default styles
const DEFAULT_STYLES: Record<string, string> = {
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

function escapeHTML(value: string): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function camelToKebab(value: string): string {
  if (value.startsWith("--")) return value;

  return value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

const styleProperties = getAllStyleProperties();

const registryCSS = new Map(
  styleProperties.map((property) => [property.key, property.css]),
);

function compileStyles(element: UIElement): string {
  const styles: Record<string, string> = {
    ...DEFAULT_STYLES,
    ...(element.styles ?? {}),
  };

  const declarations = new Map<string, string>();

  // Asosiy CSS
  declarations.set("box-sizing", "border-box");

  // Default va element styles
  for (const [key, value] of Object.entries(styles)) {
    if (
      value === undefined ||
      value === null ||
      value === "" ||
      key === "rotation"
    ) {
      continue;
    }

    const cssProperty = registryCSS.get(key) ?? camelToKebab(key);

    declarations.set(cssProperty, String(value));
  }

  // UIRenderer dagi dynamic styles bilan bir xil
  for (const property of styleProperties) {
    const value = styles[property.key];

    if (value === undefined || value === "") continue;

    declarations.set(property.css, String(value));
  }

  // Rotation
  declarations.set("transform", `rotate(${styles.rotation || "0deg"})`);

  return Array.from(declarations.entries())
    .map(([property, value]) => `${property}: ${value}`)
    .join("; ");
}

function compileElement(
  element: UIElement,
  elementsMap: Map<string, UIElement>,
  visited: Set<string>,
  assets?: Record<string, string>,
): string {
  if (visited.has(element.id)) return "";

  if (element.type === "scene") return "";

  visited.add(element.id);

  const tag = element.type;
  const style = escapeHTML(compileStyles(element));
  const name = escapeHTML(element.name);
  const text = escapeHTML(element.text);
  const elementId = escapeHTML(element.id);

  const elementAttributes = `
    data-platform-element="${elementId}"
    data-platform-name="${name}"
    style="${style}"
  `;

  if (tag === "img") {
    const src = escapeHTML(resolveSrc(element.src || "", assets));
    const alt = escapeHTML(element.text || name);

    return `<img
      src="${src}"
      alt="${alt}"
      ${elementAttributes}
    />`;
  }

  if (tag === "input") {
    return `<input
      placeholder="${text}"
      ${elementAttributes}
    />`;
  }

  const children = (element.children ?? [])
    .map((childId) => elementsMap.get(childId))
    .filter((child): child is UIElement => Boolean(child))
    .map((child) => compileElement(child, elementsMap, visited, assets))
    .join("\n");

  if (tag === "link") {
    const targetSceneId = escapeHTML(element.targetSceneId ?? "");

    return `
<a
  href="#"
  data-platform-link="${targetSceneId}"
  data-platform-element="${elementId}"
  data-platform-name="${name}"
  style="${style}; text-decoration: underline;"
>
  ${text || "Link"}
  ${children}
</a>`;
  }

  if (!ALLOWED_TAGS.has(tag)) return "";

  return `<${tag} ${elementAttributes}>${text}${children}</${tag}>`;
}

function compileScene(
  scene: UIElement,
  elementsMap: Map<string, UIElement>,
  assets?: Record<string, string>,
): string {
  const children = (scene.children ?? [])
    .map((childId) => elementsMap.get(childId))
    .filter((child): child is UIElement => Boolean(child))
    .map((child) => compileElement(child, elementsMap, new Set<string>(), assets))
    .join("\n");

  return `
<div
  class="platform-scene"
  data-platform-scene="${escapeHTML(scene.id)}"
  data-platform-name="${escapeHTML(scene.name)}"
>
  ${
    scene.game
      ? `<canvas data-platform-game="${escapeHTML(scene.id)}"></canvas><div data-platform-overlay>${children}</div>`
      : children
  }
</div>`;
}

function compileSceneNavigation(startSceneId?: string | null): string {
  return `
<script>
(function () {
  const scenes = Array.from(
    document.querySelectorAll("[data-platform-scene]")
  );

  function showScene(sceneId) {
    const target = scenes.find(
      (scene) =>
        scene.getAttribute("data-platform-scene") === sceneId
    );

    if (!target) return;

    scenes.forEach((scene) => {
      const isActive = scene === target;

      scene.hidden = !isActive;
      scene.setAttribute("aria-hidden", String(!isActive));
    });
  }

  window.__platformShowScene = showScene;

  if (scenes.length > 0) {
    showScene(scenes[0].getAttribute("data-platform-scene"));
    showScene(${JSON.stringify(startSceneId ?? "")});
  }

  document.addEventListener("click", function (event) {
    const link = event.target.closest("[data-platform-link]");

    if (!link) return;

    event.preventDefault();

    const targetSceneId = link.getAttribute("data-platform-link");

    if (targetSceneId) {
      showScene(targetSceneId);
    }
  });
})();
</script>
`;
}

export function compileUI(
  elements: UIElement[],
  scriptSources: Record<string, string> = {},
  startSceneId?: string | null,
  assets?: Record<string, string>,
): CompiledUI {
  const elementsMap = new Map(elements.map((element) => [element.id, element]));

  const scenes = elements.filter(
    (element) => element.type === "scene" && element.parentId === null,
  );

  let body: string;

  if (scenes.length > 0) {
    body = scenes.map((scene) => compileScene(scene, elementsMap, assets)).join("\n");
  } else {
    const visited = new Set<string>();

    const roots = elements.filter((element) => element.parentId === null);

    body = roots
      .map((element) => compileElement(element, elementsMap, visited, assets))
      .join("\n");
  }

  const advancedCSS = compileAllStyleRules(elements);

  const css = `
* {
  box-sizing: border-box;
}

html,
body {
  margin: 0;
  min-height: 100%;
}

body {
  font-family: Arial, sans-serif;
}

img {
  max-width: 100%;
}

button,
input {
  font: inherit;
}

.platform-scene {
  width: 100%;
  min-height: 100vh;
}

.platform-scene:has(> canvas[data-platform-game]) {
  position: relative;
  overflow: hidden;
  height: 100vh;
}

[data-platform-overlay] {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
  pointer-events: none;
  color: #ffffff;
}

[data-platform-overlay] * {
  pointer-events: auto;
}

canvas[data-platform-game] {
  display: block;
  width: 100%;
  height: 100vh;
}

[hidden] {
  display: none !important;
}

/* Advanced Style Rules */
${advancedCSS}
`.trim();

  const html = `<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>PLATFORM Application</title>
  <link rel="stylesheet" href="./style.css" />
</head>
<body>
${body}

${scenes.length > 0 ? compileSceneNavigation(startSceneId) : ""}
${compileScripts(elements, scriptSources, assets)}
</body>
</html>`;

  return { html, css };
}
