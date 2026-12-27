import { useEffect, useState } from "react";

import { isImage, listAssetNames } from "../../engine/assets/assetUrls";
import { ASSETS_CHANGED } from "../../engine/scripts/scriptFiles";

type Props = {
  value: string;
  onChange: (src: string) => void;
};

export default function AssetImageSelect({ value, onChange }: Props) {
  const [images, setImages] = useState<string[]>([]);

  useEffect(() => {
    const refresh = () => {
      listAssetNames()
        .then((names) => setImages(names.filter(isImage)))
        .catch(console.error);
    };

    refresh();
    window.addEventListener(ASSETS_CHANGED, refresh);
    return () => window.removeEventListener(ASSETS_CHANGED, refresh);
  }, []);

  return (
    <select
      value={value.startsWith("Assets/") ? value : ""}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Assets'dan rasm tanlash...</option>
      {images.map((name) => (
        <option key={name} value={`Assets/${name}`}>
          {name}
        </option>
      ))}
    </select>
  );
}
