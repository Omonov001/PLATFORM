import type { UIElement } from "../../engine/ui/types";

import CanvasViewport from "../ui/CanvasViewport";
import UIRenderer from "../ui/UIRenderer";
import PlayFrame from "../scripts/PlayFrame";
import GameCanvas from "../game/GameCanvas";
import type { Game2D } from "../../engine/game/types";
import type { TransformHandler } from "../ui/SelectionOverlay";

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
  onTransform: TransformHandler;

  gameObjectId: string | null;
  onSelectObject: (id: string | null) => void;
  onGameChange: (sceneId: string, game: Game2D) => void;
  onPlay: (playing: boolean) => void;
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
  onTransform,
  gameObjectId,
  onSelectObject,
  onGameChange,
  onPlay,
}: Props) {
  const gameScene = allElements.find(
    (element) => element.id === activeSceneId && element.game,
  );

  const renderer = (
    <UIRenderer
      elements={elements}
      selectedId={selectedId}
      onSelect={(id) => onSelect(id)}
      onNavigateScene={onNavigateScene}
      isPlaying={isPlaying}
      onTransform={onTransform}
    />
  );

  return (
    <section className="editor-workspace">
      <div className="editor-tab-bar">
        <button type="button" className={isPlaying ? "" : "active"} onClick={() => onPlay(false)}>
          Scene
        </button>
        <button type="button" className={isPlaying ? "active" : ""} onClick={() => onPlay(true)}>
          Game
        </button>
      </div>

      <div className="ui-scene-area">
        <div className="ui-scene-viewport">
          {isPlaying ? (
            <PlayFrame elements={allElements} startSceneId={activeSceneId} />
          ) : (
            <CanvasViewport
              projectName={projectName}
              canUndo={canUndo}
              canRedo={canRedo}
              onUndo={onUndo}
              onRedo={onRedo}
            >
              {gameScene?.game ? (
                <GameCanvas
                  key={gameScene.id}
                  game={gameScene.game}
                  selectedId={gameObjectId}
                  onSelect={onSelectObject}
                  onChange={(game) => onGameChange(gameScene.id, game)}
                >
                  {elements.length > 0 && renderer}
                </GameCanvas>
              ) : (
                renderer
              )}
            </CanvasViewport>
          )}
        </div>
      </div>
    </section>
  );
}
