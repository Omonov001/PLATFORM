import { GameObject } from "../../engine/scene/type";

type InspectorProps = {
  object: GameObject | null;
  onRename: (id: string, name: string) => void;
};

export default function Inspector({ object, onRename }: InspectorProps) {
  if (!object) {
    return (
      <aside className="panel inspector">
        <h3>Inspector</h3>
        <p>No object selected</p>
      </aside>
    );
  }

  return (
    <aside className="panel inspector">
      <h3>Inspector</h3>

      <label>Object Name</label>
      <input
        value={object.name}
        onChange={(event) => onRename(object.id, event.target.value)}
      />

      <label>
        <input type="checkbox" checked={object.active} readOnly />
        Active
      </label>

      <h4>Transform</h4>

      {(["position", "rotation", "scale"] as const).map((property) => (
        <div key={property}>
          <h4>{property.toUpperCase()}</h4>

          <div className="transform-values">
            <span>X: {object[property].x}</span>
            <span>Y: {object[property].y}</span>
            <span>Z: {object[property].z}</span>
          </div>
        </div>
      ))}
    </aside>
  );
}
