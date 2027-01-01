// Prefab: bir xil nusxalar. Bittasining ichini o'zgartirsangiz, hammasi o'zgaradi.
// Har bir nusxaning nomi va joyi (left/top/position) o'ziniki bo'lib qoladi.
import type { UIElement } from "./types";

const OWN_STYLES = ["left", "top", "position"];

type ElementsMap = Map<string, UIElement>;

const toMap = (elements: UIElement[]): ElementsMap =>
  new Map(elements.map((element) => [element.id, element]));

/** Element va uning barcha ichki elementlari, tartib bilan. */
function subtree(map: ElementsMap, id: string): UIElement[] {
  const element = map.get(id);
  if (!element) return [];
  return [element, ...element.children.flatMap((child) => subtree(map, child))];
}

function instanceRoots(elements: UIElement[]): UIElement[] {
  return elements.filter((element) => element.prefab?.root);
}

/** Nusxalarni solishtirish uchun "imzo": id'lar o'rniga prefab tugun kalitlari. */
function signature(map: ElementsMap, rootId: string): string {
  const nodes = subtree(map, rootId);
  const keys = new Map(nodes.map((n) => [n.id, n.prefab?.node ?? n.id]));

  return JSON.stringify(
    nodes.map((node) => {
      const root = node.id === rootId;
      const styles = Object.entries(node.styles)
        .filter(([key]) => !root || !OWN_STYLES.includes(key))
        .sort(([a], [b]) => a.localeCompare(b));

      return [
        keys.get(node.id),
        node.type,
        root ? "" : node.name,
        node.text,
        node.src,
        node.targetSceneId ?? "",
        styles,
        node.styleRules ?? null,
        node.scripts ?? [],
        (node.actions ?? []).map((a) => [a.type, keys.get(a.target) ?? a.target, a.value]),
        node.children.map((child) => keys.get(child)),
      ];
    }),
  );
}

/** Ko'chirilgan/yangi elementlarning prefab belgilarini tartibga soladi. */
function normalize(elements: UIElement[]): UIElement[] {
  if (!elements.some((element) => element.prefab)) return elements;

  const map = toMap(elements);
  const marks = new Map<string, UIElement["prefab"]>();

  function walk(id: string, owner: string | null, used: Set<string>) {
    const element = map.get(id);
    if (!element) return;

    if (!owner && element.prefab?.root) {
      owner = element.prefab.id;
      used = new Set([element.prefab.node]);
      marks.set(id, element.prefab);
    } else if (owner) {
      // Nusxa ichidagi hamma narsa shu prefab'ga tegishli
      const own = element.prefab?.id === owner ? element.prefab.node : "";
      const node = own && !used.has(own) ? own : crypto.randomUUID();
      used.add(node);
      marks.set(id, { id: owner, node, root: false });
    }

    element.children.forEach((child) => walk(child, owner, used));
  }

  elements
    .filter((element) => element.parentId === null)
    .forEach((element) => walk(element.id, null, new Set()));

  return elements.map((element) => ({ ...element, prefab: marks.get(element.id) }));
}

/** `target` nusxasini `source` nusxasi asosida qayta quradi. */
function rebuild(elements: UIElement[], sourceId: string, targetId: string): UIElement[] {
  const map = toMap(elements);
  const source = subtree(map, sourceId);
  const target = subtree(map, targetId);
  const oldRoot = target[0];

  const byNode = new Map(target.map((n) => [n.prefab!.node, n.id]));
  const ids = new Map(
    source.map((n) => [
      n.id,
      n.id === sourceId ? targetId : (byNode.get(n.prefab!.node) ?? crypto.randomUUID()),
    ]),
  );

  const built = source.map((node): UIElement => {
    const copy: UIElement = {
      ...node,
      id: ids.get(node.id)!,
      parentId: node.id === sourceId ? oldRoot.parentId : ids.get(node.parentId!)!,
      children: node.children.map((child) => ids.get(child)!),
      styles: { ...node.styles },
      actions: node.actions?.map((action) => ({
        ...action,
        target: ids.get(action.target) ?? action.target,
      })),
    };

    if (node.id === sourceId) {
      copy.name = oldRoot.name;
      for (const key of OWN_STYLES) copy.styles[key] = oldRoot.styles[key];
    }

    return copy;
  });

  const removed = new Set(target.map((n) => n.id));
  const at = elements.findIndex((element) => element.id === targetId);
  const rest = elements.filter((element) => !removed.has(element.id));
  const before = elements.slice(0, at).filter((e) => !removed.has(e.id)).length;

  return [...rest.slice(0, before), ...built, ...rest.slice(before)];
}

export function syncPrefabs(previous: UIElement[], next: UIElement[]): UIElement[] {
  let result = normalize(next);
  const previousMap = toMap(previous);
  const groups = new Map<string, string[]>();

  for (const root of instanceRoots(result)) {
    const id = root.prefab!.id;
    groups.set(id, [...(groups.get(id) ?? []), root.id]);
  }

  for (const roots of groups.values()) {
    if (roots.length < 2) continue;

    const map = toMap(result);
    const existed = (id: string) => Boolean(previousMap.get(id)?.prefab?.root);
    const source =
      roots.find(
        (id) => existed(id) && signature(map, id) !== signature(previousMap, id),
      ) ??
      roots.find(existed) ??
      roots[0];
    const wanted = signature(map, source);

    for (const id of roots) {
      if (id !== source && signature(toMap(result), id) !== wanted) {
        result = rebuild(result, source, id);
      }
    }
  }

  return result;
}

export function makePrefab(elements: UIElement[], rootId: string): UIElement[] {
  const ids = new Set(subtree(toMap(elements), rootId).map((n) => n.id));
  const prefabId = crypto.randomUUID();

  return elements.map((element) =>
    ids.has(element.id)
      ? {
          ...element,
          prefab: { id: prefabId, node: crypto.randomUUID(), root: element.id === rootId },
        }
      : element,
  );
}

export function unlinkPrefab(elements: UIElement[], rootId: string): UIElement[] {
  const ids = new Set(subtree(toMap(elements), rootId).map((n) => n.id));

  return elements.map((element) =>
    ids.has(element.id) ? { ...element, prefab: undefined } : element,
  );
}

/** Nusxa olingan element ichidagi amal nishonlarini yangi id'larga o'tkazadi. */
export function remapActions(element: UIElement, ids: Map<string, string>) {
  return element.actions?.map((action) => ({
    ...action,
    target: ids.get(action.target) ?? action.target,
  }));
}
