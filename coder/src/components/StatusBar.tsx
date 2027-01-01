type Props = {
  language: string;
  hasProject: boolean;
  isDirty: boolean;
  errors: number;
  warnings: number;
  line: number;
  column: number;
  autoSave: boolean;
  onProblems: () => void;
};

export default function StatusBar(props: Props) {
  return (
    <footer className="statusbar">
      <div className="status-left">
        <span>◈ PLATFORM</span>
        <span onClick={props.onProblems} style={{ cursor: "pointer" }}>
          ✕ {props.errors} ⚠ {props.warnings}
        </span>
        <span>{!props.hasProject ? "No Project" : props.isDirty ? "Saqlanmagan" : "Saqlangan"}</span>
      </div>

      <div className="status-right">
        <span>
          Ln {props.line}, Col {props.column}
        </span>
        <span>Auto Save: {props.autoSave ? "On" : "Off"}</span>
        <span>UTF-8</span>
        <span>{props.language}</span>
      </div>
    </footer>
  );
}
