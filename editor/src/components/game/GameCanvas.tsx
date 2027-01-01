// 2D sahna ko'rinishi. Zoom va pan CanvasViewport'da, UI sahnalardagi kabi.
import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";

import type { Game2D, GameObject } from "../../engine/game/types";
import { loadAssetUrls } from "../../engine/assets/assetUrls";
import { ASSETS_CHANGED } from "../../engine/scripts/scriptFiles";

type Props = {
  game: Game2D;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChange: (game: Game2D) => void;
  /** O'yin ekrani ustidagi UI elementlar. */
  children?: ReactNode;
};

export default function GameCanvas({ game, selectedId, onSelect, onChange, children }: Props) {
  const worldRef = useRef<HTMLDivElement>(null);
  const [sprites, setSprites] = useState<Record<string, string>>({});
  // Sudrash paytidagi vaqtinchalik holat; qo'yib yuborilganda bitta undo qadami
  const [draft, setDraft] = useState<GameObject | null>(null);

  useEffect(() => {
    const refresh = () => void loadAssetUrls().then(setSprites).catch(console.error);
    refresh();
    window.addEventListener(ASSETS_CHANGED, refresh);
    return () => window.removeEventListener(ASSETS_CHANGED, refresh);
  }, []);

  function drag(event: ReactPointerEvent, object: GameObject, resizing: boolean) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    (document.activeElement as HTMLElement | null)?.blur();
    onSelect(object.id);

    const world = worldRef.current!;
    const zoom = world.getBoundingClientRect().width / world.offsetWidth || 1;
    const startX = event.clientX;
    const startY = event.clientY;
    let next: GameObject | null = null;

    const move = (e: PointerEvent) => {
      const dx = (e.clientX - startX) / zoom;
      const dy = (e.clientY - startY) / zoom;
      if (!next && Math.hypot(e.clientX - startX, e.clientY - startY) < 3) return;

      const step = e.shiftKey ? 1 : 10;
      const snap = (value: number) => Math.round(value / step) * step;

      next = resizing
        ? { ...object, w: Math.max(10, snap(object.w + dx)), h: Math.max(10, snap(object.h + dy)) }
        : { ...object, x: snap(object.x + dx), y: snap(object.y + dy) };
      setDraft(next);
    };

    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      setDraft(null);
      const result = next;
      if (result) {
        onChange({ ...game, objects: game.objects.map((item) => (item.id === result.id ? result : item)) });
      }
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  }

  return (
    <div
      ref={worldRef}
      className="game-world"
      style={{ width: game.width, height: game.height, background: game.background }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        (document.activeElement as HTMLElement | null)?.blur();
        onSelect(null);
      }}
    >
      {game.objects.map((item) => {
        const object = draft?.id === item.id ? draft : item;
        const sprite = object.sprite ? sprites[object.sprite] : undefined;

        return (
          <div
            key={object.id}
            data-object={object.name}
            title={object.name}
            className={`game-object ${object.id === selectedId ? "on" : ""}`}
            onPointerDown={(event) => drag(event, item, false)}
            style={{ left: object.x, top: object.y, width: object.w, height: object.h }}
          >
            <div
              className="game-shape"
              style={{
                background: sprite
                  ? `url("${sprite}") left center / ${Math.max(1, object.frames) * 100}% 100% no-repeat`
                  : object.kind === "text" ? "transparent" : object.color,
                borderRadius: object.kind === "circle" && !sprite ? "50%" : 0,
                color: object.color,
                fontSize: object.h * 0.6,
                opacity: object.hidden ? 0.2 : (object.opacity ?? 1),
                transform: object.flipX ? "scaleX(-1)" : undefined,
              }}
            >
              {object.kind === "text" && (object.text || object.name)}
            </div>
            {object.id === selectedId && (
              <div className="game-handle" onPointerDown={(event) => drag(event, item, true)} />
            )}
          </div>
        );
      })}

      {/* Kamera ko'radigan qism va uning ustidagi UI */}
      <div className="game-view-frame" style={{ width: game.viewWidth, height: game.viewHeight }}>
        {children && (
          <div className="game-ui" onPointerDown={(event) => event.stopPropagation()}>
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
