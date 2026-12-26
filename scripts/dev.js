const { spawn, execFile } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();

const CONFIG = {
  backend: {
    name: "BACKEND",
    directory: path.join(ROOT, "back-end"),
    source: path.join(ROOT, "back-end", "src"),
    executable: "backend.exe",
    process: null,
    building: false,
    queued: false,
    snapshot: "",
  },

  controller: {
    name: "CONTROLLER",
    directory: path.join(ROOT, "controller"),
    source: path.join(ROOT, "controller", "src"),
    executable: "controller.exe",
    process: null,
    building: false,
    queued: false,
    snapshot: "",
  },
};

let frontend = null;
let stopping = false;
let watcher = null;

const debounceTimers = new Map();
const DEBOUNCE_DELAY = 1000;

console.log("====================================");
console.log("       MY-PLATFORM DEV SERVER");
console.log("====================================");

// =====================================
// SOURCE DISCOVERY
// =====================================

function getCppFiles(directory) {
  if (!fs.existsSync(directory)) return [];

  const files = [];

  function scan(current) {
    for (const entry of fs.readdirSync(current, {
      withFileTypes: true,
    })) {
      const fullPath = path.join(current, entry.name);

      if (entry.isDirectory()) {
        scan(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".cpp")) {
        files.push(fullPath);
      }
    }
  }

  scan(directory);

  return files.sort();
}

function getSnapshot(directory) {
  const files = getCppFiles(directory);

  return JSON.stringify(
    files.map((file) => {
      const stat = fs.statSync(file);

      return {
        path: path.relative(directory, file),
        size: stat.size,
        modified: stat.mtimeMs,
      };
    }),
  );
}

// =====================================
// BUILD
// =====================================

function buildExecutable(config, outputPath) {
  return new Promise((resolve) => {
    const files = getCppFiles(config.source);

    if (files.length === 0) {
      console.error(`[${config.name}] No C++ files found!`);
      resolve(false);
      return;
    }

    const hasMain = files.some(
      (file) => path.basename(file).toLowerCase() === "main.cpp",
    );

    if (!hasMain) {
      console.error(`[${config.name}] main.cpp not found!`);
      resolve(false);
      return;
    }

    const args = [
      ...files.map((file) => path.relative(config.directory, file)),

      "-I",
      "src/include",

      "-o",
      outputPath,

      "-static", "-lws2_32",
    ];

    console.log(`\n[${config.name}] Compiling ${files.length} C++ files...`);

    const compiler = spawn("g++", args, {
      cwd: config.directory,
      stdio: "inherit",
    });

    compiler.once("error", (error) => {
      console.error(`[${config.name}] Compiler error:`, error);
      resolve(false);
    });

    compiler.once("close", (code) => {
      resolve(code === 0);
    });
  });
}

// =====================================
// SERVER MANAGEMENT
// =====================================

function startServer(config) {
  if (stopping) return;

  const executablePath = path.join(config.directory, config.executable);

  if (!fs.existsSync(executablePath)) {
    console.error(`[${config.name}] Executable not found!`);
    return;
  }

  console.log(`[${config.name}] Starting...`);

  const child = spawn(`.${path.sep}${config.executable}`, [], {
    cwd: config.directory,
    stdio: "inherit",
  });

  config.process = child;

  child.once("error", (error) => {
    console.error(`[${config.name}] Process error:`, error);

    if (config.process === child) {
      config.process = null;
    }
  });

  child.once("exit", (code) => {
    if (config.process === child) {
      config.process = null;
    }

    if (!stopping) {
      console.log(`[${config.name}] Exited with code ${code}`);
    }
  });
}

function stopServer(config) {
  return new Promise((resolve) => {
    const child = config.process;

    if (!child) {
      resolve();
      return;
    }

    console.log(`[${config.name}] Stopping...`);

    let finished = false;

    const complete = () => {
      if (finished) return;

      finished = true;

      if (config.process === child) {
        config.process = null;
      }

      resolve();
    };

    child.once("exit", complete);

    if (child.exitCode !== null) {
      complete();
      return;
    }

    child.kill();

    // Windows process exit uchun kutish.
    // Timeout bo'lsa, taskkill orqali process tree yopiladi.
    const timer = setTimeout(() => {
      if (finished) return;

      execFile("taskkill", ["/PID", String(child.pid), "/T", "/F"], () =>
        complete(),
      );
    }, 3000);

    child.once("exit", () => clearTimeout(timer));
  });
}

