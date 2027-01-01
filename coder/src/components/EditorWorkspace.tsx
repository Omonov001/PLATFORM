import { useEffect, useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";

import type { OpenProjectFile } from "../types/project";
import { getFileIconClass, getFileIconLabel } from "../utils/fileTypes";

type Props = {
  files: OpenProjectFile[];
  activeFile: OpenProjectFile | null;
  root: string;
  wordWrap: boolean;
  fontSize: number;
  minimap: boolean;
  reveal: { fileId: string; line: number; column: number } | null;
  onCursor: (line: number, column: number) => void;
  onOpenFile: (id: string) => void;
  onCloseFile: (id: string) => void;
  onChange: (value: string | undefined) => void;
};

export default function EditorWorkspace({
  files,
  activeFile,
  root,
  wordWrap,
  fontSize,
  minimap,
  reveal,
  onCursor,
  onOpenFile,
  onCloseFile,
  onChange,
}: Props) {
  const [editor, setEditor] = useState<Parameters<OnMount>[0] | null>(null);

  const mount: OnMount = (instance) => {
    setEditor(instance);
    instance.onDidChangeCursorPosition((event) =>
      onCursor(event.position.lineNumber, event.position.column),
    );
  };

  // Qidiruv yoki xato bosilganda o'sha qatorga o'tadi
  useEffect(() => {
    if (!editor || !reveal || activeFile?.id !== reveal.fileId) return;

    const position = { lineNumber: reveal.line, column: reveal.column };
    editor.setPosition(position);
    editor.revealPositionInCenter(position);
    editor.focus();
  }, [editor, reveal, activeFile?.id]);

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
            path={`${root}/${activeFile.path}`}
            onMount={mount}
            value={activeFile.content}
            onChange={onChange}
            theme="vs-dark"
            options={{
              automaticLayout: true,
              minimap: { enabled: minimap },
              fontSize,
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
