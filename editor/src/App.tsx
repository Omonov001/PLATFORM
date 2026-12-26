import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

import EditorLayout from "./components/layout/EditorLayout";
import ProjectPicker from "./components/project/ProjectPicker";
import type { Project } from "./engine/scene/type";

export default function App() {
  const [projectPath, setProjectPath] = useState("");
  const [projectName, setProjectName] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadProjects() {
    const result = await invoke<Project[]>("list_projects");
    setProjects(result);
  }

  async function selectProject(project: Project) {
    try {
      const path = await invoke<string>("open_project", {
        path: project.path,
      });

      setProjectPath(path);
      setProjectName(project.name);
      setPickerOpen(false);
      setError("");
    } catch (err) {
      setError(String(err));
    }
  }

  useEffect(() => {
    async function initialize() {
      try {
        await loadProjects();

        const path = await invoke<string | null>("get_project_path");

        if (path) {
          const name = path.split(/[\\/]/).filter(Boolean).pop() || "Project";

          setProjectPath(path);
          setProjectName(name);
        } else {
          setPickerOpen(true);
        }
      } catch (err) {
        setError(String(err));
      } finally {
        setLoading(false);
      }
    }

    void initialize();
  }, []);

  async function openPicker() {
    try {
      await loadProjects();
      setPickerOpen(true);
    } catch (err) {
      setError(String(err));
    }
  }

  if (loading) {
    return <div className="editor">Loading PLATFORM...</div>;
  }

  return (
    <>
      {projectPath ? (
        <EditorLayout
          projectName={projectName}
          projectPath={projectPath}
          onOpenProject={openPicker}
          onSelectProject={selectProject}
          projects={projects}
          onRefreshProjects={loadProjects}
        />
      ) : (
        <div className="editor empty-editor">
          <header className="toolbar">
            <strong>PLATFORM</strong>
            <button onClick={openPicker}>File</button>
          </header>
        </div>
      )}

      {pickerOpen && !projectPath && (
        <ProjectPicker
          projects={projects}
          onSelect={selectProject}
          onClose={() => setPickerOpen(false)}
        />
      )}

      {error && (
        <div className="editor-error">
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}
    </>
  );
}
