// Unity uslubidagi o'ng tugma menyusi (ichki menyular bilan).
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import Icon from "./Icon";

export type MenuItem =
  | "-"
  | {
      label: string;
      shortcut?: string;
      disabled?: boolean;
      children?: MenuItem[];
      onClick?: () => void;
    };

type Props = { x: number; y: number; items: MenuItem[]; onClose: () => void };

function List({ items, x, y, flipTo, onClose }: Props & { flipTo?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: x, top: y });
  const [open, setOpen] = useState<{ index: number; rect: DOMRect } | null>(null);

  // Menyu oynadan chiqib ketmasin
  useLayoutEffect(() => {
    const box = ref.current!.getBoundingClientRect();
    const overflows = x + box.width > window.innerWidth - 4;

    setPosition({
      left: overflows ? Math.max(4, (flipTo ?? window.innerWidth - 4) - box.width) : x,
      top: Math.max(4, Math.min(y, window.innerHeight - box.height - 4)),
    });
  }, [x, y, flipTo]);

  const submenu = open && items[open.index];

  return (
    <>
      <div ref={ref} className="pf-menu" role="menu" style={position}>
        {items.map((item, index) =>
          item === "-" ? (
            <div key={index} className="pf-menu-line" />
          ) : (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={open?.index === index ? "open" : ""}
              disabled={item.disabled}
              onMouseEnter={(event) =>
                setOpen(item.children ? { index, rect: event.currentTarget.getBoundingClientRect() } : null)
              }
              onClick={(event) => {
                if (item.children) {
                  setOpen({ index, rect: event.currentTarget.getBoundingClientRect() });
                  return;
                }
                onClose();
                item.onClick?.();
              }}
            >
              <span>{item.label}</span>
              {item.shortcut && <kbd>{item.shortcut}</kbd>}
              {item.children && <Icon name="chevron" size={11} />}
            </button>
          ),
        )}
      </div>

      {open && submenu && submenu !== "-" && submenu.children && (
        <List
          key={open.index}
          items={submenu.children}
          x={open.rect.right + 3}
          y={open.rect.top - 5}
          flipTo={open.rect.left - 3}
          onClose={onClose}
        />
      )}
    </>
  );
}

export default function ContextMenu(props: Props) {
  const { onClose } = props;

  useEffect(() => {
    const outside = (event: Event) => {
      if (!(event.target as HTMLElement).closest?.(".pf-menu")) onClose();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", key);
    window.addEventListener("blur", onClose);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", key);
      window.removeEventListener("blur", onClose);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  return createPortal(<List {...props} />, document.body);
}
