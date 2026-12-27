import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";

import type { UIElement } from "../../engine/ui/types";
import { isImage, listAssetNames } from "../../engine/assets/assetUrls";
import {
  defaultSettings,
  mergeScenes,
  type BuildSettings,
  type BuildTarget,
} from "../../engine/build/buildSettings";

type Props = {
  projectName: string;
  scenes: UIElement[];
  onClose: () => void;
  onBuild: (settings: BuildSettings, run: boolean) => void;
};

const TARGETS: { id: BuildTarget; label: string; note: string }[] = [
  { id: "windows", label: "Windows", note: ".exe va data papkasi" },
  { id: "linux", label: "Linux", note: "Ubuntu 24.04+ (x86_64)" },
  { id: "web", label: "Telefon / Web", note: "Brauzerda ochiladi (APK emas)" },
];

const field = { display: "flex", flexDirection: "column", gap: 4 } as const;

export default function BuildSettingsDialog({
  projectName,
  scenes,
  onClose,
  onBuild,
}: Props) {
  const [settings, setSettings] = useState<BuildSettings | null>(null);
  const [icons, setIcons] = useState<string[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      let saved: Partial<BuildSettings> = {};

      try {
        const text = await invoke<string | null>("load_build_settings");
        if (text) saved = JSON.parse(text) as Partial<BuildSettings>;
      } catch (cause) {
        console.error(cause);
      }

      const merged = { ...defaultSettings(projectName), ...saved };
      merged.scenes = mergeScenes(merged.scenes, scenes);
      setSettings(merged);

      const names = await listAssetNames();
      setIcons(
        names.filter((name) => isImage(name) && /\.png$/i.test(name)),
      );
    }

    load().catch((cause) => setError(String(cause)));
  }, []);

  if (!settings) return null;

  const current = settings;

  function update(changes: Partial<BuildSettings>) {
    setSettings({ ...current, ...changes });
    setError("");
  }

  function moveScene(index: number, step: number) {
    const list = [...current.scenes];
    const [item] = list.splice(index, 1);
    list.splice(index + step, 0, item);
    update({ scenes: list });
  }

  async function chooseFolder() {
    const folder = await open({ directory: true, title: "Qayerga chiqarilsin?" });
    if (typeof folder === "string") update({ output: folder });
  }

  async function save() {
    await invoke("save_build_settings", {
      data: JSON.stringify(current, null, 2),
    });
  }

  async function build(run: boolean) {
    if (!current.name.trim()) return setError("Ilova nomini kiriting");
    if (!current.output) return setError("Chiqarish papkasini tanlang");
    if (current.scenes.length && !current.scenes.some((s) => s.enabled)) {
      return setError("Kamida bitta sahna belgilang");
    }

    try {
      await save();
      onBuild({ ...current, name: current.name.trim() }, run);
    } catch (cause) {
      setError(String(cause));
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#000a",
      }}
    >
      <div
        onKeyDown={(event) => event.stopPropagation()}
        style={{
          width: 640,
          maxWidth: "95vw",
          maxHeight: "92vh",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 12,
          padding: 20,
          background: "#101722",
          border: "1px solid #303d50",
          borderRadius: 10,
          color: "#e2e8f0",
          fontSize: 13,
        }}
      >
        <strong style={{ fontSize: 16 }}>Build Settings</strong>

        <div style={{ display: "flex", gap: 8 }}>
          {TARGETS.map((target) => (
            <button
              key={target.id}
              type="button"
              onClick={() => update({ target: target.id })}
              style={{
                flex: 1,
                padding: 10,
                borderRadius: 8,
                border: `2px solid ${current.target === target.id ? "#3b82f6" : "#303d50"}`,
                background: "#1e293b",
                color: "#fff",
                cursor: "pointer",
              }}
            >
              <div>{target.label}</div>
              <small style={{ color: "#94a3b8" }}>{target.note}</small>
            </button>
          ))}
        </div>

        <label style={field}>
          Ilova nomi
          <input
            value={current.name}
            onChange={(event) => update({ name: event.target.value })}
          />
        </label>

        <div style={{ display: "flex", gap: 8 }}>
          <label style={{ ...field, flex: 1 }}>
            Versiya
            <input
              value={current.version}
              onChange={(event) => update({ version: event.target.value })}
            />
          </label>
          <label style={{ ...field, flex: 2 }}>
            Muallif / kompaniya
            <input
              value={current.company}
              onChange={(event) => update({ company: event.target.value })}
            />
          </label>
        </div>

        <label style={field}>
          Qayerga chiqarilsin
          <span style={{ display: "flex", gap: 8 }}>
            <input style={{ flex: 1 }} readOnly value={current.output} />
            <button type="button" onClick={() => void chooseFolder()}>
              Tanlash...
            </button>
          </span>
        </label>

        <label style={field}>
          Icon (Assets'dagi .png, oyna ikonkasi)
          <select
            value={current.icon}
            onChange={(event) => update({ icon: event.target.value })}
          >
            <option value="">Standart</option>
            {icons.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>

        {current.target !== "web" && (
          <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
            {(["width", "height"] as const).map((key) => (
              <label key={key} style={{ ...field, width: 100 }}>
                {key === "width" ? "Eni" : "Bo'yi"}
                <input
                  type="number"
                  min={200}
                  value={current[key]}
                  onChange={(event) =>
                    update({ [key]: Number(event.target.value) })
                  }
                />
              </label>
            ))}
            <label>
              <input
                type="checkbox"
                checked={current.resizable}
                onChange={(event) => update({ resizable: event.target.checked })}
              />{" "}
              O'lchamini o'zgartirsa bo'ladi
            </label>
          </div>
        )}

        <label>
          <input
            type="checkbox"
            checked={current.fullscreen}
            onChange={(event) => update({ fullscreen: event.target.checked })}
          />{" "}
          To'liq ekran
        </label>

        {current.target === "windows" && (
          <label>
            <input
              type="checkbox"
              checked={current.shortcut}
              onChange={(event) => update({ shortcut: event.target.checked })}
            />{" "}
            Desktop'ga yorliq qo'yish
          </label>
        )}

        {current.scenes.length > 0 && (
          <div style={field}>
            Sahnalar (birinchi belgilangani ochiladi)
            {current.scenes.map((item, index) => (
              <div key={item.id} style={{ display: "flex", gap: 8 }}>
                <label style={{ flex: 1 }}>
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={(event) =>
                      update({
                        scenes: current.scenes.map((s) =>
                          s.id === item.id
                            ? { ...s, enabled: event.target.checked }
                            : s,
                        ),
                      })
                    }
                  />{" "}
                  {scenes.find((s) => s.id === item.id)?.name}
                </label>
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => moveScene(index, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={index === current.scenes.length - 1}
                  onClick={() => moveScene(index, 1)}
                >
                  ↓
                </button>
              </div>
            ))}
          </div>
        )}

        {error && <div style={{ color: "#f87171" }}>{error}</div>}

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button type="button" onClick={onClose}>
            Bekor
          </button>
          <button type="button" onClick={() => void build(false)}>
            Build
          </button>
          {current.target === "windows" && (
            <button type="button" onClick={() => void build(true)}>
              Build and Run
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
