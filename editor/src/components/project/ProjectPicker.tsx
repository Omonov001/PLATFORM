import { Project } from "../../engine/scene/type";

type ProjectPickerProps = {
  projects: Project[];
  onSelect: (project: Project) => void;
  onClose: () => void;
};

export default function ProjectPicker({
  projects,
  onSelect,
  onClose,
}: ProjectPickerProps) {
  return (
    <div className="project-picker-overlay">
      <div className="project-picker">
        <div className="picker-header">
          <div>
            <h2>Open Project</h2>
            <p>Select a project to start working.</p>
          </div>

          <button onClick={onClose}>×</button>
        </div>

        {projects.length === 0 ? (
          <div className="picker-empty">
            <span>▣</span>
            <h3>No projects found</h3>
            <p>Create a project from PLATFORM Launcher first.</p>
          </div>
        ) : (
          <div className="project-list">
            {projects.map((project) => (
              <button
                key={project.path}
                className="project-option"
                onClick={() => onSelect(project)}
              >
                <span className="project-icon">
                  {project.projectType === "game" ? "🎮" : "▣"}
                </span>

                <span className="project-info">
                  <strong>{project.name}</strong>
                  <small>{project.projectType}</small>
                  <small>{project.path}</small>
                </span>

                <span className="project-arrow">→</span>
              </button>
            ))}
          </div>
        )}

        <div className="picker-footer">
          <button onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
