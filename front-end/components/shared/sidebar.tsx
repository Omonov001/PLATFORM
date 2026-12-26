"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { name: "Home", href: "/", icon: "home" },
  { name: "Projects", href: "/projects", icon: "projects" },
  { name: "About", href: "/about", icon: "about" },
  { name: "News", href: "/news", icon: "news" },
];

const icons: Record<string, React.ReactNode> = {
  home: (
    <>
      <path d="m3 10 9-7 9 7" />
      <path d="M5 9v11h14V9" />
      <path d="M9 20v-7h6v7" />
    </>
  ),
  projects: (
    <>
      <rect x="3" y="5" width="18" height="15" rx="2" />
      <path d="M3 10h18M8 5V3h8v2" />
    </>
  ),
  about: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  news: (
    <>
      <path d="M4 4h16v16H4z" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </>
  ),
};

function Icon({ name }: { name: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </svg>
  );
}

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="relative z-20 flex w-[76px] shrink-0 flex-col items-center border-l border-white/[0.07] bg-[#0D111A] px-3 py-6 sm:w-[250px] sm:items-stretch sm:px-5">
      {/* BRAND */}
      <div className="mb-12 flex items-center justify-center gap-3 sm:justify-start sm:px-2">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/20 bg-gradient-to-br from-blue-500/20 to-indigo-500/10">
          <span className="text-lg font-black text-blue-400">P</span>
        </div>

        <div className="hidden sm:block">
          <h1 className="text-[15px] font-extrabold tracking-[0.18em] text-white">
            PLATFORM
          </h1>
          <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            Creative Environment
          </p>
        </div>
      </div>

      {/* NAVIGATION */}
      <div className="mb-4 hidden px-3 text-[9px] font-bold uppercase tracking-[0.2em] text-slate-600 sm:block">
        Workspace
      </div>

      <nav className="flex flex-1 flex-col gap-2">
        {navigation.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.name}
              className={`group relative flex items-center justify-center gap-3 rounded-xl px-3 py-3 transition-all duration-200 sm:justify-start ${
                active
                  ? "bg-blue-500/[0.12] text-blue-400"
                  : "text-slate-500 hover:bg-white/[0.04] hover:text-slate-200"
              }`}
            >
              {active && (
                <span className="absolute -right-3 top-1/2 h-7 w-[3px] -translate-y-1/2 rounded-l-full bg-blue-400 shadow-[0_0_12px_#3B82F6] sm:-right-5" />
              )}

              <Icon name={item.icon} />

              <span className="hidden text-[13px] font-medium sm:block">
                {item.name}
              </span>

              {active && (
                <span className="ml-auto hidden h-1.5 w-1.5 rounded-full bg-blue-400 sm:block" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* BOTTOM */}
      <div className="border-t border-white/[0.07] pt-5">
        <Link
          href="/settings"
          title="Settings"
          className={`flex items-center justify-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-white/[0.04] sm:justify-start ${
            pathname.startsWith("/settings")
              ? "text-blue-400"
              : "text-slate-500 hover:text-slate-200"
          }`}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="3" />
            <path
              d="m19.4 15 .1.1 1.4 1.1-1.5 2.6-1.7-.6a8 8 0 0 1-1.5.9l-.3 1.8h-3l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.6-1.5-2.6 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.5-2.6 1.7.6a8 8 0 0 1 1.5-.9l.3-1.8h3l.3 1.8a8 8 0 0 1 1.5.9l1.7-.6 1.5 2.6-1.4 1.1a7 7 0 0 1 0 1.8Z"
              transform="translate(-1 -1)"
            />
          </svg>

          <span className="hidden text-[13px] font-medium sm:block">
            Settings
          </span>
        </Link>

        {/* VERSION */}
        <div className="mt-5 hidden px-3 sm:block">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-slate-600">PLATFORM</span>
            <span className="text-[10px] font-semibold text-slate-500">
              v0.1.0
            </span>
          </div>
          <div className="mt-3 h-px bg-gradient-to-r from-blue-500/40 to-transparent" />
          <p className="mt-3 text-[9px] text-slate-600">Built for creation.</p>
        </div>
      </div>
    </aside>
  );
}
