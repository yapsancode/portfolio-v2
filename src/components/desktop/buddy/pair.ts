/**
 * Buddy and Oyen on one desktop. Each has a head of his own: this tells them what they can see of each other.
 * Oyen decides where he goes, except while one of Buddy's scenes holds him.
 *
 * There are no browser APIs in here, so scripts/pair.test.mjs runs the real pair with a fixed clock.
 */
import type { Seat, Shade } from "../oyen/errands";
import { hit, type Box, type Spot } from "../oyen/places";
import { createOyen, type View, type World } from "../oyen/roam";
import { PLACE, createBrain, type Held, type Sight } from "./brain";

export type Desk = {
  width: number;
  /** The top of the taskbar. */
  ground: number;
  /** CSS pixels for each drawn pixel. */
  scale: number;
  /** The middle between Buddy's feet. */
  x: number;
  windows: Box[];
  icons: Box[];
  /** The open chat. Oyen doesn't settle behind it. */
  chat: Box | null;
  calm: boolean;
  phone: boolean;
};
/** Oyen as he is shown. `held` means that a scene moves him. */
export type Shown = Omit<View, "mood"> & { mood: View["mood"] | "held" };

/** The part of Buddy that can be pressed, in drawn pixels from his feet. */
export const BOX: Box = { l: -12, t: -57, r: 22, b: 0 };

export function createPair(start: Desk, random: () => number = Math.random) {
  let desk = start, held: Held | null = null, talking = false;
  const pointer = { x: 0, y: 0, on: false };

  const box = (left = BOX.l): Box => ({ l: desk.x + left * desk.scale, t: desk.ground + BOX.t * desk.scale, r: desk.x + BOX.r * desk.scale, b: desk.ground });
  const world = (): World => ({
    width: desk.width, ground: desk.ground, scale: desk.scale, calm: desk.calm, icons: desk.icons,
    home: { x: desk.x + PLACE.x * desk.scale, y: desk.ground },
    windows: desk.chat ? [...desk.windows, desk.chat] : desk.windows,
    buddyBox: box(BOX.l + 3), // his arm may reach over Oyen
  });
  const cat = createOyen(world(), random);
  /** From the screen to drawn pixels from Buddy's feet, and back. */
  const from = ({ x, y }: Spot): Spot => ({ x: (x - desk.x) / desk.scale, y: (y - desk.ground) / desk.scale });
  const onScreen = ({ x, y }: Spot): Spot => ({ x: desk.x + x * desk.scale, y: desk.ground + y * desk.scale });

  function oyen(): Shown {
    if (!held) return cat.view();
    return { ...held, ...onScreen(held), z: 0, dir: "S", mood: "held", t: 0, hand: null, startled: null, bits: [], say: "", arm: null, lifted: false };
  }
  function sight(): Sight {
    const { name, mood, t, dir, flip, hand, ...at } = oyen(), { atHome, goingHome, restless, errand, side } = cat.state, high = at.y - 22 * desk.scale;
    const head: Box = { l: at.x, r: at.x, t: high, b: high }; // where the hand lies
    return {
      calm: desk.calm, phone: desk.phone,
      covered: desk.windows.some((w) => hit(box(-54), w) || (held && hit(head, w))), // his word needs room to the left
      left: -desk.x / desk.scale, high: desk.ground / desk.scale,
      pointer: { ...from(pointer), on: pointer.on },
      cat: { ...from(at), name, mood, t, dir, flip, hand, atHome, goingHome, restless, errand, side },
    };
  }
  const brain = createBrain(sight(), random);
  let now = brain.view();

  function look(seconds: number) { brain.step(seconds, sight()); now = brain.view(); }
  /** Oyen goes first, so the hand is always where his head is now. */
  function step(seconds: number) {
    if (!held) cat.step(seconds);
    look(seconds);
    if (held && !now.cat) { // a scene has ended, and he goes on from there
      cat.place(onScreen(held), held.rest, held.quiet);
      held = null;
      look(0);
    }
    held = now.cat;
  }
  /** The visitor wants Oyen, so whatever holds him lets go. */
  function free() { if (held) { brain.release(); step(0); } }

  return {
    resize(next: Desk) { desk = next; cat.resize(world()); },
    step,
    /** The chat opens or closes. Oyen comes home for it. */
    talk(on: boolean) { talking = on; if (on) cat.comeHome(); brain.talk(on); },
    answer: brain.answer, hover: brain.hover, uncover: brain.uncover,
    /** The pointer moved over the open desktop. `over` is the button under it. */
    point(x: number, y: number, over: Box | null = null) { Object.assign(pointer, { x, y, on: true }); cat.point(x, y, over); },
    /** It went into a window, or left the page. */
    ignore(x?: number, y?: number) { Object.assign(pointer, { x: x ?? pointer.x, y: y ?? pointer.y, on: false }); cat.ignore(x, y); },
    /** An icon is dragged, or he is in it and it may have moved. */
    carry(seat: Seat) { if (talking) return; if (seat.held) free(); cat.carry(seat); },
    /** The visitor has opened something in this window. Oyen has to see it. */
    opened(shade: Shade) { if (talking) return; free(); cat.opened(shade); },
    /** Where that window is now. */
    shade: cat.shade,
    /** What he is up to out there, and which icon he sits in. */
    get errand() { return cat.state.errand; },
    get rides() { return cat.state.rides; },
    /** Nobody can see the desktop any more, so he is back in his place. */
    forget() { if (cat.state.errand) cat.place(world().home, 0, 0); },
    /** On a phone he comes to wherever the wallpaper is tapped. False if he stays where he is. */
    call(x: number, y: number) {
      free();
      if (desk.calm || cat.touches(x, y)) return false;
      cat.point(x, y, null, true);
      cat.step(0.001); // give him a moment to notice, or he would look like he has arrived already
      return true;
    },
    /** Strokes Oyen if he is there. */
    stroke(x: number, y: number) {
      if (held) {
        const at = onScreen(held), s = desk.scale;
        if (Math.abs(x - at.x) < 12 * s && y > at.y - 29 * s && y < at.y + 2 * s) free();
      }
      if (held || !cat.touches(x, y)) return false;
      cat.pet();
      return true;
    },
    view() {
      const shown = oyen();
      return {
        ...now, oyen: shown,
        /** He sits beside Buddy. */
        beside: Math.abs(shown.x - world().home.x) < 12 * desk.scale && desk.ground - shown.y < 1,
        /** He is still on his way to a tapped spot. */
        hunting: !held && cat.hunting,
      };
    },
  };
}
