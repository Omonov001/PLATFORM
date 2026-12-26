type Props = {
  explorerOpen: boolean;
  onToggleExplorer: () => void;
};

export default function ActivityBar({ explorerOpen, onToggleExplorer }: Props) {
  return (
    <aside className="activity-bar">
      <button
        className={`activity-button ${explorerOpen ? "selected" : ""}`}
        title="Explorer"
        onClick={onToggleExplorer}
      >
        ▤
      </button>

      <button className="activity-button" title="Search">
        ⌕
      </button>

      <button className="activity-button" title="Extensions">
        ◈
      </button>

      <div className="activity-spacer" />

      <button className="activity-button" title="Settings">
        ⚙
      </button>
    </aside>
  );
}
