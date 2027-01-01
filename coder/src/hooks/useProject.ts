import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";

import type {
  OpenProjectFile,
  ProjectFile,
  ProjectInfo,
} from "../types/project";

import { isTextFile } from "../utils/fileTypes";

export type ProjectDialog = {
  type: "alert" | "confirm";
  title: string;
  message: string;
};

export function useProject() {
  const [project, setProject] = useState<ProjectInfo | null>(null);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [openFiles, setOpenFiles] = useState<OpenProjectFile[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [dialog, setDialog] = useState<ProjectDialog | null>(null);

  const dialogResolver = useRef<((confirmed: boolean) => void) | null>(null);

  const showDialog = useCallback(
    (
      type: ProjectDialog["type"],
      title: string,
      message: string,
    ): Promise<boolean> => {
      // Oldingi dialog ochiq qolgan bo'lsa, uni bekor qilamiz.
      dialogResolver.current?.(false);

      return new Promise((resolve) => {
        dialogResolver.current = resolve;

        setDialog({
          type,
          title,
          message,
        });
      });
    },
    [],
  );

  const resolveDialog = useCallback((confirmed: boolean) => {
    dialogResolver.current?.(confirmed);
    dialogResolver.current = null;
    setDialog(null);
  }, []);

  const showError = useCallback(
    async (title: string, error: unknown) => {
      await showDialog("alert", title, String(error));
    },
    [showDialog],
  );

  const activeFile = useMemo(
    () => openFiles.find((file) => file.id === activeFileId) ?? null,
    [openFiles, activeFileId],
  );

  const refreshFiles = useCallback(async (root: string) => {
    const result = await invoke<ProjectFile[]>("list_project_files", {
      root,
    });

    setFiles(result);

    return result;
  }, []);

  const openProject = useCallback(async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: "Open PLATFORM Coder Project",
      });

      if (!selected || Array.isArray(selected)) return;

      if (
        openFiles.some((file) => file.isDirty) &&
        !(await showDialog(
          "confirm",
          "Saqlanmagan o'zgarishlar",
          "Saqlanmagan fayllar bor. Saqlamasdan boshqa loyiha ochilsinmi?",
        ))
      ) {
        return;
      }

      const result = await invoke<ProjectFile[]>("list_project_files", {
        root: selected,
      });

      const name =
        selected
          .replace(/[\\/]+$/, "")
          .split(/[\\/]/)
          .pop() ?? "Untitled Project";

      setProject({
        name,
        root: selected,
      });

      setFiles(result);
      setOpenFiles([]);
      setActiveFileId(null);
    } catch (error) {
      await showError("Cannot Open Project", error);
    }
  }, [showError, showDialog, openFiles]);

  const openFile = useCallback(
    async (fileId: string) => {
      if (!project) return;

      const alreadyOpen = openFiles.find((file) => file.id === fileId);

      if (alreadyOpen) {
        setActiveFileId(fileId);
        return;
      }

      const file = files.find((item) => item.id === fileId && !item.isFolder);

      if (!file) return;

      if (!isTextFile(file.path)) {
        await showDialog(
          "alert",
          "Unsupported File",
          "This file type is not supported by the text editor yet.",
        );

        return;
      }

      try {
        const content = await invoke<string>("read_project_file", {
          root: project.root,
          relativePath: file.path,
        });

        const openedFile: OpenProjectFile = {
          ...file,
          content,
          isDirty: false,
        };

        setOpenFiles((current) => [...current, openedFile]);
        setActiveFileId(fileId);
      } catch (error) {
        await showError("Cannot Open File", error);
      }
    },
    [project, files, openFiles, showDialog, showError],
  );

  const updateContent = useCallback(
    (value: string | undefined) => {
      if (!activeFileId) return;

      setOpenFiles((current) =>
        current.map((file) =>
          file.id === activeFileId
            ? {
                ...file,
                content: value ?? "",
                isDirty: true,
              }
            : file,
        ),
      );
    },
    [activeFileId],
  );

  const saveFile = useCallback(async (activeFile: OpenProjectFile) => {
    if (!project || !activeFile.isDirty) return;

    setIsSaving(true);

    try {
      await invoke("write_project_file", {
        root: project.root,
        relativePath: activeFile.path,
        content: activeFile.content,
      });

      const size = new TextEncoder().encode(activeFile.content).length;

      setOpenFiles((current) =>
        current.map((file) =>
          file.id === activeFile.id
            ? {
                ...file,
                // Saqlash paytida yozilgan bo'lsa, hali "saqlanmagan"
                isDirty: file.content !== activeFile.content,
                size,
              }
            : file,
        ),
      );

      setFiles((current) =>
        current.map((file) =>
          file.id === activeFile.id
            ? {
                ...file,
                size,
              }
            : file,
        ),
      );
    } catch (error) {
      await showError("Cannot Save File", error);
    } finally {
      setIsSaving(false);
    }
  }, [project, showError]);

  const saveActiveFile = useCallback(async () => {
    if (activeFile) await saveFile(activeFile);
  }, [activeFile, saveFile]);

  const saveAll = useCallback(async () => {
    for (const file of openFiles) await saveFile(file);
  }, [openFiles, saveFile]);

  /** Terminal yoki boshqa dastur o'zgartirgan fayllarni qayta o'qiydi. */
  const openFilesRef = useRef(openFiles);
  openFilesRef.current = openFiles;

  const reload = useCallback(async () => {
    if (!project) return;

    try {
      await refreshFiles(project.root);
    } catch (error) {
      console.error(error);
      return;
    }

    for (const file of openFilesRef.current) {
      if (file.isDirty) continue;

      try {
        const content = await invoke<string>("read_project_file", {
          root: project.root,
          relativePath: file.path,
        });

        setOpenFiles((current) =>
          current.map((item) =>
            item.id === file.id && !item.isDirty && item.content !== content
              ? { ...item, content }
              : item,
          ),
        );
      } catch {
        // Fayl o'chirilgan: tabda qoladi, saqlansa qayta yaratiladi
      }
    }
  }, [project, refreshFiles]);

  const createFile = useCallback(
    async (relativePath: string) => {
      if (!project) {
        await showDialog("alert", "No Project", "Open a project first.");

        return;
      }

      const cleanPath = relativePath.trim().replace(/\\/g, "/");

      if (
        !cleanPath ||
        cleanPath.startsWith("/") ||
        cleanPath
          .split("/")
          .some((part) => !part || part === "." || part === "..")
      ) {
        await showDialog(
          "alert",
          "Invalid File Path",
          "Enter a valid relative file path.",
        );

        return;
      }

      if (!isTextFile(cleanPath)) {
        await showDialog(
          "alert",
          "Unsupported Extension",
          "This file extension is not supported yet.",
        );

        return;
      }

      try {
        await invoke("create_project_file", {
          root: project.root,
          relativePath: cleanPath,
        });

        const updatedFiles = await refreshFiles(project.root);

        const createdFile = updatedFiles.find(
          (file) => file.path === cleanPath && !file.isFolder,
        );

        if (!createdFile) return;

        const content = await invoke<string>("read_project_file", {
          root: project.root,
          relativePath: createdFile.path,
        });

        setOpenFiles((current) => [
          ...current,
          {
            ...createdFile,
            content,
            isDirty: false,
          },
        ]);

        setActiveFileId(createdFile.id);
      } catch (error) {
        await showError("Cannot Create File", error);
      }
    },
    [project, refreshFiles, showDialog, showError],
  );

  const createFolder = useCallback(
    async (relativePath: string) => {
      if (!project) return;

      const cleanPath = relativePath.trim().replace(/\\/g, "/");

      if (
        !cleanPath ||
        cleanPath.startsWith("/") ||
        cleanPath
          .split("/")
          .some((part) => !part || part === "." || part === "..")
      ) {
        await showDialog(
          "alert",
          "Invalid Folder Path",
          "Enter a valid relative folder path.",
        );

        return;
      }

      try {
        await invoke("create_project_folder", {
          root: project.root,
          relativePath: cleanPath,
        });

        await refreshFiles(project.root);
      } catch (error) {
        await showError("Cannot Create Folder", error);
      }
    },
    [project, refreshFiles, showDialog, showError],
  );

  const renameEntry = useCallback(
    async (oldPath: string, newPath: string) => {
      if (!project) return;

      const cleanOldPath = oldPath.replace(/\\/g, "/");
      const cleanPath = newPath.trim().replace(/\\/g, "/");

      if (
        !cleanPath ||
        cleanPath.startsWith("/") ||
        cleanPath
          .split("/")
          .some((part) => !part || part === "." || part === "..")
      ) {
        await showDialog(
          "alert",
          "Invalid Path",
          "Enter a valid relative path.",
        );

        return;
      }

      if (
        cleanPath === cleanOldPath ||
        cleanPath.startsWith(`${cleanOldPath}/`)
      ) {
        return;
      }

      try {
        await invoke("rename_project_entry", {
          root: project.root,
          oldPath: cleanOldPath,
          newPath: cleanPath,
        });

        const updatedFiles = await refreshFiles(project.root);

        const replacePath = (path: string) => {
          if (path === cleanOldPath) return cleanPath;

          if (path.startsWith(`${cleanOldPath}/`)) {
            return `${cleanPath}${path.slice(cleanOldPath.length)}`;
          }

          return path;
        };

        setOpenFiles((current) =>
          current.map((file) => {
            const nextPath = replacePath(file.path);

            const updatedMetadata = updatedFiles.find(
              (item) => item.path === nextPath && !item.isFolder,
            );

            return {
              ...file,
              ...(updatedMetadata ?? {}),
              id: nextPath,
              path: nextPath,
              name: nextPath.split("/").pop() ?? file.name,
            };
          }),
        );

        setActiveFileId((current) => (current ? replacePath(current) : null));
      } catch (error) {
        await showError("Cannot Move or Rename Item", error);
      }
    },
    [project, refreshFiles, showDialog, showError],
  );

  const deleteEntry = useCallback(
    async (relativePath: string) => {
      if (!project) return;

      // Tasdiqlash ProjectExplorer modalida amalga oshiriladi.
      try {
        await invoke("delete_project_entry", {
          root: project.root,
          relativePath,
        });

        setOpenFiles((current) =>
          current.filter(
            (file) =>
              file.path !== relativePath &&
              !file.path.startsWith(`${relativePath}/`),
          ),
        );

        setActiveFileId((current) => {
          if (
            current &&
            (current === relativePath || current.startsWith(`${relativePath}/`))
          ) {
            return null;
          }

          return current;
        });

        await refreshFiles(project.root);
      } catch (error) {
        await showError("Cannot Delete Item", error);
      }
    },
    [project, refreshFiles, showError],
  );

  const closeFile = useCallback(
    async (fileId: string) => {
      const file = openFiles.find((item) => item.id === fileId);

      if (file?.isDirty) {
        const shouldClose = await showDialog(
          "confirm",
          "Unsaved Changes",
          `${file.name} has unsaved changes. Close without saving?`,
        );

        if (!shouldClose) return;
      }

      const remaining = openFiles.filter((file) => file.id !== fileId);

      setOpenFiles(remaining);

      if (activeFileId === fileId) {
        setActiveFileId(remaining.at(-1)?.id ?? null);
      }
    },
    [openFiles, activeFileId, showDialog],
  );

  // Editor'dan ochilganda: coder.exe <papka> <fayl>
  const [launchFile, setLaunchFile] = useState<string | null>(null);

  useEffect(() => {
    async function openFromArguments() {
      try {
        const [root, file] = await invoke<string[]>("get_launch_args");
        if (!root) return;

        await refreshFiles(root);

        const name =
          root.replace(/[\\/]+$/, "").split(/[\\/]/).pop() ?? "Project";

        setProject({ name, root });
        setLaunchFile(file ?? null);
      } catch (error) {
        await showError("Cannot Open Project", error);
      }
    }

    void openFromArguments();
  }, [refreshFiles, showError]);

  useEffect(() => {
    if (!launchFile || !project || files.length === 0) return;

    setLaunchFile(null);
    void openFile(launchFile);
  }, [launchFile, project, files, openFile]);

  return {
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
  };
}
