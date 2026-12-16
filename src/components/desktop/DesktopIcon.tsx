"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DesktopIconId } from "@/config/site";
import { keepInside, type Point } from "./iconLayout";
import PixelIcon, { type PixelIconName } from "./PixelIcon";

type IconPointer = React.PointerEvent<HTMLButtonElement>;

function positionOf(button: HTMLButtonElement) {
  const area = button.parentElement!.getBoundingClientRect();
  const icon = button.getBoundingClientRect();
  return { x: icon.left - area.left, y: icon.top - area.top };
}

export type DesktopIconProps = {
  id: DesktopIconId;
  label: string;
  icon: PixelIconName;
  /** Touch / small-screen fallback: a single tap opens instead of double-click. */
  isMobile: boolean;
  /** Shot down in Olympus: invisible (but keeps its place) until the game ends. */
  hidden?: boolean;
  onMove: (id: DesktopIconId, point: Point) => void;
  onOpen: () => void;
};

export default function DesktopIcon({
  id,
  label,
  icon,
  isMobile,
  hidden = false,
  onMove,
  onOpen,
}: DesktopIconProps) {
  const lastClick = useRef(0);
  const drag = useRef<{ pointer: number; start: Point; origin: Point } | null>(null);
  const moved = useRef(false);
  const [selected, setSelected] = useState(false);

  function beginDrag(e: IconPointer) {
    if (!e.isPrimary || e.button !== 0) return;
    const button = e.currentTarget;
    moved.current = false;
    drag.current = {
      pointer: e.pointerId,
      start: { x: e.clientX, y: e.clientY },
      origin: positionOf(button),
    };
    button.setPointerCapture(e.pointerId);
  }

  function trackDrag(e: IconPointer) {
    const current = drag.current;
    if (!current || current.pointer !== e.pointerId) return;
    const dx = e.clientX - current.start.x;
    const dy = e.clientY - current.start.y;
    if (!moved.current && Math.hypot(dx, dy) < 6) return;
    moved.current = true;
    lastClick.current = 0;
    const button = e.currentTarget;
    const area = button.parentElement!;
    const { x, y } = keepInside(
      { x: current.origin.x + dx, y: current.origin.y + dy },
      { width: button.offsetWidth, height: button.offsetHeight },
      { width: area.clientWidth, height: area.clientHeight }
    );
    button.dataset.dragging = "";
    button.style.transform = `translate(${x - current.origin.x}px, ${y - current.origin.y}px)`;
  }

  function endDrag(e: IconPointer) {
    if (drag.current?.pointer !== e.pointerId) return;
    drag.current = null;
    const button = e.currentTarget;
    if (moved.current && e.type === "pointerup") onMove(id, positionOf(button));
    button.style.transform = "";
    delete button.dataset.dragging;
  }

  // Deselect shortly after selecting, like letting go of an old desktop.
  useEffect(() => {
    if (!selected) return;
    const timer = setTimeout(() => setSelected(false), 1200);
    return () => clearTimeout(timer);
  }, [selected]);

  const handleClick = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    // Pointer capture also delivers a click after dropping the icon.
    if (moved.current && event.detail !== 0) return;
    if (isMobile) {
      onOpen();
      return;
    }
    const now = Date.now();
    if (now - lastClick.current < 350) {
      lastClick.current = 0;
      setSelected(false);
      onOpen();
    } else {
      lastClick.current = now;
      setSelected(true);
    }
  }, [isMobile, onOpen]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.shiftKey && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const point = positionOf(e.currentTarget);
        if (e.key === "ArrowLeft") point.x -= 16;
        if (e.key === "ArrowRight") point.x += 16;
        if (e.key === "ArrowUp") point.y -= 16;
        if (e.key === "ArrowDown") point.y += 16;
        onMove(id, point);
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onOpen();
      }
    },
    [id, onMove, onOpen]
  );

  return (
    <button
      type="button"
      className={`desktop-icon${selected ? " selected" : ""}`}
      data-icon-id={id}
      aria-describedby="desktop-move-help"
      style={hidden ? { visibility: "hidden" } : undefined}
      onPointerDown={beginDrag}
      onPointerMove={trackDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <PixelIcon name={icon} className="icon-img" />
      <span className="icon-label">{label}</span>
    </button>
  );
}
