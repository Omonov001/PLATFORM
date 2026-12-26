import { GameObject, Scene } from "./type";

export class SceneManager {
  private scene: Scene = {
    id: crypto.randomUUID(),
    name: "Main Scene",
    objects: [],
  };

  getScene(): Scene {
    return this.scene;
  }

  addObject(name: string): GameObject {
    const object: GameObject = {
      id: crypto.randomUUID(),
      name,
      active: true,
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
    };

    this.scene.objects.push(object);

    return object;
  }

  removeObject(id: string): void {
    this.scene.objects = this.scene.objects.filter(
      (object) => object.id !== id,
    );
  }

  renameObject(id: string, name: string): void {
    const object = this.scene.objects.find((item) => item.id === id);

    if (object) object.name = name;
  }
}
