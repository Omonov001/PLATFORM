import type { ReactNode } from "react";
import Sidebar from "@/components/shared/sidebar";

export default function LauncherLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen min-h-[500px] overflow-hidden bg-[#080B12] text-white">
      {/* MAIN WORKSPACE */}
      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* BACKGROUND EFFECT */}
        <div className="pointer-events-none absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-blue-600/[0.06] blur-[140px]" />

        {/* TOPBAR */}
        <header className="relative z-10 flex h-[76px] shrink-0 items-center justify-between border-b border-white/[0.06] px-6 sm:px-10">
          <div className="flex items-center gap-3">
            <div className="h-2 w-2 rounded-full bg-blue-500 shadow-[0_0_12px_#3B82F6]" />

            <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">
              PLATFORM WORKSPACE
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2 sm:flex">
              <span className="text-[11px] text-slate-500">Environment</span>
              <span className="text-[11px] font-medium text-slate-300">
                Desktop
              </span>
            </div>

            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-400/20 bg-blue-500/10 text-sm font-bold text-blue-400">
              P
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}
        <section className="relative z-10 min-h-0 flex-1 overflow-y-auto">
          {children}
        </section>
      </main>

      {/* SIDEBAR */}
      <Sidebar />
    </div>
  );
}
