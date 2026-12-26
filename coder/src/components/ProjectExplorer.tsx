import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, CSSProperties } from "react";

import type { ProjectFile } from "../types/project";
import { getFileIconClass, getFileIconLabel } from "../utils/fileTypes";

type TreeNode = {
  name: string;
  path: string;
  isFolder: boolean;
  file?: ProjectFile;
  children: TreeNode[];
};

type Props = {
  projectName: string;
  files: ProjectFile[];
  activeFileId: string | null;
  hasProject: boolean;
  isCreatingFile: boolean;
  onOpenFile: (id: string) => void;
  onStartCreate: () => void;
  onCancelCreate: () => void;
  onCreateFile: (path: string) => void;
  onCreateFolder: (path: string) => void;
  onRename: (oldPath: string, newPath: string) => void;
  onDelete: (path: string) => void;
  onClose: () => void;
};

type MenuState = {
  x: number;
  y: number;
  path: string;
  name: string;
  isFolder: boolean;
} | null;

type InlineEditState = {
  type: "createFolder" | "rename";
  path: string;
  value: string;
  isFolder?: boolean;
} | null;

type DeleteState = {
  path: string;
  name: string;
  isFolder: boolean;
} | null;

function buildTree(files: ProjectFile[]): TreeNode[] {
  const root: TreeNode[] = [];

  for (const file of files) {
    const parts = file.path.replace(/\\/g, "/").split("/").filter(Boolean);

    if (!parts.length) continue;

    let level = root;
    let currentPath = "";

    parts.forEach((part, index) => {
      currentPath = currentPath ? `${currentPath}/${part}` : part;

      const isLast = index === parts.length - 1;
      const isFolder = isLast ? file.isFolder : true;

      let node = level.find((item) => item.path === currentPath);

      if (!node) {
        node = {
          name: part,
          path: currentPath,
          isFolder,
          file: isLast && !isFolder ? file : undefined,
          children: [],
        };

        level.push(node);
      } else if (isLast) {
        node.isFolder = isFolder;
        node.file = isFolder ? undefined : file;
      }

      if (!isLast) {
        node.isFolder = true;
        level = node.children;
      }
    });
  }

  const sort = (nodes: TreeNode[]) => {
    nodes.sort(
      (a, b) =>
        Number(b.isFolder) - Number(a.isFolder) || a.name.localeCompare(b.name),
    );

    nodes.forEach((node) => sort(node.children));
  };

  sort(root);
  return root;
}

const menuStyle: CSSProperties = {
  position: "fixed",
  zIndex: 9999,
  minWidth: 175,
  padding: 5,
  background: "#252526",
  border: "1px solid #454545",
  borderRadius: 6,
  boxShadow: "0 8px 24px rgba(0,0,0,.45)",
  color: "#cccccc",
  fontSize: 12,
};

const menuItemStyle: CSSProperties = {
  width: "100%",
  padding: "8px 10px",
  border: 0,
  borderRadius: 4,
  background: "transparent",
  color: "inherit",
  textAlign: "left",
  cursor: "pointer",
  fontSize: 12,
};

const inlineInputStyle: CSSProperties = {
  flex: 1,
  minWidth: 0,
  height: 23,
  padding: "2px 6px",
  border: "1px solid #3794ff",
  borderRadius: 3,
  outline: "none",
  background: "#1e1e1e",
  color: "#ffffff",
  fontSize: 12,
};

const deleteOverlayStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 10000,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "rgba(0,0,0,.58)",
  backdropFilter: "blur(3px)",
};

const deleteModalStyle: CSSProperties = {
  width: 360,
  maxWidth: "calc(100vw - 32px)",
  padding: 20,
  background: "#252526",
  border: "1px solid #454545",
  borderRadius: 9,
  boxShadow: "0 16px 48px rgba(0,0,0,.5)",
  color: "#cccccc",
};

