const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

function run(command, args, cwd) {
  console.log(`\n========== ${command} ${args.join(" ")} ==========\n`);

  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: process.platform === "win32",
  });

  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }

  if (result.status !== 0) {
    console.error("BUILD FAILED!");
    process.exit(result.status || 1);
  }
}

function getCppFiles(directory) {
  if (!fs.existsSync(directory)) {
    throw new Error(`Source directory not found: ${directory}`);
  }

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

function buildCpp(name, directory) {
  const source = path.join(directory, "src");
  const output = path.join(directory, `${name}.exe`);

  const files = getCppFiles(source);

  if (files.length === 0) {
    throw new Error(`${name}: No C++ files found`);
  }

  if (!files.some((file) => path.basename(file).toLowerCase() === "main.cpp")) {
    throw new Error(`${name}: main.cpp not found`);
  }

  const args = [
    ...files.map((file) => path.relative(directory, file)),
    "-I",
    "src/include",
    "-static",
    "-static-libgcc",
    "-static-libstdc++",
    "-o",
    output,
    "-lws2_32",
  ];

  console.log(`\nBuilding ${name} (${files.length} C++ files)...`);

  run("g++", args, directory);

  if (!fs.existsSync(output)) {
    throw new Error(`${name}.exe was not created`);
  }

  console.log(`${name}.exe READY!`);
}

function main() {
  console.log("====================================");
  console.log("       PLATFORM BUILD SYSTEM");
  console.log("====================================");

  // 1. C++ Backend
  buildCpp("backend", path.join(ROOT, "back-end"));

  // 2. C++ Controller
  buildCpp("controller", path.join(ROOT, "controller"));

  // 3. Editor
  console.log("\nBuilding PLATFORM Editor...");

  run("npm", ["run", "tauri", "--", "build"], path.join(ROOT, "editor"));

  const editorExe = path.join(
    ROOT,
    "editor",
    "src-tauri",
    "target",
    "release",
    "editor.exe",
  );

  if (!fs.existsSync(editorExe)) {
    throw new Error("Editor executable not found!");
  }

  // PLATFORM Coder (launcher uni coder.exe nomi bilan qo'shib oladi)
  console.log("\nBuilding PLATFORM Coder...");

  run("npm", ["run", "tauri", "--", "build", "--no-bundle"], path.join(ROOT, "coder"));

  // Tayyor player: foydalanuvchi ilovalari shundan nusxalanadi
  console.log("\nBuilding PLATFORM Player...");

  run("cargo", ["build", "--release"], path.join(ROOT, "editor", "player"));

  // 4. Main PLATFORM Launcher
  console.log("\nBuilding PLATFORM Launcher...");

  run("npm", ["run", "tauri", "--", "build"], ROOT);

  console.log("\n====================================");
  console.log("       PLATFORM BUILD SUCCESS!");
  console.log("====================================");
}

try {
  main();
} catch (error) {
  console.error("\nBUILD ERROR:", error.message);
  process.exit(1);
}
