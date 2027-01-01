import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { KINDS } from "../../engine/game/types";
import type { BodyType, Game2D, GameObject } from "../../engine/game/types";
import type { UIElement } from "../../engine/ui/types";
import { listAssetNames } from "../../engine/assets/assetUrls";
import { ASSETS_CHANGED } from "../../engine/scripts/scriptFiles";
import ScriptsSection from "../scripts/ScriptsSection";
import Icon from "../common/Icon";

type Props = {
  scene: UIElement;
  selectedId: string | null;
  onUpdate: (id: string, updates: Partial<UIElement>) => void;
};

/** Unity'dagi komponent kabi yig'iladigan bo'lim. */
function Component({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="pf-component" open>
      <summary>
        <Icon name="chevron" size={10} />
        {title}
      </summary>
      <div>{children}</div>
    </details>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="pf-row">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  );
}

export default function GameInspector({ scene, selectedId, onUpdate }: Props) {
  const game = scene.game!;
  const [assets, setAssets] = useState<string[]>([]);

  useEffect(() => {
    const refresh = () => void listAssetNames().then(setAssets).catch(console.error);
    refresh();
    window.addEventListener(ASSETS_CHANGED, refresh);
    return () => window.removeEventListener(ASSETS_CHANGED, refresh);
  }, []);

  const images = assets.filter((name) => /\.(png|jpe?g|gif|webp)$/i.test(name));
  const object = game.objects.find((item) => item.id === selectedId);

  const setGame = (patch: Partial<Game2D>) => onUpdate(scene.id, { game: { ...game, ...patch } });
  const setObject = (patch: Partial<GameObject>) =>
    setGame({ objects: game.objects.map((item) => (item === object ? { ...item, ...patch } : item)) });

  const number = (
    axis: string,
    value: number,
    onChange: (value: number) => void,
    min = -100000,
  ) => (
    <label className="pf-number">
      {axis && <b>{axis}</b>}
      <input
        type="number"
        value={value}
        onChange={(event) => onChange(Math.max(min, Number(event.target.value) || 0))}
      />
    </label>
  );

  if (object) {
    const picture = object.kind !== "text";
    const kind = KINDS.find((item) => item.kind === object.kind)?.label;

    return (
      <aside className="ui-inspector game-inspector">
        <div className="pf-object-head">
          <Icon name={object.kind === "sprite" ? "image" : object.kind === "text" ? "text" : object.kind === "circle" ? "circle" : "square"} size={18} />
          <input
            aria-label="Nomi"
            value={object.name}
            onChange={(event) => setObject({ name: event.target.value })}
          />
        </div>
        <div className="pf-note">game.find("{object.name}")</div>

        <Component title="Transform">
          <Row label="Position">
            {number("X", object.x, (x) => setObject({ x }))}
            {number("Y", object.y, (y) => setObject({ y }))}
          </Row>
          <Row label="Size">
            {number("W", object.w, (w) => setObject({ w }), 1)}
            {number("H", object.h, (h) => setObject({ h }), 1)}
          </Row>
        </Component>

        <Component title={`${kind} Renderer`}>
          <Row label="Color">
            <input type="color" value={object.color} onChange={(e) => setObject({ color: e.target.value })} />
          </Row>
          {object.kind === "text" && (
            <Row label="Text">
              <input value={object.text} onChange={(e) => setObject({ text: e.target.value })} />
            </Row>
          )}
          {picture && (
            <Row label="Sprite">
              <select value={object.sprite} onChange={(e) => setObject({ sprite: e.target.value })}>
                <option value="">None</option>
                {images.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </Row>
          )}
          {object.sprite && (
            <Row label="Frames">{number("", object.frames, (frames) => setObject({ frames }), 1)}</Row>
          )}
          <Row label="Opacity">
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={object.opacity ?? 1}
              onChange={(e) => setObject({ opacity: Number(e.target.value) })}
            />
          </Row>
          <Row label="Visible">
            <input type="checkbox" checked={!object.hidden} onChange={(e) => setObject({ hidden: !e.target.checked })} />
          </Row>
          {picture && (
            <Row label="Flip X">
              <input type="checkbox" checked={!!object.flipX} onChange={(e) => setObject({ flipX: e.target.checked })} />
            </Row>
          )}
        </Component>

        {picture && (
          <Component title="Rigidbody 2D">
            <Row label="Body Type">
              <select value={object.body} onChange={(e) => setObject({ body: e.target.value as BodyType })}>
                <option value="none">None (trigger)</option>
                <option value="solid">Static</option>
                <option value="dynamic">Dynamic</option>
              </select>
            </Row>
          </Component>
        )}
      </aside>
    );
  }

  return (
    <aside className="ui-inspector game-inspector">
      <div className="pf-object-head">
        <Icon name="game" size={18} />
        <input aria-label="Nomi" value={scene.name} onChange={(e) => onUpdate(scene.id, { name: e.target.value })} />
      </div>

      <Component title="Camera">
        <Row label="View">
          {number("W", game.viewWidth, (viewWidth) => setGame({ viewWidth }), 100)}
          {number("H", game.viewHeight, (viewHeight) => setGame({ viewHeight }), 100)}
        </Row>
        <Row label="Background">
          <input type="color" value={game.background} onChange={(e) => setGame({ background: e.target.value })} />
        </Row>
      </Component>

      <Component title="World">
        <Row label="Size">
          {number("W", game.width, (width) => setGame({ width }), 100)}
          {number("H", game.height, (height) => setGame({ height }), 100)}
        </Row>
        <Row label="Gravity">{number("", game.gravity, (gravity) => setGame({ gravity }), 0)}</Row>
      </Component>

      <ScriptsSection
        game
        scripts={scene.scripts ?? []}
        onChange={(scripts) => onUpdate(scene.id, { scripts })}
      />
    </aside>
  );
}
