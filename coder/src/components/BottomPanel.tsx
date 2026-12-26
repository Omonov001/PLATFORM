import { useState } from "react";

type Props = {
  onClose: () => void;
};

const tabs = ["Problems", "Output", "Debug Console", "Terminal"];

export default function BottomPanel({ onClose }: Props) {
  const [activeTab, setActiveTab] = useState("Terminal");

  return (
    <section className="bottom-panel">
      <div className="bottom-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            className={`bottom-tab ${
              activeTab === tab ? "bottom-tab-active" : ""
            }`}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}

        <div className="bottom-spacer" />

        <button className="icon-button" onClick={onClose} title="Close panel">
          ×
        </button>
      </div>

      <div className="bottom-content">
        {activeTab === "Terminal" && (
          <>
            <div className="terminal-line">
              <span className="terminal-prompt">platform@coder</span>
              <span className="terminal-path"> ~/Project</span>
              <span className="terminal-symbol"> $</span>
            </div>

            <p className="terminal-hint">
              Terminal integration will be added in a later step.
            </p>
          </>
        )}

        {activeTab === "Problems" && (
          <div className="empty-panel">
            <span>✓</span>
            No problems reported
          </div>
        )}

        {activeTab === "Output" && (
          <div className="empty-panel">
            Output will appear here when a build system is connected.
          </div>
        )}

        {activeTab === "Debug Console" && (
          <div className="empty-panel">Debug console is not connected yet.</div>
        )}
      </div>
    </section>
  );
}
