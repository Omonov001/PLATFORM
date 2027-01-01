type Props = {
  hasProject: boolean;
  language: string;
  wordWrap: boolean;
  isSaving: boolean;
  onOpenProject: () => void;
  onCreateFile: () => void;
  onToggleTerminal: () => void;
  onToggleWordWrap: () => void;
  onSave: () => void;
  onRun: () => void;
};

export default function Toolbar({
  hasProject,
  language,
  wordWrap,
  isSaving,
  onOpenProject,
  onCreateFile,
  onToggleTerminal,
  onToggleWordWrap,
  onSave,
  onRun,
}: Props) {
  return (
    <div className="main-toolbar">
      <div className="toolbar-left">
        <button className="toolbar-button active">
          <span>⌂</span> Editor
        </button>

        <button className="toolbar-button" onClick={onOpenProject}>
          <span>📂</span> Open Project
        </button>

        <button
          className="toolbar-button"
          onClick={onCreateFile}
          disabled={!hasProject}
        >
          <span>＋</span> New File
        </button>

        <button className="toolbar-button" onClick={onToggleTerminal}>
          <span>▤</span> Terminal
        </button>
      </div>

      <div className="toolbar-right">
        <span className="language-indicator">{language.toUpperCase()}</span>

        <button
          className="toolbar-button"
          onClick={onToggleWordWrap}
          title="Toggle word wrap"
        >
          Word Wrap: {wordWrap ? "On" : "Off"}
        </button>

        <button
          className="toolbar-button"
          onClick={onSave}
          disabled={!hasProject || isSaving}
          title="Save active file (Ctrl+S)"
        >
          {isSaving ? "Saving..." : "Save"}
        </button>

        <button
          className="run-button"
          onClick={onRun}
          disabled={!hasProject}
          title="Faylni terminalda ishga tushirish (F5)"
        >
          <span>▶</span> Run
        </button>
      </div>
    </div>
  );
}
