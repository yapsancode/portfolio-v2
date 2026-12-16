import type { NextRequest } from "next/server";
import { LeaderboardError, parseSurvivalResult, parseSurvivalStart, parseToken } from "@/lib/games/olympus/leaderboard";
import { body, failure, finishSurvival, limit, player, response, setPlayer, startSurvival } from "@/lib/games/olympus/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const start = parseSurvivalStart(await body(request));
    const id = player(request);
    if (!id) throw new LeaderboardError("Choose a player name for ranked play or continue as a guest.", 401);
    await limit(request, "start-survival", id, 120);
    const result = response(await startSurvival(id, start), 201);
    setPlayer(result, id);
    return result;
  } catch (error) { return failure(error); }
}

export async function PATCH(request: NextRequest) {
  try {
    const data = await body(request);
    const token = parseToken(data.token);
    const result = parseSurvivalResult(data);
    const id = player(request);
    if (!id) throw new LeaderboardError("Your session is missing. Allow cookies and start a new flight.", 401);
    await limit(request, "finish-survival", id, 240);
    return response({ recorded: true, progress: await finishSurvival(id, token, result) });
  } catch (error) { return failure(error); }
}
