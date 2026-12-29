export type SmashParts = {
  /** Fills the screen. The whole game is drawn on it. */
  canvas: HTMLCanvasElement;
  /** The link to /games. Pressing it never counts as a hammer blow. */
  back: HTMLAnchorElement;
  mute: HTMLButtonElement;
  /** Tells screen readers the result. */
  live: HTMLElement;
};

/** Starts the game. Call the returned function to stop it and let go of everything. */
export default function mountSmash(parts: SmashParts): () => void;
