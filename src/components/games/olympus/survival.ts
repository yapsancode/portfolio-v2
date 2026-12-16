import { LEVELS } from "../../../lib/games/olympus/levels";
import type { DailyRule } from "../../../lib/games/olympus/arcade";
import type { SeasonId } from "../../../lib/games/olympus/seasons";
import type { World } from "./olympus";

/** Small seeded random generator, so simulations can be repeated. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Modifier = DailyRule["id"];
export type SurvivalOptions = { seed: number; modifier?: Modifier; season?: SeasonId };

/** Shared sky, statue and impact colours, from glint to shadow. */
export const seasonColors: Record<SeasonId, string[]> = {
  eclipse: ["#fff7bb", "#ffdb58", "#ffaf15", "#a2540b"],
  frost: ["#f4ffff", "#a8efff", "#47bfe8", "#274e93"],
  nova: ["#fff6ca", "#ffbd68", "#ff654c", "#9d2146"],
  prism: ["#e8faff", "#81edff", "#ed7cff", "#6932c9"],
};

export const catalogue = {
  rapid: { name: "Rapid fire", description: "Fire 0.02 seconds sooner every volley.", max: 5 },
  wing: { name: "Wing shot", description: "Add a side shot to every volley.", max: 2 },
  guide: { name: "Eye lock", description: "Shots curve toward the awake statue.", max: 1 },
  range: { name: "Long haul", description: "Shots fly 25% farther than at launch.", max: 1 },
  chain: { name: "Combo buffer", description: "Keep your hit streak for 1 second longer.", max: 2 },
  gold: { name: "Gold rush", description: "More gold rocks worth 20 extra marble.", max: 2 },
  repair: { name: "Extra life", description: "Gain one life now. Carry up to five." },
  shield: { name: "Firewall", description: "Block one hit without losing your streak." },
  bounty: { name: "Double dare", description: "Beat the next statue for 80 extra marble." },
  charge: { name: "Overdrive", description: "Deal +1 damage to the next statue." },
  cache: { name: "Marble cache", description: "Collect 30 marble immediately." },
};

export type PerkId = keyof typeof catalogue;
export type Perk = { id: PerkId; name: string; description: string };
const ids = Object.keys(catalogue) as PerkId[];

export type Survival = {
  modifier?: Modifier;
  defeated: number;
  destroyed: number;
  marble: number;
  shields: number;
  combo: number;
  bestCombo: number;
  multiplier: number;
  comboUntil: number;
  season: SeasonId;
  eclipse: boolean;
  eclipses: number;
  lastEclipse: number;
  /** Held steady through a fight. Recalculated between statues. */
  pressure: number;
  /** Once all powers have been seen, a familiar attack can borrow another finale. */
  finalePower?: number;
  perks: Record<PerkId, number>;
  lastPick?: PerkId;
  draft: Perk[] | null;
  remaining: number[];
  encounters: () => number;
  cards: () => number;
  effects: () => number;
  popups: { x: number; y: number; text: string; start: number; combo: boolean }[];
};

/** Keep particles, powers and drafts independent of both input timing and frame presentation. */
export function createSurvival({ seed, modifier, season = "eclipse" }: SurvivalOptions): Survival {
  const perks = Object.fromEntries(ids.map(id => [id, 0])) as Record<PerkId, number>;
  if (modifier === "blitz") perks.rapid = catalogue.rapid.max;
  if (modifier === "chaos") perks.wing = catalogue.wing.max;
  const first = modifier === "storm" ? 4 : 1;
  return {
    modifier, defeated: 0, destroyed: 0, marble: 0, shields: modifier === "shield" ? 2 : 0,
    combo: 0, bestCombo: 0, multiplier: 1, comboUntil: 0,
    season, eclipse: false, eclipses: 0, lastEclipse: 0, pressure: 0, perks, draft: null,
    remaining: LEVELS.map(l => l.id).filter(id => id !== first),
    encounters: seededRandom(seed ^ 0xef39c871),
    cards: seededRandom(seed ^ 0x28df6109),
    effects: seededRandom(seed ^ 0x623da482),
    popups: [],
  };
}

