import { invoke } from "@tauri-apps/api/core";
import type { AssetInfo } from "../../components/assets/assets.types";
import type { UIElement } from "../ui/types";

export const ASSETS_CHANGED = "platform-assets-changed";

const TEMPLATE = `// element  - shu script ulangan element
// platform - platform.find("Nomi"), platform.go("Sahna nomi")

element.addEventListener("click", () => {
  console.log("Bosildi!");
});
`;

const GAME_TEMPLATE = `// game - shu 2D sahna. Obyektni nomi bilan topasiz.
game.update(() => {
  const obyekt = game.find("Square");
  if (!obyekt) return;
  if (game.key("ArrowRight")) obyekt.x += 4;
  if (game.key("ArrowLeft")) obyekt.x -= 4;
});
`;

export function isScript(name: string): boolean {
  return /\.(ts|js)$/i.test(name);
}

export async function listScripts(): Promise<string[]> {
  const assets = await invoke<AssetInfo[]>("list_assets");
  return assets.map((asset) => asset.name).filter(isScript);
}

export function editScript(name: string) {
  invoke("open_in_coder", { name }).catch((error) => window.alert(String(error)));
}

export const NEW_SCRIPT = "platform-new-script";

export type NewScriptRequest = {
  extension: "ts" | "js";
  /** 2D sahna uchun boshqa namuna yoziladi. */
  game?: boolean;
  onCreated?: (name: string) => void;
};

/** Nom kiritish oynasini ochadi. */
export function createScript(request: NewScriptRequest) {
  window.dispatchEvent(new CustomEvent(NEW_SCRIPT, { detail: request }));
}

/** Script faylini yaratadi va muharrirda ochadi. */
export async function writeNewScript(input: string, extension: "ts" | "js", game = false) {
  const name = `${input.trim().replace(/\.(ts|js)$/i, "")}.${extension}`;

  await invoke("create_script", { name, content: game ? GAME_TEMPLATE : TEMPLATE });

  window.dispatchEvent(new Event(ASSETS_CHANGED));
  editScript(name);
  return name;
}

/** Elementlarga ulangan barcha scriptlarning kodini o'qiydi. */
export async function loadScriptSources(
  elements: UIElement[],
): Promise<Record<string, string>> {
  const names = new Set(elements.flatMap((element) => element.scripts ?? []));
  const sources: Record<string, string> = {};

  for (const name of names) {
    sources[name] = await invoke<string>("read_script", { name });
  }

  return sources;
}
