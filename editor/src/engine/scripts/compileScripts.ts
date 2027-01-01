import { transform } from "sucrase";
import type { UIElement } from "../ui/types";
import { PHYSICS_WASM } from "../game/physicsWasm";
import gameRuntime from "../game/runtime.js?raw";

/** TS/JS ni brauzer tushunadigan JS ga aylantiradi. */
export function transpileScript(name: string, source: string): string {
  try {
    const { code } = transform(source, {
      transforms: /\.ts$/i.test(name) ? ["typescript", "imports"] : ["imports"],
      filePath: name,
    });

    // Sintaksis xatosini build paytida ushlaymiz (kod ishga tushirilmaydi)
    new Function(`return async () => {\n${code}\n}`);

    return code;
  } catch (error) {
    throw new Error(`Script xatosi (${name}): ${String(error)}`);
  }
}

const RUNTIME = `
var memory = {};
window.platform = {
  find: function (name) {
    return document.querySelector('[data-platform-name="' + CSS.escape(name) + '"]');
  },
  findAll: function (name) {
    return Array.from(
      document.querySelectorAll('[data-platform-name="' + CSS.escape(name) + '"]')
    );
  },
  asset: function (name) {
    return (window.__platformAssets || {})[name] || "Assets/" + encodeURIComponent(name);
  },
  play: function (name) {
    var audio = new Audio(window.platform.asset(name));
    audio.play().catch(function (error) { console.error(name + ": " + error.message); });
    return audio;
  },
  save: function (key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (error) { memory[key] = value; }
  },
  load: function (key, fallback) {
    try {
      var text = localStorage.getItem(key);
      return text === null ? fallback : JSON.parse(text);
    } catch (error) {
      return key in memory ? memory[key] : fallback;
    }
  },
  go: function (name) {
    var scene = window.platform.find(name);
    if (scene && window.__platformShowScene) {
      window.__platformShowScene(scene.getAttribute("data-platform-scene"));
    } else {
      console.error("Sahna topilmadi: " + name);
    }
  }
};
`;

// Kodsiz "On Click" amallarini bajaradi
const ACTIONS = `
document.addEventListener("click", function (event) {
  var table = window.__platformActions;
  var node = event.target.closest("[data-platform-element]");

  while (node && !table[node.getAttribute("data-platform-element")]) {
    node = node.parentElement && node.parentElement.closest("[data-platform-element]");
  }
  if (!node) return;

  table[node.getAttribute("data-platform-element")].forEach(function (action) {
    if (action.type === "scene") {
      if (window.__platformShowScene) window.__platformShowScene(action.target);
      return;
    }
    if (action.type === "sound") {
      if (action.value) window.platform.play(action.value);
      return;
    }

    var target = document.querySelector(
      '[data-platform-element="' + CSS.escape(action.target) + '"]'
    );
    if (!target) return;

    var hidden = target.hidden || target.style.display === "none";
    var show = action.type === "show" || (action.type === "toggle" && hidden);

    if (action.type === "show" || action.type === "hide" || action.type === "toggle") {
      target.hidden = !show;
      if (show && target.style.display === "none") target.style.display = "block";
    } else if (action.type === "color") {
      target.style.color = action.value;
    } else if (action.type === "background") {
      target.style.backgroundColor = action.value;
    } else if (action.type === "text") {
      if (target.tagName === "INPUT") {
        target.value = action.value;
        return;
      }
      var first = target.firstChild;
      if (first && first.nodeType === 3) first.textContent = action.value;
      else target.insertBefore(document.createTextNode(action.value), first);
    }
  });
});
`;

function scriptTag(code: string): string {
  // Kod ichidagi </script> HTML ni buzmasin
  const safe = code.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
  return `<script>\n${safe}\n</script>`;
}

export function compileScripts(
  elements: UIElement[],
  sources: Record<string, string>,
  assets?: Record<string, string>,
): string {
  const tags: string[] = [];

  for (const element of elements) {
    for (const name of element.scripts ?? []) {
      const source = sources[name];
      if (source === undefined) continue;

      const attribute =
        element.type === "scene" ? "data-platform-scene" : "data-platform-element";
      const selector = JSON.stringify(`[${attribute}="${element.id}"]`);
      const label = JSON.stringify(name);

      tags.push(
        scriptTag(`(async function (element, platform, game, exports, require) {
if (!element) return;
${transpileScript(name, source)}
})(
  document.querySelector(${selector}),
  window.platform,
  window.__platformGame && window.__platformGame(${JSON.stringify(element.id)}),
  {},
  function (id) { throw new Error("import hozircha ishlamaydi: " + id); }
).catch(function (error) {
  console.error(${label} + ": " + (error && error.message || error));
});`),
      );
    }
  }

  const games = Object.fromEntries(
    elements.filter((element) => element.game).map((element) => [element.id, element.game]),
  );

  if (Object.keys(games).length) {
    const config = JSON.stringify(games).replace(/</g, "\\u003c");
    // Scriptlardan oldin turadi: ularga "game" obyekti tayyor bo'lishi kerak
    tags.unshift(
      scriptTag(
        `window.__platformGames = ${config};\nwindow.__platformPhysics = "${PHYSICS_WASM}";\n${gameRuntime}`,
      ),
    );
  }

  const actions = Object.fromEntries(
    elements
      .filter((element) => element.actions?.length)
      .map((element) => [element.id, element.actions]),
  );

  if (Object.keys(actions).length) {
    // "<" qochiriladi: matn ichidagi </script> HTML ni buzmasin
    const table = JSON.stringify(actions).replace(/</g, "\\u003c");
    tags.unshift(scriptTag(`window.__platformActions = ${table};\n${ACTIONS}`));
  }

  if (!tags.length) return "";

  // Preview'da fayllar data: URL ko'rinishida beriladi
  const preview = assets
    ? scriptTag(`window.__platformAssets = ${JSON.stringify(assets)};`)
    : "";

  return [preview, scriptTag(RUNTIME), ...tags].join("\n");
}
