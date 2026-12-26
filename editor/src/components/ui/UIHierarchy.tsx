import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import type { UIElement } from "../../engine/ui/types";
import type { MovePosition } from "../../engine/ui/useUI";

type UIHierarchyProps = {
  elements: UIElement[];
  selectedId: string | null;
  activeSceneId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onActivateScene: (id: string) => void;
  onMove: (
    draggedId: string,
    targetId: string | null,
    position: MovePosition,
  ) => void;
};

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
  activeSceneId,
  onSelect,
  onRemove,
  onActivateScene,
  onMove,
}: UIHierarchyProps) {
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(
    () => new Set(),
  );

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);

  const dragRef = useRef<ActiveDrag | null>(null);
  const dropTargetRef = useRef<DropTarget | null>(null);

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

  function updateDropTarget(target: DropTarget | null) {
    dropTargetRef.current = target;
    setDropTarget(target);
  }

  function clearDrag() {
    dragRef.current = null;
    dropTargetRef.current = null;
    setDraggedId(null);
    setDropTarget(null);
  }

  function startPointerDrag(
    event: PointerEvent<HTMLButtonElement>,
    id: string,
  ) {
    if (event.button !== 0) return;

    event.preventDefault();
    event.stopPropagation();

    dragRef.current = {
      id,
      pointerId: event.pointerId,
    };

    setDraggedId(id);
    updateDropTarget(null);
  }

  useEffect(() => {
    function handlePointerMove(event: globalThis.PointerEvent) {
      const activeDrag = dragRef.current;

      if (!activeDrag || activeDrag.pointerId !== event.pointerId) {
        return;
      }

      event.preventDefault();

      const target = findDropTarget(
        event.clientX,
        event.clientY,
        activeDrag.id,
      );

      updateDropTarget(target);
    }

    function handlePointerUp(event: globalThis.PointerEvent) {
      const activeDrag = dragRef.current;

      if (!activeDrag || activeDrag.pointerId !== event.pointerId) {
        return;
      }

      const target = findDropTarget(
        event.clientX,
        event.clientY,
        activeDrag.id,
      );

      if (target) {
        onMove(activeDrag.id, target.id, target.position);

        if (target.id && target.position === "inside") {
          setCollapsedIds((previous) => {
            const next = new Set(previous);
            next.delete(target.id!);
            return next;
          });
        }
      }

      clearDrag();
    }

    function handlePointerCancel(event: globalThis.PointerEvent) {
      if (dragRef.current?.pointerId === event.pointerId) {
        clearDrag();
      }
    }

    window.addEventListener("pointermove", handlePointerMove, {
      passive: false,
    });

    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
    };
  }, [onMove]);

  function toggleCollapse(id: string) {
    setCollapsedIds((previous) => {
      const next = new Set(previous);

      if (next.has(id)) next.delete(id);
      else next.add(id);

      return next;
    });
  }

  const visited = new Set<string>();

  function markDescendants(id: string) {
    const children = childrenMap.get(id) ?? [];

    for (const child of children) {
      if (visited.has(child.id)) continue;

      visited.add(child.id);
      markDescendants(child.id);
    }
  }

  function renderElement(element: UIElement, depth: number) {
    if (visited.has(element.id)) return null;

    visited.add(element.id);

    const children = childrenMap.get(element.id) ?? [];
    const hasChildren = children.length > 0;
    const isCollapsed = collapsedIds.has(element.id);
    const isScene = element.type === "scene";
    const isActiveScene = activeSceneId === element.id;

    if (isCollapsed) {
      markDescendants(element.id);
    }

    const isDropTarget = dropTarget?.id === element.id;

    const rowStyle: CSSProperties = {
      paddingLeft: 8 + depth * 18,
      opacity: draggedId === element.id ? 0.4 : 1,

      borderTop:
        isDropTarget && dropTarget.position === "before"
          ? "2px solid #60a5fa"
          : "2px solid transparent",

      borderBottom:
        isDropTarget && dropTarget.position === "after"
          ? "2px solid #60a5fa"
          : "2px solid transparent",

      background:
        isDropTarget && dropTarget.position === "inside"
          ? "#24466b"
          : isActiveScene
            ? "#1e3550"
            : undefined,
    };

    return (
      <div key={element.id}>
        <div
          data-hierarchy-id={element.id}
          className={
            selectedId === element.id
              ? "ui-hierarchy-item active"
              : "ui-hierarchy-item"
          }
          style={rowStyle}
        >
          <button
            type="button"
            onClick={() => toggleCollapse(element.id)}
            disabled={!hasChildren}
            aria-label={isCollapsed ? "Expand" : "Collapse"}
            style={{
              width: 19,
              minWidth: 19,
              padding: 0,
              border: "none",
              background: "transparent",
              color: hasChildren ? "#94a3b8" : "transparent",
              cursor: hasChildren ? "pointer" : "default",
            }}
          >
            {hasChildren ? (isCollapsed ? "▸" : "▾") : "·"}
          </button>

          <button
            type="button"
            title="Drag to move"
            onPointerDown={(event) => startPointerDrag(event, element.id)}
            style={{
              padding: "3px 2px",
              border: "none",
              background: "transparent",
              color: draggedId === element.id ? "#60a5fa" : "#64748b",
              cursor: draggedId === element.id ? "grabbing" : "grab",
              fontSize: 15,
              lineHeight: 1,
              touchAction: "none",
              userSelect: "none",
            }}
          >
            ⠿
          </button>

          {isScene ? (
            <button
              type="button"
              title={
                isActiveScene ? "Active Scene" : "Show this Scene in Canvas"
              }
              aria-label={isActiveScene ? "Active Scene" : "Activate Scene"}
              onClick={(event) => {
                event.stopPropagation();
                onActivateScene(element.id);
              }}
              style={{
                width: 25,
                minWidth: 25,
                padding: 2,
                border: "none",
                background: "transparent",
                color: isActiveScene ? "#60a5fa" : "#64748b",
                cursor: "pointer",
                fontSize: 15,
              }}
            >
              {isActiveScene ? "◉" : "◎"}
            </button>
          ) : (
            <span
              style={{
                width: 25,
                minWidth: 25,
              }}
            />
          )}

          <button
            type="button"
            className="ui-hierarchy-select"
            onClick={() => onSelect(element.id)}
          >
            <span className="hierarchy-tag">{element.type}</span>

            <span>{element.name}</span>
          </button>

          <button
            type="button"
            className="ui-hierarchy-remove"
            title="Delete element"
            onClick={() => onRemove(element.id)}
          >
            ×
          </button>
        </div>

        {!isCollapsed &&
          children.map((child) => renderElement(child, depth + 1))}
      </div>
    );
  }

  const roots = childrenMap.get(null) ?? [];

  return (
    <aside className="ui-hierarchy">
      <div className="ui-panel-heading">
        <h3>Hierarchy</h3>
        <span>{elements.length}</span>
      </div>

      <div
        data-hierarchy-root
        className="ui-hierarchy-root"
        style={{
          outline:
            dropTarget?.id === null && dropTarget !== null
              ? "2px solid #60a5fa"
              : "none",

          background:
            dropTarget?.id === null && dropTarget !== null
              ? "#1d3656"
              : undefined,
        }}
      >
        <span>▣</span>
        <strong>UI Scene</strong>

        <span
          style={{
            marginLeft: "auto",
            color: "#60a5fa",
            fontSize: 10,
          }}
        >
          Drop for Root
        </span>
      </div>

      {roots.map((element) => renderElement(element, 0))}

      {elements
        .filter((element) => !visited.has(element.id))
        .map((element) => renderElement(element, 0))}

      {elements.length === 0 && (
        <p className="ui-hierarchy-empty">No elements yet.</p>
      )}
    </aside>
  );
}
