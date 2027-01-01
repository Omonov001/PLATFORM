const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

// npm run build                  hammasi, tez rejimda
// npm run build -- editor        faqat editor (yoki: coder, player, cpp) + launcher
// npm run build -- --release     sekin, lekin kichik .exe va o'rnatuvchi (installer)
const ARGS = process.argv.slice(2);
const RELEASE = ARGS.includes("--release");
const PARTS = ARGS.filter((arg) => !arg.startsWith("--"));
const KNOWN = ["cpp", "editor", "coder", "player"];

const wants = (part) => !PARTS.length || PARTS.includes(part);
const BUNDLE = RELEASE ? [] : ["--no-bundle"];

if (!RELEASE) {
  // LTO va bitta codegen-unit build'ni eng ko'p sekinlashtiradi
  process.env.CARGO_PROFILE_RELEASE_LTO = "false";
  process.env.CARGO_PROFILE_RELEASE_CODEGEN_UNITS = "16";
  process.env.CARGO_PROFILE_RELEASE_INCREMENTAL = "true";
}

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

  const unknown = PARTS.find((part) => !KNOWN.includes(part));

  if (unknown) {
    throw new Error(`Noma'lum qism: ${unknown}. Bor qismlar: ${KNOWN.join(", ")}`);
  }

  const started = Date.now();

  // 1. C++ Backend va Controller
  if (wants("cpp")) {
    buildCpp("backend", path.join(ROOT, "back-end"));
    buildCpp("controller", path.join(ROOT, "controller"));
  }

  // 2. Editor
  if (wants("editor")) {
    console.log("\nBuilding PLATFORM Editor...");

    run("npm", ["run", "tauri", "--", "build", ...BUNDLE], path.join(ROOT, "editor"));

    const editorExe = path.join(ROOT, "editor", "src-tauri", "target", "release", "editor.exe");

    if (!fs.existsSync(editorExe)) {
      throw new Error("Editor executable not found!");
    }
  }

  // 3. PLATFORM Coder (launcher uni coder.exe nomi bilan qo'shib oladi)
  if (wants("coder")) {
    console.log("\nBuilding PLATFORM Coder...");

    // Yangi paketlar (terminal) o'rnatilgan bo'lsin
    run("npm", ["install"], path.join(ROOT, "coder"));
    run("npm", ["run", "tauri", "--", "build", "--no-bundle"], path.join(ROOT, "coder"));
  }

  // 4. Tayyor player: foydalanuvchi ilovalari shundan nusxalanadi
  if (wants("player")) {
    console.log("\nBuilding PLATFORM Player...");

    run("cargo", ["build", "--release"], path.join(ROOT, "editor", "player"));
  }

  // 5. Launcher har safar: yangi .exe fayllarni o'z yoniga nusxalaydi
  console.log("\nBuilding PLATFORM Launcher...");

  run("npm", ["run", "tauri", "--", "build", ...BUNDLE], ROOT);

  const seconds = Math.round((Date.now() - started) / 1000);

  console.log("\n====================================");
  console.log("       PLATFORM BUILD SUCCESS!");
  console.log(`       Vaqt: ${Math.floor(seconds / 60)} daq ${seconds % 60} son`);
  console.log("====================================");
}

try {
  main();
} catch (error) {
  console.error("\nBUILD ERROR:", error.message);
  process.exit(1);
}
