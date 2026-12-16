const BROWSE_MS = 30_000;
const INTERACTIONS = 3;

/** Count time in a visible tab and distinct activations, in either order. */
export function watchVisitor(onReady: () => void) {
  let remaining = BROWSE_MS;
  let since = performance.now();
  let clicks = 0;
  let timer: number | undefined;

  function check() {
    if (!document.hidden && clicks >= INTERACTIONS && remaining <= 0) {
      stop();
      onReady();
    }
  }

  function visibility() {
    if (document.hidden) {
      window.clearTimeout(timer);
      remaining = Math.max(0, remaining - (performance.now() - since));
    } else {
      since = performance.now();
      timer = window.setTimeout(() => {
        remaining = 0;
        check();
      }, remaining);
    }
  }

  function activate(event: MouseEvent | KeyboardEvent) {
    if (document.hidden || !(event.target instanceof Element)) return;
    if (event.target.closest('.boot-screen, [data-icon-id="games"], [data-window-id="games"], [data-window-id="olympus"]')) return;
    // Desktop icons consume Enter/Space themselves. Other buttons emit a click.
    if (event instanceof KeyboardEvent) {
      if (event.repeat || !["Enter", " "].includes(event.key) || !event.target.closest("[data-icon-id]")) return;
    } else if (event.detail > 1) return;
    clicks++;
    check();
  }

  function stop() {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", visibility);
    document.removeEventListener("click", activate, true);
    document.removeEventListener("keydown", activate, true);
  }

  if (!document.hidden) visibility();
  document.addEventListener("visibilitychange", visibility);
  document.addEventListener("click", activate, true);
  document.addEventListener("keydown", activate, true);
  return stop;
}
