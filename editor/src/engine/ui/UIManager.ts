import type { UIElement, UIElementType } from "./types";

export class UIManager {
  private elements: UIElement[] = [];

  getElements(): UIElement[] {
    return this.elements;
  }

  addElement(type: UIElementType, parentId: string | null = null): UIElement {
    const defaults: Record<UIElementType, string> = {
      scene: "Scene",
      link: "Link",
      div: "Container",
      h1: "Heading 1",
      h2: "Heading 2",
      h3: "Heading 3",
      h4: "Heading 4",
      h5: "Heading 5",
      h6: "Heading 6",
      p: "Paragraph",
      span: "Text",
      button: "Button",
      input: "",
      img: "",
      section: "Section",
      header: "Header",
      footer: "Footer",
    };

    const element: UIElement = {
      id: crypto.randomUUID(),
      type,
      name: type,
      text: defaults[type],
      src: "",
      parentId,
      children: [],
      targetSceneId: type === "link" ? null : undefined,
      styles: {
        width: "auto",
        height: "auto",

        position: "relative",
        top: "0px",
        left: "0px",
        rotation: "0deg",

        display: "block",
        flexDirection: "row",
        justifyContent: "flex-start",
        alignItems: "stretch",
        gap: "0px",

        color: "#000000",
        backgroundColor: "transparent",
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
      },
    };

    this.elements.push(element);

    if (parentId) {
      const parent = this.elements.find((item) => item.id === parentId);

      if (parent) {
        parent.children.push(element.id);
      } else {
        element.parentId = null;
      }
    }

    return element;
  }

  removeElement(id: string): void {
    const element = this.elements.find((item) => item.id === id);

    if (!element) return;

    [...element.children].forEach((childId) => {
      this.removeElement(childId);
    });

    if (element.parentId) {
      const parent = this.elements.find((item) => item.id === element.parentId);

      if (parent) {
        parent.children = parent.children.filter((childId) => childId !== id);
      }
    }

    this.elements = this.elements.filter((item) => item.id !== id);
  }

  updateElement(id: string, updates: Partial<UIElement>): void {
    const element = this.elements.find((item) => item.id === id);

    if (!element) return;

    Object.assign(element, updates);
  }

  clear(): void {
    this.elements = [];
  }
}
