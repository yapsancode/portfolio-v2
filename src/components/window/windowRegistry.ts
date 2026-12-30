import type { ComponentType } from "react";
import type { WindowId } from "@/config/site";
import AboutWindow from "./AboutWindow";
import WorkWindow from "./WorkWindow";
import ContactWindow from "./ContactWindow";
import CareerWindow from "./CareerWindow";
import ResumeWindow from "./ResumeWindow";
import PhotosWindow from "./PhotosWindow";
import MusicWindow from "./MusicWindow";
import GamesWindow from "./GamesWindow";

export type WindowContentProps = {
  onOpenWindow: (id: WindowId) => void;
  /** Something was opened inside this window. */
  onOpenItem: () => void;
};

/**
 * Maps a window id to the component rendered inside the window frame.
 * Adding a new window = one registry entry + one content component.
 * No changes needed in Desktop.tsx or Window.tsx.
 */
export const windowRegistry: Record<WindowId, ComponentType<WindowContentProps>> = {
  about: AboutWindow,
  work: WorkWindow,
  contact: ContactWindow,
  now: CareerWindow,
  resume: ResumeWindow,
  photos: PhotosWindow,
  music: MusicWindow,
  games: GamesWindow,
};
