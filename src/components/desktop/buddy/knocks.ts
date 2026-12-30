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
