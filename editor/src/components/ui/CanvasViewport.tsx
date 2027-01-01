import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode, WheelEvent, PointerEvent } from "react";

type CanvasViewportProps = {
  children: ReactNode;
  projectName: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
};

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.1;

export default function CanvasViewport({
  children,
  projectName,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: CanvasViewportProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const spacePressedRef = useRef(false);

  const panRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);

  const clampZoom = useCallback((value: number) => {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
  }, []);

  const zoomAt = useCallback(
    (nextZoom: number, clientX?: number, clientY?: number) => {
      const viewport = viewportRef.current;
      const newZoom = clampZoom(nextZoom);

      if (!viewport) {
        setZoom(newZoom);
        return;
      }

      const rect = viewport.getBoundingClientRect();
      const pointX = clientX ?? rect.left + rect.width / 2;
      const pointY = clientY ?? rect.top + rect.height / 2;
      const localX = pointX - rect.left;
      const localY = pointY - rect.top;

      setPan((previous) => {
        const worldX = (localX - previous.x) / zoom;
        const worldY = (localY - previous.y) / zoom;

        return {
          x: localX - worldX * newZoom,
          y: localY - worldY * newZoom,
        };
      });

      setZoom(newZoom);
    },
    [clampZoom, zoom],
  );

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    if (!event.ctrlKey && !event.metaKey) return;

    event.preventDefault();

    const direction = event.deltaY < 0 ? 1 : -1;
    zoomAt(zoom + direction * ZOOM_STEP, event.clientX, event.clientY);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    const shouldPan =
      event.button === 1 || (event.button === 0 && spacePressedRef.current);

    if (!shouldPan) return;

    event.preventDefault();
    event.stopPropagation();

    panRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: pan.x,
      originY: pan.y,
    };

    event.currentTarget.setPointerCapture(event.pointerId);
    setIsPanning(true);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = panRef.current;

    if (!current || current.pointerId !== event.pointerId) return;

    setPan({
      x: current.originX + event.clientX - current.startX,
      y: current.originY + event.clientY - current.startY,
    });
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (panRef.current?.pointerId !== event.pointerId) return;

    panRef.current = null;
    setIsPanning(false);
  }

  useEffect(() => {
    function isTypingTarget(target: EventTarget | null) {
      const element = target as HTMLElement | null;

      return Boolean(
        element?.isContentEditable ||
        element?.tagName === "INPUT" ||
        element?.tagName === "TEXTAREA" ||
        element?.tagName === "SELECT",
      );
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (isTypingTarget(event.target)) return;

      if (event.code === "Space") {
        spacePressedRef.current = true;
        event.preventDefault();
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
        return;
      }

      if (event.key === "+" || event.key === "=") {
        zoomAt(zoom + ZOOM_STEP);
      } else if (event.key === "-") {
        zoomAt(zoom - ZOOM_STEP);
      } else if (event.key === "0") {
        resetView();
      }
    }

    function handleKeyUp(event: KeyboardEvent) {
      if (event.code === "Space") {
        spacePressedRef.current = false;
      }
    }

    function handleWindowBlur() {
      spacePressedRef.current = false;
      panRef.current = null;
      setIsPanning(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [resetView, zoom, zoomAt]);

  return (
    <div className="platform-canvas-editor">
      <div className="platform-canvas-header">
        <div className="platform-canvas-header-left">
          <div className="platform-canvas-history">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl + Z)"
              aria-label="Undo"
            >
              ↶
            </button>

            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl + Y)"
              aria-label="Redo"
            >
              ↷
            </button>
          </div>

          <span className="platform-canvas-title">Scene</span>
        </div>

        <div className="platform-canvas-header-right">
          <span className="platform-canvas-project-name">{projectName}</span>

          <div className="platform-canvas-controls">
            <button
              type="button"
              onClick={() => zoomAt(zoom - ZOOM_STEP)}
              title="Zoom out"
              aria-label="Zoom out"
            >
              −
            </button>

            <button
              type="button"
              className="platform-canvas-zoom-value"
              onClick={resetView}
              title="Reset zoom and position"
            >
              {Math.round(zoom * 100)}%
            </button>

            <button
              type="button"
              onClick={() => zoomAt(zoom + ZOOM_STEP)}
              title="Zoom in"
              aria-label="Zoom in"
            >
              +
            </button>

            <button
              type="button"
              onClick={resetView}
              title="Reset view"
              aria-label="Reset view"
            >
              ⌂
            </button>
          </div>
        </div>
      </div>

      <div
        ref={viewportRef}
        className={`platform-canvas-viewport${isPanning ? " is-panning" : ""}`}
        onWheel={handleWheel}
        onPointerDownCapture={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(event) => {
          if (isPanning) event.preventDefault();
        }}
      >
        <div
          className="platform-canvas-grid"
          style={{
            backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
            backgroundPosition: `${pan.x}px ${pan.y}px`,
          }}
        />

        <div
          className="platform-canvas-content"
          style={{
            width: "100%",
            height: "100%",
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          {children}
        </div>
      </div>

      <style>{`
        .platform-canvas-editor {
          position: relative;
          display: flex;
          flex: 1;
          flex-direction: column;
          min-width: 0;
          min-height: 0;
          width: 100%;
          height: 100%;
          overflow: hidden;
          background: #10151f;
        }

        .platform-canvas-header {
          position: relative;
          z-index: 20;
          display: flex;
          flex: 0 0 30px;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          min-width: 0;
          padding: 0 10px;
          border-bottom: 1px solid #252d3a;
          background: #131822;
          color: #aebbd0;
        }

        .platform-canvas-header-left {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
        }

        .platform-canvas-history {
          display: flex;
          align-items: center;
          gap: 3px;
          padding-right: 8px;
          border-right: 1px solid #30394a;
        }

        .platform-canvas-history button {
          display: grid;
          place-items: center;
          width: 23px;
          height: 21px;
          padding: 0;
          border: 1px solid transparent;
          border-radius: 4px;
          background: transparent;
          color: #aebbd0;
          font-size: 17px;
          line-height: 1;
          cursor: pointer;
          transition: background 0.15s, color 0.15s;
        }

        .platform-canvas-history button:hover:not(:disabled) {
          border-color: #34445a;
          background: #202d40;
          color: #93c5fd;
        }

        .platform-canvas-history button:disabled {
          opacity: 0.28;
          cursor: not-allowed;
        }

        .platform-canvas-title {
          font-size: 11px;
          color: #aebbd0;
        }

        .platform-canvas-header-right {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
        }

        .platform-canvas-project-name {
          overflow: hidden;
          color: #8492a8;
          font-size: 10px;
          white-space: nowrap;
          text-overflow: ellipsis;
        }

        .platform-canvas-controls {
          display: flex;
          flex: 0 0 auto;
          align-items: center;
          gap: 4px;
        }

        .platform-canvas-controls button {
          min-width: 25px;
          height: 22px;
          padding: 0 6px;
          border: 1px solid #303b4d;
          border-radius: 4px;
          background: #202a39;
          color: #d5deeb;
          font-size: 11px;
          cursor: pointer;
        }

        .platform-canvas-controls button:hover {
          background: #304057;
        }

        .platform-canvas-controls .platform-canvas-zoom-value {
          min-width: 48px;
          color: #aebbd0;
          font-size: 10px;
          font-variant-numeric: tabular-nums;
        }

        .platform-canvas-viewport {
          position: relative;
          flex: 1;
          min-width: 0;
          min-height: 0;
          width: 100%;
          height: 100%;
          overflow: hidden;
          isolation: isolate;
          background: #10151f;
          cursor: default;
          touch-action: none;
          overscroll-behavior: contain;
        }

        .platform-canvas-viewport.is-panning {
          cursor: grabbing;
          user-select: none;
        }

        .platform-canvas-grid {
          position: absolute;
          z-index: 0;
          inset: 0;
          pointer-events: none;
          background-image: radial-gradient(#526176 0.8px, transparent 0.8px);
          background-repeat: repeat;
          opacity: 0.35;
        }

        .platform-canvas-content {
          position: absolute;
          z-index: 1;
          top: 0;
          left: 0;
          box-sizing: border-box;
          transform-origin: top left;
          will-change: transform;
        }
      `}</style>
    </div>
  );
}
