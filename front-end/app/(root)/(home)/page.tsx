const features = [
  {
    number: "01",
    title: "Create",
    description: "Bring your ideas to life with powerful creative tools.",
  },
  {
    number: "02",
    title: "Build",
    description: "Build worlds, applications and interactive experiences.",
  },
  {
    number: "03",
    title: "Explore",
    description: "Discover an expanding universe of possibilities.",
  },
];

export default function Home() {
  return (
    <div className="relative min-h-full overflow-hidden px-6 py-10 sm:px-10 lg:px-14">
      {/* BACKGROUND */}
      <div className="pointer-events-none absolute right-[-180px] top-[-100px] h-[500px] w-[500px] rounded-full bg-blue-600/[0.10] blur-[150px]" />
      <div className="pointer-events-none absolute bottom-[-180px] left-[15%] h-[350px] w-[350px] rounded-full bg-indigo-600/[0.07] blur-[130px]" />

      <div className="relative mx-auto max-w-[1250px]">
        {/* INTRO */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full border border-blue-400/20 bg-blue-500/[0.08] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-blue-400">
            Introducing PLATFORM
          </span>

          <span className="text-[11px] text-slate-600">Version 0.1.0</span>
        </div>

        {/* HERO */}
        <section className="relative mt-16 max-w-[850px] sm:mt-24">
          <div className="mb-7 flex items-center gap-3">
            <div className="h-px w-9 bg-blue-500" />
            <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-slate-500">
              A New Creative Environment
            </span>
          </div>

          <h1 className="text-5xl font-semibold leading-[1.08] tracking-[-0.055em] text-white sm:text-7xl lg:text-[88px]">
            Your ideas.
            <br />
            <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-slate-300 bg-clip-text text-transparent">
              Without limits.
            </span>
          </h1>

          <p className="mt-8 max-w-[570px] text-sm leading-7 text-slate-400 sm:text-base sm:leading-8">
            PLATFORM is an evolving creative environment designed to bring ideas
            into reality. Create, build and explore in one unified ecosystem.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <a
              href="/projects"
              className="group flex items-center gap-3 rounded-xl bg-blue-500 px-6 py-3.5 text-[13px] font-semibold text-white shadow-lg shadow-blue-950/30 transition-all hover:-translate-y-0.5 hover:bg-blue-400"
            >
              Explore Projects
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="transition-transform group-hover:translate-x-1"
              >
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </a>

            <a
              href="/about"
              className="rounded-xl border border-white/[0.09] bg-white/[0.025] px-6 py-3.5 text-[13px] font-medium text-slate-300 transition-colors hover:border-white/20 hover:bg-white/[0.05]"
            >
              Discover PLATFORM
            </a>
          </div>
        </section>

        {/* DIVIDER */}
        <div className="my-20 h-px bg-gradient-to-r from-white/[0.12] via-white/[0.06] to-transparent" />

        {/* FEATURES */}
        <section>
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-blue-400">
                The Vision
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">
                One environment. Endless possibilities.
              </h2>
            </div>

            <span className="hidden text-[11px] text-slate-600 sm:block">
              Built for creators
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {features.map((feature) => (
              <div
                key={feature.number}
                className="group rounded-2xl border border-white/[0.07] bg-white/[0.025] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-blue-400/20 hover:bg-blue-500/[0.035]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-widest text-blue-400/70">
                    {feature.number}
                  </span>
                  <span className="text-xl text-slate-700 transition-colors group-hover:text-blue-400">
                    ↗
                  </span>
                </div>

                <h3 className="mt-9 text-lg font-semibold text-white">
                  {feature.title}
                </h3>

                <p className="mt-3 text-[12px] leading-6 text-slate-500">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* FOOTER */}
        <footer className="mt-20 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.06] py-6">
          <p className="text-[10px] tracking-wide text-slate-600">
            PLATFORM © 2026
          </p>

          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
            <span className="text-[10px] text-slate-500">
              Platform environment
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
