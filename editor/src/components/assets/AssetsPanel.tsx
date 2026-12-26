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

import { type AssetInfo, formatFileSize, getAssetIcon } from "./assets.types";

type AssetsPanelProps = {
  projectPath: string;
  disabled?: boolean;
};

const MIN_HEIGHT = 150;
const MAX_HEIGHT = 600;

export default function AssetsPanel({
  projectPath,
  disabled = false,
}: AssetsPanelProps) {
  const [assets, setAssets] = useState<AssetInfo[]>([]);
  const [assetsLoading, setAssetsLoading] = useState(false);
  const [assetsImporting, setAssetsImporting] = useState(false);
  const [assetsError, setAssetsError] = useState("");

  const [panelHeight, setPanelHeight] = useState(190);
  const [isResizing, setIsResizing] = useState(false);

  const resizeStart = useRef({
    pointerY: 0,
    height: 190,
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
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        flex: `0 0 ${panelHeight}px`,
        height: `${panelHeight}px`,
        minHeight: `${MIN_HEIGHT}px`,
        maxHeight: `${MAX_HEIGHT}px`,
        overflow: "hidden",
        boxSizing: "border-box",
        background: "#111827",
        borderTop: "1px solid #293548",
        padding: "12px 16px",
        gap: "10px",
        userSelect: isResizing ? "none" : "auto",
      }}
    >
      {/* Resize handle */}

      <div
        onPointerDown={handleResizeStart}
        onPointerMove={handleResizeMove}
        onPointerUp={handleResizeEnd}
        onPointerCancel={handleResizeEnd}
        title="Drag to resize Assets panel"
        style={{
          position: "absolute",
          top: 0,
          right: "14px",
          width: "64px",
          height: "7px",
          zIndex: 10,
          cursor: "ns-resize",
          touchAction: "none",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: "38px",
            height: "3px",
            borderRadius: "3px",
            background: isResizing ? "#60a5fa" : "#475569",
            transition: isResizing ? "none" : "background 0.15s",
          }}
        />
      </div>

      {/* Header */}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <h3
            style={{
              margin: 0,
              fontSize: "13px",
              fontWeight: 700,
              color: "#e2e8f0",
            }}
          >
            Assets
          </h3>

          <span
            style={{
              fontSize: "11px",
              color: "#64748b",
            }}
          >
            {assets.length} files
          </span>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <button
            type="button"
            onClick={() => void refreshAssets()}
            disabled={assetsLoading || assetsImporting || disabled}
            style={{
              padding: "6px 11px",
              border: "1px solid #35445a",
              borderRadius: "5px",
              background: "#1e293b",
              color: "#cbd5e1",
              fontSize: "11px",
              cursor: "pointer",
              opacity: assetsLoading ? 0.5 : 1,
            }}
          >
            {assetsLoading ? "Refreshing..." : "↻ Refresh"}
          </button>

          {(["ts", "js"] as const).map((extension) => (
            <button
              key={extension}
              type="button"
              onClick={() => createScript({ extension })}
              disabled={disabled || !projectPath}
              style={{
                padding: "6px 11px",
                border: "1px solid #35445a",
                borderRadius: "5px",
                background: "#1e293b",
                color: "#cbd5e1",
                fontSize: "11px",
                cursor: "pointer",
              }}
            >
              + .{extension}
            </button>
          ))}

          <button
            type="button"
            onClick={() => void importAssets()}
            disabled={assetsImporting || disabled || !projectPath}
            style={{
              padding: "6px 13px",
              border: "1px solid #2563eb",
              borderRadius: "5px",
              background: "#2563eb",
              color: "#fff",
              fontSize: "11px",
              fontWeight: 600,
              cursor: "pointer",
              opacity: assetsImporting || disabled ? 0.5 : 1,
            }}
          >
            {assetsImporting ? "Importing..." : "+ Import"}
          </button>
        </div>
      </div>

      {/* Project path */}

      <div
        className="project-path"
        title={projectPath}
        style={{
          fontSize: "10px",
          color: "#64748b",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          flexShrink: 0,
        }}
      >
        {projectPath}
      </div>

      {/* Error */}

      {assetsError && (
        <div
          style={{
            padding: "7px 10px",
            border: "1px solid #7f1d1d",
            borderRadius: "5px",
            background: "#451a1a",
            color: "#fca5a5",
            fontSize: "11px",
            overflowWrap: "anywhere",
            flexShrink: 0,
          }}
        >
          {assetsError}
        </div>
      )}

      {/* Asset list */}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(190px, 240px))",
          gridAutoRows: "minmax(58px, auto)",
          alignContent: "start",
          alignItems: "stretch",
          gap: "8px",
          minHeight: 0,
          flex: 1,
          overflowY: "auto",
          overflowX: "hidden",
          padding: "2px 4px 8px 0",
        }}
      >
        {assetsLoading && assets.length === 0 ? (
          <div
            style={{
              color: "#64748b",
              fontSize: "11px",
              padding: "10px",
            }}
          >
            Loading assets...
          </div>
        ) : assets.length === 0 ? (
          <div
            style={{
              color: "#64748b",
              fontSize: "11px",
              padding: "10px",
            }}
          >
            No assets yet. Click + Import to add files.
          </div>
        ) : (
          assets.map((asset) => (
            <div
              key={asset.path}
              onDoubleClick={() => isScript(asset.name) && editScript(asset.name)}
              title={`${asset.path}\n${formatFileSize(asset.size)}`}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "9px",
                minWidth: 0,
                minHeight: "58px",
                padding: "9px 12px",
                border: "1px solid #29384d",
                borderRadius: "7px",
                background: "#182334",
                boxSizing: "border-box",
              }}
            >
              <div
                style={{
                  width: "34px",
                  height: "34px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: "6px",
                  background: "#25364d",
                  color: "#93c5fd",
                  fontSize: "15px",
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {getAssetIcon(asset.assetType)}
              </div>

              <div
                style={{
                  minWidth: 0,
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <span
                  style={{
                    color: "#e2e8f0",
                    fontSize: "11px",
                    fontWeight: 600,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {asset.name}
                </span>

                <span
                  style={{
                    color: "#8494aa",
                    fontSize: "10px",
                  }}
                >
                  {asset.assetType} · {formatFileSize(asset.size)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </footer>
  );
}
