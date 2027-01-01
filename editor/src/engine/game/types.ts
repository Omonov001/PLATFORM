export type ShapeKind = "rect" | "circle" | "sprite" | "text";

/** "none" - faqat chiziladi, "solid" - devor, "dynamic" - harakatlanadi va tushadi. */
export type BodyType = "none" | "solid" | "dynamic";

export type GameObject = {
  id: string;
  /** Scriptdan shu nom bilan topiladi: game.find("player"). */
  name: string;
  kind: ShapeKind;
  body: BodyType;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  /** Assets'dagi rasm. */
  sprite: string;
  /** Rasm ichida yonma-yon turgan animatsiya kadrlari soni. */
  frames: number;
  text: string;
  hidden?: boolean;
  opacity?: number;
  flipX?: boolean;
};

export type Game2D = {
  width: number;
  height: number;
  viewWidth: number;
  viewHeight: number;
  gravity: number;
  background: string;
  objects: GameObject[];
};

export const KINDS: { kind: ShapeKind; label: string }[] = [
  { kind: "rect", label: "Square" },
  { kind: "circle", label: "Circle" },
  { kind: "sprite", label: "Sprite" },
  { kind: "text", label: "Text" },
];

export function createObject(kind: ShapeKind, name: string, x: number, y: number): GameObject {
  return {
    id: crypto.randomUUID(),
    name,
    kind,
    body: "none",
    x,
    y,
    w: kind === "text" ? 200 : 40,
    h: 40,
    color: kind === "text" ? "#ffffff" : "#3b82f6",
    sprite: "",
    frames: 1,
    text: kind === "text" ? "New Text" : "",
  };
}

export function createGame(objects: GameObject[] = []): Game2D {
  return {
    width: 1600,
    height: 540,
    viewWidth: 960,
    viewHeight: 540,
    gravity: 1600,
    background: "#0f172a",
    objects,
  };
}

/** Namuna sahna. Hamma mantiq PLATFORMER_SCRIPT ichida. */
export function createPlatformer(): Game2D {
  const make = (
    kind: ShapeKind,
    name: string,
    x: number,
    y: number,
    patch: Partial<GameObject> = {},
  ) => ({ ...createObject(kind, name, x, y), ...patch });

  const wall = (x: number, y: number, w: number, h = 30) =>
    make("rect", "yer", x, y, { w, h, color: "#64748b", body: "solid" });

  const coin = (x: number, y: number) =>
    make("circle", "tanga", x, y, { w: 24, h: 24, color: "#facc15" });

  return createGame([
    wall(0, 500, 620, 40),
    wall(720, 500, 880, 40),
    wall(260, 390, 160),
    wall(480, 300, 160),
    wall(900, 380, 180),
    make("rect", "player", 60, 420, { h: 50, body: "dynamic" }),
    coin(328, 350),
    coin(548, 260),
    coin(978, 340),
    make("rect", "marra", 1500, 430, { h: 70, color: "#22c55e" }),
    make("text", "hisob", 16, 16, { text: "" }),
  ]);
}

export const PLATFORMER_SCRIPT = `// Tugmalar: strelkalar yoki A/D, sakrash: Space. O'zingizcha o'zgartiring!
const TEZLIK = 260;
const SAKRASH = 620;

let player, hisob, ball, tugadi;

// Har boshlanishda va game.restart() da ishlaydi
game.start(() => {
  player = game.find("player");
  hisob = game.find("hisob");
  ball = 0;
  tugadi = false;
  hisob.text = "Tanga: 0";
  game.camera.follow(player);
});

// Har kadrda
game.update(() => {
  if (tugadi) {
    player.vx = 0;
    if (game.pressed("KeyR")) game.restart();
    return;
  }

  player.vx = 0;
  if (game.key("ArrowLeft") || game.key("KeyA")) player.vx = -TEZLIK;
  if (game.key("ArrowRight") || game.key("KeyD")) player.vx = TEZLIK;
  if (game.pressed("Space") && player.grounded) player.vy = -SAKRASH;

  // Chuqurga tushib ketsa
  if (player.y > game.height) game.restart();
});

game.onCollide("player", "tanga", (p, tanga) => {
  tanga.destroy();
  ball++;
  hisob.text = "Tanga: " + ball;
});

game.onCollide("player", "marra", () => {
  tugadi = true;
  hisob.text = "Yutdingiz! R - qaytadan";
});
`;
