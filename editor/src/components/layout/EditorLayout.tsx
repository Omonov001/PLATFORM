import { useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

import { useUI } from "../../engine/ui/useUI";
import type { UIElement } from "../../engine/ui/types";
import type { Project } from "../../engine/scene/type";

import UIHierarchy, { type HierarchyActions, type Target } from "../ui/UIHierarchy";
import ContextMenu, { type MenuItem } from "../common/ContextMenu";
import Icon from "../common/Icon";
import UIInspector from "../ui/UIInspector";
import StyleEditor from "../ui/StyleEditor";
import ProjectPicker from "../project/ProjectPicker";
import AssetsPanel from "../assets/AssetsPanel";

import EditorWorkspace from "./EditorWorkspace";
import NewScriptDialog from "../scripts/NewScriptDialog";
import { loadScriptSources } from "../../engine/scripts/scriptFiles";
import BuildSettingsDialog from "../build/BuildSettingsDialog";
import { templateItems } from "../build/templateItems";
import GameInspector from "../game/GameInspector";
import { createGame, createObject, KINDS } from "../../engine/game/types";
import type { Game2D, GameObject } from "../../engine/game/types";
import {
  exportBuild,
  type BuildSettings,
} from "../../engine/build/buildSettings";

import "./UIBuilder.css";
import "./theme.css";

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

  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(false);

  const [buildStatus, setBuildStatus] = useState<BuildStatus>(null);
  const [buildLogs, setBuildLogs] = useState<string[]>([]);
  const [buildPath, setBuildPath] = useState("");
  const [buildSettingsOpen, setBuildSettingsOpen] = useState(false);

  const [rightPanelTab, setRightPanelTab] =
    useState<RightPanelTab>("inspector");

  const logsEndRef = useRef<HTMLDivElement>(null);

  // Diskdagi holat. null: sahna hali yuklanmagan, autosave mumkin emas
  const savedRef = useRef<string | null>(null);

  const scenes = useMemo(
    () => ui.elements.filter((element) => element.type === "scene"),
    [ui.elements],
  );

  const [gameObjectId, setGameObjectId] = useState<string | null>(null);
  const gameScene = scenes.find((scene) => scene.id === activeSceneId && scene.game);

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
        savedRef.current = null;
        ui.setElements([]);
        setSelectedId(null);
        setActiveSceneId(null);
        setSaveMessage("");
        setRightPanelTab("inspector");
        setIsPlaying(false);

        const data = await invoke<string | null>("load_ui_scene");

        if (!active) return;

        if (!data) {
          savedRef.current = "[]";
          return;
        }

        const parsed: unknown = JSON.parse(data);

        if (!Array.isArray(parsed)) {
          throw new Error("Invalid UI scene file");
        }

        const loadedElements = parsed as UIElement[];

        ui.setElements(loadedElements);
        savedRef.current = JSON.stringify(loadedElements, null, 2);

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
      savedRef.current = data;

      setSaveMessage("Saved");
    } catch (error) {
      console.error("Failed to save project:", error);
      setSaveMessage("Save failed");
    } finally {
      setIsSaving(false);
    }
  }

  // Autosave: o'zgarishdan 1 soniya keyin
  useEffect(() => {
    if (savedRef.current === null) return;

    const data = JSON.stringify(ui.elements, null, 2);
    if (data === savedRef.current) return;

    const timer = window.setTimeout(async () => {
      try {
        await invoke<string>("save_ui_scene", { data });
        savedRef.current = data;
        setSaveMessage("Autosaved");
      } catch (error) {
        console.error("Autosave failed:", error);
        setSaveMessage("Autosave failed");
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [ui.elements]);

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

  // ===== Hierarchy amallari =====
  const objectClipboard = useRef<GameObject | null>(null);

  const sceneOf = (id: string | null | undefined) => {
    let element = ui.elements.find((item) => item.id === id);
    while (element && element.type !== "scene") {
      const parentId: string | null = element.parentId;
      element = ui.elements.find((item) => item.id === parentId);
    }
    return element;
  };

  const ownerOf = (objectId: string) =>
    scenes.find((scene) => scene.game?.objects.some((object) => object.id === objectId));

  function selectElement(id: string | null) {
    setSelectedId(id);
    setGameObjectId(null);
    const scene = sceneOf(id);
    if (scene) setActiveSceneId(scene.id);
  }

  function selectObject(sceneId: string, objectId: string | null) {
    setActiveSceneId(sceneId);
    setSelectedId(objectId ? sceneId : null);
    setGameObjectId(objectId);
    setRightPanelTab("inspector");
  }

  function changeGame(sceneId: string, game: Game2D) {
    if (isBuilding) return;
    ui.updateElement(sceneId, { game });
    setSaveMessage("");
  }

  function addScene(is2D: boolean) {
    const count = scenes.filter((item) => Boolean(item.game) === is2D).length + 1;
    const scene = ui.addElement("scene", null);
    ui.updateElement(scene.id, {
      name: is2D ? `Level ${count}` : `Scene ${count}`,
      ...(is2D ? { game: createGame() } : {}),
    });
    selectElement(null);
    setActiveSceneId(scene.id);
    setSelectedId(scene.id);
    setRightPanelTab("inspector");
    return scene.id;
  }

  function uniqueName(game: Game2D, base: string) {
    const root = base.replace(/ \(\d+\)$/, "");
    let name = root;
    for (let i = 1; game.objects.some((item) => item.name === name); i++) name = `${root} (${i})`;
    return name;
  }

  // 2D obyekt qo'shilsa, UI sahna 2D sahnaga aylanadi (UI uning ustida qoladi)
  function insertObject(sceneId: string | undefined, build: (game: Game2D) => GameObject) {
    if (isBuilding || isPlaying) return;

    let scene = scenes.find((item) => item.id === (sceneId ?? activeSceneId));
    const id = scene?.id ?? addScene(true);
    const game = scene?.game ?? createGame();
    const object = build(game);

    changeGame(id, { ...game, objects: [...game.objects, object] });
    selectObject(id, object.id);
  }

  function findObject(objectId: string | null | undefined) {
    if (!objectId) return null;
    const scene = ownerOf(objectId);
    const object = scene?.game?.objects.find((item) => item.id === objectId);
    return scene && object ? { scene, game: scene.game!, object } : null;
  }

  const copyObject = (object: GameObject, x = object.x + 20, y = object.y + 20) => (game: Game2D) => ({
    ...object,
    id: crypto.randomUUID(),
    name: uniqueName(game, object.name),
    x,
    y,
  });

  const actions: HierarchyActions = {
    addObject: (kind, preset, sceneId) =>
      insertObject(sceneId, (game) => {
        const label = preset === "ground" ? "Ground" : preset === "dynamic" ? "Body" : KINDS.find((item) => item.kind === kind)!.label;
        const object = createObject(kind, uniqueName(game, label), 0, 0);
        if (preset === "ground") Object.assign(object, { w: 400, h: 30, color: "#64748b", body: "solid" });
        if (preset === "dynamic") object.body = "dynamic";
        const shift = (game.objects.length % 8) * 20;
        object.x = Math.round((game.viewWidth - object.w) / 20) * 10 + shift;
        object.y = preset === "ground" ? game.viewHeight - 60 : Math.round((game.viewHeight - object.h) / 20) * 10 + shift;
        return object;
      }),

    addElement: (type, target) => {
      if (isBuilding || isPlaying) return;

      let parent = ui.elements.find((item) => item.id === target.elementId);
      // Bu elementlar ichiga bola qo'shilmaydi
      while (parent && ["input", "img", "link"].includes(parent.type)) {
        const parentId: string | null = parent.parentId;
        parent = ui.elements.find((item) => item.id === parentId);
      }

      const scene = sceneOf(parent?.id) ?? scenes.find((item) => item.id === (target.sceneId ?? activeSceneId));
      const parentId = parent?.id ?? scene?.id ?? addScene(false);
      const element = ui.addElement(type, parentId);
      // O'yin foni qorong'i: matn ko'rinsin
      if (scene?.game) {
        const button = { backgroundColor: "#2563eb", padding: "8px 18px", borderRadius: "4px", display: "inline-block", margin: "12px" };
        ui.updateElement(element.id, {
          styles: { ...element.styles, color: "#ffffff", ...(type === "button" ? button : {}) },
        });
      }

      selectElement(element.id);
      if (scene) setActiveSceneId(scene.id);
      setRightPanelTab("inspector");
      setSaveMessage("");
    },

    addScene: (is2D) => {
      if (!isBuilding && !isPlaying) addScene(is2D);
    },

    rename: (target, name) => {
      const found = findObject(target.objectId);
      if (found) {
        changeGame(found.scene.id, {
          ...found.game,
          objects: found.game.objects.map((item) => (item.id === found.object.id ? { ...item, name } : item)),
        });
      } else if (target.elementId) {
        ui.updateElement(target.elementId, { name });
      }
    },

    duplicate: (target) => {
      const found = findObject(target.objectId);
      if (found) {
        insertObject(found.scene.id, copyObject(found.object));
      } else if (target.elementId) {
        const copy = ui.duplicatePrefab(target.elementId);
        if (copy) selectElement(copy);
      }
    },

    copy: (target) => {
      const found = findObject(target.objectId);
      objectClipboard.current = found?.object ?? null;
      if (!found && target.elementId) ui.copyElement(target.elementId);
    },

    paste: () => {
      const object = objectClipboard.current;
      if (object) {
        insertObject(undefined, copyObject(object));
        return;
      }
      const pasted = ui.pasteElement();
      if (pasted) selectElement(pasted);
      setSaveMessage("");
    },

    remove: (target) => {
      if (isBuilding || isPlaying) return;
      const found = findObject(target.objectId);
      if (found) {
        changeGame(found.scene.id, {
          ...found.game,
          objects: found.game.objects.filter((item) => item.id !== found.object.id),
        });
        setGameObjectId(null);
        setSelectedId(null);
      } else if (target.elementId) {
        removeElement(target.elementId);
      }
    },

    reorder: (sceneId, objectId, toIndex) => {
      const game = scenes.find((item) => item.id === sceneId)?.game;
      const object = game?.objects.find((item) => item.id === objectId);
      if (!game || !object) return;
      const objects = game.objects.filter((item) => item !== object);
      objects.splice(toIndex, 0, object);
      changeGame(sceneId, { ...game, objects });
    },
  };

  const currentTarget = (): Target =>
    gameObjectId ? { objectId: gameObjectId } : { elementId: selectedId ?? undefined };

  function moveObject(dx: number, dy: number) {
    const found = findObject(gameObjectId);
    if (!found) return;
    changeGame(found.scene.id, {
      ...found.game,
      objects: found.game.objects.map((item) =>
        item.id === found.object.id ? { ...item, x: item.x + dx, y: item.y + dy } : item,
      ),
    });
  }

  function undo() {
    if (isBuilding) return;
    ui.undo();
    setSaveMessage("");
  }

  function redo() {
    if (isBuilding) return;
    ui.redo();
    setSaveMessage("");
  }

  function openFileMenu(box: DOMRect) {
    setMenu({
      x: box.left,
      y: box.bottom + 2,
      items: [
        { label: projectsLoading ? "Loading..." : "Open Project...", onClick: () => void showProjects() },
        {
          label: "New from Template",
          disabled: isPlaying,
          children: templateItems((added) => {
            ui.appendElements(added);
            setActiveSceneId(added[0].id);
            selectElement(null);
            setSaveMessage("");
          }),
        },
        "-",
        { label: "Save", shortcut: "Ctrl+S", onClick: () => void saveProject() },
        { label: "Build Settings...", onClick: () => setBuildSettingsOpen(true) },
      ],
    });
  }

  function openEditMenu(box: DOMRect) {
    const none = isPlaying || (!gameObjectId && !selectedId);
    setMenu({
      x: box.left,
      y: box.bottom + 2,
      items: [
        { label: "Undo", shortcut: "Ctrl+Z", disabled: !ui.canUndo, onClick: undo },
        { label: "Redo", shortcut: "Ctrl+Y", disabled: !ui.canRedo, onClick: redo },
        "-",
        { label: "Duplicate", shortcut: "Ctrl+D", disabled: none, onClick: () => actions.duplicate(currentTarget()) },
        { label: "Delete", shortcut: "Del", disabled: none, onClick: () => actions.remove(currentTarget()) },
      ],
    });
  }

  // Klaviatura. Har renderda yangilanadi: eski holatni ushlab qolmaydi
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      const modifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (modifier && key === "s") {
        event.preventDefault();
        if (!isTyping) void saveProject();
        return;
      }
      if (isTyping || isBuilding || isPlaying) return;

      const run = (action: () => void) => {
        event.preventDefault();
        action();
      };
      const selection = currentTarget();
      const selected = Boolean(selection.objectId || selection.elementId);

      if (!modifier) {
        const arrow = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
        const step = event.shiftKey ? 10 : 1;
        if ((key === "delete" || key === "backspace") && selected) run(() => actions.remove(selection));
        else if (arrow && gameObjectId) run(() => moveObject(arrow[0] * step, arrow[1] * step));
        return;
      }

      if (key === "z" && event.shiftKey) run(redo);
      else if (key === "z") run(undo);
      else if (key === "y") run(redo);
      else if (key === "v") run(actions.paste);
      else if (key === "d" && selected) run(() => actions.duplicate(selection));
      else if (key === "c" && selected) run(() => actions.copy(selection));
      else if (key === "x" && selected && sceneOf(selectedId)?.id !== selection.elementId) {
        run(() => {
          actions.copy(selection);
          actions.remove(selection);
        });
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  // Projects
  async function showProjects() {
    if (isBuilding) return;

    try {
      setProjectsLoading(true);

      await onRefreshProjects();

      setProjectsOpen(true);
    } catch (error) {
      console.error("Failed to load projects:", error);
    } finally {
      setProjectsLoading(false);
    }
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

  // 2D sahnada UI element tanlansa UI inspektori chiqadi
  const showGameInspector =
    Boolean(gameScene) &&
    (Boolean(gameObjectId) || !selectedElement || selectedElement.id === gameScene?.id);

  return (
    <div className="editor">
      {/* TOP TOOLBAR */}

      <header className="toolbar">
        <div className="pf-bar-side">
          <strong>PLATFORM</strong>
          <button type="button" className="pf-menubar" disabled={isBuilding} onClick={(e) => openFileMenu(e.currentTarget.getBoundingClientRect())}>
            File
          </button>
          <button type="button" className="pf-menubar" disabled={isBuilding} onClick={(e) => openEditMenu(e.currentTarget.getBoundingClientRect())}>
            Edit
          </button>
        </div>

        <button
          type="button"
          className={`pf-play${isPlaying ? " on" : ""}`}
          onClick={() => setIsPlaying((prev) => !prev)}
          disabled={isBuilding}
          title={isPlaying ? "Stop" : "Play"}
          aria-label={isPlaying ? "Stop" : "Play"}
        >
          <Icon name={isPlaying ? "stop" : "play"} size={13} />
        </button>

        <div className="pf-bar-side end">
          <span className="save-status">{isSaving ? "Saving..." : saveMessage}</span>
          <span className="project-title">{projectName}</span>
        </div>
      </header>

      {/* MAIN WORKSPACE */}

      <main className="ui-builder-workspace">
        <UIHierarchy
          elements={ui.elements}
          selectedId={selectedId}
          selectedObjectId={gameObjectId}
          activeSceneId={activeSceneId}
          disabled={isBuilding || isPlaying}
          actions={actions}
          onSelect={selectElement}
          onSelectObject={selectObject}
          onMove={ui.moveElement}
        />

        <section className="ui-builder-center">
          <EditorWorkspace
            elements={activeSceneElements}
            allElements={ui.elements}
            activeSceneId={activeSceneId}
            selectedId={selectedId}
            onSelect={(id) => {
              setSelectedId(id);
              if (id) setGameObjectId(null);
            }}
            projectName={projectName}
            canUndo={ui.canUndo}
            canRedo={ui.canRedo}
            onUndo={undo}
            onRedo={redo}
            isPlaying={isPlaying}
            onPlay={setIsPlaying}
            onNavigateScene={activateScene}
            gameObjectId={gameObjectId}
            onSelectObject={(id) => selectObject(activeSceneId!, id)}
            onGameChange={changeGame}
            onTransform={(id, styles) => {
              const element = ui.elements.find((item) => item.id === id);
              if (!element || isBuilding) return;

              ui.updateElement(id, { styles: { ...element.styles, ...styles } });
              setSaveMessage("");
            }}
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
            {rightPanelTab === "inspector" && showGameInspector && gameScene && (
              <GameInspector
                scene={gameScene}
                selectedId={gameObjectId}
                onUpdate={ui.updateElement}
              />
            )}

            {rightPanelTab === "inspector" && !showGameInspector && (
              <UIInspector
                element={selectedElement}
                elements={ui.elements}
                onUpdate={ui.updateElement}
                onOpenStyleEditor={openStyleEditor}
                onCreatePrefab={ui.createPrefab}
                onDetachPrefab={ui.detachPrefab}
                onDuplicatePrefab={(id) => {
                  const copy = ui.duplicatePrefab(id);
                  if (copy) setSelectedId(copy);
                }}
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

      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}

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
          onSelect={async (project) => {
            setProjectsOpen(false);
            // Loyiha almashishidan oldin kutayotgan o'zgarishlar saqlanadi
            if (savedRef.current !== null) await saveProject();
            savedRef.current = null;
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
