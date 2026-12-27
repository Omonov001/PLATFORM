import { invoke } from "@tauri-apps/api/core";

import type { UIElement, UIElementType } from "../ui/types";
import { ASSETS_CHANGED, listScripts } from "../scripts/scriptFiles";

type Item = {
  type: UIElementType;
  name: string;
  text: string;
  styles?: Record<string, string>;
};

export type Template = {
  id: string;
  label: string;
  script: string;
  items: Item[];
};

const page = { color: "#0f172a" };
const title = { ...page, fontSize: "28px", fontWeight: "700", margin: "16px" };
const input = { ...page, margin: "8px 16px", padding: "10px", borderWidth: "1px", borderStyle: "solid", borderRadius: "8px" };
const button = { color: "#ffffff", backgroundColor: "#2563eb", margin: "8px 16px", padding: "10px 20px", borderRadius: "8px", display: "inline-block" };

export const TEMPLATES: Template[] = [
  {
    id: "calculator",
    label: "Kalkulyator",
    items: [
      { type: "h2", name: "Sarlavha", text: "Kalkulyator", styles: title },
      { type: "input", name: "A", text: "Birinchi son", styles: input },
      { type: "input", name: "B", text: "Ikkinchi son", styles: input },
      { type: "button", name: "Qoshish", text: "+", styles: button },
      { type: "button", name: "Ayirish", text: "−", styles: button },
      { type: "button", name: "Kopaytirish", text: "×", styles: button },
      { type: "button", name: "Bolish", text: "÷", styles: button },
      { type: "p", name: "Natija", text: "Natija: ", styles: title },
    ],
    script: `const amallar = {
  Qoshish: (a, b) => a + b,
  Ayirish: (a, b) => a - b,
  Kopaytirish: (a, b) => a * b,
  Bolish: (a, b) => (b === 0 ? "0 ga bo'lib bo'lmaydi" : a / b),
};

// Faqat shu sahna ichidan qidiramiz
const top = (nom) => element.querySelector('[data-platform-name="' + nom + '"]');

for (const [nom, amal] of Object.entries(amallar)) {
  top(nom).addEventListener("click", () => {
    const a = Number(top("A").value);
    const b = Number(top("B").value);
    top("Natija").textContent = "Natija: " + amal(a, b);
  });
}
`,
  },
  {
    id: "quiz",
    label: "Quiz",
    items: [
      { type: "h2", name: "Savol", text: "Savol", styles: title },
      { type: "button", name: "Javob1", text: "1", styles: button },
      { type: "button", name: "Javob2", text: "2", styles: button },
      { type: "button", name: "Javob3", text: "3", styles: button },
      { type: "p", name: "Hisob", text: "", styles: title },
    ],
    script: `// Savollarni shu yerda o'zgartiring. togri: 0, 1 yoki 2
const savollar = [
  { savol: "2 + 2 = ?", javoblar: ["3", "4", "5"], togri: 1 },
  { savol: "O'zbekiston poytaxti?", javoblar: ["Toshkent", "Samarqand", "Buxoro"], togri: 0 },
  { savol: "HTML nima?", javoblar: ["O'yin", "Brauzer", "Belgilash tili"], togri: 2 },
];

const top = (nom) => element.querySelector('[data-platform-name="' + nom + '"]');
const tugmalar = ["Javob1", "Javob2", "Javob3"].map(top);
let n = 0;
let ball = 0;

function korsat() {
  const s = savollar[n];
  top("Savol").textContent = s ? s.savol : "Tugadi!";
  top("Hisob").textContent = "Ball: " + ball + " / " + savollar.length;
  tugmalar.forEach((t, i) => {
    t.hidden = !s;
    t.style.display = s ? "inline-block" : "none";
    if (s) t.textContent = s.javoblar[i];
  });
}

tugmalar.forEach((t, i) => {
  t.addEventListener("click", () => {
    if (i === savollar[n].togri) ball++;
    n++;
    korsat();
  });
});

korsat();
`,
  },
];

/** Script faylini yaratib, yangi sahna elementlarini qaytaradi. */
export async function createFromTemplate(
  template: Template,
): Promise<UIElement[]> {
  const existing = await listScripts();
  let file = `${template.id}.js`;

  for (let i = 2; existing.includes(file); i++) {
    file = `${template.id}-${i}.js`;
  }

  await invoke("create_script", { name: file, content: template.script });
  window.dispatchEvent(new Event(ASSETS_CHANGED));

  const sceneId = crypto.randomUUID();

  const children: UIElement[] = template.items.map((item) => ({
    id: crypto.randomUUID(),
    type: item.type,
    name: item.name,
    text: item.text,
    src: "",
    parentId: sceneId,
    children: [],
    styles: { ...item.styles },
  }));

  return [
    {
      id: sceneId,
      type: "scene",
      name: template.label,
      text: "Scene",
      src: "",
      parentId: null,
      children: children.map((child) => child.id),
      styles: {},
      scripts: [file],
    },
    ...children,
  ];
}
