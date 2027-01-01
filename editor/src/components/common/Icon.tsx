const PATHS = {
  scene: "M8 1.8 14 5v6l-6 3.2L2 11V5zM2 5l6 3.2L14 5M8 8.2v6",
  game: "M4.5 5h7a3 3 0 0 1 3 3v1a2.5 2.5 0 0 1-4.6 1.4H6.1A2.5 2.5 0 0 1 1.5 9V8a3 3 0 0 1 3-3zM4.5 7v2.4M3.3 8.2h2.4M11 8h.01",
  square: "M3 3h10v10H3z",
  circle: "M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z",
  image: "M2.5 3h11v10h-11zM2.5 11l3-3 2.5 2.5 2-2 3.5 3.5M10.5 5.8h.01",
  text: "M3 4V3h10v1M8 3v10M6 13h4",
  button: "M2 5h12v6H2zM5.5 8h5",
  input: "M2 5h12v6H2zM4.5 6.8v2.4",
  box: "M3 3h10v10H3zM3 6h10",
  link: "M7 9a2.5 2.5 0 0 0 3.5 0l2-2A2.5 2.5 0 0 0 9 3.5l-.7.7M9 7a2.5 2.5 0 0 0-3.5 0l-2 2A2.5 2.5 0 0 0 7 12.5l.7-.7",
  chevron: "M6 4l4 4-4 4",
  plus: "M8 3v10M3 8h10",
  play: "M5 3.5v9l7.5-4.5z",
  stop: "M4.5 4.5h7v7h-7z",
  file: "M4 2h5.5L12 4.5V14H4zM9.5 2v2.5H12",
  audio: "M3 6h2.5L9 3v10L5.5 10H3zM11 6a3 3 0 0 1 0 4",
  script: "M5.5 5 2.5 8l3 3M10.5 5l3 3-3 3",
  refresh: "M13 8a5 5 0 1 1-1.5-3.5M13 2.5v2.8h-2.8",
};

export type IconName = keyof typeof PATHS;

export default function Icon({ name, size = 14 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="pf-icon"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill={name === "play" || name === "stop" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
