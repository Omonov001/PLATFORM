<div align="center">

# PLATFORM

**Ilova va 2D o'yin yasash uchun desktop dvigatel: sahnani vizual yig'asiz, mantiqni TypeScript'da yozasiz, tayyor dasturga build qilasiz.**

Tauri · React · TypeScript · C++ · WebAssembly

**O'zbekcha** · [English](README.en.md)

![PLATFORM Editor](docs/editor.png)

</div>

---

## PLATFORM nima?

PLATFORM — Unity'ga o'xshash ish uslubidagi, lekin yengil muhit. Bitta project ichida ham oddiy ilova ekranlari (UI), ham 2D o'yin sahnalari bo'ladi.

1. **Yarating** — launcher'da yangi project oching.
2. **Yig'ing** — Hierarchy'da o'ng tugma bosib obyekt va UI elementlar qo'shing.
3. **Jonlantiring** — TypeScript/JavaScript script yozing yoki kodsiz *On Click* amallaridan foydalaning.
4. **Sinang** — ▶ bosing.
5. **Chiqaring** — Windows, Linux yoki Web uchun build qiling.

> Loyiha faol ishlab chiqilyapti (0.1.0). Ba'zi joylari hali xom bo'lishi mumkin.

## Imkoniyatlar

### Editor
- **Hierarchy** — o'ng tugma menyusi: `2D Object`, `UI`, `Scene`; nusxalash, nomlash, sudrab tartiblash
- **Inspector** — tanlangan narsaning barcha sozlamalari, Style Editor
- **Scene / Game** oynalari, zoom va pan, Undo/Redo, avtomatik saqlash
- **Project** paneli — rasm, audio va scriptlarni import qilish
- **Prefab** va tayyor shablonlar (2D platformer, Kalkulyator, Quiz)

![Yaratish menyusi](docs/menu.png)

### 2D o'yinlar
- Obyektlar: Square, Circle, Sprite (animatsiya kadrlari bilan), Text
- Rigidbody 2D: `Static` (yer, devor), `Dynamic` (harakatlanadi), `None` (trigger)
- Gravitatsiya va to'qnashuv **C++ (WebAssembly)** da hisoblanadi
- Kamera, fon, dunyo o'lchami; o'yin ustiga UI (tugma, hisob) qo'yish

![O'yin rejimi](docs/game.png)

### PLATFORM Coder
Alohida kod muharriri (Monaco asosida): fayl daraxti, haqiqiy terminal, fayllar bo'ylab qidiruv, TypeScript xatolarini ko'rsatish, buyruqlar paneli va `F5` bilan ishga tushirish.

![PLATFORM Coder](docs/coder.png)

### Build
| Platforma | Natija |
|---|---|
| Windows | `.exe` va data papkasi, xohlasangiz desktop yorlig'i |
| Linux | x86_64, Ubuntu 24.04+ |
| Web / telefon | brauzerda ochiladigan sahifa (APK emas) |

Build Settings'da nom, versiya, icon, oyna o'lchami va qaysi sahnalar kirishini tanlaysiz.

## O'rnatish

PLATFORM'ning o'zi hozircha **Windows**'da ishlaydi.

### Kerakli dasturlar
- [Node.js](https://nodejs.org) 22.12 yoki yangiroq
- [Rust](https://rustup.rs) va [Tauri talablari](https://tauri.app/start/prerequisites/) (WebView2, C++ build tools)
- `g++` ([MinGW-w64](https://www.mingw-w64.org/)), `PATH` ga qo'shilgan
- **D:** disk — projectlar `D:/PLATFORM Projects` va `D:/PLATFORM Applications` ichida saqlanadi

### Yuklab olish va build

```bash
git clone https://github.com/Omonov001/PLATFORM.git /d/PLATFORM
cd /d/PLATFORM

npm install
npm install --prefix front-end
npm install --prefix editor

npm run build
```

Buyruqlar Git Bash uchun. Birinchi build Rust kutubxonalarini yig'adi, shuning uchun uzoq davom etadi.

Ishga tushirish:

```bash
./src-tauri/target/release/app.exe
```

### Foydali buyruqlar

| Buyruq | Vazifasi |
|---|---|
| `npm run build` | hammasini tez rejimda build qiladi |
| `npm run build -- editor` | faqat editor va launcher (`coder`, `player`, `cpp` ham bo'ladi) |
| `npm run build -- --release` | sekinroq, kichikroq `.exe` va o'rnatuvchi |
| `npm run tauri -- dev` | ishlab chiqish rejimi |
| `node back-end/game2d/build.js` | 2D fizika o'zgarsa, WebAssembly'ni qayta yig'adi (`clang` kerak) |

## Birinchi o'yin: 2 daqiqada

Editor'da **File → New from Template → 2D Platformer**, keyin ▶. Yurish: strelkalar yoki `A`/`D`, sakrash: `Space`, qayta boshlash: `R`.

## Scripting

Scriptni sahnaga yoki UI elementga ulaysiz. 2D sahnada `game` obyekti tayyor turadi:

```ts
const player = game.find("player");

game.update(() => {
  player.vx = 0;
  if (game.key("ArrowLeft")) player.vx = -260;
  if (game.key("ArrowRight")) player.vx = 260;
  if (game.pressed("Space") && player.grounded) player.vy = -620;
});

game.onCollide("player", "tanga", (_, tanga) => tanga.destroy());
```

| `game` | Vazifasi |
|---|---|
| `find(name)`, `findAll(name)` | obyektni nomi bilan topish |
| `clone(name, x, y)` | nusxa yaratish |
| `start(fn)`, `update(fn)` | boshlanishda va har kadrda |
| `onCollide(a, b, fn)` | ikki obyekt tegishi |
| `key(code)`, `pressed(code)` | klaviatura |
| `camera.follow(obj)`, `restart()` | kamera va qayta boshlash |

| `platform` | Vazifasi |
|---|---|
| `find`, `findAll` | UI elementni nomi bilan topish |
| `go(scene)` | boshqa sahnaga o'tish |
| `play(file)`, `asset(file)` | ovoz chalish, fayl manzili |
| `save(key, value)`, `load(key, fallback)` | ma'lumot saqlash |

Kod yozmasdan ham bo'ladi: tugmaga **On Click** amali bering (sahnaga o'tish, ko'rsatish/yashirish, rang, matn, ovoz).

## Tuzilishi

| Papka | Vazifasi |
|---|---|
| `front-end/` + `src-tauri/` | Launcher (Next.js + Tauri) |
| `editor/` | Vizual editor (React + Vite + Tauri) |
| `editor/player/` | Build qilingan ilovalarni ishga tushiruvchi player |
| `coder/` | PLATFORM Coder |
| `back-end/` | C++ server (`:6000`) — projectlar bilan ishlash |
| `back-end/game2d/` | 2D fizika (C++ → WebAssembly) |
| `controller/` | C++ gateway (`:5000`) |
| `scripts/` | build va dev skriptlari |

Launcher → Controller → Back-end.

## Rejalar
- [ ] 3D sahnalar
- [ ] AI yordamchi
- [ ] Rasm va musiqa muharrirlari
- [ ] Server va ma'lumotlar bazasi bilan ishlash
- [ ] Loyiha papkalarini tanlash imkoniyati (D: diskka bog'liqlikni olib tashlash)

## Hissa qo'shish
Xato topsangiz yoki taklifingiz bo'lsa, [Issue](https://github.com/Omonov001/PLATFORM/issues) oching. Loyiha yoqsa, ⭐ bosing.

## Muallif
[Omonov001](https://github.com/Omonov001)
