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

// Matn bo'lmagan fayllar; qolgan hammasi (.gitignore, Makefile...) ochiladi
const binaryExtensions = new Set(
  "png jpg jpeg gif webp ico bmp mp3 wav ogg mp4 webm zip rar 7z gz exe dll pdb o obj bin ttf otf woff woff2 pdf".split(" "),
);

export function getLanguage(path: string): string {
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  return languageMap[extension] ?? "plaintext";
}

export function isTextFile(path: string): boolean {
  const extension = path.split(".").pop()?.toLowerCase() ?? "";
  return !binaryExtensions.has(extension);
}

export function getFileIconLabel(language: string): string {
  if (language === "cpp" || language === "c") return "C++";
  if (language === "typescript") return "TS";
  if (language === "plaintext") return "TXT";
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
