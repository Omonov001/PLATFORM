import registry from "./styleRegistry.json";

export type StyleInputType =
  | "text"
  | "number"
  | "unit"
  | "color"
  | "select"
  | "checkbox"
  | "textarea";

export type StyleProperty = {
  key: string;
  css: string;
  label: string;
  description: string;
  type: StyleInputType;
  default: string;
  options?: string[];
  keywords?: string[];
};

export type StyleCategory = {
  id: string;
  label: string;
  description: string;
  properties: StyleProperty[];
};

export type StyleRegistry = {
  version: number;
  categories: StyleCategory[];
  rules: {
    states: unknown[];
    mediaQueries: unknown[];
    keyframes: unknown[];
    animations: unknown[];
  };
};

const styleRegistry = registry as StyleRegistry;

// Get all categories
export const getStyleCategories = (): StyleCategory[] => {
  return styleRegistry.categories;
};

// Get all CSS properties
export const getAllStyleProperties = (): StyleProperty[] => {
  return styleRegistry.categories.flatMap((category) => category.properties);
};

// Get one CSS property by key
export const getStyleProperty = (key: string): StyleProperty | undefined => {
  return getAllStyleProperties().find((property) => property.key === key);
};

// Get one category by ID
export const getStyleCategory = (
  categoryId: string,
): StyleCategory | undefined => {
  return styleRegistry.categories.find(
    (category) => category.id === categoryId,
  );
};

// Get category of a property
export const getCategoryByProperty = (
  propertyKey: string,
): StyleCategory | undefined => {
  return styleRegistry.categories.find((category) =>
    category.properties.some((property) => property.key === propertyKey),
  );
};

// Search CSS properties
export const searchStyleProperties = (
  query: string,
  categoryId?: string,
): StyleProperty[] => {
  const normalizedQuery = query.trim().toLowerCase();

  let properties = categoryId
    ? (getStyleCategory(categoryId)?.properties ?? [])
    : getAllStyleProperties();

  if (!normalizedQuery) {
    return properties;
  }

  return properties.filter((property) => {
    const searchableText = [
      property.key,
      property.css,
      property.label,
      property.description,
      ...(property.keywords ?? []),
    ]
      .join(" ")
      .toLowerCase();

    return searchableText.includes(normalizedQuery);
  });
};

// Get complete registry
export const getStyleRegistry = (): StyleRegistry => {
  return styleRegistry;
};

// Get all category IDs
export const getStyleCategoryIds = (): string[] => {
  return styleRegistry.categories.map((category) => category.id);
};

// Get properties count
export const getStylePropertyCount = (): number => {
  return getAllStyleProperties().length;
};

// Get category property count
export const getCategoryPropertyCount = (categoryId: string): number => {
  return getStyleCategory(categoryId)?.properties.length ?? 0;
};
