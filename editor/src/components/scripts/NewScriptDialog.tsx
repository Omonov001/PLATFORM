import { useEffect, useState } from "react";

import {
  NEW_SCRIPT,
  writeNewScript,
  type NewScriptRequest,
} from "../../engine/scripts/scriptFiles";

export default function NewScriptDialog() {
  const [request, setRequest] = useState<NewScriptRequest | null>(null);
  const [newName, setNewName] = useState("");
  const [newError, setNewError] = useState("");

  useEffect(() => {
    function ask(event: Event) {
      setRequest((event as CustomEvent<NewScriptRequest>).detail);
      setNewName("");
      setNewError("");
    }

    window.addEventListener(NEW_SCRIPT, ask);
    return () => window.removeEventListener(NEW_SCRIPT, ask);
  }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!request || !newName.trim()) return;

    try {
      const created = await writeNewScript(newName, request.extension, request.game);
      request.onCreated?.(created);
      setRequest(null);
    } catch (error) {
      setNewError(String(error));
    }
  }

  if (!request) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#000a",
      }}
    >
      <form
        onSubmit={(event) => void create(event)}
        onKeyDown={(event) => event.stopPropagation()}
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 10,
          width: 320,
          padding: 16,
          background: "#101722",
          border: "1px solid #303d50",
          borderRadius: 10,
          color: "#e2e8f0",
        }}
      >
        <strong>Yangi .{request.extension} script</strong>
        <input
          autoFocus
          value={newName}
          placeholder="Nomi"
          onChange={(event) => setNewName(event.target.value)}
          style={{ padding: 8 }}
        />
        {newError && <div style={{ color: "#f87171" }}>{newError}</div>}
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button type="button" onClick={() => setRequest(null)}>
            Bekor
          </button>
          <button type="submit">Yaratish</button>
        </div>
      </form>
    </div>
  );
}
