const GREETING_MS = 7_000;
// One second each for the eye, the veins and the flight.
const ENTRANCE_MS = 3_000;

/** Three quick knocks. Don't count stray clicks from earlier in the visit. */
export function statueKnocks() {
  const times: number[] = [];
  return (now: number) => {
    while (times.length && now - times[0] > 1_500) times.shift();
    times.push(now);
    if (times.length < 3) return false;
    times.length = 0;
    return true;
  };
}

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
