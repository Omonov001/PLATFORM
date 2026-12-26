const languageMap: Record<string, string> = {
  ts: "typescript",
  tsx: "typescript",
  js: "javascript",
  jsx: "javascript",
  cpp: "cpp",
  cc: "cpp",
  cxx: "cpp",
  h: "cpp",
  hpp: "cpp",
  c: "c",
  py: "python",
  java: "java",
  cs: "csharp",
  rs: "rust",
  go: "go",
  html: "html",
  css: "css",
  scss: "scss",
  json: "json",
  md: "markdown",
  sql: "sql",
  lua: "lua",
  xml: "xml",
  yaml: "yaml",
  yml: "yaml",
  toml: "toml",
  sh: "shell",
  bat: "bat",
  ps1: "powershell",
  txt: "plaintext",
  env: "plaintext",
};

const textExtensions = new Set(Object.keys(languageMap));

export function getLanguage(path: string): string {
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  return languageMap[extension] ?? "plaintext";
}

export function isTextFile(path: string): boolean {
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  return textExtensions.has(extension);
}

export function getFileIconLabel(language: string): string {
  if (language === "cpp" || language === "c") return "C++";
  if (language === "typescript") return "TS";
  if (language === "javascript") return "JS";
  if (language === "python") return "PY";
  if (language === "rust") return "RS";
  if (language === "java") return "JAVA";
  if (language === "csharp") return "C#";

  return language.toUpperCase().slice(0, 3) || "FILE";
}

export function getFileIconClass(language: string): string {
  if (language === "cpp" || language === "c") return "cpp-icon";
  return "ts-icon";
}
