export type SideView = "explorer" | "search";

type Props = {
  view: SideView | null;
  onSelect: (view: SideView) => void;
  onSettings: () => void;
};

export default function ActivityBar({ view, onSelect, onSettings }: Props) {
  return (
    <aside className="activity-bar">
      <button
        className={`activity-button ${view === "explorer" ? "selected" : ""}`}
        title="Explorer (Ctrl+Shift+E)"
        onClick={() => onSelect("explorer")}
      >
        ▤
      </button>

      <button
        className={`activity-button ${view === "search" ? "selected" : ""}`}
        title="Search (Ctrl+Shift+F)"
        onClick={() => onSelect("search")}
      >
        ⌕
      </button>

      <div className="activity-spacer" />

      <button className="activity-button" title="Buyruqlar va sozlamalar" onClick={onSettings}>
        ⚙
      </button>
    </aside>
  );
}
