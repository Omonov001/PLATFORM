// Canvas'da elementni sudrash va burchagidan tortib o'lchamini o'zgartirish.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";

export type TransformHandler = (id: string, styles: Record<string, string>) => void;

type Box = { left: number; top: number; width: number; height: number; transform: string };

type Props = {
  containerRef: RefObject<HTMLDivElement | null>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onTransform: TransformHandler;
};

// [x, y]: -1 chap/yuqori, 1 o'ng/past
const HANDLES: [number, number][] = [
  [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1],
];

const find = (container: HTMLElement, id: string) =>
  container.querySelector<HTMLElement>(`[data-platform-element="${CSS.escape(id)}"]`);

// Canvas zoom'i
const scaleOf = (container: HTMLElement) =>
  container.getBoundingClientRect().width / container.offsetWidth || 1;

function measure(container: HTMLElement, id: string): Box | null {
  const element = find(container, id);
  if (!element || !element.getClientRects().length) return null;

  const scale = scaleOf(container);
  const outer = container.getBoundingClientRect();
  const rect = element.getBoundingClientRect();
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const x = (rect.left + rect.width / 2 - outer.left) / scale + container.scrollLeft;
  const y = (rect.top + rect.height / 2 - outer.top) / scale + container.scrollTop;

  return {
    left: x - width / 2,
    top: y - height / 2,
    width,
    height,
    transform: element.style.transform,
  };
}

export default function SelectionOverlay({
  containerRef,
  selectedId,
  onSelect,
  onTransform,
}: Props) {
  const [box, setBox] = useState<Box | null>(null);
  const spaceRef = useRef(false);
  // Window hodisalari eski closure'larni ushlab qolmasin
  const latest = useRef({ selectedId, onSelect, onTransform });
  latest.current = { selectedId, onSelect, onTransform };

  const refresh = () => {
    const container = containerRef.current;
    const id = latest.current.selectedId;
    const next = container && id ? measure(container, id) : null;

    setBox((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  };

  useLayoutEffect(refresh);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(refresh);
    observer.observe(container);
    container.addEventListener("load", refresh, true); // rasm yuklanganda

    return () => {
      observer.disconnect();
      container.removeEventListener("load", refresh, true);
    };
  }, []);

  /** Sudrash yoki o'lchash. [0, 0] — ko'chirish. */
  function start(event: PointerEvent, id: string, [hx, hy]: [number, number]) {
    const container = containerRef.current!;
    const element = find(container, id);
    if (!element) return;

    const scale = scaleOf(container);
    const computed = getComputedStyle(element);
    const origin = {
      left: parseFloat(computed.left) || 0,
      top: parseFloat(computed.top) || 0,
      width: element.offsetWidth,
      height: element.offsetHeight,
    };
    const angle = (parseFloat(element.style.transform.slice(7)) || 0) * (Math.PI / 180);
    const before = element.style.cssText;
    const isStatic = computed.position === "static";
    let changes: Record<string, string> | null = null;

    const move = (moveEvent: PointerEvent) => {
      let dx = (moveEvent.clientX - event.clientX) / scale;
      let dy = (moveEvent.clientY - event.clientY) / scale;

      if (!changes && Math.hypot(dx * scale, dy * scale) < 3) return;

      const snap = (value: number) => {
        const step = moveEvent.shiftKey ? 10 : 1;
        return Math.round(value / step) * step;
      };

      changes = {};

      if (!hx && !hy) {
        changes.left = `${snap(origin.left + dx)}px`;
        changes.top = `${snap(origin.top + dy)}px`;
      } else {
        // Burilgan element uchun siljish uning o'qlariga o'tkaziladi
        [dx, dy] = [
          dx * Math.cos(angle) + dy * Math.sin(angle),
          dy * Math.cos(angle) - dx * Math.sin(angle),
        ];

        if (hx) {
          const width = Math.max(8, snap(origin.width + dx * hx));
          changes.width = `${width}px`;
          if (hx < 0) changes.left = `${origin.left + origin.width - width}px`;
        }
        if (hy) {
          const height = Math.max(8, snap(origin.height + dy * hy));
          changes.height = `${height}px`;
          if (hy < 0) changes.top = `${origin.top + origin.height - height}px`;
        }
      }

      if (isStatic && (changes.left || changes.top)) changes.position = "relative";

      Object.assign(element.style, changes);
      refresh();
    };

    const finish = (endEvent: Event) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);

      if (!changes) return;

      if (endEvent.type === "pointercancel") {
        element.style.cssText = before;
        refresh();
      } else {
        latest.current.onTransform(id, changes);
      }
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const down = (event: PointerEvent) => {
      // Space + sichqoncha canvas'ni suradi
      if (event.button !== 0 || spaceRef.current) return;

      const target = event.target as HTMLElement;
      let element = target.closest<HTMLElement>("[data-platform-element]");
      if (!element || !container.contains(element)) return;

      // Tanlangan element ichidan ushlansa, o'sha tanlangani suriladi
      const selected = latest.current.selectedId;
      const current = selected ? find(container, selected) : null;
      if (current?.contains(element)) element = current;

      const id = element.dataset.platformElement!;

      event.preventDefault(); // matn belgilanmasin, rasm "sudralmasin"
      (document.activeElement as HTMLElement | null)?.blur();

      if (current !== element) latest.current.onSelect(id);
      start(event, id, [0, 0]);
    };

    const key = (event: KeyboardEvent) => {
      if (event.code === "Space") spaceRef.current = event.type === "keydown";
    };
    const blur = () => (spaceRef.current = false);

    container.addEventListener("pointerdown", down);
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", blur);

    return () => {
      container.removeEventListener("pointerdown", down);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", blur);
    };
  }, []);

  if (!box || !selectedId) return null;

  return (
    <div style={{ position: "absolute", pointerEvents: "none", zIndex: 1000, ...box }}>
      {HANDLES.map(([x, y]) => (
        <div
          key={`${x},${y}`}
          data-handle={`${x},${y}`}
          onPointerDown={(event: ReactPointerEvent) => {
            if (event.button !== 0 || spaceRef.current) return;
            event.preventDefault();
            event.stopPropagation();
            start(event.nativeEvent, selectedId, [x, y]);
          }}
          style={{
            position: "absolute",
            left: `${(x + 1) * 50}%`,
            top: `${(y + 1) * 50}%`,
            width: 10,
            height: 10,
            margin: -5,
            background: "#fff",
            border: "2px solid #3b82f6",
            borderRadius: 2,
            boxSizing: "border-box",
            pointerEvents: "auto",
            cursor: x * y === 0 ? (x ? "ew-resize" : "ns-resize") : x * y > 0 ? "nwse-resize" : "nesw-resize",
          }}
        />
      ))}
    </div>
  );
}
