"use client";

import { useEffect, useReducer, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { site, desktopIcons, windowDefaults } from "@/config/site";
import type { WindowId } from "@/config/site";
import Window from "@/components/window/Window";
import { windowRegistry } from "@/components/window/windowRegistry";
import BootScreen from "./BootScreen";
import DesktopIcon from "./DesktopIcon";
import { MOBILE_QUERY } from "./mobile";
import { useIconLayout } from "./useIconLayout";
import { MusicProvider } from "./music";
import ShootingStar from "./ShootingStar";
import Taskbar, { TASKBAR_HEIGHT } from "./Taskbar";
import Buddy from "./buddy/Buddy";
import Guardian from "./buddy/Guardian";
import guardianStyles from "./buddy/Guardian.module.css";
import { useBuddy } from "./buddy/useBuddy";

/* ------------------------------------------------------------------ */
/* Window state (single source of truth — see CLAUDE.md)               */
/* ------------------------------------------------------------------ */

type Rect = { x: number; y: number; width: number; height: number };

type WindowState = {
  id: WindowId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  minimized: boolean;
  maximized: boolean;
  /** Bounds to restore after un-maximizing. */
  restore: Rect | null;
};

type State = {
  windows: WindowState[];
  nextZ: number;
  activeId: WindowId | null;
};

type Action =
  | { type: "OPEN"; id: WindowId; rect: Rect }
  | { type: "CLOSE"; id: WindowId }
  | { type: "CLOSE_ALL" }
  | { type: "FOCUS"; id: WindowId }
  | { type: "MINIMIZE"; id: WindowId }
  | { type: "TASK_CLICK"; id: WindowId }
  | { type: "TOGGLE_MAXIMIZE"; id: WindowId }
  | { type: "MOVE"; id: WindowId; x: number; y: number }
  | { type: "RESIZE"; id: WindowId } & Rect;

const initialState: State = { windows: [], nextZ: 10, activeId: null };

function getDesktopRect(id: WindowId): Rect {
  const d = windowDefaults[id];
  const vw = window.innerWidth;
  const vh = window.innerHeight - TASKBAR_HEIGHT;
  const width = Math.min(d.width, vw - 16);
  const height = Math.min(d.height, vh - 16);
  const x = Math.max(8, Math.min(d.x, vw - width - 8));
  const y = Math.max(8, Math.min(d.y, vh - height - 8));
  return { x, y, width, height };
}

function topMost(windows: WindowState[]): WindowState | undefined {
  return windows.reduce<WindowState | undefined>(
    (top, w) => (!w.minimized && (!top || w.zIndex > top.zIndex) ? w : top),
    undefined
  );
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "OPEN": {
      const existing = state.windows.find((w) => w.id === action.id);
      if (existing) {
        // Already open: unminimize + bring to front, never duplicate.
        return {
          ...state,
          nextZ: state.nextZ + 1,
          activeId: action.id,
          windows: state.windows.map((w) =>
            w.id === action.id
              ? { ...w, minimized: false, zIndex: state.nextZ }
              : w
          ),
        };
      }
      const win: WindowState = {
        id: action.id,
        title: windowDefaults[action.id].title,
        ...action.rect,
        zIndex: state.nextZ,
        minimized: false,
        maximized: false,
        restore: null,
      };
      return {
        windows: [...state.windows, win],
        nextZ: state.nextZ + 1,
        activeId: action.id,
      };
    }

    case "CLOSE": {
      const windows = state.windows.filter((w) => w.id !== action.id);
      return {
        ...state,
        windows,
        activeId:
          state.activeId === action.id
            ? (topMost(windows)?.id ?? null)
            : state.activeId,
      };
    }

    case "CLOSE_ALL":
      return { ...state, windows: [], activeId: null };

    case "FOCUS": {
      return {
        ...state,
        nextZ: state.nextZ + 1,
        activeId: action.id,
        windows: state.windows.map((w) =>
          w.id === action.id
            ? { ...w, minimized: false, zIndex: state.nextZ }
            : w
        ),
      };
    }

    case "MINIMIZE": {
      const windows = state.windows.map((w) =>
        w.id === action.id ? { ...w, minimized: true } : w
      );
      return {
        ...state,
        windows,
        activeId:
          state.activeId === action.id
            ? (topMost(windows)?.id ?? null)
            : state.activeId,
      };
    }

    case "TASK_CLICK": {
      const win = state.windows.find((w) => w.id === action.id);
      if (!win) return state;
      if (win.minimized) return reducer(state, { type: "FOCUS", id: action.id });
      if (state.activeId === action.id)
        return reducer(state, { type: "MINIMIZE", id: action.id });
      return reducer(state, { type: "FOCUS", id: action.id });
    }

    case "TOGGLE_MAXIMIZE": {
      return {
        ...state,
        nextZ: state.nextZ + 1,
        activeId: action.id,
        windows: state.windows.map((w) => {
          if (w.id !== action.id) return w;
          if (w.maximized && w.restore) {
            return { ...w, ...w.restore, maximized: false, restore: null, zIndex: state.nextZ };
          }
          return {
            ...w,
            restore: { x: w.x, y: w.y, width: w.width, height: w.height },
            maximized: true,
            zIndex: state.nextZ,
          };
        }),
      };
    }

    case "MOVE":
      return {
        ...state,
        windows: state.windows.map((w) =>
          w.id === action.id ? { ...w, x: action.x, y: action.y } : w
        ),
      };

    case "RESIZE":
      return {
        ...state,
        windows: state.windows.map((w) =>
          w.id === action.id
            ? { ...w, x: action.x, y: action.y, width: action.width, height: action.height }
            : w
        ),
      };

    default:
      return state;
  }
}

