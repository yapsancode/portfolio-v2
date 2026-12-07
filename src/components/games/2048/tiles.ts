import type { MoveResult, Snapshot } from "@/lib/games/2048/generated/engine";

export type Tile = { id: string; at: number; value: number; effect?: "spawn" | "merge" | "consumed" };

// Identities only live in the renderer. Positions, values and merge pairs come from Rust.
export function presentTiles(snapshot: Snapshot, turn?: MoveResult, previous: Tile[] = []): Tile[] {
  const tile = (at: number, effect?: Tile["effect"]): Tile => ({
    id: `${snapshot.moves}-${at}`, at, value: snapshot.board[at], effect,
  });
  if (!turn) return snapshot.board.flatMap((value, at) => value ? [tile(at)] : []);

  const targets = new Map(turn.slides.map(slide => [slide.from, slide.to]));
  const consumed = new Set(turn.merges.flatMap(merge => merge.from));
  const tiles: Tile[] = [];
  for (const item of previous) {
    if (item.effect === "consumed") continue;
    tiles.push({ ...item, at: targets.get(item.at) ?? item.at, effect: consumed.has(item.at) ? "consumed" : undefined });
  }
  for (const merge of turn.merges) tiles.push(tile(merge.to, "merge"));
  if (turn.spawn) tiles.push(tile(turn.spawn.at, "spawn"));
  return tiles;
}
