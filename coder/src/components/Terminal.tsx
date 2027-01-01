import { useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";

export type TerminalApi = { send: (text: string) => void; focus: () => void };

type Props = {
  shell: string;
  cwd: string;
  visible: boolean;
  onReady: (api: TerminalApi) => void;
  onOutput: () => void;
};

export default function Terminal({ shell, cwd, visible, onReady, onOutput }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const fitRef = useRef<() => void>(() => {});
  const termRef = useRef<XTerm | null>(null);
  const outputRef = useRef(onOutput);
  outputRef.current = onOutput;

  useEffect(() => {
    const host = hostRef.current!;
    const term = new XTerm({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: "Consolas, 'Courier New', monospace",
      scrollback: 5000,
      theme: { background: "#14161b" },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(host);
    termRef.current = term;

    let id: number | null = null;
    let disposed = false;
    let queued = "";
    // terminal_open javobidan oldin kelgan chiqishlar yo'qolmasin
    const early: { id: number; data: number[] }[] = [];
    const unlisten: (() => void)[] = [];

    const resize = () => {
      if (!host.offsetParent) return; // yashirin panelni o'lchab bo'lmaydi
      fit.fit();
      if (id !== null) void invoke("terminal_resize", { id, cols: term.cols, rows: term.rows });
    };
    fitRef.current = resize;

    const send = (data: string) => {
      if (id === null) queued += data;
      else invoke("terminal_write", { id, data }).catch(() => {});
    };

    // Ctrl+C: matn belgilangan bo'lsa nusxa oladi, bo'lmasa jarayonni to'xtatadi
    term.attachCustomKeyEventHandler((event) => {
      if (event.type !== "keydown" || !event.ctrlKey) return true;
      const key = event.key.toLowerCase();

      if (key === "c" && term.hasSelection()) {
        void navigator.clipboard.writeText(term.getSelection());
        term.clearSelection();
        return false;
      }
      // Ctrl+V brauzerning paste hodisasiga qoldiriladi
      return !(key === "v" || key === "`" || (event.shiftKey && key === "p"));
    });

    term.onData(send);
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    async function start() {
      unlisten.push(
        await listen<{ id: number; data: number[] }>("terminal-output", ({ payload }) => {
          if (id === null) early.push(payload);
          else if (payload.id === id) {
            term.write(new Uint8Array(payload.data));
            outputRef.current();
          }
        }),
        await listen<number>("terminal-exit", ({ payload }) => {
          if (payload === id) term.write("\r\n\x1b[90m[jarayon tugadi]\x1b[0m\r\n");
        }),
      );
      if (disposed) return unlisten.forEach((stop) => stop());

      try {
        const opened = await invoke<number>("terminal_open", {
          shell,
          cwd,
          cols: term.cols,
          rows: term.rows,
        });

        if (disposed) return void invoke("terminal_close", { id: opened });

        id = opened;
        early
          .filter((item) => item.id === opened)
          .forEach((item) => term.write(new Uint8Array(item.data)));
        if (queued) send(queued);
        queued = "";
      } catch (error) {
        term.write(`Terminal ochilmadi: ${String(error)}\r\n`);
      }
    }

    void start();
    onReady({ send, focus: () => term.focus() });

    return () => {
      disposed = true;
      observer.disconnect();
      unlisten.forEach((stop) => stop());
      if (id !== null) void invoke("terminal_close", { id });
      term.dispose();
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    fitRef.current();
    termRef.current?.focus();
  }, [visible]);

  return <div ref={hostRef} className="terminal-host" style={{ display: visible ? "block" : "none" }} />;
}
