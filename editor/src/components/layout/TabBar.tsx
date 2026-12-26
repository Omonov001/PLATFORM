type Tab = {
  id: string;
  title: string;
  closable: boolean;
};

type Props = {
  tabs: Tab[];
  activeTab: string;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onOpenStyleEditor: () => void;
  canOpenStyleEditor: boolean;
};

export default function TabBar({
  tabs,
  activeTab,
  onSelect,
  onClose,
  onOpenStyleEditor,
  canOpenStyleEditor,
}: Props) {
  return (
    <div
      className="editor-tab-bar"
      style={{
        display: "flex",
        alignItems: "center",
        height: 38,
        minHeight: 38,
        background: "#151c28",
        borderBottom: "1px solid #30394a",
        overflowX: "auto",
      }}
    >
      {tabs.map((tab) => (
        <div
          key={tab.id}
          onClick={() => onSelect(tab.id)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            height: "100%",
            padding: "0 14px",
            borderRight: "1px solid #30394a",
            borderBottom:
              activeTab === tab.id
                ? "2px solid #3b82f6"
                : "2px solid transparent",
            background: activeTab === tab.id ? "#1e293b" : "transparent",
            color: activeTab === tab.id ? "#f1f5f9" : "#94a3b8",
            fontSize: 12,
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          <span>{tab.title}</span>

          {tab.closable && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onClose(tab.id);
              }}
              title="Close tab"
              style={{
                border: "none",
                background: "transparent",
                color: "#94a3b8",
                cursor: "pointer",
                fontSize: 15,
                padding: 0,
              }}
            >
              ×
            </button>
          )}
        </div>
      ))}

      <div style={{ flex: 1 }} />

      <button
        type="button"
        disabled={!canOpenStyleEditor}
        onClick={onOpenStyleEditor}
        title={
          canOpenStyleEditor ? "Open Style Editor" : "Select an element first"
        }
        style={{
          marginRight: 8,
          padding: "5px 10px",
          border: "1px solid #354258",
          borderRadius: 5,
          background: canOpenStyleEditor ? "#1e293b" : "#151c28",
          color: canOpenStyleEditor ? "#cbd5e1" : "#475569",
          cursor: canOpenStyleEditor ? "pointer" : "not-allowed",
          fontSize: 11,
        }}
      >
        + Style Editor
      </button>
    </div>
  );
}
