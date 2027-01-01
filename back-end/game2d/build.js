// physics.cpp -> WebAssembly -> editor/src/engine/game/physicsWasm.ts
// Faqat C++ kodni o'zgartirsangiz kerak. clang va wasm-ld (LLVM) o'rnatilgan bo'lsin.
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const output = path.join(os.tmpdir(), "platform-physics.wasm");

execFileSync(
  "clang++",
  [
    "--target=wasm32", "-O2", "-nostdlib", "-fno-exceptions", "-fno-rtti",
    "-fno-builtin", "-Wl,--no-entry", "-o", output,
    path.join(__dirname, "physics.cpp"),
  ],
  { stdio: "inherit" },
);

const base64 = fs.readFileSync(output).toString("base64");

fs.writeFileSync(
  path.join(__dirname, "../../editor/src/engine/game/physicsWasm.ts"),
  `// AVTOMATIK yaratilgan: node back-end/game2d/build.js (manba: back-end/game2d/physics.cpp)\nexport const PHYSICS_WASM = "${base64}";\n`,
);

console.log(`physics.wasm: ${fs.statSync(output).size} bayt`);
