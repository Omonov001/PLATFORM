import { useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

import { useUI } from "../../engine/ui/useUI";
import type { UIElement, UIElementType } from "../../engine/ui/types";
import type { Project } from "../../engine/scene/type";

import UIHierarchy from "../ui/UIHierarchy";
import UIInspector from "../ui/UIInspector";
import StyleEditor from "../ui/StyleEditor";
import ProjectPicker from "../project/ProjectPicker";
import AssetsPanel from "../assets/AssetsPanel";

import EditorWorkspace from "./EditorWorkspace";
import NewScriptDialog from "../scripts/NewScriptDialog";
import { loadScriptSources } from "../../engine/scripts/scriptFiles";
import BuildSettingsDialog from "../build/BuildSettingsDialog";
import TemplatesMenu from "../build/TemplatesMenu";
import {
  exportBuild,
  type BuildSettings,
} from "../../engine/build/buildSettings";

import "./UIBuilder.css";
import ElementToolbar from "../../engine/ui/ElementToolbar";

type EditorLayoutProps = {
  projectName: string;
  projectPath: string;
  onOpenProject: () => void;
  onSelectProject: (project: Project) => void;
  projects: Project[];
  onRefreshProjects: () => Promise<void>;
};

type BuildStatus = "building" | "success" | "error" | null;
type RightPanelTab = "inspector" | "style";

export default function EditorLayout({
  projectName,
  projectPath,
  onSelectProject,
  projects,
  onRefreshProjects,
}: EditorLayoutProps) {
  const ui = useUI();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [isBuilding, setIsBuilding] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(false);

  const [buildStatus, setBuildStatus] = useState<BuildStatus>(null);
  const [buildLogs, setBuildLogs] = useState<string[]>([]);
  const [buildPath, setBuildPath] = useState("");
  const [buildSettingsOpen, setBuildSettingsOpen] = useState(false);

  const [rightPanelTab, setRightPanelTab] =
    useState<RightPanelTab>("inspector");

  const logsEndRef = useRef<HTMLDivElement>(null);

  const scenes = useMemo(
    () => ui.elements.filter((element) => element.type === "scene"),
    [ui.elements],
  );

  const selectedElement =
    ui.elements.find((element) => element.id === selectedId) ?? null;

  // Active Scene boshqaruvi
  useEffect(() => {
    if (scenes.length === 0) {
      setActiveSceneId(null);
      return;
    }

    const activeExists = scenes.some((scene) => scene.id === activeSceneId);

    if (!activeExists) {
      setActiveSceneId(scenes[0].id);
    }
  }, [scenes, activeSceneId]);

  // Aktiv Scene elementlarini ajratish
  const activeSceneElements = useMemo(() => {
    if (scenes.length === 0) {
      return ui.elements;
    }

    const currentSceneId =
      scenes.find((scene) => scene.id === activeSceneId)?.id ?? scenes[0].id;

    const elementsById = new Map(
      ui.elements.map((element) => [element.id, element]),
    );

    function belongsToActiveScene(element: UIElement): boolean {
      let parentId = element.parentId;

      while (parentId) {
        const parent = elementsById.get(parentId);

        if (!parent) return false;

        if (parent.type === "scene") {
          return parent.id === currentSceneId;
        }

        parentId = parent.parentId;
      }

      return false;
    }

    return ui.elements
      .filter(
        (element) => element.type !== "scene" && belongsToActiveScene(element),
      )
      .map((element) => {
        const parent = element.parentId
          ? elementsById.get(element.parentId)
          : null;

        if (parent?.type === "scene") {
          return {
            ...element,
            parentId: null,
          };
        }

        return element;
      });
  }, [ui.elements, scenes, activeSceneId]);

  // Scene yuklash
  useEffect(() => {
    let active = true;

    async function loadScene() {
      try {
        ui.setElements([]);
        setSelectedId(null);
        setActiveSceneId(null);
        setSaveMessage("");
        setRightPanelTab("inspector");
        setIsPlaying(false);

        const data = await invoke<string | null>("load_ui_scene");

        if (!active || !data) return;

        const parsed: unknown = JSON.parse(data);

        if (!Array.isArray(parsed)) {
          throw new Error("Invalid UI scene file");
        }

        const loadedElements = parsed as UIElement[];

        ui.setElements(loadedElements);

        const firstScene = loadedElements.find(
          (element) => element.type === "scene",
        );

        setActiveSceneId(firstScene?.id ?? null);
      } catch (error) {
        console.error("Failed to load scene:", error);
      }
    }

    void loadScene();

    return () => {
      active = false;
    };
  }, [projectPath, ui.setElements]);

  // Build log scroll
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [buildLogs]);

  // Save
  async function saveProject() {
    if (isSaving || isBuilding) return;

    try {
      setIsSaving(true);
      setSaveMessage("");

      const data = JSON.stringify(ui.elements, null, 2);

      await invoke<string>("save_ui_scene", { data });

      setSaveMessage("Saved");
    } catch (error) {
      console.error("Failed to save project:", error);
      setSaveMessage("Save failed");
    } finally {
      setIsSaving(false);
    }
  }

  // Build
  async function buildProject(settings: BuildSettings, run: boolean) {
    if (isBuilding) return;

    setIsBuilding(true);
    setBuildStatus("building");
    setBuildLogs([]);
    setBuildPath("");
    setSaveMessage("");

    let unlisten: (() => void) | null = null;

    function addLog(message: string) {
      setBuildLogs((previous) => [...previous, message]);
    }

    try {
      unlisten = await listen<string>("build-log", (event) => {
        addLog(event.payload);
      });

      addLog("PLATFORM Build System started.");
      addLog("Saving current project...");

      const sceneData = JSON.stringify(ui.elements, null, 2);

      await invoke<string>("save_ui_scene", {
        data: sceneData,
      });

      addLog("Project saved successfully.");
      addLog(`Building for ${settings.target}...`);

      const scripts = await loadScriptSources(ui.elements);
      const result = await exportBuild(settings, ui.elements, scripts);

      setBuildPath(result);
      setBuildStatus("success");

      // Yorliq chiqmasa ham build muvaffaqiyatli hisoblanadi
      // Shortcut belgilanmagan bo'lsa ham eski yorliq ikonkasi yangilanadi
      if (settings.target === "windows") {
        try {
          await invoke("create_shortcut", {
            path: result,
            name: settings.name,
            create: settings.shortcut,
          });
          if (settings.shortcut) addLog("Desktop'ga yorliq qo'yildi.");
        } catch (error) {
          addLog(`Yorliq yaratilmadi: ${String(error)}`);
        }
      }

      if (run) await invoke("run_build", { path: result });

      addLog("Application generated successfully!");
      addLog(`Output: ${result}`);
    } catch (error) {
      console.error("Build failed:", error);

      setBuildStatus("error");
      addLog(`BUILD FAILED: ${String(error)}`);
    } finally {
      unlisten?.();
      setIsBuilding(false);
    }
  }

  function closeBuildWindow() {
    if (isBuilding) return;

    setBuildStatus(null);
    setBuildLogs([]);
    setBuildPath("");
  }

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;

      const isTyping =
        target?.isContentEditable ||
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT";

      if (isBuilding) {
        if (
          (event.ctrlKey || event.metaKey) &&
          event.key.toLowerCase() !== "s"
        ) {
          event.preventDefault();
        }

        return;
      }

      const modifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (modifier && key === "s") {
        event.preventDefault();

        if (!isTyping) {
          void saveProject();
        }

        return;
      }

      if (isTyping || !modifier) return;

      // Play Mode'da editor shortcutlari ishlamasin
      if (isPlaying) return;

      // CTRL + C — COPY
      if (key === "c") {
        if (!selectedId) return;

        event.preventDefault();
        ui.copyElement(selectedId);
        return;
      }

      // CTRL + X — CUT
      if (key === "x") {
        if (!selectedId) return;

        event.preventDefault();
        ui.cutElement(selectedId);
        setSelectedId(null);
        setSaveMessage("");
        return;
      }

      // CTRL + V — PASTE
      if (key === "v") {
        event.preventDefault();

        const pastedId = ui.pasteElement();

        if (pastedId) {
          setSelectedId(pastedId);
          setSaveMessage("");
        }

        return;
      }

      // CTRL + SHIFT + Z — REDO
      if (key === "z" && event.shiftKey) {
        event.preventDefault();
        ui.redo();
        setSaveMessage("");
        return;
      }

      // CTRL + Z — UNDO
      if (key === "z") {
        event.preventDefault();
        ui.undo();
        setSaveMessage("");
        return;
      }

      // CTRL + Y — REDO
      if (key === "y") {
        event.preventDefault();
        ui.redo();
        setSaveMessage("");
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    ui.undo,
    ui.redo,
    ui.copyElement,
    ui.cutElement,
    ui.pasteElement,
    isBuilding,
    isSaving,
    isPlaying,
    selectedId,
  ]);

  // Projects
  async function showProjects() {
    if (isBuilding) return;

    try {
      setProjectsLoading(true);

      await onRefreshProjects();

      setProjectsOpen(true);
      setFileMenuOpen(false);
    } catch (error) {
      console.error("Failed to load projects:", error);
    } finally {
      setProjectsLoading(false);
    }
  }

  // Element qo'shish
  function addElement(type: UIElementType, parentId: string | null) {
    if (isBuilding) return;

    const element = ui.addElement(type, parentId);

    setSelectedId(element.id);

    if (type === "scene") {
      setActiveSceneId(element.id);
    }

    setSaveMessage("");
  }

  // Element o'chirish
  function removeElement(id: string) {
    if (isBuilding) return;

    ui.removeElement(id);

    if (selectedId === id) {
      setSelectedId(null);
    }

    setSaveMessage("");
  }

  // Scene almashtirish
  function activateScene(id: string) {
    if (isBuilding) return;

    const sceneExists = scenes.some((scene) => scene.id === id);

    if (!sceneExists) return;

    setActiveSceneId(id);
    setSaveMessage("");
  }

  // O'ng panel tabini xavfsiz boshqarish
  function openStyleEditor() {
    if (!selectedElement || selectedElement.type === "scene") return;

    setRightPanelTab("style");
  }

  return (
    <div className="editor">
      {/* TOP TOOLBAR */}

      <header className="toolbar">
        <strong>PLATFORM</strong>

        <span className="project-title">{projectName}</span>

        <div className="file-menu-wrapper">
          <button
            onClick={() => setFileMenuOpen((open) => !open)}
            disabled={isBuilding}
          >
            File ▾
          </button>

          {fileMenuOpen && (
            <div className="file-dropdown">
              <button
                onClick={() => void showProjects()}
                disabled={projectsLoading || isBuilding}
              >
                {projectsLoading ? "Loading..." : "Projects"}
              </button>

              <button
                onClick={() => {
                  setFileMenuOpen(false);
                  setBuildSettingsOpen(true);
                }}
                disabled={isBuilding}
              >
                {isBuilding ? "Building..." : "Build Settings..."}
              </button>
            </div>
          )}
        </div>

        <button
          onClick={() => void saveProject()}
          disabled={isSaving || isBuilding}
        >
          {isSaving ? "Saving..." : "Save"}
        </button>

        <span className="save-status">{saveMessage}</span>

        <TemplatesMenu
          disabled={isBuilding || isPlaying}
          onAdd={(added) => {
            ui.appendElements(added);
            setActiveSceneId(added[0].id);
            setSelectedId(null);
            setSaveMessage("");
          }}
        />

        <button disabled={isBuilding}>Edit</button>
        <button disabled={isBuilding}>View</button>
        <button disabled={isBuilding}>2D</button>

        <button
          onClick={() => setIsPlaying((prev) => !prev)}
          disabled={isBuilding}
          style={{
            background: isPlaying ? "#7f1d1d" : "#166534",
            color: "#fff",
            border: "1px solid transparent",
          }}
        >
          {isPlaying ? "■ Stop" : "▶ Play"}
        </button>
      </header>

      {/* MAIN WORKSPACE */}

      <main className="ui-builder-workspace">
        <UIHierarchy
          elements={ui.elements}
          selectedId={selectedId}
          activeSceneId={activeSceneId}
          onSelect={setSelectedId}
          onRemove={removeElement}
          onActivateScene={activateScene}
          onMove={ui.moveElement}
        />

        <section className="ui-builder-center">
          <ElementToolbar selectedId={selectedId} onAdd={addElement} />

          <EditorWorkspace
            elements={activeSceneElements}
            allElements={ui.elements}
            activeSceneId={activeSceneId}
            selectedId={selectedId}
            onSelect={setSelectedId}
            projectName={projectName}
            canUndo={ui.canUndo}
            canRedo={ui.canRedo}
            onUndo={() => {
              if (!isBuilding) {
                ui.undo();
                setSaveMessage("");
              }
            }}
            onRedo={() => {
              if (!isBuilding) {
                ui.redo();
                setSaveMessage("");
              }
            }}
            isPlaying={isPlaying}
            onNavigateScene={activateScene}
          />
        </section>

        {/* INSPECTOR TABS */}

        <div className="ui-inspector-dock">
          <div className="ui-inspector-tabs">
            <button
              type="button"
              className={rightPanelTab === "inspector" ? "active" : ""}
              onClick={() => setRightPanelTab("inspector")}
            >
              Inspector
            </button>

            <button
              type="button"
              className={rightPanelTab === "style" ? "active" : ""}
              disabled={!selectedElement || selectedElement.type === "scene"}
              onClick={openStyleEditor}
            >
              Style Editor
            </button>
          </div>

          <div className="ui-inspector-panel-content">
            {rightPanelTab === "inspector" && (
              <UIInspector
                element={selectedElement}
                elements={ui.elements}
                onUpdate={ui.updateElement}
                onOpenStyleEditor={openStyleEditor}
              />
            )}

            {rightPanelTab === "style" &&
              (selectedElement && selectedElement.type !== "scene" ? (
                <div className="style-editor-dock">
                  <StyleEditor
                    element={selectedElement}
                    onUpdate={ui.updateElement}
                  />
                </div>
              ) : (
                <div className="style-editor-dock-empty">
                  Select an element first.
                </div>
              ))}
          </div>
        </div>
      </main>

      {/* ASSETS COMPONENT */}

      <AssetsPanel projectPath={projectPath} disabled={isBuilding} />

      <NewScriptDialog />

      {buildSettingsOpen && (
        <BuildSettingsDialog
          projectName={projectName}
          scenes={scenes}
          onClose={() => setBuildSettingsOpen(false)}
          onBuild={(settings, run) => {
            setBuildSettingsOpen(false);
            void buildProject(settings, run);
          }}
        />
      )}

      {/* PROJECT PICKER */}

      {projectsOpen && (
        <ProjectPicker
          projects={projects}
          onSelect={(project) => {
            setProjectsOpen(false);
            onSelectProject(project);
          }}
          onClose={() => setProjectsOpen(false)}
        />
      )}

      {/* BUILD WINDOW */}

      {buildStatus && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            background: "rgba(0, 0, 0, 0.76)",
            backdropFilter: "blur(9px)",
          }}
        >
          <div
            style={{
              width: "min(720px, 100%)",
              maxHeight: "85vh",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              background: "#101722",
              border: "1px solid #303d50",
              borderRadius: "14px",
              boxShadow: "0 25px 100px #000b",
              color: "#e2e8f0",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "22px 24px",
                borderBottom: "1px solid #273345",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "11px",
                    color: "#8494aa",
                    letterSpacing: "2px",
                    marginBottom: "7px",
                  }}
                >
                  PLATFORM BUILD SYSTEM
                </div>

                <h2
                  style={{
                    margin: 0,
                    fontSize: "22px",
                    fontWeight: 700,
                  }}
                >
                  {buildStatus === "building"
                    ? "BUILDING..."
                    : buildStatus === "success"
                      ? "BUILD SUCCESSFUL"
                      : "BUILD FAILED"}
                </h2>
              </div>

              {buildStatus === "building" ? (
                <div
                  style={{
                    width: "22px",
                    height: "22px",
                    border: "3px solid #334155",
                    borderTopColor: "#60a5fa",
                    borderRadius: "50%",
                    animation: "platform-build-spin 0.8s linear infinite",
                  }}
                />
              ) : (
                <span
                  style={{
                    fontSize: "22px",
                    color: buildStatus === "success" ? "#4ade80" : "#f87171",
                  }}
                >
                  {buildStatus === "success" ? "✓" : "!"}
                </span>
              )}
            </div>

            <div
              style={{
                padding: "14px 24px",
                background: "#0b111a",
                borderBottom: "1px solid #273345",
                fontSize: "12px",
                color: "#94a3b8",
              }}
            >
              {buildStatus === "building"
                ? "Please wait while PLATFORM compiles your application."
                : buildStatus === "success"
                  ? "Your application is ready."
                  : "Something went wrong during the build process."}
            </div>

            <div
              style={{
                padding: "16px 24px 8px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <strong
                style={{
                  fontSize: "12px",
                  letterSpacing: "1px",
                }}
              >
                BUILD OUTPUT
              </strong>

              <span
                style={{
                  fontSize: "11px",
                  color: "#64748b",
                }}
              >
                {buildLogs.length} lines
              </span>
            </div>

            <div
              style={{
                margin: "8px 24px 20px",
                padding: "16px",
                minHeight: "220px",
                maxHeight: "42vh",
                overflowY: "auto",
                background: "#080d14",
                border: "1px solid #263346",
                borderRadius: "8px",
                fontFamily: "Consolas, monospace",
                fontSize: "11px",
                lineHeight: 1.8,
                color: "#a8b8ca",
                overflowWrap: "anywhere",
              }}
            >
              {buildLogs.map((log, index) => (
                <div
                  key={index}
                  style={{
                    whiteSpace: "pre-wrap",
                    color: log.includes("FAILED")
                      ? "#f87171"
                      : log.includes("SUCCESSFUL")
                        ? "#4ade80"
                        : "#a8b8ca",
                  }}
                >
                  <span
                    style={{
                      color: "#475569",
                      marginRight: "10px",
                    }}
                  >
                    {String(index + 1).padStart(3, "0")}
                  </span>

                  {log}
                </div>
              ))}

              {isBuilding && (
                <div
                  style={{
                    color: "#60a5fa",
                    marginTop: "8px",
                  }}
                >
                  Waiting for build output...
                </div>
              )}

              <div ref={logsEndRef} />
            </div>

            {buildStatus === "success" && (
              <div
                style={{
                  padding: "0 24px 16px",
                  fontSize: "11px",
                  color: "#4ade80",
                  overflowWrap: "anywhere",
                }}
              >
                EXE: {buildPath}
              </div>
            )}

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                padding: "16px 24px",
                borderTop: "1px solid #273345",
                background: "#0d141e",
              }}
            >
              <button
                onClick={closeBuildWindow}
                disabled={isBuilding}
                style={{
                  padding: "10px 24px",
                  border: "1px solid #3b4b61",
                  borderRadius: "7px",
                  background: isBuilding ? "#1e293b" : "#2563eb",
                  color: "#fff",
                  cursor: isBuilding ? "wait" : "pointer",
                  opacity: isBuilding ? 0.5 : 1,
                  fontWeight: 600,
                }}
              >
                {isBuilding ? "Building..." : "Close"}
              </button>
            </div>
          </div>

          <style>
            {`
              @keyframes platform-build-spin {
                to {
                  transform: rotate(360deg);
                }
              }
            `}
          </style>
        </div>
      )}
    </div>
  );
}
