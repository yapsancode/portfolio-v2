import type { NextRequest } from "next/server";
import { LeaderboardError, parseToken } from "@/lib/games/olympus/leaderboard";
import { body, challengeTarget, createShare, createSurvivalShare, failure, limit, player, response } from "@/lib/games/olympus/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const target = await challengeTarget(request.nextUrl.searchParams.get("id") ?? "");
    if (!target) throw new LeaderboardError("This challenge has ended or is no longer available.", 404);
    return response(target);
  } catch (error) { return failure(error); }
}

export async function POST(request: NextRequest) {
  try {
    const data = await body(request);
    const token = parseToken(data.token);
    const id = player(request);
    if (!id) throw new LeaderboardError("Return to the browser where you saved this score to share it.", 401);
    await limit(request, "share", id, 60);
    return response({ share: data.survival === true ? await createSurvivalShare(id, token) : await createShare(id, token) });
  } catch (error) { return failure(error); }
}
