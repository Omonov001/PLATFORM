import type { UIElementStyleRules, UIElementStyles } from "../ui/types";

export function createEmptyStyleRules(): UIElementStyleRules {
  return {
    states: {},
    pseudoElements: {},
    mediaQueries: [],
    keyframes: [],
    animation: {},
  };
}

export function normalizeStyleRules(
  rules?: Partial<UIElementStyleRules> | null,
): UIElementStyleRules {
  return {
    states: {
      ...(rules?.states ?? {}),
    },

    pseudoElements: {
      ...(rules?.pseudoElements ?? {}),
    },

    mediaQueries: (rules?.mediaQueries ?? []).map((rule) => ({
      id: rule.id,
      query: rule.query,
      styles: { ...(rule.styles ?? {}) },
    })),

    keyframes: (rules?.keyframes ?? []).map((keyframe) => ({
      id: keyframe.id,
      name: keyframe.name,
      frames: (keyframe.frames ?? []).map((frame) => ({
        id: frame.id,
        selector: frame.selector,
        styles: { ...(frame.styles ?? {}) },
      })),
    })),

    animation: {
      ...(rules?.animation ?? {}),
    },
  };
}

export function cloneStyleRules(
  rules?: UIElementStyleRules,
): UIElementStyleRules {
  return normalizeStyleRules(rules);
}

export function updateStateStyle(
  rules: UIElementStyleRules,
  state: "hover" | "focus" | "active",
  styles: UIElementStyles,
): UIElementStyleRules {
  return {
    ...rules,
    states: {
      ...rules.states,
      [state]: { ...styles },
    },
  };
}

export function updatePseudoElementStyle(
  rules: UIElementStyleRules,
  pseudo: "before" | "after",
  styles: UIElementStyles,
): UIElementStyleRules {
  return {
    ...rules,
    pseudoElements: {
      ...rules.pseudoElements,
      [pseudo]: { ...styles },
    },
  };
}

export function addMediaQuery(
  rules: UIElementStyleRules,
  query: string,
): UIElementStyleRules {
  const normalizedQuery = query.trim();

  if (!normalizedQuery) return rules;

  return {
    ...rules,
    mediaQueries: [
      ...rules.mediaQueries,
      {
        id: crypto.randomUUID(),
        query: normalizedQuery,
        styles: {},
      },
    ],
  };
}

export function updateMediaQuery(
  rules: UIElementStyleRules,
  id: string,
  updates: {
    query?: string;
    styles?: UIElementStyles;
  },
): UIElementStyleRules {
  return {
    ...rules,
    mediaQueries: rules.mediaQueries.map((rule) =>
      rule.id === id
        ? {
            ...rule,
            ...updates,
            styles: updates.styles ? { ...updates.styles } : rule.styles,
          }
        : rule,
    ),
  };
}

export function removeMediaQuery(
  rules: UIElementStyleRules,
  id: string,
): UIElementStyleRules {
  return {
    ...rules,
    mediaQueries: rules.mediaQueries.filter((rule) => rule.id !== id),
  };
}
