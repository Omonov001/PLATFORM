export type ProjectFile = {
  id: string;
  name: string;
  path: string;
  language: string;
  size: number;
  isFolder: boolean;
};

export type OpenProjectFile = ProjectFile & {
  content: string;
  isDirty: boolean;
};

export type ProjectInfo = {
  name: string;
  root: string;
};