/* ------------------------------------------------------------------ */
/* Mobile / touch detection                                            */
/* ------------------------------------------------------------------ */

function useIsMobile(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(MOBILE_QUERY);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false
  );
}

/* ------------------------------------------------------------------ */
/* Desktop                                                             */
/* ------------------------------------------------------------------ */

function DesktopRoot({ launch }: { launch?: WindowId }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const isMobile = useIsMobile();
  const { nav, moveIcon, resetIcons } = useIconLayout();
  // "Shut Down..." in the Start menu: a full-screen goodbye until restart.
  const [shutDown, setShutDown] = useState(false);

  const buddy = useBuddy();
  const fullWindow = state.windows.some((w) => !w.minimized && (isMobile || w.maximized));
  // A phone's window also covers the chat.
  const noRoom = isMobile && fullWindow, chatOnTop = buddy.talking && !noRoom, closeChat = buddy.close;

  // Oyen wants to see everything that is opened. A new object each time, so opening the same thing again counts too.
  const [opened, setOpened] = useState<{ window: WindowId } | null>(null);

  const openWindow = (id: WindowId) => {
    if (isMobile) {
      // Touch fallback: one full-screen window at a time.
      dispatch({ type: "CLOSE_ALL" });
      const d = windowDefaults[id];
      dispatch({ type: "OPEN", id, rect: { x: 0, y: 0, width: d.width, height: d.height } });
      return;
    }
    dispatch({ type: "OPEN", id, rect: getDesktopRect(id) });
    setOpened({ window: id });
  };

  // Give desktop visitors immediate context without covering the mobile desktop.
  useEffect(() => {
    if (launch) {
      dispatch({ type: "OPEN", id: launch, rect: getDesktopRect(launch) });
      return;
    }
    if (window.matchMedia(MOBILE_QUERY).matches) return;
    dispatch({ type: "OPEN", id: "about", rect: getDesktopRect("about") });
  }, [launch]);

  // Escape closes the chat, then the focused window.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (chatOnTop) closeChat();
      else if (state.activeId !== null) dispatch({ type: "CLOSE", id: state.activeId });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [state.activeId, chatOnTop, closeChat]);

  const renderWindow = (win: WindowState) => {
    const Content = windowRegistry[win.id];
    return (
      <Window
        key={win.id}
        id={win.id}
        title={win.title}
        icon={windowDefaults[win.id].icon}
        x={win.x}
        y={win.y}
        width={win.width}
        height={win.height}
        zIndex={win.zIndex}
        active={state.activeId === win.id}
        minimized={win.minimized}
        maximized={win.maximized}
        isMobile={isMobile}
        onFocus={() => dispatch({ type: "FOCUS", id: win.id })}
        onClose={() => dispatch({ type: "CLOSE", id: win.id })}
        onMinimize={() => dispatch({ type: "MINIMIZE", id: win.id })}
        onToggleMaximize={() => dispatch({ type: "TOGGLE_MAXIMIZE", id: win.id })}
        onMove={(x, y) => dispatch({ type: "MOVE", id: win.id, x, y })}
        onResize={(width, height, x, y) =>
          dispatch({ type: "RESIZE", id: win.id, x, y, width, height })
        }
      >
        <Content onOpenWindow={openWindow} onOpenItem={() => setOpened({ window: win.id })} />
      </Window>
    );
  };

  return (
    // overflow-clip, not overflow-hidden: the star layers are larger than the
    // screen, and a "hidden" box can still be scrolled by keyboard focus or
    // scrollIntoView, which would shift the whole desktop with no way back.
    <div className="fixed inset-0 overflow-clip bg-black">
      {!launch && <BootScreen />}

      {shutDown && (
        <button
          type="button"
          autoFocus
          className="shutdown-screen"
          onClick={() => window.location.reload()}
        >
          <span>It&apos;s now safe to turn off your computer.</span>
          <span className="shutdown-hint">Click or press Enter to restart.</span>
        </button>
      )}

      <div className="nebula" aria-hidden="true" />
      <div className="stars" aria-hidden="true" />
      <ShootingStar />

      {/* The guardian stands on the taskbar. */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-0 flex items-end justify-center"
        style={{ bottom: TASKBAR_HEIGHT }}
      >
        <div className="wallpaper-statue relative aspect-[736/800] h-[44vh] sm:h-[58vh]">
          {/* The file is 1:2 with the figure in its lower half; cover +
              bottom crops away the empty top. */}
          <Image
            src={site.wallpaperImage.src}
            alt={site.wallpaperImage.alt}
            fill
            sizes="(max-width: 639px) 85vw, 40vw"
            preload
            className={`object-cover object-bottom ${guardianStyles.marble}`}
          />
          <Guardian onDisturb={buddy.disturb} />
        </div>
      </div>

      <span id="desktop-move-help" hidden>
        Drag or use Shift and the arrow keys to move an icon.
      </span>
      {/* Icon column. On short screens it wraps into a second column, like
          real Windows, instead of running under the taskbar. */}
      <nav
        ref={nav}
        aria-label="Desktop icons"
        className="pointer-events-none absolute flex flex-col flex-wrap content-start items-start gap-1"
        style={{
          left: "max(8px, env(safe-area-inset-left))",
          right: "max(8px, env(safe-area-inset-right))",
          top: "max(8px, env(safe-area-inset-top))",
          bottom: `calc(${TASKBAR_HEIGHT + 8}px + env(safe-area-inset-bottom))`,
        }}
      >
        {desktopIcons.map((icon) => (
          <DesktopIcon
            key={icon.id}
            id={icon.id}
            label={icon.label}
            icon={icon.icon}
            isMobile={isMobile}
            onMove={moveIcon}
            onOpen={() => openWindow(icon.opens)}
          />
        ))}
      </nav>

      {/* Windows layer (drag bounds = desktop area above the taskbar) */}
      {isMobile ? (
        state.windows.map(renderWindow)
      ) : (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-20"
          style={{ bottom: TASKBAR_HEIGHT }}
        >
          {state.windows.map(renderWindow)}
        </div>
      )}

      {/* Buddy and Oyen, his cat */}
      {!shutDown && (
        <Buddy
          talking={buddy.talking}
          phone={isMobile}
          hidden={fullWindow && !chatOnTop}
          opened={opened}
          onTalk={buddy.open}
          onClose={buddy.close}
          calls={buddy.calls}
          step={buddy.step}
          setStep={buddy.setStep}
          disturbed={buddy.disturbed}
          onResume={buddy.resume}
          onWork={() => openWindow("work")}
        />
      )}

      <Taskbar
        windows={state.windows.map((w) => ({
          id: w.id,
          title: w.title,
          icon: windowDefaults[w.id].icon,
          minimized: w.minimized,
          active: state.activeId === w.id,
        }))}
        onTaskClick={(id) => dispatch({ type: "TASK_CLICK", id })}
        onOpenIcon={openWindow}
        note={!noRoom}
        talking={buddy.talking}
        onBuddy={(open) => {
          if (!open) return buddy.close();
          if (isMobile) dispatch({ type: "CLOSE_ALL" });
          buddy.open();
        }}
        onResetIcons={resetIcons}
        onShutDown={() => setShutDown(true)}
      />
    </div>
  );
}

export default function Desktop({ launch }: { launch?: WindowId }) {
  // The music provider holds the one audio element, so the track keeps
  // playing no matter which windows are open.
  return (
    <MusicProvider>
      <DesktopRoot launch={launch} />
    </MusicProvider>
  );
}
