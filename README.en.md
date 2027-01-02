<div align="center">

# PLATFORM

**A desktop engine for making apps and 2D games: build scenes visually, write logic in TypeScript, ship a real program.**

Tauri · React · TypeScript · C++ · WebAssembly

[O'zbekcha](README.md) · **English**

![PLATFORM Editor](docs/editor.png)

</div>

---

## What is PLATFORM?

A lightweight environment with a Unity-like workflow. One project holds both app screens (UI) and 2D game scenes: create a project in the launcher, add things from the Hierarchy, script them, press ▶, then build.

> Under active development (0.1.0). Expect rough edges. Some interface text is in Uzbek.

## Features

- **Editor:** Hierarchy with right-click menu (`2D Object`, `UI`, `Scene`), Inspector and Style Editor, Scene/Game views, zoom and pan, undo/redo, autosave, asset import, prefabs, templates
- **2D games:** Square, Circle, animated Sprite, Text; Rigidbody 2D (`Static`, `Dynamic`, `None`); physics written in C++ and compiled to WebAssembly; camera; UI on top of the game
- **Scripting:** TypeScript / JavaScript, plus no-code *On Click* actions
- **PLATFORM Coder:** Monaco-based code editor with a real terminal, project search, TypeScript diagnostics, command palette, `F5` to run
- **Build targets:** Windows `.exe`, Linux x86_64 (Ubuntu 24.04+), Web (runs in a browser, not an APK)

![Create menu](docs/menu.png)
![Game view](docs/game.png)
![PLATFORM Coder](docs/coder.png)

## Install

The engine itself currently runs on **Windows** only.

**Requirements:** [Node.js](https://nodejs.org) 22.12+, [Rust](https://rustup.rs) with the [Tauri prerequisites](https://tauri.app/start/prerequisites/), `g++` ([MinGW-w64](https://www.mingw-w64.org/)) on `PATH`, and a **D:** drive (projects are stored there).

In Git Bash:

```bash
git clone https://github.com/Omonov001/PLATFORM.git /d/PLATFORM
cd /d/PLATFORM
npm install
npm install --prefix front-end
npm install --prefix editor
npm run build
./src-tauri/target/release/app.exe
```

The first build compiles the Rust dependencies, so it takes a while. Use `npm run build -- editor` to rebuild one part, or `--release` for a smaller build with an installer.

**Try it:** in the editor choose **File → New from Template → 2D Platformer** and press ▶ (arrows or `A`/`D`, `Space`, `R`).

## Scripting

```ts
const player = game.find("player");

game.update(() => {
  player.vx = 0;
  if (game.key("ArrowLeft")) player.vx = -260;
  if (game.key("ArrowRight")) player.vx = 260;
  if (game.pressed("Space") && player.grounded) player.vy = -620;
});

game.onCollide("player", "tanga", (_, coin) => coin.destroy());
```

`game`: `find`, `findAll`, `clone`, `start`, `update`, `onCollide`, `key`, `pressed`, `camera.follow`, `restart`.
`platform`: `find`, `findAll`, `go`, `play`, `asset`, `save`, `load`.

## Layout

| Folder | Purpose |
|---|---|
| `front-end/` + `src-tauri/` | Launcher |
| `editor/`, `editor/player/` | Visual editor and the runtime for built apps |
| `coder/` | PLATFORM Coder |
| `controller/`, `back-end/` | C++ gateway (`:5000`) and server (`:6000`) |
| `back-end/game2d/` | 2D physics (C++ → WebAssembly) |

## Roadmap

3D scenes, AI assistant, image and music editors, server and database features, configurable project folders.

## Contributing

Open an [issue](https://github.com/Omonov001/PLATFORM/issues) for bugs and ideas. A ⭐ helps.

Author: [Omonov001](https://github.com/Omonov001)
