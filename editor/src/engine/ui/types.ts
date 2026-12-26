export type UIElementType =
  | "scene"
  | "link"
  | "div"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "p"
  | "span"
  | "button"
  | "input"
  | "img"
  | "section"
  | "header"
  | "footer";

export type UIElementStyles = Record<string, string>;

export type UIStyleKeyframe = {
  id: string;
  name: string;
  frames: Array<{
    id: string;
    selector: string;
    styles: UIElementStyles;
  }>;
};

export type UIElementStyleRules = {
  states: {
    hover?: UIElementStyles;
    focus?: UIElementStyles;
    active?: UIElementStyles;
  };

  pseudoElements: {
    before?: UIElementStyles;
    after?: UIElementStyles;
  };

  mediaQueries: Array<{
    id: string;
    query: string;
    styles: UIElementStyles;
  }>;

  /** Custom CSS keyframe animations. */
  keyframes?: UIStyleKeyframe[];

  /** Animation properties applied to this element. */
  animation?: UIElementStyles;
};

export type UIElement = {
  id: string;
  type: UIElementType;
  name: string;
  text: string;
  src: string;

  parentId: string | null;
  children: string[];

  targetSceneId?: string | null;

  /** Assets ichidagi script fayllar nomi (.ts / .js). */
  scripts?: string[];

  styles: UIElementStyles;

  /**
   * Advanced CSS rules.
   * Optional for compatibility with older project files.
   */
  styleRules?: UIElementStyleRules;
};
