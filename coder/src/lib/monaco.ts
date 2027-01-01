// Monaco dasturning o'zidan yuklanadi (internet kerak emas).
import * as monaco from "monaco-editor";
import { loader } from "@monaco-editor/react";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import TsWorker from "monaco-editor/language/typescript/ts.worker?worker";
import JsonWorker from "monaco-editor/language/json/json.worker?worker";
import CssWorker from "monaco-editor/language/css/css.worker?worker";
import HtmlWorker from "monaco-editor/language/html/html.worker?worker";

self.MonacoEnvironment = {
  getWorker(_: unknown, label: string) {
    if (label === "typescript" || label === "javascript") return new TsWorker();
    if (label === "json") return new JsonWorker();
    if (label === "css" || label === "scss" || label === "less") return new CssWorker();
    if (label === "html" || label === "handlebars" || label === "razor") return new HtmlWorker();
    return new EditorWorker();
  },
};

for (const defaults of [
  monaco.typescript.typescriptDefaults,
  monaco.typescript.javascriptDefaults,
]) {
  defaults.setCompilerOptions({
    target: monaco.typescript.ScriptTarget.ESNext,
    module: monaco.typescript.ModuleKind.ESNext,
    moduleResolution: monaco.typescript.ModuleResolutionKind.NodeJs,
    jsx: monaco.typescript.JsxEmit.ReactJSX,
    allowNonTsExtensions: true,
    allowJs: true,
  });
  // Ochilmagan fayllar va paketlar "topilmadi" deb yolg'on xato bermasin
  defaults.setDiagnosticsOptions({ diagnosticCodesToIgnore: [2307, 2792, 2875, 7016] });
}

loader.config({ monaco });

export { monaco };

export type Problem = {
  path: string;
  line: number;
  column: number;
  message: string;
  isError: boolean;
};

/** Ochiq fayllardagi xato va ogohlantirishlar. */
export function watchProblems(root: string, onChange: (problems: Problem[]) => void) {
  const read = () => {
    const prefix = `${root}/`;

    onChange(
      monaco.editor
        .getModelMarkers({})
        .filter((marker) => marker.severity >= monaco.MarkerSeverity.Warning)
        .map((marker) => ({
          full: monaco.editor.getModel(marker.resource)?.uri.path ?? "",
          marker,
        }))
        .filter((item) => item.full.includes(prefix))
        .map(({ full, marker }) => ({
          path: full.slice(full.indexOf(prefix) + prefix.length),
          line: marker.startLineNumber,
          column: marker.startColumn,
          message: marker.message,
          isError: marker.severity === monaco.MarkerSeverity.Error,
        })),
    );
  };

  read();
  const subscription = monaco.editor.onDidChangeMarkers(read);
  return () => subscription.dispose();
}
