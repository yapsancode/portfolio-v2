import { progressAt, type Progress } from "./levels";
import { parseResources } from "./resources";
import { SEASONS, type seasonAt, type SeasonId } from "./seasons";

/** This device's cosmetic collection never changes a ranked game's rules. */
export type RunStats = {
  score: number;
  durationMs: number;
  statues: number;
  /** Rare guardians defeated. Older flights only encountered Eclipse. */
  eclipses: number;
  objects: number;
  marble: number;
  bestCombo: number;
  /** The UTC challenge date at launch, even if the flight finishes after midnight. */
  daily?: string;
  /** The guardian at launch, so a long flight never changes its reward. */
  season?: ReturnType<typeof seasonAt>;
};
export const DAILY_BONUS = 50;
export const CLASSIC_RATE = 100;

const counters = {
  best: 0, longestMs: 0, mostStatues: 0, bestCombo: 0,
  games: 0, totalMs: 0, statues: 0, eclipses: 0, objects: 0,
  marble: 0, lifetimeMarble: 0, classicMarble: 0, classicBest: 0,
};
type Day = { best: number; games: number };
const noGuardians: Record<SeasonId, number> = { frost: 0, nova: 0, prism: 0, eclipse: 0 };
type Save = typeof counters & {
  version: 1;
  dailies: Record<string, Day>;
  seasonal: Record<SeasonId, number>;
  purchased: string[];
  equipped: string;
};
export type Profile = Save & {
  daily?: Day & { date: string; bonusClaimed: boolean };
  dailyDays: number;
  notice: string;
};
export type Achievement = {
  id: string;
  name: string;
  description: string;
  metric: keyof typeof counters | "dailyDays";
  target: number;
  secret?: boolean;
};

export const ACHIEVEMENTS: Achievement[] = [
  { id: "crash", name: "Crash Report", description: "Break 10 objects.", metric: "objects", target: 10 },
  { id: "slayer", name: "God Slayer", description: "Defeat your first statue.", metric: "statues", target: 1 },
  { id: "combo", name: "Sticky Keys", description: "Chain 20 hits in a row.", metric: "bestCombo", target: 20 },
  { id: "survivor", name: "Still Responding", description: "Survive three minutes in one flight.", metric: "longestMs", target: 180_000 },
  { id: "daily", name: "Scheduled Task", description: "Score in three different Daily Challenges.", metric: "dailyDays", target: 3 },
  { id: "manager", name: "Task Manager", description: "Defeat five statues in one flight.", metric: "mostStatues", target: 5 },
  { id: "it", name: "IT’s Worst Nightmare", description: "Break 1,000 objects.", metric: "objects", target: 1000 },
  { id: "legend", name: "End Process", description: "Defeat ten statues in one flight.", metric: "mostStatues", target: 10 },
  { id: "grass", name: "Touch Grass", description: "Fly for ten hours in total.", metric: "totalMs", target: 36_000_000 },
  { id: "eclipse", name: "Season’s Greetings", description: "Defeat a seasonal guardian.", metric: "eclipses", target: 1, secret: true },
];

export type Skin = {
  id: string;
  name: string;
  body: string;
  shadow: string;
  fold: string;
  outline: string;
  trail: string;
  core: string;
  cost?: number;
  badge?: string;
  season?: SeasonId;
};

const seasonalColours = {
  frost: { body: "#ebfbff", shadow: "#264cca", fold: "#65cbff", outline: "#102053", trail: "#6bdcff", core: "#fff" },
  nova: { body: "#ff652d", shadow: "#bf1d4b", fold: "#ffff95", outline: "#fff6db", trail: "#ff4c0b", core: "#ffff4c" },
  prism: { body: "#77fbe1", shadow: "#9129d3", fold: "#ffe655", outline: "#2b1a64", trail: "#fb49c1", core: "#ffef68" },
  eclipse: { body: "#26152e", shadow: "#ad4722", fold: "#ffdf59", outline: "#fff1a4", trail: "#ff5c16", core: "#ffefa6" },
};

