export type GameObject = {
  id: string;
  name: string;
  active: boolean;
  position: {
    x: number;
    y: number;
    z: number;
  };
  rotation: {
    x: number;
    y: number;
    z: number;
  };
  scale: {
    x: number;
    y: number;
    z: number;
  };
};

export type Scene = {
  id: string;
  name: string;
  objects: GameObject[];
};

export type Project = {
  name: string;
  path: string;
  projectType: "game" | "application";
};
