/** Source crop for the collision mask and flying debris, plus the faded wallpaper for the body. */
export type StatueArt = {
  image: CanvasImageSource;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  faded: HTMLCanvasElement | null;
};

export function prepareStatueArt(image: CanvasImageSource, sx: number, sy: number, sw: number, sh: number): StatueArt {
  const faded = document.createElement("canvas");
  faded.width = Math.max(1, Math.round(sw));
  faded.height = Math.max(1, Math.round(sh));
  const ctx = faded.getContext("2d");
  if (!ctx) return { image, sx, sy, sw, sh, faded: null };

  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, faded.width, faded.height);
  // Match .wallpaper-statue's CSS mask before splitting the body into destructible pieces.
  const fade = ctx.createLinearGradient(0, faded.height, 0, faded.height * 0.84);
  fade.addColorStop(0, "transparent");
  fade.addColorStop(1, "black");
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, faded.width, faded.height);
  return { image, sx, sy, sw, sh, faded };
}
