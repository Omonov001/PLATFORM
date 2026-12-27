import { invoke } from "@tauri-apps/api/core";

import type { UIElement } from "../ui/types";
import { compileUI } from "./compileUI";

export type BuildTarget = "windows" | "linux" | "web";

export type BuildSettings = {
  target: BuildTarget;
  name: string;
  version: string;
  company: string;
  output: string;
  icon: string;
  width: number;
  height: number;
  resizable: boolean;
  fullscreen: boolean;
  /** Windows: build tugagach desktopga yorliq. */
  shortcut: boolean;
  /** Build'ga kiradigan sahnalar, tartib bilan. Birinchisi boshlang'ich. */
  scenes: { id: string; enabled: boolean }[];
};

export function defaultSettings(name: string): BuildSettings {
  return {
    target: "windows",
    name,
    version: "1.0.0",
    company: "",
    output: "",
    icon: "",
    width: 1200,
    height: 800,
    resizable: true,
    fullscreen: false,
    shortcut: true,
    scenes: [],
  };
}

/** Saqlangan ro'yxatni loyihadagi hozirgi sahnalar bilan moslaydi. */
export function mergeScenes(
  saved: BuildSettings["scenes"],
  scenes: UIElement[],
): BuildSettings["scenes"] {
  const kept = saved.filter((item) => scenes.some((s) => s.id === item.id));
  const added = scenes
    .filter((scene) => !kept.some((item) => item.id === scene.id))
    .map((scene) => ({ id: scene.id, enabled: true }));

  return [...kept, ...added];
}

/** O'chirilgan sahnalarni (ichidagilari bilan) olib tashlab, tartiblaydi. */
export function selectScenes(
  elements: UIElement[],
  scenes: BuildSettings["scenes"],
): UIElement[] {
  const byId = new Map(elements.map((element) => [element.id, element]));

  function rootOf(element: UIElement): UIElement {
    let current = element;
    while (current.parentId && byId.has(current.parentId)) {
      current = byId.get(current.parentId)!;
    }
    return current;
  }

  const order = scenes.filter((s) => s.enabled).map((s) => s.id);
  const removed = new Set(scenes.filter((s) => !s.enabled).map((s) => s.id));
  const kept = elements.filter((element) => !removed.has(rootOf(element).id));
  const first = order
    .map((id) => byId.get(id))
    .filter((scene): scene is UIElement => Boolean(scene));

  return [...first, ...kept.filter((element) => !order.includes(element.id))];
}

export async function exportBuild(
  settings: BuildSettings,
  elements: UIElement[],
  scripts: Record<string, string>,
): Promise<string> {
  const selected = selectScenes(elements, settings.scenes);
  const compiled = compileUI(selected, scripts);

  const escape = (text: string) =>
    text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

  let html = compiled.html.replace(
    "<title>PLATFORM Application</title>",
    () => `<title>${escape(settings.name)}</title>`,
  );

  if (settings.target === "web") {
    html = html.replace(
      "</head>",
      '  <link rel="manifest" href="manifest.webmanifest" />\n</head>',
    );
  }

  const config =
    settings.target === "web"
      ? {
          name: settings.name,
          short_name: settings.name,
          version: settings.version,
          start_url: "./index.html",
          display: settings.fullscreen ? "fullscreen" : "standalone",
          icons: settings.icon ? [{ src: "icon.png", sizes: "any" }] : [],
        }
      : {
          name: settings.name,
          version: settings.version,
          company: settings.company,
          width: settings.width,
          height: settings.height,
          resizable: settings.resizable,
          fullscreen: settings.fullscreen,
        };

  return invoke<string>("export_build", {
    options: {
      target: settings.target,
      name: settings.name,
      output: settings.output,
      icon: settings.icon,
      config: JSON.stringify(config, null, 2),
    },
    html,
    css: compiled.css,
  });
}
