const GREETING_MS = 7_000;
// The jump in Buddy.module.css has a 700ms delay and an 850ms flight.
const ENTRANCE_MS = 700 + 850;

/** Aim for the greeting to be readable seven visible seconds into a visit. */
export function watchVisitor(onReady: () => void) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let remaining = GREETING_MS - (reduced ? 0 : ENTRANCE_MS);
  let since = 0;
  let timer: number | undefined;

  function visibility() {
    if (document.hidden) {
      window.clearTimeout(timer);
      remaining = Math.max(0, remaining - (performance.now() - since));
    } else {
      since = performance.now();
      timer = window.setTimeout(() => {
        stop();
        onReady();
      }, remaining);
    }
  }

  function stop() {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", visibility);
  }

  if (!document.hidden) visibility();
  document.addEventListener("visibilitychange", visibility);
  return stop;
}
