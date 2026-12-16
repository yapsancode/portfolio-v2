/** Quarterly rare encounters. The rotation repeats so no palette is lost forever. */
export const SEASONS = [
  { id: "frost", name: "Frost", months: "Jan–Mar", hint: "New fragments freeze briefly before they fly." },
  { id: "nova", name: "Nova", months: "Apr–Jun", hint: "Large rocks split into three pieces." },
  { id: "prism", name: "Prism", months: "Jul–Sep", hint: "Rocks bounce off the screen edges." },
  { id: "eclipse", name: "Eclipse", months: "Oct–Dec", hint: "The golden statue wakes twice as fast." },
] as const;

export type SeasonId = typeof SEASONS[number]["id"];

export function seasonAt(now = Date.now()) {
  const date = new Date(now);
  const quarter = Math.floor(date.getUTCMonth() / 3);
  return { ...SEASONS[quarter], key: date.getUTCFullYear() + "-Q" + (quarter + 1) };
}