export default function ProjectExplorer(props: Props) {
  const {
    projectName,
    files,
    activeFileId,
    hasProject,
    isCreatingFile,
    onOpenFile,
    onStartCreate,
    onCancelCreate,
    onCreateFile,
    onCreateFolder,
    onRename,
    onDelete,
    onClose,
  } = props;

  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [dragPath, setDragPath] = useState<string | null>(null);
  const [dropTargetPath, setDropTargetPath] = useState<string | null>(null);
  const [rootDropActive, setRootDropActive] = useState(false);
  const [rootExpanded, setRootExpanded] = useState(true);

  const [menu, setMenu] = useState<MenuState>(null);
  const [inlineEdit, setInlineEdit] = useState<InlineEditState>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteState>(null);
  const [createTarget, setCreateTarget] = useState("");

  const tree = useMemo(() => buildTree(files), [files]);

  const fileCount = useMemo(
    () => files.filter((file) => !file.isFolder).length,
    [files],
  );

  useEffect(() => {
    if (isCreatingFile || inlineEdit) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [isCreatingFile, inlineEdit]);

  useEffect(() => {
    setExpanded((current) => {
      const next = new Set(current);

      files.forEach((file) => {
        const parts = file.path.replace(/\\/g, "/").split("/");
        let path = "";

        parts.slice(0, -1).forEach((part) => {
          path = path ? `${path}/${part}` : part;
          next.add(path);
        });
      });

      return next;
    });
  }, [files]);

  useEffect(() => {
    if (!menu) return;

    const close = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenu(null);
      }
    };

    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null);
    };

    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", closeEscape);

    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", closeEscape);
    };
  }, [menu]);

  useEffect(() => {
    if (!deleteTarget) return;

    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDeleteTarget(null);
    };

    window.addEventListener("keydown", closeEscape);

    return () => window.removeEventListener("keydown", closeEscape);
  }, [deleteTarget]);

  const toggleFolder = (path: string) => {
    setExpanded((current) => {
      const next = new Set(current);

      if (next.has(path)) next.delete(path);
      else next.add(path);

      return next;
    });
  };

  const openMenu = (event: React.MouseEvent, node: TreeNode) => {
    event.preventDefault();
    event.stopPropagation();

    setMenu({
      x: Math.min(event.clientX, window.innerWidth - 195),
      y: Math.min(event.clientY, window.innerHeight - 190),
      path: node.path,
      name: node.name,
      isFolder: node.isFolder,
    });
  };

  const startCreateFile = (folderPath = "") => {
    if (!hasProject) return;

    setMenu(null);
    setInlineEdit(null);
    setCreateTarget(folderPath);

    if (folderPath) {
      setExpanded((current) => new Set(current).add(folderPath));
    }

    onStartCreate();
  };

  const cancelCreateFile = () => {
    onCancelCreate();
    setCreateTarget("");
  };

  const submitCreateFile = () => {
    const value = inputRef.current?.value.trim();

    if (!value) {
      cancelCreateFile();
      return;
    }

    if (value.includes("/") || value.includes("\\")) return;

    const path = createTarget ? `${createTarget}/${value}` : value;

    onCreateFile(path);
    cancelCreateFile();
  };

  const startCreateFolder = (parentPath = "") => {
    if (!hasProject) return;

    setMenu(null);
    cancelCreateFile();

    setInlineEdit({
      type: "createFolder",
      path: parentPath,
      value: "",
    });

    if (parentPath) {
      setExpanded((current) => new Set(current).add(parentPath));
    } else {
      setRootExpanded(true);
    }
  };

  const startRename = (node: NonNullable<MenuState>) => {
    setMenu(null);
    cancelCreateFile();

    setInlineEdit({
      type: "rename",
      path: node.path,
      value: node.name,
      isFolder: node.isFolder,
    });
  };

  const cancelInlineEdit = () => {
    setInlineEdit(null);
  };

  const submitInlineEdit = () => {
    if (!inlineEdit) return;

    const value = inlineEdit.value.trim();

    if (!value || value.includes("/") || value.includes("\\")) return;

    if (inlineEdit.type === "createFolder") {
      const newPath = inlineEdit.path ? `${inlineEdit.path}/${value}` : value;

      onCreateFolder(newPath);
    }

    if (inlineEdit.type === "rename") {
      const parent = inlineEdit.path.split("/").slice(0, -1).join("/");
      const newPath = parent ? `${parent}/${value}` : value;

      if (newPath !== inlineEdit.path) {
        onRename(inlineEdit.path, newPath);
      }
    }

    setInlineEdit(null);
  };

  const updateInlineValue = (value: string) => {
    setInlineEdit((current) => (current ? { ...current, value } : null));
  };

  const openDeleteConfirmation = (node: NonNullable<MenuState>) => {
    setMenu(null);

    setDeleteTarget({
      path: node.path,
      name: node.name,
      isFolder: node.isFolder,
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;

    onDelete(deleteTarget.path);
    setDeleteTarget(null);
  };

  const moveNode = (sourcePath: string, targetFolderPath: string) => {
    const source = sourcePath.replace(/\\/g, "/");
    const target = targetFolderPath.replace(/\\/g, "/");

    if (!source) return;

    // O'ziga yoki o'zining ichidagi papkaga ko'chirish mumkin emas.
    if (
      source === target ||
      (target !== "" && target.startsWith(`${source}/`))
    ) {
      handleDragEnd();
      return;
    }

    const name = source.split("/").pop();

    if (!name) {
      handleDragEnd();
      return;
    }

    const newPath = target ? `${target}/${name}` : name;

    if (newPath === source) {
      handleDragEnd();
      return;
    }

    onRename(source, newPath);

    if (target) {
      setExpanded((current) => new Set(current).add(target));
    }

    handleDragEnd();
  };

  const handleDragStart = (event: React.DragEvent, path: string) => {
    event.stopPropagation();

    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", path);

    setDragPath(path);
  };

  const handleDragEnd = () => {
    setDragPath(null);
    setDropTargetPath(null);
    setRootDropActive(false);
  };

  const getDraggedPath = (event: React.DragEvent) => {
    return (event.dataTransfer.getData("text/plain") || dragPath || "").replace(
      /\\/g,
      "/",
    );
  };

  const handleFolderDragOver = (event: React.DragEvent, targetPath: string) => {
    event.preventDefault();
    event.stopPropagation();

    event.dataTransfer.dropEffect = "move";

    const source = getDraggedPath(event);
    const target = targetPath.replace(/\\/g, "/");

    if (!source || source === target || target.startsWith(`${source}/`)) {
      setDropTargetPath(null);
      return;
    }

    setDropTargetPath(targetPath);
  };

  const renderCreateInput = (parentPath: string, depth: number): ReactNode => {
    const creatingFile = isCreatingFile && createTarget === parentPath;

    const creatingFolder =
      inlineEdit?.type === "createFolder" && inlineEdit.path === parentPath;

    if (!creatingFile && !creatingFolder) return null;

    return (
      <div
        className="new-file-input"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 5,
          paddingLeft: 27 + depth * 14,
          paddingRight: 8,
          minHeight: 27,
        }}
      >
        <span className="file-icon ts-icon">
          {creatingFolder ? "📁" : "TS"}
        </span>

        {creatingFile ? (
          <input
            ref={inputRef}
            style={inlineInputStyle}
            placeholder="filename.ts"
            aria-label="New file name"
            onKeyDown={(event) => {
              if (event.key === "Enter") submitCreateFile();
              if (event.key === "Escape") cancelCreateFile();
            }}
          />
        ) : (
          <input
            ref={inputRef}
            style={inlineInputStyle}
            value={inlineEdit?.value ?? ""}
            placeholder="Folder name"
            aria-label="New folder name"
            onChange={(event) => updateInlineValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") submitInlineEdit();
              if (event.key === "Escape") cancelInlineEdit();
            }}
          />
        )}

        <button
          className="icon-button"
          title="Confirm"
          onClick={() => {
            if (creatingFile) submitCreateFile();
            else submitInlineEdit();
          }}
        >
          ✓
        </button>

        <button
          className="icon-button"
          title="Cancel"
          onClick={() => {
            if (creatingFile) cancelCreateFile();
            else cancelInlineEdit();
          }}
        >
          ×
        </button>
      </div>
    );
  };

  const renderNodes = (nodes: TreeNode[], depth = 0): ReactNode =>
    nodes.map((node) => {
      const isExpanded = expanded.has(node.path);
      const isDragging = dragPath === node.path;
      const isDropTarget = dropTargetPath === node.path;

      const isRenaming =
        inlineEdit?.type === "rename" && inlineEdit.path === node.path;

      return (
        <div key={node.path}>
          {node.isFolder ? (
            <div
              className={`tree-row folder-row ${
                isDropTarget ? "drop-target" : ""
              }`}
              style={{
                paddingLeft: 12 + depth * 14,
                opacity: isDragging ? 0.4 : 1,
                outline: isDropTarget ? "1px solid #3794ff" : "none",
                background: isDropTarget ? "rgba(55,148,255,.16)" : undefined,
              }}
              draggable={!isRenaming}
              onDragStart={(event) => handleDragStart(event, node.path)}
              onDragEnd={handleDragEnd}
              onClick={() => {
                if (!isRenaming) toggleFolder(node.path);
              }}
              onDragOver={(event) => handleFolderDragOver(event, node.path)}
              onDragLeave={() => {
                setDropTargetPath((current) =>
                  current === node.path ? null : current,
                );
              }}
              onDrop={(event) => {
                event.preventDefault();
                event.stopPropagation();

                const source = getDraggedPath(event);

                if (source) {
                  moveNode(source, node.path);
                }
              }}
              onContextMenu={(event) => openMenu(event, node)}
              title={node.path}
            >
              <span className="tree-chevron">{isExpanded ? "⌄" : "›"}</span>

              <span className="folder-icon">{isExpanded ? "📂" : "📁"}</span>

              {isRenaming ? (
                <input
                  ref={inputRef}
                  style={inlineInputStyle}
                  value={inlineEdit?.value ?? ""}
                  onClick={(event) => event.stopPropagation()}
                  onChange={(event) => updateInlineValue(event.target.value)}
                  onKeyDown={(event) => {
                    event.stopPropagation();

                    if (event.key === "Enter") submitInlineEdit();
                    if (event.key === "Escape") cancelInlineEdit();
                  }}
                />
              ) : (
                <span className="tree-name">{node.name}</span>
              )}
            </div>
          ) : (
            <button
              className={`file-row tree-row ${
                activeFileId === node.file?.id ? "file-active" : ""
              }`}
              style={{
                paddingLeft: 27 + depth * 14,
                opacity: isDragging ? 0.4 : 1,
                display: "flex",
                alignItems: "center",
              }}
              draggable={!isRenaming}
              onDragStart={(event) => handleDragStart(event, node.path)}
              onDragEnd={handleDragEnd}
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
              }}
              onDrop={(event) => {
                event.preventDefault();
                event.stopPropagation();

                const source = getDraggedPath(event);
                const parent = node.path.split("/").slice(0, -1).join("/");

                if (source) {
                  moveNode(source, parent);
                }
              }}
              onClick={() => {
                if (!isRenaming && node.file) {
                  onOpenFile(node.file.id);
                }
              }}
              onContextMenu={(event) => openMenu(event, node)}
              title={node.path}
            >
              <span
                className={`file-icon ${getFileIconClass(
                  node.file?.language ?? "plaintext",
                )}`}
              >
                {getFileIconLabel(node.file?.language ?? "plaintext")}
              </span>

              {isRenaming ? (
                <input
                  ref={inputRef}
                  style={inlineInputStyle}
                  value={inlineEdit?.value ?? ""}
                  onClick={(event) => event.stopPropagation()}
                  onChange={(event) => updateInlineValue(event.target.value)}
                  onKeyDown={(event) => {
                    event.stopPropagation();

                    if (event.key === "Enter") submitInlineEdit();
                    if (event.key === "Escape") cancelInlineEdit();
                  }}
                />
              ) : (
                <span className="tree-name">{node.name}</span>
              )}
            </button>
          )}

          {node.isFolder && isExpanded && (
            <>
              {renderCreateInput(node.path, depth + 1)}
              {renderNodes(node.children, depth + 1)}
            </>
          )}
        </div>
      );
    });

  return (
    <aside className="explorer">
      <div className="panel-heading">
        <span>EXPLORER</span>

        <button
          className="icon-button"
          onClick={onClose}
          title="Close Explorer"
        >
          ×
        </button>
      </div>

      <div
        className="project-heading"
        onClick={() => setRootExpanded((value) => !value)}
        onDragOver={(event) => {
          const source = getDraggedPath(event);
          if (!source) return;

          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          setRootDropActive(true);
        }}
        onDragLeave={() => setRootDropActive(false)}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();

          const source = getDraggedPath(event);

          if (source) {
            moveNode(source, "");
          }

          setRootDropActive(false);
        }}
        style={{
          cursor: "pointer",
          outline: rootDropActive ? "1px solid #3794ff" : "none",
          background: rootDropActive ? "rgba(55,148,255,.16)" : undefined,
        }}
      >
        <span>{rootExpanded ? "⌄" : "›"}</span>

        <b>{projectName.toUpperCase()}</b>

        <div
          style={{
            marginLeft: "auto",
            display: "flex",
            gap: 4,
          }}
          onClick={(event) => event.stopPropagation()}
        >
          <button
            className="icon-button"
            onClick={() => startCreateFile()}
            disabled={!hasProject}
            title="New File"
          >
            ＋
          </button>

          <button
            className="icon-button"
            onClick={() => startCreateFolder()}
            disabled={!hasProject}
            title="New Folder"
          >
            ▣
          </button>
        </div>
      </div>

      {rootExpanded && (
        <div
          className="file-list"
          onContextMenu={(event) => {
            if (event.target === event.currentTarget) {
              event.preventDefault();

              setMenu({
                x: Math.min(event.clientX, window.innerWidth - 195),
                y: Math.min(event.clientY, window.innerHeight - 130),
                path: "",
                name: projectName,
                isFolder: true,
              });
            }
          }}
        >
          {renderCreateInput("", 0)}
          {renderNodes(tree)}

          {files.length === 0 && !isCreatingFile && !inlineEdit && (
            <div className="empty-panel">
              This project has no files or folders yet.
            </div>
          )}
        </div>
      )}

      <div className="explorer-footer">
        <span>PROJECT FILES</span>
        <span>{fileCount} files</span>
      </div>

      {menu && (
        <div
          ref={menuRef}
          style={{
            ...menuStyle,
            left: menu.x,
            top: menu.y,
          }}
          onContextMenu={(event) => event.preventDefault()}
        >
          {menu.isFolder && (
            <>
              <button
                style={menuItemStyle}
                onClick={() => startCreateFile(menu.path)}
              >
                New File
              </button>

              <button
                style={menuItemStyle}
                onClick={() => startCreateFolder(menu.path)}
              >
                New Folder
              </button>

              <div
                style={{
                  height: 1,
                  background: "#454545",
                  margin: "4px 2px",
                }}
              />
            </>
          )}

          {menu.path && (
            <>
              <button style={menuItemStyle} onClick={() => startRename(menu)}>
                Rename
              </button>

              <button
                style={{
                  ...menuItemStyle,
                  color: "#f48771",
                }}
                onClick={() => openDeleteConfirmation(menu)}
              >
                Delete
              </button>
            </>
          )}
        </div>
      )}

      {deleteTarget && (
        <div
          style={deleteOverlayStyle}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setDeleteTarget(null);
            }
          }}
        >
          <div style={deleteModalStyle}>
            <h3
              style={{
                margin: "0 0 8px",
                fontSize: 16,
                fontWeight: 600,
                color: "#ffffff",
              }}
            >
              Delete {deleteTarget.isFolder ? "Folder" : "File"}
            </h3>

            <p
              style={{
                margin: "0 0 16px",
                color: "#999999",
                fontSize: 12,
                lineHeight: 1.5,
              }}
            >
              Are you sure you want to delete "{deleteTarget.name}"? This action
              cannot be undone.
            </p>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 8,
                marginTop: 20,
              }}
            >
              <button
                onClick={() => setDeleteTarget(null)}
                style={{
                  padding: "8px 14px",
                  border: "1px solid #555555",
                  borderRadius: 5,
                  background: "#333333",
                  color: "#cccccc",
                  cursor: "pointer",
                  fontSize: 12,
                }}
              >
                Cancel
              </button>

              <button
                onClick={confirmDelete}
                style={{
                  padding: "8px 14px",
                  border: 0,
                  borderRadius: 5,
                  background: "#c74646",
                  color: "#ffffff",
                  cursor: "pointer",
                  fontSize: 12,
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
