import type { NextRequest } from "next/server";
import { GAME_VERSION, SURVIVAL_VERSION, parseBoard } from "@/lib/games/olympus/leaderboard";
import { failure, player, response, scores, survivalScores } from "@/lib/games/olympus/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const board = parseBoard(request.nextUrl.searchParams.get("board"));
    const id = player(request);
    if (board === "classic") return response({ entries: await scores(id), version: GAME_VERSION });
    const asOf = Date.now();
    const day = board === "daily" ? new Date(asOf).toISOString().slice(0, 10) : undefined;
    return response({ entries: await survivalScores(id, board, day), version: SURVIVAL_VERSION, asOf, day });
  } catch (error) { return failure(error); }
}
