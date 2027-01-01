import { useCallback, useRef, useState } from "react";
import type { UIElement, UIElementType } from "./types";
import { makePrefab, remapActions, syncPrefabs, unlinkPrefab } from "./prefab";

import {
  cloneStyleRules,
  createEmptyStyleRules,
} from "../styles/styleFunctions";

export type MovePosition = "before" | "after" | "inside" | "root";

const HISTORY_LIMIT = 100;

const defaultTexts: Record<UIElementType, string> = {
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

const defaultStyles: UIElement["styles"] = {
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
};

type ClipboardData = {
  rootId: string;
  elements: UIElement[];
};

function cloneElements(elements: UIElement[]): UIElement[] {
  return elements.map((element) => ({
    ...element,
    children: [...(element.children ?? [])],
    styles: { ...element.styles },
    styleRules: cloneStyleRules(element.styleRules),
  }));
}

function moveElements(
  current: UIElement[],
  draggedId: string,
  targetId: string | null,
  position: MovePosition,
): UIElement[] {
  const dragged = current.find((item) => item.id === draggedId);

  if (!dragged) return current;
  if (targetId === draggedId) return current;

  const target = targetId ? current.find((item) => item.id === targetId) : null;

  if (targetId && !target) return current;

  if (
    dragged.type === "scene" &&
    position !== "root" &&
    position !== "before" &&
    position !== "after"
  ) {
    return current;
  }

  if (
    dragged.type !== "scene" &&
    target?.type === "scene" &&
    (position === "before" || position === "after")
  ) {
    return current;
  }

  if (dragged.type === "scene" && position === "inside") {
    return current;
  }

  if (target) {
    let parentId = target.id;

    while (parentId) {
      if (parentId === draggedId) return current;

      const parent = current.find((item) => item.id === parentId);
      parentId = parent?.parentId ?? "";
    }
  }

  const newParentId =
    position === "root"
      ? null
      : position === "inside"
        ? target!.id
        : (target?.parentId ?? null);

  const parent = newParentId
    ? current.find((item) => item.id === newParentId)
    : null;

  if (newParentId && !parent) return current;

  if (parent?.type === "scene" && dragged.type === "scene") {
    return current;
  }

  let siblingIds: string[];

  if (newParentId) {
    const actualChildren = current
      .filter((item) => item.parentId === newParentId && item.id !== draggedId)
      .map((item) => item.id);

    const savedOrder = (parent?.children ?? []).filter((id) =>
      actualChildren.includes(id),
    );

    siblingIds = [
      ...savedOrder,
      ...actualChildren.filter((id) => !savedOrder.includes(id)),
    ];
  } else {
    siblingIds = current
      .filter((item) => item.parentId === null && item.id !== draggedId)
      .map((item) => item.id);
  }

  let insertIndex = siblingIds.length;

  if (
    target &&
    (position === "before" || position === "after") &&
    target.parentId === newParentId
  ) {
    const targetIndex = siblingIds.indexOf(target.id);

    if (targetIndex !== -1) {
      insertIndex = position === "before" ? targetIndex : targetIndex + 1;
    }
  }

  siblingIds.splice(insertIndex, 0, draggedId);

  let updated = current.map((item) => ({
    ...item,
    parentId: item.id === draggedId ? newParentId : item.parentId,
    children: (item.children ?? []).filter((childId) => childId !== draggedId),
  }));

  if (newParentId) {
    updated = updated.map((item) =>
      item.id === newParentId ? { ...item, children: siblingIds } : item,
    );
  }

  if (!newParentId) {
    const rootElements = new Map(
      updated
        .filter((item) => item.parentId === null)
        .map((item) => [item.id, item]),
    );

    const rootSlots = updated
      .map((item, index) => (item.parentId === null ? index : -1))
      .filter((index) => index !== -1);

    rootSlots.forEach((slot, index) => {
      const root = rootElements.get(siblingIds[index]);

      if (root) {
        updated[slot] = root;
      }
    });
  }

  return updated;
}

export function useUI() {
  const [elements, setElementsState] = useState<UIElement[]>([]);
  const elementsRef = useRef<UIElement[]>([]);

  const pastRef = useRef<UIElement[][]>([]);
  const futureRef = useRef<UIElement[][]>([]);

  // Clipboard
  const clipboardRef = useRef<ClipboardData | null>(null);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const syncHistoryButtons = useCallback(() => {
    setCanUndo(pastRef.current.length > 0);
    setCanRedo(futureRef.current.length > 0);
  }, []);

  const commit = useCallback(
    (nextElements: UIElement[]) => {
      const current = elementsRef.current;
      const synced = syncPrefabs(current, nextElements);

      if (JSON.stringify(current) === JSON.stringify(synced)) {
        return;
      }

      pastRef.current = [...pastRef.current, cloneElements(current)].slice(
        -HISTORY_LIMIT,
      );

      futureRef.current = [];

      const snapshot = cloneElements(synced);

      elementsRef.current = snapshot;
      setElementsState(snapshot);

      syncHistoryButtons();
    },
    [syncHistoryButtons],
  );

  const setElements = useCallback(
    (nextElements: UIElement[] | ((previous: UIElement[]) => UIElement[])) => {
      const resolved =
        typeof nextElements === "function"
          ? nextElements(elementsRef.current)
          : nextElements;

      const snapshot = cloneElements(resolved);

      elementsRef.current = snapshot;
      pastRef.current = [];
      futureRef.current = [];
      clipboardRef.current = null;

      setElementsState(snapshot);
      syncHistoryButtons();
    },
    [syncHistoryButtons],
  );

  const undo = useCallback(() => {
    if (pastRef.current.length === 0) return;

    const previous = pastRef.current[pastRef.current.length - 1];

    pastRef.current = pastRef.current.slice(0, -1);

    futureRef.current = [
      cloneElements(elementsRef.current),
      ...futureRef.current,
    ].slice(0, HISTORY_LIMIT);

    const snapshot = cloneElements(previous);

    elementsRef.current = snapshot;
    setElementsState(snapshot);

    syncHistoryButtons();
  }, [syncHistoryButtons]);

  const redo = useCallback(() => {
    if (futureRef.current.length === 0) return;

    const next = futureRef.current[0];

    futureRef.current = futureRef.current.slice(1);

    pastRef.current = [
      ...pastRef.current,
      cloneElements(elementsRef.current),
    ].slice(-HISTORY_LIMIT);

    const snapshot = cloneElements(next);

    elementsRef.current = snapshot;
    setElementsState(snapshot);

    syncHistoryButtons();
  }, [syncHistoryButtons]);

  function addElement(type: UIElementType, parentId: string | null = null) {
    const current = elementsRef.current;

    if (type === "scene") {
      parentId = null;
    }

    const parent = parentId
      ? current.find((element) => element.id === parentId)
      : null;

    const actualParentId = parent && parent.type !== "link" ? parent.id : null;

    const element: UIElement = {
      id: crypto.randomUUID(),
      type,
      name: type === "scene" ? "Scene" : type,
      text: defaultTexts[type],
      src: "",
      parentId: actualParentId,
      children: [],
      targetSceneId: type === "link" ? null : undefined,
      styles: { ...defaultStyles },
      styleRules: createEmptyStyleRules(),
    };

    const updated = [...current, element];

    const finalElements = actualParentId
      ? updated.map((item) =>
          item.id === actualParentId
            ? {
                ...item,
                children: [...(item.children ?? []), element.id],
              }
            : item,
        )
      : updated;

    commit(finalElements);

    return element;
  }

  /** Shablon kabi bir nechta elementni birdan qo'shish. */
  function appendElements(added: UIElement[]) {
    const completed = added.map((element) => ({
      ...element,
      styles: { ...defaultStyles, ...element.styles },
      styleRules: createEmptyStyleRules(),
    }));

    commit([...elementsRef.current, ...completed]);
  }

  function removeElement(id: string) {
    const current = elementsRef.current;
    const idsToRemove = new Set<string>();

    function collectChildren(elementId: string) {
      if (idsToRemove.has(elementId)) return;

      idsToRemove.add(elementId);

      const element = current.find((item) => item.id === elementId);

      element?.children?.forEach(collectChildren);
    }

    collectChildren(id);

    if (!current.some((item) => idsToRemove.has(item.id))) {
      return;
    }

    const updated = current
      .filter((element) => !idsToRemove.has(element.id))
      .map((element) => ({
        ...element,

        children: (element.children ?? []).filter(
          (childId) => !idsToRemove.has(childId),
        ),

        targetSceneId:
          element.targetSceneId && idsToRemove.has(element.targetSceneId)
            ? null
            : element.targetSceneId,
      }));

    commit(updated);
  }

  function updateElement(id: string, updates: Partial<UIElement>) {
    const updated = elementsRef.current.map((element) =>
      element.id === id
        ? {
            ...element,
            ...updates,
            styles: updates.styles ?? element.styles,
            styleRules:
              updates.styleRules !== undefined
                ? cloneStyleRules(updates.styleRules)
                : element.styleRules,
          }
        : element,
    );

    commit(updated);
  }

  function moveElement(
    draggedId: string,
    targetId: string | null,
    position: MovePosition,
  ) {
    const updated = moveElements(
      elementsRef.current,
      draggedId,
      targetId,
      position,
    );

    commit(updated);
  }

  // COPY
  function copyElement(id: string) {
    const current = elementsRef.current;
    const root = current.find((element) => element.id === id);

    // Scene nusxalanmaydi
    if (!root || root.type === "scene") return;

    const ids = new Set<string>();

    function collect(elementId: string) {
      if (ids.has(elementId)) return;

      const element = current.find((item) => item.id === elementId);
      if (!element) return;

      ids.add(elementId);

      element.children?.forEach(collect);
    }

    collect(id);

    const copiedElements = current.filter((element) => ids.has(element.id));

    clipboardRef.current = {
      rootId: id,
      elements: cloneElements(copiedElements),
    };
  }

  // CUT
  function cutElement(id: string) {
    const root = elementsRef.current.find((element) => element.id === id);

    // Scene kesilmaydi
    if (!root || root.type === "scene") return;

    copyElement(id);
    removeElement(id);
  }

  // PASTE
  function pasteElement(): string | null {
    const clipboard = clipboardRef.current;

    if (!clipboard) return null;

    const current = elementsRef.current;

    const originalRoot = clipboard.elements.find(
      (element) => element.id === clipboard.rootId,
    );

    if (!originalRoot || originalRoot.type === "scene") return null;

    // Asl parent mavjud bo'lsa, shu joyga joylashtiramiz.
    const originalParent = originalRoot.parentId
      ? current.find((element) => element.id === originalRoot.parentId)
      : null;

    const parentId =
      originalRoot.parentId && originalParent ? originalParent.id : null;

    // Link ichiga element joylashtirilmaydi.
    if (originalParent?.type === "link") return null;

    // Har bir nusxalangan elementga yangi ID beramiz.
    const idMap = new Map<string, string>();

    clipboard.elements.forEach((element) => {
      idMap.set(element.id, crypto.randomUUID());
    });

    const newRootId = idMap.get(clipboard.rootId);

    if (!newRootId) return null;

    const pastedElements: UIElement[] = clipboard.elements.map((element) => ({
      ...element,

      id: idMap.get(element.id)!,

      parentId:
        element.id === clipboard.rootId
          ? parentId
          : element.parentId
            ? (idMap.get(element.parentId) ?? parentId)
            : parentId,

      children: (element.children ?? [])
        .map((childId) => idMap.get(childId))
        .filter((childId): childId is string => Boolean(childId)),

      styles: { ...element.styles },
      styleRules: cloneStyleRules(element.styleRules),
      actions: remapActions(element, idMap),
    }));

    let updated = [...current, ...pastedElements];

    // Yangi root elementni parent children ro'yxatiga qo'shamiz.
    if (parentId) {
      updated = updated.map((element) =>
        element.id === parentId
          ? {
              ...element,
              children: [...(element.children ?? []), newRootId],
            }
          : element,
      );
    }

    commit(updated);

    return newRootId;
  }

  function createPrefab(id: string) {
    commit(makePrefab(elementsRef.current, id));
  }

  function detachPrefab(id: string) {
    commit(unlinkPrefab(elementsRef.current, id));
  }

  /** Nusxa asl elementdan sal pastga-o'ngga qo'yiladi. */
  function duplicatePrefab(id: string): string | null {
    const previous = clipboardRef.current;

    copyElement(id);
    const pasted = pasteElement();
    clipboardRef.current = previous;

    const copy = elementsRef.current.find((element) => element.id === pasted);

    if (copy) {
      const shift = (value: string) => `${(parseFloat(value) || 0) + 20}px`;

      updateElement(copy.id, {
        styles: {
          ...copy.styles,
          position: copy.styles.position === "static" ? "relative" : copy.styles.position,
          left: shift(copy.styles.left),
          top: shift(copy.styles.top),
        },
      });
    }

    return pasted;
  }

  return {
    elements,
    createPrefab,
    detachPrefab,
    duplicatePrefab,
    setElements,
    addElement,
    appendElements,
    removeElement,
    updateElement,
    moveElement,

    // Clipboard
    copyElement,
    cutElement,
    pasteElement,

    // History
    undo,
    redo,
    canUndo,
    canRedo,
  };
}
