import type { GameStatus, MoveResult } from "./generated/engine";

const preference = "portfolio.2048.muted.v1";
type Cue = "slide" | "merge" | "high" | "won" | "gameOver";
const notes: Record<Cue, number[]> = {
  slide: [330], merge: [294, 392], high: [392, 523], won: [392, 494, 587], gameOver: [262, 196],
};

export class PuzzleSound {
  muted = false;
  private context?: AudioContext;
  private envelope?: GainNode;
  private pending?: Cue;

  constructor() {
    try { this.muted = localStorage.getItem(preference) === "1"; } catch { /* Session preference only. */ }
  }

  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem(preference, this.muted ? "1" : "0"); } catch { /* Storage can be disabled. */ }
    if (this.muted) this.close();
    else this.unlock();
    return this.muted;
  }

  // Called from the input gesture, including pointerup for touch browsers.
  unlock() {
    if (this.muted) return;
    try {
      const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Audio) return;
      const ctx = this.context ??= new Audio({ latencyHint: "interactive" });
      if (ctx.state !== "running") void ctx.resume().then(() => {
        if (this.context === ctx) this.flush();
      }).catch(() => {});
      else this.flush();
    } catch { /* Audio is optional on restricted browsers. */ }
  }

  play(turn: Pick<MoveResult, "merges">, status: GameStatus) {
    if (this.muted) return;
    const cue = status !== "playing" ? status : turn.merges.some(m => m.value >= 128) ? "high"
      : turn.merges.length ? "merge" : "slide";
    this.pending = cue;
    this.flush();
  }

  private flush() {
    const ctx = this.context;
    if (!this.pending || !ctx || ctx.state !== "running" || this.muted) return;
    const cue = this.pending;
    this.pending = undefined;
    if (document.hidden) return;
    const now = ctx.currentTime;
    // Fade the preceding cue on interruption so rapid swipes cannot build up volume.
    this.envelope?.gain.setTargetAtTime(0, now, 0.006);
    const bus = this.envelope = ctx.createGain();
    bus.connect(ctx.destination);
    const sequence = notes[cue];
    sequence.forEach((hz, i) => {
      const ending = cue === "won" || cue === "gameOver";
      const start = now + i * (ending ? 0.034 : 0.020);
      const end = start + (cue === "slide" ? 0.034 : ending ? 0.072 : 0.055);
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, start);
      if (cue === "slide") osc.frequency.exponentialRampToValueAtTime(215, end);
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.linearRampToValueAtTime(cue === "slide" ? 0.075 : 0.095, start + 0.002);
      amp.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(amp).connect(bus);
      osc.onended = () => {
        osc.disconnect();
        amp.disconnect();
        if (i === sequence.length - 1) {
          bus.disconnect();
          if (this.envelope === bus) this.envelope = undefined;
        }
      };
      osc.start(start);
      osc.stop(end);
    });
  }

  close() {
    this.pending = undefined;
    this.envelope?.disconnect();
    this.envelope = undefined;
    if (this.context) void this.context.close().catch(() => {});
    this.context = undefined;
  }
}
