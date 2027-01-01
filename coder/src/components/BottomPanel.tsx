import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

import Terminal, { type TerminalApi } from "./Terminal";
import type { Problem } from "../lib/monaco";
import { runCommand, type ShellId } from "../lib/run";

type Shell = { id: ShellId; name: string };
type Tab = { key: number; shell: Shell };

export type BottomPanelHandle = {
  run: (path: string) => boolean;
  focusTerminal: () => void;
};

type Props = {
  root: string | null;
  visible: boolean;
  height: number;
  view: "problems" | "terminal";
  problems: Problem[];
  onView: (view: "problems" | "terminal") => void;
  onOpenProblem: (problem: Problem) => void;
  onOutput: () => void;
  onClose: () => void;
};

export default forwardRef<BottomPanelHandle, Props>(function BottomPanel(
  { root, visible, height, view, problems, onView, onOpenProblem, onOutput, onClose },
  ref,
) {
  const [shells, setShells] = useState<Shell[]>([]);
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [active, setActive] = useState(0);
  const counter = useRef(0);
  const apis = useRef(new Map<number, TerminalApi>());
  const pending = useRef("");

  function addTerminal(shell: Shell) {
    const key = ++counter.current;
    setTabs((current) => [...current, { key, shell }]);
    setActive(key);
  }

  function closeTerminal(key: number) {
    const left = tabs.filter((tab) => tab.key !== key);
    apis.current.delete(key);
    setTabs(left);
    if (active === key) setActive(left.at(-1)?.key ?? 0);
  }

  useEffect(() => {
    invoke<Shell[]>("list_shells").then(setShells).catch(console.error);
  }, []);

  // Panel birinchi ochilganda bitta terminal o'zi ochiladi
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !visible || !root || !shells.length) return;
    started.current = true;
    addTerminal(shells[0]);
  }, [visible, root, shells]);

  useImperativeHandle(ref, () => ({
    run(path) {
      if (!root || !shells.length) return false;

      const tab = tabs.find((item) => item.key === active);
      const command = runCommand((tab?.shell ?? shells[0]).id, root, path);
      if (!command) return false;

      const api = tab && apis.current.get(tab.key);
      if (api) api.send(`${command}\r`);
      else {
        pending.current = `${command}\r`;
        started.current = true;
        addTerminal(shells[0]);
      }
      return true;
    },
    focusTerminal: () => apis.current.get(active)?.focus(),
  }));

  return (
    <section
      className="bottom-panel"
      style={{ display: visible ? "flex" : "none", height, flexBasis: height }}
    >
      <div className="bottom-tabs">
        {(["problems", "terminal"] as const).map((id) => (
          <button
            key={id}
            className={`bottom-tab ${view === id ? "bottom-tab-active" : ""}`}
            onClick={() => onView(id)}
          >
            {id === "problems" ? `Problems (${problems.length})` : "Terminal"}
          </button>
        ))}

        <div className="bottom-spacer" />

        {view === "terminal" && (
          <>
            {tabs.map((tab, index) => (
              <span key={tab.key} className={`term-chip ${active === tab.key ? "on" : ""}`}>
                <button onClick={() => setActive(tab.key)}>
                  {index + 1}: {tab.shell.name}
                </button>
                <button title="Terminalni yopish" onClick={() => closeTerminal(tab.key)}>
                  ×
                </button>
              </span>
            ))}
            <select
              className="term-new"
              value=""
              disabled={!root}
              onChange={(event) => {
                const shell = shells.find((item) => item.id === event.target.value);
                if (shell) addTerminal(shell);
              }}
            >
              <option value="">＋ Terminal</option>
              {shells.map((shell) => (
                <option key={shell.id} value={shell.id}>
                  {shell.name}
                </option>
              ))}
            </select>
          </>
        )}

        <button className="icon-button" onClick={onClose} title="Panelni yopish">
          ×
        </button>
      </div>

      <div className="bottom-content">
        <div className="terminal-area" style={{ display: view === "terminal" ? "block" : "none" }}>
          {!root && <p className="terminal-hint">Avval loyiha oching (Open Project).</p>}
          {root &&
            tabs.map((tab) => (
              <Terminal
                key={tab.key}
                shell={tab.shell.id}
                cwd={root}
                visible={visible && view === "terminal" && active === tab.key}
                onOutput={onOutput}
                onReady={(api) => {
                  apis.current.set(tab.key, api);
                  if (pending.current) {
                    api.send(pending.current);
                    pending.current = "";
                  }
                }}
              />
            ))}
        </div>

        {view === "problems" &&
          (problems.length ? (
            <ul className="problem-list">
              {problems.map((problem, index) => (
                <li key={index}>
                  <button onClick={() => onOpenProblem(problem)}>
                    <span className={problem.isError ? "p-error" : "p-warn"}>●</span>{" "}
                    {problem.message}
                    <small>
                      {problem.path}:{problem.line}
                    </small>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty-panel">✓ Ochiq fayllarda xato yo'q</div>
          ))}
      </div>
    </section>
  );
});
