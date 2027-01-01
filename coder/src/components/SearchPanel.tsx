import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

type Match = { path: string; line: number; column: number; text: string };

type Props = {
  root: string | null;
  visible: boolean;
  width: number;
  onOpen: (match: Match) => void;
};

export default function SearchPanel({ root, visible, width, onOpen }: Props) {
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Match[]>([]);
  const [status, setStatus] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (visible) inputRef.current?.select();
  }, [visible]);

  useEffect(() => {
    if (!root || !query) {
      setMatches([]);
      setStatus("");
      return;
    }

    let stale = false;
    const timer = window.setTimeout(async () => {
      try {
        const found = await invoke<Match[]>("search_project", { root, query });
        if (stale) return;
        setMatches(found);
        setStatus(found.length >= 500 ? "500+ natija" : `${found.length} ta natija`);
      } catch (error) {
        if (!stale) setStatus(String(error));
      }
    }, 250);

    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [root, query]);

  return (
    <aside className="search-panel" style={{ display: visible ? "flex" : "none", width }}>
      <div className="panel-heading">SEARCH</div>
      <input
        ref={inputRef}
        placeholder={root ? "Loyihadan qidirish" : "Avval loyiha oching"}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <small>{status}</small>

      <div className="search-results">
        {matches.map((match, index) => (
          <div key={`${match.path}:${match.line}`}>
            {matches[index - 1]?.path !== match.path && (
              <div className="search-file">{match.path}</div>
            )}
            <button onClick={() => onOpen(match)}>
              <b>{match.line}</b> {match.text}
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
}