// =====================================
// ATOMIC BUILD
// =====================================

function scheduleRebuild(config) {
  if (stopping) return;

  if (debounceTimers.has(config.name)) {
    clearTimeout(debounceTimers.get(config.name));
  }

  const timer = setTimeout(() => {
    debounceTimers.delete(config.name);

    if (stopping) return;

    console.log(`\n[MY-PLATFORM] ${config.name} source changed!`);
    rebuild(config);
  }, DEBOUNCE_DELAY);

  debounceTimers.set(config.name, timer);
}

async function rebuild(config) {
  if (stopping) return;

  if (config.building) {
    config.queued = true;
    return;
  }

  config.building = true;

  const finalPath = path.join(config.directory, config.executable);

  const tempPath = path.join(config.directory, `${config.executable}.next.exe`);

  try {
    await stopServer(config);

    if (stopping) return;

    const success = await buildExecutable(config, tempPath);

    if (!success) {
      console.error(`[${config.name}] Build failed!`);

      try {
        fs.rmSync(tempPath, { force: true });
      } catch {}

      if (!stopping && fs.existsSync(finalPath)) {
        console.log(`[${config.name}] Restoring previous executable...`);
        startServer(config);
      }

      return;
    }

    if (stopping) return;

    // Yangi executable tayyor bo'lgach almashtiramiz.
    fs.renameSync(tempPath, finalPath);

    config.snapshot = getSnapshot(config.source);

    console.log(`[${config.name}] Build successful!`);

    startServer(config);
  } catch (error) {
    console.error(`[${config.name}] Rebuild error:`, error);

    try {
      fs.rmSync(tempPath, { force: true });
    } catch {}

    if (!stopping && fs.existsSync(finalPath) && !config.process) {
      startServer(config);
    }
  } finally {
    config.building = false;

    if (config.queued && !stopping) {
      config.queued = false;
      rebuild(config);
    }
  }
}

// =====================================
// FRONTEND
// =====================================

function startFrontend() {
  frontend = spawn("npm", ["run", "dev"], {
    cwd: path.join(ROOT, "front-end"),
    stdio: "inherit",
    shell: true,
  });

  frontend.on("error", (error) => {
    console.error("[FRONTEND] Error:", error);
  });
}

// =====================================
// INITIAL STARTUP
// =====================================

async function initialize() {
  console.log("\n[MY-PLATFORM] Initializing...");

  for (const config of Object.values(CONFIG)) {
    if (stopping) return;

    const tempPath = path.join(
      config.directory,
      `${config.executable}.next.exe`,
    );

    const success = await buildExecutable(config, tempPath);

    if (!success) {
      console.error(`[${config.name}] Initial build failed!`);
      return;
    }

    fs.renameSync(tempPath, path.join(config.directory, config.executable));

    config.snapshot = getSnapshot(config.source);

    startServer(config);
  }

  if (stopping) return;

  console.log("\n[MY-PLATFORM] All C++ servers ONLINE!");
  console.log("[MY-PLATFORM] File watcher ONLINE!");

  // Watcher faqat initial build tugagandan keyin boshlanadi.
  watcher = setInterval(() => {
    if (stopping) return;

    for (const config of Object.values(CONFIG)) {
      const current = getSnapshot(config.source);

      if (current !== config.snapshot) {
        config.snapshot = current;
        scheduleRebuild(config);
      }
    }
  }, 500);
}

// =====================================
// SHUTDOWN
// =====================================

async function shutdown() {
  if (stopping) return;

  stopping = true;

  console.log("\n[MY-PLATFORM] Shutting down...");

  if (watcher) {
    clearInterval(watcher);
    watcher = null;
  }

  for (const timer of debounceTimers.values()) {
    clearTimeout(timer);
  }

  debounceTimers.clear();

  const children = [stopServer(CONFIG.backend), stopServer(CONFIG.controller)];

  if (frontend) {
    frontend.kill();
  }

  await Promise.all(children);

  console.log("[MY-PLATFORM] Shutdown complete.");

  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// =====================================
// START
// =====================================

startFrontend();
initialize();
