import { useState } from "react";
import { SceneManager } from "./SceneManager";
import { GameObject } from "./type";

const sceneManager = new SceneManager();

export function useScene() {
  const [objects, setObjects] = useState<GameObject[]>([]);

  function addObject(name: string): GameObject {
    const object = sceneManager.addObject(name);
    setObjects([...sceneManager.getScene().objects]);
    return object;
  }

  function removeObject(id: string) {
    sceneManager.removeObject(id);
    setObjects([...sceneManager.getScene().objects]);
  }

  function renameObject(id: string, name: string) {
    sceneManager.renameObject(id, name);
    setObjects([...sceneManager.getScene().objects]);
  }

  return {
    objects,
    addObject,
    removeObject,
    renameObject,
  };
}
