type Props = {
  projectName: string;
  activeFilePath?: string;
};

export default function TitleBar({ projectName, activeFilePath }: Props) {
  return (
    <header className="titlebar">
      <div className="brand">
        <div className="brand-icon">P</div>
        <span>
          PLATFORM <b>CODER</b>
        </span>
      </div>

      <div className="titlebar-center">
        <span className="project-name">{projectName}</span>
        <span className="titlebar-separator">/</span>
        <span className="titlebar-location">
          {activeFilePath ?? "No file selected"}
        </span>
      </div>

      <div className="titlebar-right">
        <span className="connection-indicator" />
        <span>Local Project</span>
      </div>
    </header>
  );
}
