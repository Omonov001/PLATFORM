type Props = {
  language: string;
  hasProject: boolean;
  isDirty: boolean;
};

export default function StatusBar({ language, hasProject, isDirty }: Props) {
  return (
    <footer className="statusbar">
      <div className="status-left">
        <span>◈ PLATFORM</span>
        <span>{hasProject ? "main" : "No Project"}</span>
        <span>{isDirty ? "Unsaved changes" : "0 Errors"}</span>
      </div>

      <div className="status-right">
        <span>Ln 1, Col 1</span>
        <span>Spaces: 4</span>
        <span>UTF-8</span>
        <span>{language}</span>
      </div>
    </footer>
  );
}
