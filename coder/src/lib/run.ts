// "Run" tugmasi: faylni tanlangan shell'da ishga tushiradigan buyruq.
export type ShellId = "bash" | "powershell" | "cmd";

export function runCommand(shell: ShellId, root: string, path: string): string | null {
  const full = `${root.replace(/\\/g, "/").replace(/\/+$/, "")}/${path}`;
  const extension = path.split(".").pop()?.toLowerCase() ?? "";

  // Har shell'ning o'z qo'shtirnog'i: nomdagi $ yoki & buyruqni buzmasin
  const quote = (value: string) =>
    shell === "bash"
      ? `'${value.replace(/'/g, "'\\''")}'`
      : shell === "powershell"
        ? `'${value.replace(/'/g, "''")}'`
        : `"${value}"`;

  const file = quote(full);
  const exe = quote(`${full.slice(0, -(extension.length + 1))}.exe`);
  const start = shell === "powershell" ? `& ${exe}` : exe;
  const then = (build: string) =>
    shell === "powershell" ? `${build}; if ($?) { ${start} }` : `${build} && ${start}`;

  switch (extension) {
    case "js":
    case "mjs":
    case "cjs":
      return `node ${file}`;
    case "ts":
      return `npx --yes tsx ${file}`;
    case "py":
      return `python ${file}`;
    case "cpp":
    case "cc":
    case "cxx":
      return then(`g++ ${file} -o ${exe}`);
    case "c":
      return then(`gcc ${file} -o ${exe}`);
    case "rs":
      return then(`rustc ${file} -o ${exe}`);
    case "go":
      return `go run ${file}`;
    case "java":
      return `java ${file}`;
    case "sh":
      return `bash ${file}`;
    case "ps1":
      return `powershell -ExecutionPolicy Bypass -File ${file}`;
    case "bat":
      return shell === "powershell" ? `& ${file}` : file;
    case "html":
      return shell === "powershell"
        ? `Start-Process ${file}`
        : shell === "cmd"
          ? `start "" ${file}`
          : `explorer ${quote(full.replace(/\//g, "\\"))}`;
    default:
      return null;
  }
}
