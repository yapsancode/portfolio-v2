import { useEffect, useRef } from "react";
import { placeIcon, type Point } from "./iconLayout";

const STORAGE_KEY = "isyraf98:desktop-icons:v1";

export function useIconLayout() {
  const nav = useRef<HTMLElement>(null);
  const positions = useRef(new Map<string, Point>());

  function arrange(movingId?: string) {
    const area = nav.current;
    if (!area) return;
    const saved = positions.current;
    const icons = Array.from(area.querySelectorAll<HTMLButtonElement>("[data-icon-id]"));
    // Reserve the original flex slots of unmoved icons first. The latest
    // drop is placed last, so it never pushes an existing icon aside.
    const order = [...saved.keys()];
    icons.sort((a, b) => order.indexOf(a.dataset.iconId!) - order.indexOf(b.dataset.iconId!));
    const bounds = { width: area.clientWidth, height: area.clientHeight };
    const occupied = [];
    for (const el of icons) {
      const home = { x: el.offsetLeft, y: el.offsetTop };
      const size = { width: el.offsetWidth, height: el.offsetHeight };
      const desired = saved.get(el.dataset.iconId!) ?? home;
      const pos = placeIcon(desired, size, bounds, occupied);
      // Remember the actual drop, but keep resize adjustments temporary.
      if (el.dataset.iconId === movingId && movingId) saved.set(movingId, pos);
      el.style.translate = `${pos.x - home.x}px ${pos.y - home.y}px`;
      occupied.push({ ...pos, ...size });
    }
  }

  useEffect(() => {
    const area = nav.current!;
    try {
      const entries = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
      for (const [id, pos] of entries) {
        if (typeof id === "string" && Number.isFinite(pos?.x) && Number.isFinite(pos?.y)) {
          positions.current.set(id, pos);
        }
      }
    } catch {
      // The default layout also works without browser storage.
    }
    const observer = new ResizeObserver(() => arrange());
    observer.observe(area);
    for (const icon of area.children) observer.observe(icon);
    return () => observer.disconnect();
  }, []);

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...positions.current]));
    } catch {
      // Keep the current layout in memory when storage is disabled.
    }
  }

  function moveIcon(id: string, point: Point) {
    positions.current.delete(id);
    positions.current.set(id, point);
    arrange(id);
    save();
  }

  function resetIcons() {
    positions.current.clear();
    arrange();
    save();
  }

  return { nav, moveIcon, resetIcons };
}
