import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import "./App.css";

import { useProject } from "./hooks/useProject";
import { watchProblems, type Problem } from "./lib/monaco";

import ActivityBar, { type SideView } from "./components/ActivityBar";
import TitleBar from "./components/TitleBar";
import Toolbar from "./components/Toolbar";
import ProjectExplorer from "./components/ProjectExplorer";
import SearchPanel from "./components/SearchPanel";
import EditorWorkspace from "./components/EditorWorkspace";
import BottomPanel, { type BottomPanelHandle } from "./components/BottomPanel";
import StatusBar from "./components/StatusBar";
import Palette, { type PaletteItem } from "./components/Palette";

type Settings = {
  wordWrap: boolean;
  fontSize: number;
  minimap: boolean;
  autoSave: boolean;
  sideWidth: number;
  panelHeight: number;
};

const DEFAULTS: Settings = {
  wordWrap: false,
  fontSize: 14,
  minimap: true,
  autoSave: true,
  sideWidth: 250,
  panelHeight: 240,
};

function loadSettings(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem("coder-settings") ?? "{}") };
  } catch {
    return DEFAULTS;
  }
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function App() {
  const {
    project,
    files,
    openFiles,
    activeFile,
    activeFileId,
    isSaving,

    dialog,
    resolveDialog,

    openProject,
    openFile,
    updateContent,
    saveActiveFile,
    saveAll,
    reload,
    createFile,
    createFolder,
    renameEntry,
    deleteEntry,
    closeFile,
  } = useProject();

  const [settings, setSettings] = useState(loadSettings);
  const [side, setSide] = useState<SideView | null>("explorer");
  const [bottomOpen, setBottomOpen] = useState(true);
  const [bottomView, setBottomView] = useState<"problems" | "terminal">("terminal");
  const [isCreatingFile, setIsCreatingFile] = useState(false);
  const [palette, setPalette] = useState<"files" | "commands" | null>(null);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [reveal, setReveal] = useState<{ fileId: string; line: number; column: number } | null>(null);
  const bottomRef = useRef<BottomPanelHandle>(null);

  const set = (patch: Partial<Settings>) => setSettings((old) => ({ ...old, ...patch }));

  useEffect(() => {
    try {
      localStorage.setItem("coder-settings", JSON.stringify(settings));
    } catch {
      // saqlanmasa ham ishlayveradi
    }
  }, [settings]);

  const root = project?.root.replace(/\\/g, "/").replace(/\/+$/, "") ?? "";

  useEffect(() => (root ? watchProblems(root, setProblems) : undefined), [root]);

  // Auto Save: yozishdan to'xtagandan 1 soniya keyin
  useEffect(() => {
    if (!settings.autoSave || !openFiles.some((file) => file.isDirty)) return;
    const timer = window.setTimeout(() => void saveAll(), 1000);
    return () => window.clearTimeout(timer);
  }, [openFiles, settings.autoSave, saveAll]);

  // Terminal yoki tashqi dastur o'zgartirgan fayllar ko'rinsin
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const reloadTimer = useRef(0);
  const scheduleReload = () => {
    window.clearTimeout(reloadTimer.current);
    reloadTimer.current = window.setTimeout(() => void reloadRef.current(), 1500);
  };

  useEffect(() => {
    window.addEventListener("focus", scheduleReload);
    return () => window.removeEventListener("focus", scheduleReload);
  }, []);

  const startCreateFile = () => {
    if (!project) return;

    setSide("explorer");
    setIsCreatingFile(true);
  };

  const showTerminal = () => {
    setBottomOpen(true);
    setBottomView("terminal");
    window.setTimeout(() => bottomRef.current?.focusTerminal(), 50);
  };

  const toggleTerminal = () => {
    if (bottomOpen && bottomView === "terminal") setBottomOpen(false);
    else showTerminal();
  };

  async function run() {
    if (!activeFile) return;
    await saveActiveFile();
    showTerminal();
    bottomRef.current?.run(activeFile.path);
  }

  async function openAt(path: string, line: number, column: number) {
    await openFile(path);
    setReveal({ fileId: path, line, column });
  }

  const openSearch = () => setSide("search");

  const commands: PaletteItem[] = [
    { id: "open", label: "Open Project", run: () => void openProject() },
    { id: "new", label: "New File", run: startCreateFile },
    { id: "save", label: "Save", hint: "Ctrl+S", run: () => void saveActiveFile() },
    { id: "saveAll", label: "Save All", run: () => void saveAll() },
    { id: "run", label: "Run Active File", hint: "F5", run: () => void run() },
    { id: "term", label: "Toggle Terminal", hint: "Ctrl+`", run: toggleTerminal },
    { id: "files", label: "Go to File", hint: "Ctrl+P", run: () => setPalette("files") },
    { id: "search", label: "Search in Project", hint: "Ctrl+Shift+F", run: openSearch },
    { id: "side", label: "Toggle Sidebar", hint: "Ctrl+B", run: () => setSide((v) => (v ? null : "explorer")) },
    { id: "close", label: "Close Tab", hint: "Ctrl+W", run: () => activeFileId && void closeFile(activeFileId) },
    { id: "wrap", label: "Toggle Word Wrap", run: () => set({ wordWrap: !settings.wordWrap }) },
    { id: "map", label: "Toggle Minimap", run: () => set({ minimap: !settings.minimap }) },
    { id: "auto", label: "Toggle Auto Save", run: () => set({ autoSave: !settings.autoSave }) },
    { id: "bigger", label: "Font: Bigger", run: () => set({ fontSize: clamp(settings.fontSize + 1, 10, 28) }) },
    { id: "smaller", label: "Font: Smaller", run: () => set({ fontSize: clamp(settings.fontSize - 1, 10, 28) }) },
  ];

  const fileItems = useMemo<PaletteItem[]>(
    () =>
      files
        .filter((file) => !file.isFolder)
        .map((file) => ({ id: file.path, label: file.path, run: () => void openFile(file.path) })),
    [files, openFile],
  );

  // Klaviatura. "capture": Monaco'dan oldin ushlaymiz
  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  keys.current = (event) => {
    const mod = event.ctrlKey || event.metaKey;
    const key = event.code;
    const inTerminal = (event.target as HTMLElement).closest?.(".terminal-host");
    let action: (() => void) | null = null;

    if (mod && key === "Backquote") action = toggleTerminal;
    else if (mod && event.shiftKey && key === "KeyP") action = () => setPalette("commands");
    else if (inTerminal) return; // qolgan tugmalar shell'ga tegishli
    else if (key === "F5") action = () => void run();
    else if (mod && event.shiftKey && key === "KeyF") action = openSearch;
    else if (mod && event.shiftKey && key === "KeyE") action = () => setSide("explorer");
    else if (mod && !event.shiftKey && key === "KeyP") action = () => setPalette("files");
    else if (mod && key === "KeyS") action = () => void saveActiveFile();
    else if (mod && key === "KeyB") action = () => setSide((v) => (v ? null : "explorer"));
    else if (mod && key === "KeyW") action = () => activeFileId && void closeFile(activeFileId);

    if (action) {
      event.preventDefault();
      event.stopPropagation();
      action();
    }
  };

  useEffect(() => {
    const handle = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener("keydown", handle, true);
    return () => window.removeEventListener("keydown", handle, true);
  }, []);

  /** Yon panel yoki terminal chegarasini sichqoncha bilan surish. */
  function resize(event: ReactPointerEvent, target: "sideWidth" | "panelHeight") {
    event.preventDefault();
    const start = target === "sideWidth" ? event.clientX : event.clientY;
    const size = settings[target];

    const move = (e: PointerEvent) =>
      set(
        target === "sideWidth"
          ? { sideWidth: clamp(size + e.clientX - start, 160, 600) }
          : { panelHeight: clamp(size + start - e.clientY, 100, window.innerHeight - 200) },
      );
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  }

  const errors = problems.filter((problem) => problem.isError).length;

  return (
    <div className="coder">
      {dialog && (
        <div className="dialog-back">
          <div className="dialog-box">
            <strong>{dialog.title}</strong>
            <p>{dialog.message}</p>
            <div>
              {dialog.type === "confirm" && (
                <button onClick={() => resolveDialog(false)}>Bekor</button>
              )}
              <button autoFocus onClick={() => resolveDialog(true)}>
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {palette && (
        <Palette
          key={palette}
          placeholder={palette === "files" ? "Fayl nomi..." : "Buyruq..."}
          items={palette === "files" ? fileItems : commands}
          onClose={() => setPalette(null)}
        />
      )}

      <TitleBar
        projectName={project?.name ?? "No Project Open"}
        activeFilePath={activeFile?.path}
      />

      <Toolbar
        hasProject={!!project}
        language={activeFile?.language ?? "plaintext"}
        wordWrap={settings.wordWrap}
        isSaving={isSaving}
        onOpenProject={() => {
          setIsCreatingFile(false);
          void openProject();
        }}
        onCreateFile={startCreateFile}
        onToggleTerminal={toggleTerminal}
        onToggleWordWrap={() => set({ wordWrap: !settings.wordWrap })}
        onSave={() => void saveActiveFile()}
        onRun={() => void run()}
      />

      <div className="workspace">
        <ActivityBar
          view={side}
          onSelect={(view) => setSide((current) => (current === view ? null : view))}
          onSettings={() => setPalette("commands")}
        />

        {side === "explorer" && (
          <div className="side" style={{ width: settings.sideWidth }}>
            <ProjectExplorer
              projectName={project?.name ?? "No Project Open"}
              files={files}
              activeFileId={activeFileId}
              hasProject={!!project}
              isCreatingFile={isCreatingFile}
              onOpenFile={(id) => void openFile(id)}
              onStartCreate={startCreateFile}
              onCancelCreate={() => setIsCreatingFile(false)}
              onCreateFile={(path) => void createFile(path)}
              onCreateFolder={(path) => void createFolder(path)}
              onRename={(oldPath, newPath) => void renameEntry(oldPath, newPath)}
              onDelete={(path) => void deleteEntry(path)}
              onClose={() => setSide(null)}
            />
          </div>
        )}

        <SearchPanel
          key={root}
          root={project?.root ?? null}
          visible={side === "search"}
          width={settings.sideWidth}
          onOpen={(match) => void openAt(match.path, match.line, match.column)}
        />

        {side && (
          <div className="split-x" onPointerDown={(event) => resize(event, "sideWidth")} />
        )}

        <main className="editor-area">
          <EditorWorkspace
            root={root}
            files={openFiles}
            activeFile={activeFile}
            wordWrap={settings.wordWrap}
            fontSize={settings.fontSize}
            minimap={settings.minimap}
            reveal={reveal}
            onCursor={(line, column) => setCursor({ line, column })}
            onOpenFile={(id) => void openFile(id)}
            onCloseFile={(id) => void closeFile(id)}
            onChange={updateContent}
          />

          {bottomOpen && (
            <div className="split-y" onPointerDown={(event) => resize(event, "panelHeight")} />
          )}

          {/* Yopilganda ham terminaldagi jarayonlar ishlayveradi */}
          <BottomPanel
            key={root}
            ref={bottomRef}
            root={project?.root ?? null}
            visible={bottomOpen}
            height={settings.panelHeight}
            view={bottomView}
            problems={problems}
            onView={setBottomView}
            onOpenProblem={(p) => void openAt(p.path, p.line, p.column)}
            onOutput={scheduleReload}
            onClose={() => setBottomOpen(false)}
          />

          <StatusBar
            language={activeFile?.language ?? "Plain Text"}
            hasProject={!!project}
            isDirty={activeFile?.isDirty ?? false}
            errors={errors}
            warnings={problems.length - errors}
            line={cursor.line}
            column={cursor.column}
            autoSave={settings.autoSave}
            onProblems={() => {
              setBottomOpen(true);
              setBottomView("problems");
            }}
          />
        </main>
      </div>
    </div>
  );
}

export default App;
