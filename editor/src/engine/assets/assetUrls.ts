import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

import type { AssetInfo } from "../../components/assets/assets.types";
import { ASSETS_CHANGED } from "../scripts/scriptFiles";

const MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  mp4: "video/mp4",
  webm: "video/webm",
};

function mimeOf(name: string): string | undefined {
  return MIME[name.split(".").pop()?.toLowerCase() ?? ""];
}

export function isImage(name: string): boolean {
  return mimeOf(name)?.startsWith("image/") ?? false;
}

export async function listAssetNames(): Promise<string[]> {
  const assets = await invoke<AssetInfo[]>("list_assets");
  return assets.map((asset) => asset.name);
}

/** Editor preview uchun: Assets'dagi media fayllarni data: URL qiladi. */
export async function loadAssetUrls(): Promise<Record<string, string>> {
  const urls: Record<string, string> = {};

  for (const name of await listAssetNames()) {
    const type = mimeOf(name);
    if (!type) continue;

    const bytes = await invoke<ArrayBuffer>("read_asset", { name });

    urls[name] = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(new Blob([bytes], { type }));
    });
  }

  return urls;
}

export function useAssetUrls(): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    const refresh = () => {
      loadAssetUrls().then(setUrls).catch(console.error);
    };

    refresh();
    window.addEventListener(ASSETS_CHANGED, refresh);
    return () => window.removeEventListener(ASSETS_CHANGED, refresh);
  }, []);

  return urls;
}

/** "Assets/rasm.png" -> brauzer ocha oladigan manzil. */
export function resolveSrc(src: string, urls?: Record<string, string>): string {
  if (!src.startsWith("Assets/")) return src;

  const name = src.slice("Assets/".length);
  return urls?.[name] ?? `Assets/${encodeURIComponent(name)}`;
}