export const SKINS: Skin[] = [
  { id: "paper", name: "Classic", body: "#fff", shadow: "#bfc6ce", fold: "#eceff2", outline: "#26283c", trail: "#ff9e32", core: "#fff1a0", cost: 0 },
  { id: "gum", name: "Bubblegum", body: "#ff83dc", shadow: "#b42180", fold: "#ffd7f2", outline: "#450446", trail: "#ff1ebd", core: "#ffd6fa", cost: 50 },
  { id: "blue", name: "Blue Screen", body: "#59d9ff", shadow: "#385ae5", fold: "#defaff", outline: "#101145", trail: "#459bff", core: "#c0fbff", cost: 250 },
  { id: "terminal", name: "Terminal", body: "#5bff9d", shadow: "#098d65", fold: "#dbffc1", outline: "#06243b", trail: "#19ec85", core: "#e5ff85", cost: 750 },
  { id: "gold", name: "Solid Gold", body: "#ffdb32", shadow: "#bd7613", fold: "#fff3ab", outline: "#482d09", trail: "#ffaa00", core: "#fffed9", cost: 2500 },
  { id: "sunset", name: "Afterglow", body: "#ff8364", shadow: "#ad2b58", fold: "#ffdc86", outline: "#560d40", trail: "#ff3931", core: "#ffe396", badge: "slayer" },
  { id: "iris", name: "Daybreak", body: "#ce95ff", shadow: "#7627bf", fold: "#e7edff", outline: "#1e124b", trail: "#9468ff", core: "#a0f9ff", badge: "daily" },
  { id: "void", name: "Dark Mode", body: "#151828", shadow: "#646ba7", fold: "#9ebaff", outline: "#f0fffd", trail: "#ff257d", core: "#fffff4", badge: "manager" },
  { id: "voltage", name: "Live Wire", body: "#edff6a", shadow: "#48502d", fold: "#ffffdb", outline: "#171c2c", trail: "#55afff", core: "#e9fcff", badge: "combo" },
  { id: "ice", name: "Ice Pop", body: "#d7feff", shadow: "#319bb1", fold: "#80fde2", outline: "#0a2033", trail: "#00d9ea", core: "#ffffff", badge: "survivor" },
  { id: "glitch", name: "Glitch", body: "#ff3972", shadow: "#1d124d", fold: "#3cf5fa", outline: "#fff", trail: "#992aff", core: "#ff9fe5", badge: "it" },
  ...SEASONS.map(({ id, name }) => ({ id, name, season: id, ...seasonalColours[id] })),
];

export function hasSkin(profile: Profile, skin: Skin) {
  if (skin.season) return profile.seasonal[skin.season] > 0;
  if (skin.badge) return ACHIEVEMENTS.some(a => a.id === skin.badge && profile[a.metric] >= a.target);
  return skin.cost === 0 || profile.purchased.includes(skin.id);
}

export function skinFor(profile: Profile) {
  return SKINS.find(s => s.id === profile.equipped && hasSkin(profile, s)) ?? SKINS[0];
}

export function profileKey(progress: Progress) {
  return "isyraf98:olympus-survival:v1:" + (progress.epoch ?? "guest");
}
// Keep the last readable state in case storage permissions change mid-flight.
// After any unsaved change, the in-memory profile takes priority for this visit.
const visitProfiles = new Map<string, Profile>();
const unavailable = "Storage unavailable. Your records and ship choices last for this visit.";
const natural = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const add = (a: number, b: number) => Math.min(Number.MAX_SAFE_INTEGER, a + b);

function isDay(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
}

function describe(save: Save, notice = ""): Profile {
  // Best > 0 doubles as the reward receipt. An older tab cannot reset a newer day.
  let latest = "", dailyDays = 0;
  for (const [date, day] of Object.entries(save.dailies)) {
    if (date > latest) latest = date;
    if (day.best > 0) dailyDays++;
  }
  const day = save.dailies[latest];
  const daily = day && { ...day, date: latest, bonusClaimed: day.best > 0 };
  return { ...save, dailyDays, daily, notice };
}

function decode(raw: string): Profile {
  const saved: Save = JSON.parse(raw);
  // Before quarterly rotations, every rare guardian in a v1 save was Eclipse.
  if (saved.seasonal === undefined) saved.seasonal = { ...noGuardians, eclipse: saved.eclipses };
  if (saved.version !== 1 || Object.keys(counters).some(k => !natural(saved[k as keyof typeof counters])) ||
    SEASONS.some(({ id }) => !natural(saved.seasonal?.[id])) ||
    SEASONS.reduce((total, { id }) => add(total, saved.seasonal[id]), 0) !== saved.eclipses ||
    saved.marble > saved.lifetimeMarble || saved.longestMs > saved.totalMs || saved.mostStatues > saved.statues ||
    !Array.isArray(saved.purchased) || saved.purchased.some(id => typeof id !== "string") ||
    typeof saved.equipped !== "string" || !saved.dailies || Array.isArray(saved.dailies) || typeof saved.dailies !== "object" ||
    Object.entries(saved.dailies).some(([date, day]) => !isDay(date) || !natural(day.games) || !natural(day.best))) {
    throw new Error("Unreadable Olympus records.");
  }
  return describe(saved);
}

