import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";
import type { UIElement, UIElementType } from "../../engine/ui/types";
import type { MovePosition } from "../../engine/ui/useUI";
import type { GameObject, ShapeKind } from "../../engine/game/types";
import ContextMenu, { type MenuItem } from "../common/ContextMenu";
import Icon, { type IconName } from "../common/Icon";

export type Target = { elementId?: string; objectId?: string; sceneId?: string };

export type HierarchyActions = {
  addObject: (kind: ShapeKind, preset: "" | "ground" | "dynamic", sceneId?: string) => void;
  addElement: (type: UIElementType, target: Target) => void;
  addScene: (is2D: boolean) => void;
  rename: (target: Target, name: string) => void;
  duplicate: (target: Target) => void;
  copy: (target: Target) => void;
  paste: () => void;
  remove: (target: Target) => void;
  reorder: (sceneId: string, objectId: string, toIndex: number) => void;
};

type UIHierarchyProps = {
  elements: UIElement[];
  selectedId: string | null;
  selectedObjectId: string | null;
  activeSceneId: string | null;
  disabled: boolean;
  actions: HierarchyActions;
  onSelect: (id: string) => void;
  onSelectObject: (sceneId: string, objectId: string) => void;
  onMove: (draggedId: string, targetId: string | null, position: MovePosition) => void;
};

const OBJECT_ICONS: Record<ShapeKind, IconName> = {
  rect: "square",
  circle: "circle",
  sprite: "image",
  text: "text",
};

function elementIcon(element: UIElement): IconName {
  if (element.type === "scene") return element.game ? "game" : "scene";
  if (element.type === "button") return "button";
  if (element.type === "input") return "input";
  if (element.type === "img") return "image";
  if (element.type === "link") return "link";
  if (/^(h[1-6]|p|span)$/.test(element.type)) return "text";
  return "box";
}

type DropTarget = {
  id: string | null;
  position: MovePosition;
};

type ActiveDrag = {
  id: string;
  pointerId: number;
};

function findDropTarget(
  x: number,
  y: number,
  draggedId: string,
): DropTarget | null {
  const hovered = document.elementFromPoint(x, y);

  if (!hovered) return null;

  const row = hovered.closest<HTMLElement>("[data-hierarchy-id]");

  if (row) {
    const targetId = row.dataset.hierarchyId;

    if (!targetId || targetId === draggedId) return null;

    const rect = row.getBoundingClientRect();
    const relativeY = (y - rect.top) / Math.max(rect.height, 1);

    let position: MovePosition = "inside";

    if (relativeY < 0.25) position = "before";
    else if (relativeY > 0.75) position = "after";

    return { id: targetId, position };
  }

  const root = hovered.closest("[data-hierarchy-root]");

  if (root) {
    return { id: null, position: "root" };
  }

  return null;
}

