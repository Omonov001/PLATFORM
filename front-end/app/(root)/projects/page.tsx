"use client";

import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

type Project = {
  name: string;
  type: "game" | "application";
  path: string;
};

const API_BASE_URL = "http://127.0.0.1:5000";

export default function Projects() {
  const [modal, setModal] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<"game" | "application">("application");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);

  async function loadProjects() {
    setLoadingProjects(true);

    try {
      const [appsResponse, gamesResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/api/applications`),
        fetch(`${API_BASE_URL}/api/projects`),
      ]);

      if (!appsResponse.ok || !gamesResponse.ok) {
        throw new Error("Failed to load projects");
      }

      const [appsData, gamesData] = await Promise.all([
        appsResponse.json(),
        gamesResponse.json(),
      ]);

      setProjects([
        ...(appsData.projects ?? []).map((project: { name: string }) => ({
          ...project,
          type: "application" as const,
          path: `D:/PLATFORM Applications/${project.name}`,
        })),
        ...(gamesData.projects ?? []).map((project: { name: string }) => ({
          ...project,
          type: "game" as const,
          path: `D:/PLATFORM Projects/${project.name}`,
        })),
      ]);
    } catch (error) {
      console.error("Project loading error:", error);
    } finally {
      setLoadingProjects(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadProjects();
  }, []);

  async function openEditor(project: Project) {
    try {
      await invoke("open_editor", {
        path: project.path,
      });
    } catch (error) {
      console.error("Editor launch error:", error);
      alert(`Editor launch failed: ${String(error)}`);
    }
  }

  async function createProject() {
    if (!name.trim()) return;

    setLoading(true);
    setMessage("");

    const API_URL =
      type === "game"
        ? `${API_BASE_URL}/api/projects`
        : `${API_BASE_URL}/api/applications`;

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Project creation failed");
      }

      setMessage("Project created successfully!");
      setName("");

      await loadProjects();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-full overflow-hidden px-6 py-10 text-white sm:px-10 lg:px-14">
      <div className="relative mx-auto max-w-[1250px]">
        <div className="flex items-center justify-between gap-6">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-blue-400">
              Workspace
            </span>

            <h1 className="mt-5 text-4xl font-semibold sm:text-5xl">
              Projects<span className="text-blue-400">.</span>
            </h1>

            <p className="mt-4 text-sm text-slate-400">
              Manage your creative projects.
            </p>
          </div>

          <button
            onClick={() => {
              setMessage("");
              setModal(true);
            }}
            className="rounded-xl bg-blue-600 px-5 py-3 text-xs font-semibold hover:bg-blue-500"
          >
            + New Project
          </button>
        </div>

        <div className="my-12 h-px bg-white/10" />

        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Your Projects</h2>
            <p className="mt-1 text-xs text-slate-500">
              Your creative work in one place.
            </p>
          </div>

          <button
            onClick={loadProjects}
            className="text-xs text-slate-400 hover:text-white"
          >
            Refresh
          </button>
        </div>

        {loadingProjects ? (
          <div className="mt-6 flex min-h-[260px] items-center justify-center text-sm text-slate-500">
            Loading projects...
          </div>
        ) : projects.length === 0 ? (
          <div className="mt-6 flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 text-center">
            <div className="text-4xl text-blue-400">+</div>

            <h3 className="mt-4 font-semibold">Create your first project</h3>

            <p className="mt-2 text-xs text-slate-500">
              Start building something with PLATFORM.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <button
                key={`${project.type}-${project.name}`}
                onClick={() => openEditor(project)}
                className="cursor-pointer rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-left transition hover:border-blue-500/40 hover:bg-white/[0.06]"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10 text-xl text-blue-400">
                  {project.type === "game" ? "🎮" : "▣"}
                </div>

                <h3 className="mt-5 truncate font-semibold">{project.name}</h3>

                <p className="mt-2 text-xs capitalize text-slate-500">
                  {project.type}
                </p>

                <p className="mt-4 text-xs text-blue-400">Open in Editor →</p>
              </button>
            ))}
          </div>
        )}

        {modal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-5">
            <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#101522] p-7">
              <h2 className="text-xl font-semibold">New Project</h2>

              <p className="mt-2 text-xs text-slate-400">
                Choose what you want to create.
              </p>

              <label className="mt-6 block text-xs text-slate-400">
                Project Name
              </label>

              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") createProject();
                }}
                placeholder="My First Project"
                className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-blue-500"
              />

              <label className="mt-5 block text-xs text-slate-400">
                Project Type
              </label>

              <select
                value={type}
                onChange={(e) =>
                  setType(e.target.value as "game" | "application")
                }
                className="mt-2 w-full rounded-xl border border-white/10 bg-[#1b2230] px-4 py-3 text-sm outline-none focus:border-blue-500"
              >
                <option value="application">Application</option>
                <option value="game">2D / 3D Game</option>
              </select>

              <p className="mt-3 text-xs text-slate-500">
                {type === "application"
                  ? "Create a desktop application with PLATFORM."
                  : "Create a game project with PLATFORM."}
              </p>

              {message && (
                <p className="mt-3 text-xs text-blue-400">{message}</p>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  onClick={() => setModal(false)}
                  className="rounded-xl px-4 py-3 text-xs text-slate-400 hover:bg-white/5"
                >
                  Cancel
                </button>

                <button
                  disabled={loading || !name.trim()}
                  onClick={createProject}
                  className="rounded-xl bg-blue-600 px-5 py-3 text-xs font-semibold disabled:opacity-40"
                >
                  {loading ? "Creating..." : "Create Project"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