function initial(progress: Progress, notice = ""): Profile {
  let classicMarble = progress.resources.marble;
  let classicBest = 0;
  try {
    const best = Number(localStorage.getItem("isyraf98:olympus-best"));
    if (natural(best)) classicBest = best;
    if (!progress.epoch) {
      const raw = localStorage.getItem("isyraf98:olympus-progress:v1");
      const guest = raw && JSON.parse(raw);
      if (guest?.epoch === null && guest.version === 1 && guest.resources) {
        classicMarble = parseResources(guest.resources).marble;
      }
    }
  } catch { /* A damaged or unavailable classic save is left untouched. */ }
  // The old game awarded about 10,000 per statue. Survival pays about 100.
  const marble = Math.ceil(classicMarble / CLASSIC_RATE);
  return describe({
    version: 1, ...counters, marble, lifetimeMarble: marble, classicMarble, classicBest,
    dailies: {}, purchased: [], equipped: SKINS[0].id, seasonal: { ...noGuardians },
  }, notice);
}

export function loadProfile(progress: Progress = progressAt()): Profile {
  const key = profileKey(progress);
  const active = visitProfiles.get(key);
  if (active?.notice) return active;
  let raw: string | null;
  try { raw = localStorage.getItem(key); }
  catch { return active ? { ...active, notice: unavailable } : initial(progress, unavailable); }
  try {
    const profile = raw === null ? initial(progress) : decode(raw);
    visitProfiles.set(key, profile);
    return profile;
  } catch {
    const notice = "Your saved records could not be read. The original is untouched. Changes last for this visit.";
    return active ? { ...active, notice } : initial(progress, notice);
  }
}

function persist(progress: Progress, profile: Profile): Profile {
  const key = profileKey(progress);
  if (!profile.notice) {
    try {
      const save: Save = {
        version: 1, ...counters, equipped: profile.equipped, purchased: profile.purchased,
        dailies: profile.dailies, seasonal: profile.seasonal,
      };
      for (const k of Object.keys(counters) as (keyof typeof counters)[]) save[k] = profile[k];
      localStorage.setItem(key, JSON.stringify(save));
      visitProfiles.set(key, profile);
      return profile;
    } catch { /* Continue in memory even on a full disk or private tab. */ }
  }
  const current = { ...profile, notice: profile.notice || unavailable };
  visitProfiles.set(key, current);
  return current;
}

/** Always read the latest balance, even if another tab has finished a flight. */
export function recordRun(progress: Progress, run: RunStats) {
  const prev = loadProfile(progress);
  const date = run.daily;
  const season = run.season?.id ?? "eclipse";
  if ((date !== undefined && !isDay(date)) || !Object.hasOwn(noGuardians, season) || run.eclipses > run.statues ||
    ![run.score, run.durationMs, run.statues, run.eclipses, run.objects, run.marble, run.bestCombo].every(natural)) {
    throw new Error("Invalid flight statistics.");
  }
  const day = date ? prev.dailies[date] : undefined;
  const previousBest = date ? day?.best ?? 0 : prev.best;
  const newBest = run.score > previousBest;
  const bonus = date && !day?.best && run.score > 0 ? DAILY_BONUS : 0;
  const earned = add(run.marble, bonus);
  const dailies = date ? { ...prev.dailies, [date]: {
    best: Math.max(previousBest, run.score), games: add(day?.games ?? 0, 1),
  } } : prev.dailies;
  const profile = persist(progress, describe({
    ...prev, dailies, best: date ? prev.best : Math.max(prev.best, run.score),
    longestMs: Math.max(prev.longestMs, run.durationMs), totalMs: add(prev.totalMs, run.durationMs),
    statues: add(prev.statues, run.statues), eclipses: add(prev.eclipses, run.eclipses),
    seasonal: { ...prev.seasonal, [season]: add(prev.seasonal[season], run.eclipses) },
    mostStatues: Math.max(prev.mostStatues, run.statues),
    bestCombo: Math.max(prev.bestCombo, run.bestCombo), objects: add(prev.objects, run.objects),
    games: add(prev.games, 1), marble: add(prev.marble, earned), lifetimeMarble: add(prev.lifetimeMarble, earned),
  }, prev.notice));
  const unlocked = ACHIEVEMENTS.filter(a => prev[a.metric] < a.target && profile[a.metric] >= a.target);
  const newSkins = SKINS.filter(skin => !hasSkin(prev, skin) && hasSkin(profile, skin));
  return { profile, previousBest, newBest, unlocked, newSkins, earned, bonus };
}

export function equipSkin(progress: Progress, id: string): Profile {
  const profile = loadProfile(progress);
  const skin = SKINS.find(s => s.id === id);
  if (!skin) throw new Error("Unknown ship.");
  if (hasSkin(profile, skin)) return persist(progress, { ...profile, equipped: skin.id });
  if (skin.season) throw new Error(`Defeat the ${skin.name} guardian first.`);
  if (skin.cost === undefined) throw new Error("Earn this ship’s achievement first.");
  if (profile.marble < skin.cost) throw new Error("You need more marble to buy this ship.");
  return persist(progress, {
    ...profile, equipped: id, purchased: [...profile.purchased, id], marble: profile.marble - skin.cost,
  });
}
