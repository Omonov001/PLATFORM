import { useEffect, useMemo, useRef, useState } from "react";

import { compileUI } from "../../engine/build/compileUI";
import { loadScriptSources } from "../../engine/scripts/scriptFiles";
import { loadAssetUrls } from "../../engine/assets/assetUrls";
import type { UIElement } from "../../engine/ui/types";

type Props = {
  elements: UIElement[];
  startSceneId: string | null;
};

// Preview ichidagi console.log va xatolarni editorga uzatadi
const CONSOLE_BRIDGE = `<script>
(function () {
  function send(level, args) {
    parent.postMessage(
      { platformLog: level + ": " + Array.from(args).map(String).join(" ") },
      "*"
    );
  }
  ["log", "warn", "error"].forEach(function (level) {
    console[level] = function () { send(level, arguments); };
  });
  window.addEventListener("error", function (e) { send("error", [e.message]); });
})();
</script>`;

/** Play rejimi: build qilinadigan ilovaning aynan o'zi iframe ichida. */
export default function PlayFrame({ elements, startSceneId }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [html, setHtml] = useState("");
  // Play bosilgan paytdagi sahna
  const start = useMemo(() => startSceneId, []);

  useEffect(() => {
    let active = true;

    function onMessage(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow) return;

      const log = event.data?.platformLog;
      if (typeof log === "string") {
        setLogs((previous) => [...previous.slice(-99), log]);
      }
    }

    window.addEventListener("message", onMessage);

    Promise.all([loadScriptSources(elements), loadAssetUrls()])
      .then(([sources, assets]) => {
        if (!active) return;

        const compiled = compileUI(elements, sources, start, assets);

        setHtml(
          compiled.html
            .replace(
              '<link rel="stylesheet" href="./style.css" />',
              () => `<style>${compiled.css}</style>`,
            )
            .replace("<head>", () => `<head>${CONSOLE_BRIDGE}`),
        );
      })
      .catch((error) => active && setLogs([String(error)]));

    return () => {
      active = false;
      window.removeEventListener("message", onMessage);
    };
  }, [elements, start]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
      }}
    >
      <iframe
        ref={frame}
        title="Play"
        sandbox="allow-scripts allow-forms allow-modals"
        srcDoc={html}
        style={{ flex: 1, width: "100%", border: 0, background: "#fff" }}
      />

      {logs.length > 0 && (
        <div
          style={{
            maxHeight: 120,
            overflowY: "auto",
            padding: "6px 10px",
            background: "#080d14",
            color: "#a8b8ca",
            font: "11px Consolas, monospace",
          }}
        >
          {logs.map((log, index) => (
            <div key={index}>{log}</div>
          ))}
        </div>
      )}
    </div>
  );
}
