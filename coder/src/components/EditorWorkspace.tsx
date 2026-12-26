import Editor from "@monaco-editor/react";

import type { OpenProjectFile } from "../types/project";
import { getFileIconClass, getFileIconLabel } from "../utils/fileTypes";

type Props = {
  files: OpenProjectFile[];
  activeFile: OpenProjectFile | null;
  wordWrap: boolean;
  onOpenFile: (id: string) => void;
  onCloseFile: (id: string) => void;
  onChange: (value: string | undefined) => void;
};

export default function EditorWorkspace({
  files,
  activeFile,
  wordWrap,
  onOpenFile,
  onCloseFile,
  onChange,
}: Props) {
  return (
    <>
      <div className="tabs">
        {files.map((file) => (
          <button
            key={file.id}
            className={`file-tab ${
              activeFile?.id === file.id ? "tab-active" : ""
            }`}
            onClick={() => onOpenFile(file.id)}
          >
            <span className={`file-icon ${getFileIconClass(file.language)}`}>
              {getFileIconLabel(file.language)}
            </span>

            <span>{file.name}</span>

            {file.isDirty && <span title="Unsaved changes">●</span>}

            <span
              className="tab-close"
              title="Close file"
              onClick={(event) => {
                event.stopPropagation();
                onCloseFile(file.id);
              }}
            >
              ×
            </span>
          </button>
        ))}

        <div className="tab-spacer" />

        {activeFile && <span className="tab-path">{activeFile.path}</span>}
      </div>

      <div className="editor-container">
        {activeFile ? (
          <Editor
            height="100%"
            language={activeFile.language}
            path={activeFile.path}
            value={activeFile.content}
            onChange={onChange}
            theme="vs-dark"
            options={{
              automaticLayout: true,
              minimap: { enabled: true },
              fontSize: 14,
              fontFamily: "Consolas, 'Courier New', monospace",
              fontLigatures: true,
              lineNumbers: "on",
              roundedSelection: false,
              scrollBeyondLastLine: false,
              smoothScrolling: true,
              cursorBlinking: "smooth",
              cursorSmoothCaretAnimation: "on",
              padding: { top: 16, bottom: 16 },
              tabSize: 4,
              wordWrap: wordWrap ? "on" : "off",
              bracketPairColorization: { enabled: true },
              guides: {
                indentation: true,
                bracketPairs: true,
              },
            }}
          />
        ) : (
          <div className="empty-panel">
            <span>◈</span>
            <p>Open a project and select a file to start coding.</p>
          </div>
        )}
      </div>
    </>
  );
}