/** Shuffle bag. Every power appears once per cycle, with no repeats at a boundary. */
export function nextPower(run: Survival, previous: number, elapsed: number) {
  const fresh = run.remaining.length === 0;
  if (fresh) run.remaining = LEVELS.map(l => l.id);
  const possible = fresh ? run.remaining.filter(id => id !== previous) : run.remaining;
  const power = possible[Math.floor(run.encounters() * possible.length)];
  run.remaining.splice(run.remaining.indexOf(power), 1);
  const since = run.defeated - run.lastEclipse;
  run.eclipse = !run.eclipse && (since >= 5 || run.encounters() < 0.2);
  if (run.eclipse) run.lastEclipse = run.defeated;
  // Keep the original guardian's three connected stages intact.
  if (run.defeated >= LEVELS.length && power !== 1) {
    const last = run.finalePower ?? previous;
    const finishes = LEVELS.filter(l => l.id !== 1 && l.id !== last && l.id !== power);
    run.finalePower = finishes[Math.floor(run.encounters() * finishes.length)].id;
  } else {
    run.finalePower = undefined;
  }
  // Long flights speed up, then plateau. Never shorten a warning or an escape gap.
  run.pressure = Math.min(1, run.defeated / 10 + elapsed / 1800);
  return power;
}

// The first offer never raises the launch fire rate or projectile count.
const starters: PerkId[] = ["guide", "range", "charge", "shield", "chain", "gold"];

export function offerPerks(run: Survival, lives: number, starter = false) {
  const repairs = run.modifier !== "glass" && run.modifier !== "fragile";
  const pool = (starter ? starters : ids).filter(id => {
    if (id === "repair") return repairs && lives < 5;
    if (id === "shield") return repairs && run.shields < 2;
    const card = catalogue[id];
    return !("max" in card) || run.perks[id] < card.max;
  });
  // Help new pilots aim. Later, guarantee an escape on the last life if repairs are allowed.
  const guaranteed = starter ? "guide" : repairs && lives === 1 ? "repair" : undefined;
  const choices: Perk[] = [];
  while (choices.length < 3) {
    const pick = guaranteed && !choices.length
      ? pool.indexOf(guaranteed) : Math.floor(run.cards() * pool.length);
    const [id] = pool.splice(pick, 1);
    const { name, description } = catalogue[id];
    choices.push({
      id, name, description: run.modifier === "rush"
        ? description.replace(/(\d+) (extra )?marble/, (_, n, extra) => `${n * 2} ${extra ?? ""}marble`)
        : description,
    });
  }
  run.draft = choices;
  return choices;
}

export function breakCombo(run: Survival) {
  run.combo = 0;
  run.multiplier = 1;
}

export function addMarble(run: Survival, amount: number) {
  const earned = run.modifier === "rush" ? amount * 2 : amount;
  run.marble += earned;
  return earned;
}

export function popup(world: World, x: number, y: number, text: string, combo = false) {
  const list = world.survival?.popups;
  if (!list) return;
  // A fast volley can cross both combo thresholds before the first label fades.
  if (combo) {
    const prior = list.findIndex(p => p.combo);
    if (prior !== -1) list.splice(prior, 1);
  }
  if (list.length >= 4) list.shift();
  list.push({ x, y, text, start: world.time, combo });
}

/** Hits build a score chain. Currency stays independent of score and damage buffs. */
export function scoreHit(world: World, points: number, marble: number, destroyed = false) {
  const run = world.survival;
  if (!run) {
    world.score += points;
    return;
  }
  if (destroyed) run.destroyed++;
  addMarble(run, marble);
  run.combo++;
  run.comboUntil = world.time + 2.5 + run.perks.chain;
  run.bestCombo = Math.max(run.bestCombo, run.combo);
  const multiplier = run.combo >= 12 ? 3 : run.combo >= 5 ? 2 : 1;
  if (multiplier > run.multiplier) {
    popup(world, world.ship.x, world.ship.y - 35, `×${multiplier} COMBO`, true);
  }
  run.multiplier = multiplier;
  world.score += points * multiplier;
}