export default function UIHierarchy({
  elements,
  selectedId,
  selectedObjectId,
  activeSceneId,
  disabled,
  actions,
  onSelect,
  onSelectObject,
  onMove,
}: UIHierarchyProps) {
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; target: Target } | null>(null);
  const [renaming, setRenaming] = useState<Target | null>(null);

  const dragRef = useRef<(ActiveDrag & { x: number; y: number; moved: boolean }) | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);

  const childrenMap = useMemo(() => {
    const map = new Map<string | null, UIElement[]>();

    for (const element of elements) {
      const parentId = element.parentId;
      const children = map.get(parentId) ?? [];
      children.push(element);
      map.set(parentId, children);
    }

    for (const parent of elements) {
      const children = map.get(parent.id);
      if (!children) continue;

      const order = new Map(
        (parent.children ?? []).map((id, index) => [id, index]),
      );

      children.sort(
        (a, b) =>
          (order.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
          (order.get(b.id) ?? Number.MAX_SAFE_INTEGER),
      );
    }

    return map;
  }, [elements]);

  useEffect(() => {
    if (!selectedId) return;

    const selected = elements.find((item) => item.id === selectedId);
    if (!selected) return;

    setCollapsedIds((previous) => {
      const next = new Set(previous);
      let parentId = selected.parentId;

      while (parentId) {
        next.delete(parentId);

        const parent = elements.find((item) => item.id === parentId);

        parentId = parent?.parentId ?? null;
      }

      return next;
    });
  }, [selectedId, elements]);

  function clearDrag() {
    dragRef.current = null;
    setDraggedId(null);
    setDropTarget(null);
  }

  // Qatorni o'zidan sudraladi (Unity'dagi kabi)
  function startDrag(event: PointerEvent, id: string) {
    if (event.button !== 0 || disabled) return;
    dragRef.current = { id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  }

  useEffect(() => {
    function move(event: globalThis.PointerEvent) {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;

      drag.moved = true;
      setDraggedId(drag.id);
      setDropTarget(findDropTarget(event.clientX, event.clientY, drag.id));
    }

    function up(event: globalThis.PointerEvent) {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;

      const target = drag.moved ? findDropTarget(event.clientX, event.clientY, drag.id) : null;
      if (target) {
        // 2D obyektlar faqat o'z sahnasi ichida o'rin almashadi
        const scene = elements.find((item) => item.game?.objects.some((object) => object.id === drag.id));
        if (scene) {
          const index = scene.game!.objects.findIndex((object) => object.id === target.id);
          if (index >= 0) actions.reorder(scene.id, drag.id, index);
        } else if (!elements.some((item) => item.game?.objects.some((object) => object.id === target.id))) {
          onMove(drag.id, target.id, target.position);
        }
      }
      clearDrag();
    }

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", clearDrag);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", clearDrag);
    };
  }, [onMove, elements, actions]);

  // F2 — nomini o'zgartirish
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.key !== "F2" || disabled) return;
      if (selectedObjectId) setRenaming({ objectId: selectedObjectId });
      else if (selectedId) setRenaming({ elementId: selectedId });
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [selectedId, selectedObjectId, disabled]);

  function toggle(id: string) {
    setCollapsedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function openMenu(event: MouseEvent, target: Target) {
    event.preventDefault();
    event.stopPropagation();
    if (disabled) return;

    if (target.objectId) onSelectObject(target.sceneId!, target.objectId);
    else if (target.elementId) onSelect(target.elementId);

    setMenu({ x: event.clientX, y: event.clientY, target });
  }

  function menuItems(target: Target): MenuItem[] {
    const object = (label: string, kind: ShapeKind, preset: "" | "ground" | "dynamic" = ""): MenuItem => ({
      label,
      onClick: () => actions.addObject(kind, preset, target.sceneId),
    });
    const ui = (label: string, type: UIElementType): MenuItem => ({
      label,
      onClick: () => actions.addElement(type, target),
    });
    const element = elements.find((item) => item.id === target.elementId);
    const selected = Boolean(target.elementId || target.objectId);
    const isScene = element?.type === "scene";

    return [
      {
        label: "2D Object",
        children: [
          object("Square", "rect"),
          object("Circle", "circle"),
          object("Sprite", "sprite"),
          object("Text", "text"),
          "-",
          object("Static Ground", "rect", "ground"),
          object("Dynamic Body", "rect", "dynamic"),
        ],
      },
      {
        label: "UI",
        children: [
          {
            label: "Text",
            children: (["h1", "h2", "h3", "h4", "h5", "h6", "p", "span"] as const).map((type) =>
              ui(type === "p" ? "Paragraph" : type === "span" ? "Span" : `Heading ${type[1]}`, type),
            ),
          },
          ui("Button", "button"),
          ui("Input Field", "input"),
          ui("Image", "img"),
          ui("Link", "link"),
          "-",
          ui("Panel (div)", "div"),
          ui("Section", "section"),
          ui("Header", "header"),
          ui("Footer", "footer"),
        ],
      },
      {
        label: "Scene",
        children: [
          { label: "UI Scene", onClick: () => actions.addScene(false) },
          { label: "2D Scene", onClick: () => actions.addScene(true) },
        ],
      },
      "-",
      { label: "Rename", shortcut: "F2", disabled: !selected, onClick: () => setRenaming(target) },
      { label: "Duplicate", shortcut: "Ctrl+D", disabled: !selected || isScene, onClick: () => actions.duplicate(target) },
      { label: "Copy", shortcut: "Ctrl+C", disabled: !selected || isScene, onClick: () => actions.copy(target) },
      { label: "Paste", shortcut: "Ctrl+V", onClick: actions.paste },
      "-",
      { label: "Delete", shortcut: "Del", disabled: !selected, onClick: () => actions.remove(target) },
    ];
  }

  function label(target: Target, name: string) {
    const editing =
      renaming &&
      (target.objectId ? renaming.objectId === target.objectId : renaming.elementId === target.elementId);

    if (!editing) return <span className="pf-name">{name}</span>;

    return (
      <input
        className="pf-rename"
        autoFocus
        defaultValue={name}
        onFocus={(event) => event.target.select()}
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            event.currentTarget.value = name;
            event.currentTarget.blur();
          }
        }}
        onBlur={(event) => {
          const value = event.target.value.trim();
          setRenaming(null);
          if (value && value !== name) actions.rename(target, value);
        }}
      />
    );
  }

  const visited = new Set<string>();

  function markDescendants(id: string) {
    for (const child of childrenMap.get(id) ?? []) {
      if (visited.has(child.id)) continue;
      visited.add(child.id);
      markDescendants(child.id);
    }
  }

  function renderObject(scene: UIElement, object: GameObject, depth: number) {
    return (
      <div
        key={object.id}
        data-hierarchy-id={object.id}
        className={`pf-node${selectedObjectId === object.id ? " selected" : ""}${object.hidden ? " dim" : ""}${
          dropTarget?.id === object.id ? " drop" : ""
        }`}
        style={{ paddingLeft: 6 + depth * 14 }}
        onPointerDown={(event) => startDrag(event, object.id)}
        onClick={() => onSelectObject(scene.id, object.id)}
        onDoubleClick={() => setRenaming({ objectId: object.id })}
        onContextMenu={(event) => openMenu(event, { objectId: object.id, sceneId: scene.id })}
      >
        <span className="pf-twisty" />
        <Icon name={OBJECT_ICONS[object.kind]} />
        {label({ objectId: object.id, sceneId: scene.id }, object.name)}
      </div>
    );
  }

  function renderElement(element: UIElement, depth: number, sceneId?: string) {
    if (visited.has(element.id)) return null;
    visited.add(element.id);

    const children = childrenMap.get(element.id) ?? [];
    const objects = element.game?.objects ?? [];
    const hasChildren = children.length + objects.length > 0;
    const isCollapsed = collapsedIds.has(element.id);
    const isScene = element.type === "scene";
    const owner = isScene ? element.id : sceneId;
    if (isCollapsed) markDescendants(element.id);

    const classes = ["pf-node"];
    if (isScene) classes.push("pf-scene");
    if (activeSceneId === element.id) classes.push("current");
    if (selectedId === element.id && !selectedObjectId) classes.push("selected");
    if (draggedId === element.id) classes.push("dim");
    if (dropTarget?.id === element.id) classes.push(`drop-${dropTarget.position}`);

    return (
      <div key={element.id}>
        <div
          data-hierarchy-id={element.id}
          className={classes.join(" ")}
          style={{ paddingLeft: 6 + depth * 14 }}
          onPointerDown={(event) => startDrag(event, element.id)}
          onClick={() => onSelect(element.id)}
          onDoubleClick={() => setRenaming({ elementId: element.id })}
          onContextMenu={(event) => openMenu(event, { elementId: element.id, sceneId: owner })}
        >
          <span
            className={`pf-twisty${hasChildren && !isCollapsed ? " open" : ""}`}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              toggle(element.id);
            }}
          >
            {hasChildren && <Icon name="chevron" size={10} />}
          </span>
          <Icon name={elementIcon(element)} />
          {label({ elementId: element.id }, element.name)}
        </div>

        {!isCollapsed && (
          <>
            {objects.map((object) => renderObject(element, object, depth + 1))}
            {children.map((child) => renderElement(child, depth + 1, owner))}
          </>
        )}
      </div>
    );
  }

  const roots = childrenMap.get(null) ?? [];

  return (
    <aside className="ui-hierarchy">
      <div className="pf-panel-title">
        <span>Hierarchy</span>
        <button
          type="button"
          title="Create"
          aria-label="Create"
          disabled={disabled}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            setMenu({ x: box.left, y: box.bottom + 3, target: { sceneId: activeSceneId ?? undefined } });
          }}
        >
          <Icon name="plus" size={13} />
        </button>
      </div>

      <div
        className="pf-tree"
        data-hierarchy-root
        onContextMenu={(event) => openMenu(event, { sceneId: activeSceneId ?? undefined })}
      >
        {roots.map((element) => renderElement(element, 0))}
        {elements.filter((element) => !visited.has(element.id)).map((element) => renderElement(element, 0))}
        {elements.length === 0 && <p className="ui-hierarchy-empty">O'ng tugmani bosing</p>}
      </div>

      {menu && <ContextMenu x={menu.x} y={menu.y} items={menuItems(menu.target)} onClose={closeMenu} />}
    </aside>
  );
}
