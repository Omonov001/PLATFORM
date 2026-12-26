import type { UIElement, UIElementStyles, UIStyleKeyframe } from "../ui/types";

import { getAllStyleProperties } from "./styleManager";

const registryCSS = new Map(
  getAllStyleProperties().map((property) => [property.key, property.css]),
);

function camelToKebab(value: string): string {
  if (value.startsWith("--")) return value;

  return value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function compileDeclarations(
  styles: UIElementStyles,
  important = false,
  animationName?: (name: string) => string,
): string {
  const declarations: string[] = [];
  const suffix = important ? " !important" : "";

  for (const [key, rawValue] of Object.entries(styles ?? {})) {
    if (
      rawValue === undefined ||
      rawValue === null ||
      rawValue === "" ||
      key === "rotation"
    ) {
      continue;
    }

    let value = rawValue;

    if (key === "animationName" && animationName) {
      value = animationName(rawValue);
    }

    const cssProperty = registryCSS.get(key) ?? camelToKebab(key);

    declarations.push(`${cssProperty}: ${value}${suffix}`);
  }

  if (styles.rotation) {
    declarations.push(`transform: rotate(${styles.rotation})${suffix}`);
  }

  return declarations.join("; ");
}

function createSelector(id: string): string {
  const safeId = id.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

  return `[data-platform-element="${safeId}"]`;
}

function createKeyframeName(elementId: string, name: string): string {
  const safeElementId = elementId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const safeName = name.replace(/[^a-zA-Z0-9_-]/g, "_");

  return `platform_${safeElementId}_${safeName}`;
}

function resolveAnimationName(element: UIElement, name: string): string {
  const keyframe = element.styleRules?.keyframes?.find(
    (item) => item.name === name,
  );

  if (!keyframe) return "none";

  return createKeyframeName(element.id, keyframe.name);
}

function compileStateRules(
  selector: string,
  states: NonNullable<NonNullable<UIElement["styleRules"]>["states"]>,
): string[] {
  const output: string[] = [];

  for (const state of ["hover", "focus", "active"] as const) {
    const styles = states?.[state];

    if (!styles || Object.keys(styles).length === 0) continue;

    const declarations = compileDeclarations(styles, true);

    if (!declarations) continue;

    output.push(`${selector}:${state} { ${declarations}; }`);
  }

  return output;
}

function compilePseudoRules(
  selector: string,
  pseudoElements: NonNullable<
    NonNullable<UIElement["styleRules"]>["pseudoElements"]
  >,
): string[] {
  const output: string[] = [];

  for (const pseudo of ["before", "after"] as const) {
    const styles = pseudoElements?.[pseudo];

    if (!styles || Object.keys(styles).length === 0) continue;

    const declarations = compileDeclarations({
      content: '""',
      ...styles,
    });

    if (!declarations) continue;

    output.push(`${selector}::${pseudo} { ${declarations}; }`);
  }

  return output;
}

function compileMediaRules(
  selector: string,
  mediaQueries: NonNullable<UIElement["styleRules"]>["mediaQueries"],
): string[] {
  const output: string[] = [];

  for (const rule of mediaQueries ?? []) {
    const query = rule.query?.trim();

    if (!query) continue;

    const declarations = compileDeclarations(rule.styles, true);

    if (!declarations) continue;

    output.push(`
@media ${query} {
  ${selector} {
    ${declarations};
  }
}`);
  }

  return output;
}

function compileKeyframes(
  element: UIElement,
  keyframes: UIStyleKeyframe[],
): string[] {
  const output: string[] = [];

  for (const keyframe of keyframes ?? []) {
    const name = keyframe.name.trim();

    if (!name) continue;

    const cssName = createKeyframeName(element.id, name);
    const frameRules: string[] = [];

    for (const frame of keyframe.frames ?? []) {
      const selector = frame.selector.trim();

      if (!/^(from|to|\d{1,3}(?:\.\d+)?%)$/i.test(selector)) {
        continue;
      }

      const percentage = Number.parseFloat(selector);

      if (selector.endsWith("%") && (percentage < 0 || percentage > 100)) {
        continue;
      }

      const declarations = compileDeclarations(frame.styles);

      if (!declarations) continue;

      frameRules.push(`  ${selector} { ${declarations}; }`);
    }

    if (frameRules.length === 0) continue;

    output.push(`
@keyframes ${cssName} {
${frameRules.join("\n")}
}`);
  }

  return output;
}

export function compileElementStyleRules(element: UIElement): string {
  const rules = element.styleRules;

  if (!rules) return "";

  const selector = createSelector(element.id);

  const animationStyles = rules.animation ?? {};

  const animationDeclarations = compileDeclarations(
    animationStyles,
    false,
    (name) => resolveAnimationName(element, name),
  );

  const output = [
    ...compileStateRules(selector, rules.states),
    ...compilePseudoRules(selector, rules.pseudoElements),
    ...compileMediaRules(selector, rules.mediaQueries),
  ];

  if (animationDeclarations) {
    output.push(`${selector} { ${animationDeclarations}; }`);
  }

  return output.join("\n");
}

export function compileAllStyleRules(elements: UIElement[]): string {
  const keyframeCSS = elements
    .flatMap((element) =>
      compileKeyframes(element, element.styleRules?.keyframes ?? []),
    )
    .join("\n\n");

  const elementCSS = elements
    .map(compileElementStyleRules)
    .filter(Boolean)
    .join("\n\n");

  return [keyframeCSS, elementCSS].filter(Boolean).join("\n\n");
}
