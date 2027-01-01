import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { getCurrentWebview } from "@tauri-apps/api/webview";

import {
  ASSETS_CHANGED,
  createScript,
  editScript,
  isScript,
} from "../../engine/scripts/scriptFiles";

import { type AssetInfo, formatFileSize } from "./assets.types";
import Icon from "../common/Icon";

type AssetsPanelProps = {
  projectPath: string;
  disabled?: boolean;
};

const MIN_HEIGHT = 110;
const MAX_HEIGHT = 600;

export default function AssetsPanel({
  projectPath,
  disabled = false,
}: AssetsPanelProps) {
  const [assets, setAssets] = useState<AssetInfo[]>([]);
  const [assetsLoading, setAssetsLoading] = useState(false);
  const [assetsImporting, setAssetsImporting] = useState(false);
  const [assetsError, setAssetsError] = useState("");

  const [panelHeight, setPanelHeight] = useState(150);
  const [isResizing, setIsResizing] = useState(false);

  const resizeStart = useRef({
    pointerY: 0,
    height: 150,
  });

  // Assets ro'yxatini yuklash
  const refreshAssets = useCallback(async () => {
    if (!projectPath) {
      setAssets([]);
      return;
    }

    try {
      setAssetsLoading(true);
      setAssetsError("");

      const result = await invoke<AssetInfo[]>("list_assets");
      setAssets(result);
    } catch (error) {
      console.error("Failed to load assets:", error);
      setAssetsError(`Failed to load assets: ${String(error)}`);
    } finally {
      setAssetsLoading(false);
    }
  }, [projectPath]);

  // Project o'zgarganda Assets ro'yxatini yangilash
  useEffect(() => {
    let active = true;

    async function loadAssets() {
      if (!projectPath) {
        setAssets([]);
        setAssetsError("");
        return;
      }

      try {
        setAssetsLoading(true);
        setAssetsError("");

        const result = await invoke<AssetInfo[]>("list_assets");

        if (active) {
          setAssets(result);
        }
      } catch (error) {
        console.error("Failed to load assets:", error);

        if (active) {
          setAssets([]);
          setAssetsError(`Failed to load assets: ${String(error)}`);
        }
      } finally {
        if (active) {
          setAssetsLoading(false);
        }
      }
    }

    void loadAssets();

    return () => {
      active = false;
    };
  }, [projectPath]);

  // Yangi script yaratilganda yoki fayl tashlanganda
  useEffect(() => {
    const refresh = () => void refreshAssets();
    window.addEventListener(ASSETS_CHANGED, refresh);
    return () => window.removeEventListener(ASSETS_CHANGED, refresh);
  }, [refreshAssets]);

  // Kompyuterdan oynaga sudrab tashlangan fayllarni import qilish
  useEffect(() => {
    if (disabled || !projectPath) return;

    const unlisten = getCurrentWebview().onDragDropEvent(async (event) => {
      if (event.payload.type !== "drop" || event.payload.paths.length === 0) {
        return;
      }

      try {
        setAssetsError("");
        await invoke("import_assets", { paths: event.payload.paths });
      } catch (error) {
        setAssetsError(`Import failed: ${String(error)}`);
      } finally {
        window.dispatchEvent(new Event(ASSETS_CHANGED));
      }
    });

    return () => {
      void unlisten.then((stop) => stop());
    };
  }, [projectPath, disabled]);

  // Resize boshlanishi
  function handleResizeStart(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();

    event.currentTarget.setPointerCapture(event.pointerId);

    resizeStart.current = {
      pointerY: event.clientY,
      height: panelHeight,
    };

    setIsResizing(true);
  }

  // Mouse yuqoriga/pastga harakatlanganda panelni o'zgartirish
  function handleResizeMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!isResizing) return;

    const difference = resizeStart.current.pointerY - event.clientY;

    const nextHeight = Math.min(
      MAX_HEIGHT,
      Math.max(MIN_HEIGHT, resizeStart.current.height + difference),
    );

    setPanelHeight(nextHeight);
  }

  // Resize tugashi
  function handleResizeEnd(event: React.PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    setIsResizing(false);
  }

  // Fayllarni import qilish
  async function importAssets() {
    if (disabled || assetsImporting || !projectPath) {
      return;
    }

    try {
      const selectedFiles = await open({
        multiple: true,
        directory: false,
        title: "Import Assets",
      });

      if (!selectedFiles) return;

      const paths = Array.isArray(selectedFiles)
        ? selectedFiles
        : [selectedFiles];

      if (paths.length === 0) return;

      setAssetsImporting(true);
      setAssetsError("");

      await invoke<AssetInfo[]>("import_assets", {
        paths,
      });

      window.dispatchEvent(new Event(ASSETS_CHANGED));
    } catch (error) {
      console.error("Failed to import assets:", error);

      setAssetsError(`Import failed: ${String(error)}`);

      await refreshAssets();
    } finally {
      setAssetsImporting(false);
    }
  }

  return (
    <footer
      className="panel assets"
      style={{ flexBasis: panelHeight, height: panelHeight, userSelect: isResizing ? "none" : "auto" }}
    >
      <div
        className="pf-resize"
        onPointerDown={handleResizeStart}
        onPointerMove={handleResizeMove}
        onPointerUp={handleResizeEnd}
        onPointerCancel={handleResizeEnd}
        title="Drag to resize"
      />

      <div className="pf-panel-title" title={projectPath}>
        <span>Project</span>
        <div className="pf-actions">
          <button type="button" title="Refresh" aria-label="Refresh" onClick={() => void refreshAssets()} disabled={assetsLoading || assetsImporting || disabled}>
            <Icon name="refresh" size={12} />
          </button>
          {(["ts", "js"] as const).map((extension) => (
            <button key={extension} type="button" onClick={() => createScript({ extension })} disabled={disabled || !projectPath}>
              + .{extension}
            </button>
          ))}
          <button type="button" onClick={() => void importAssets()} disabled={assetsImporting || disabled || !projectPath}>
            {assetsImporting ? "Importing..." : "Import"}
          </button>
        </div>
      </div>

      {assetsError && <div className="pf-error">{assetsError}</div>}

      <div className="pf-assets">
        {assets.length === 0 ? (
          <p>{assetsLoading ? "Loading..." : "Fayl tashlang yoki Import bosing"}</p>
        ) : (
          assets.map((asset) => (
            <div
              key={asset.path}
              className="pf-asset"
              onDoubleClick={() => isScript(asset.name) && editScript(asset.name)}
              title={`${asset.name}\n${formatFileSize(asset.size)}`}
            >
              <Icon
                size={26}
                name={isScript(asset.name) ? "script" : asset.assetType.toLowerCase() === "image" ? "image" : asset.assetType.toLowerCase() === "audio" ? "audio" : "file"}
              />
              <span>{asset.name}</span>
            </div>
          ))
        )}
      </div>
    </footer>
  );
}
