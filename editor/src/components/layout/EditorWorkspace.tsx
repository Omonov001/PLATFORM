import type { UIElement } from "../../engine/ui/types";

import CanvasViewport from "../ui/CanvasViewport";
import UIRenderer from "../ui/UIRenderer";
import PlayFrame from "../scripts/PlayFrame";

type Props = {
  elements: UIElement[];
  allElements: UIElement[];
  activeSceneId: string | null;
  selectedId: string | null;
  onSelect: (id: string | null) => void;

  projectName: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;

  isPlaying: boolean;
  onNavigateScene: (sceneId: string) => void;
};

export default function EditorWorkspace({
  elements,
  allElements,
  activeSceneId,
  selectedId,
  onSelect,
  projectName,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  isPlaying,
  onNavigateScene,
}: Props) {
  return (
    <section
      className="editor-workspace"
      style={{
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        overflow: "hidden",
        background: "#111827",
      }}
    >
      <div
        className="editor-tab-bar"
        style={{
          display: "flex",
          alignItems: "center",
          height: 38,
          minHeight: 38,
          background: "#151c28",
          borderBottom: "1px solid #30394a",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            height: "100%",
            padding: "0 14px",
            borderRight: "1px solid #30394a",
            borderBottom: "2px solid #3b82f6",
            background: "#1e293b",
            color: "#f1f5f9",
            fontSize: 12,
          }}
        >
          {isPlaying ? "▶ Play Mode" : "Scene"}
        </div>
      </div>

      <div
        style={{
          position: "relative",
          flex: 1,
          minHeight: 0,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: "100%",
            height: "100%",
            minHeight: 0,
          }}
        >
          <div
            className="ui-scene-area"
            style={{
              flex: 1,
              minHeight: 0,
              overflow: "hidden",
            }}
          >
            <div
              className="ui-scene-viewport"
              style={{
                width: "100%",
                height: "100%",
                minHeight: 0,
              }}
            >
              {isPlaying ? (
                <PlayFrame
                  elements={allElements}
                  startSceneId={activeSceneId}
                />
              ) : (
              <CanvasViewport
                projectName={projectName}
                canUndo={canUndo}
                canRedo={canRedo}
                onUndo={onUndo}
                onRedo={onRedo}
              >
                <UIRenderer
                  elements={elements}
                  selectedId={selectedId}
                  onSelect={(id) => onSelect(id)}
                  onNavigateScene={onNavigateScene}
                  isPlaying={isPlaying}
                />
              </CanvasViewport>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
