import { GameObject } from "../../engine/scene/type";

type HierarchyProps = {
  objects: GameObject[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
};

export default function Hierarchy({
  objects,
  selectedId,
  onSelect,
  onAdd,
  onRemove,
}: HierarchyProps) {
  return (
    <aside className="panel hierarchy">
      <div className="panel-header">
        <h3>Hierarchy</h3>
        <button onClick={onAdd}>+</button>
      </div>

      <p className="scene-label">Scene</p>

      {objects.map((object) => (
        <div
          key={object.id}
          className={`hierarchy-item ${
            selectedId === object.id ? "selected" : ""
          }`}
        >
          <button onClick={() => onSelect(object.id)}>▣ {object.name}</button>

          <button onClick={() => onRemove(object.id)}>×</button>
        </div>
      ))}
    </aside>
  );
}
