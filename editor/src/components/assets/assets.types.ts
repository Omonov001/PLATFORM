export type AssetInfo = {
  name: string;
  path: string;
  extension: string;
  assetType: string;
  size: number;
};

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function getAssetIcon(type: string): string {
  switch (type.toLowerCase()) {
    case "image":
      return "▧";

    case "audio":
      return "♫";

    case "video":
      return "▶";

    case "model":
      return "◇";

    case "font":
      return "Aa";

    case "script":
      return "</>";

    case "data":
      return "{ }";

    default:
      return "▤";
  }
}
