import { useEffect, useState } from "react";

import "./App.css";

import { useProject } from "./hooks/useProject";

import ActivityBar from "./components/ActivityBar";
import TitleBar from "./components/TitleBar";
import Toolbar from "./components/Toolbar";
import ProjectExplorer from "./components/ProjectExplorer";
import EditorWorkspace from "./components/EditorWorkspace";
import BottomPanel from "./components/BottomPanel";
import StatusBar from "./components/StatusBar";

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
    createFile,
    createFolder,
    renameEntry,
    deleteEntry,
    closeFile,
  } = useProject();

  const [explorerOpen, setExplorerOpen] = useState(true);
  const [bottomOpen, setBottomOpen] = useState(true);
  const [wordWrap, setWordWrap] = useState(false);
  const [isCreatingFile, setIsCreatingFile] = useState(false);

  const startCreateFile = () => {
    if (!project) return;

    setExplorerOpen(true);
    setIsCreatingFile(true);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void saveActiveFile();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [saveActiveFile]);

  return (
    <div className="coder">
      {dialog && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#000a",
          }}
        >
          <div
            style={{
              width: 360,
              padding: 18,
              background: "#1e1e1e",
              border: "1px solid #444",
              borderRadius: 8,
              color: "#eee",
            }}
          >
            <strong>{dialog.title}</strong>
            <p>{dialog.message}</p>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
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

      <TitleBar
        projectName={project?.name ?? "No Project Open"}
        activeFilePath={activeFile?.path}
      />

      <Toolbar
        hasProject={!!project}
        language={activeFile?.language ?? "plaintext"}
        wordWrap={wordWrap}
        isSaving={isSaving}
        onOpenProject={() => {
          setIsCreatingFile(false);
          void openProject();
        }}
        onCreateFile={startCreateFile}
        onToggleTerminal={() => setBottomOpen((value) => !value)}
        onToggleWordWrap={() => setWordWrap((value) => !value)}
        onSave={() => void saveActiveFile()}
      />

      <div className="workspace">
        <ActivityBar
          explorerOpen={explorerOpen}
          onToggleExplorer={() => setExplorerOpen((value) => !value)}
        />

        {explorerOpen && (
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
            onClose={() => setExplorerOpen(false)}
          />
        )}

        <main className="editor-area">
          {!explorerOpen && (
            <button
              className="show-explorer"
              onClick={() => setExplorerOpen(true)}
              title="Show Explorer"
            >
              ☰
            </button>
          )}

          <EditorWorkspace
            files={openFiles}
            activeFile={activeFile}
            wordWrap={wordWrap}
            onOpenFile={(id) => void openFile(id)}
            onCloseFile={(id) => void closeFile(id)}
            onChange={updateContent}
          />

          {bottomOpen && <BottomPanel onClose={() => setBottomOpen(false)} />}

          <StatusBar
            language={activeFile?.language ?? "Plain Text"}
            hasProject={!!project}
            isDirty={activeFile?.isDirty ?? false}
          />
        </main>
      </div>
    </div>
  );
}

export default App;
