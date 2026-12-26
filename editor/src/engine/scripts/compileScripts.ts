import { transform } from "sucrase";
import type { UIElement } from "../ui/types";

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
window.platform = {
  find: function (name) {
    return document.querySelector('[data-platform-name="' + CSS.escape(name) + '"]');
  },
  findAll: function (name) {
    return Array.from(
      document.querySelectorAll('[data-platform-name="' + CSS.escape(name) + '"]')
    );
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

function scriptTag(code: string): string {
  // Kod ichidagi </script> HTML ni buzmasin
  const safe = code.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
  return `<script>\n${safe}\n</script>`;
}

export function compileScripts(
  elements: UIElement[],
  sources: Record<string, string>,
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
        scriptTag(`(async function (element, platform, exports, require) {
if (!element) return;
${transpileScript(name, source)}
})(
  document.querySelector(${selector}),
  window.platform,
  {},
  function (id) { throw new Error("import hozircha ishlamaydi: " + id); }
).catch(function (error) {
  console.error(${label} + ": " + (error && error.message || error));
});`),
      );
    }
  }

  return tags.length ? [scriptTag(RUNTIME), ...tags].join("\n") : "";
}
