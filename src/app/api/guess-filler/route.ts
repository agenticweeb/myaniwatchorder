import { NextRequest } from "next/server";
import { dailyChallenge, guessEmoji, judgeGuess, MAX_GUESSES } from "@/lib/guess-game";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Server-side judge: the daily answer never ships to the client.
 *  Reveal is returned only on a win or the final (5th) attempt. */
export async function POST(request: NextRequest) {
  let body: unknown;
  try { body = await request.json(); } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const { guess, attempt } = (body ?? {}) as { guess?: unknown; attempt?: unknown };
  if (typeof guess !== "number" || !Number.isFinite(guess) || guess < 0 || guess > 10000) {
    return Response.json({ error: "guess must be a number." }, { status: 400 });
  }
  const attemptNum = typeof attempt === "number" && Number.isInteger(attempt) ? attempt : 1;
  if (attemptNum < 1 || attemptNum > MAX_GUESSES) {
    return Response.json({ error: "attempt out of range." }, { status: 400 });
  }
  const challenge = dailyChallenge();
  const feedback = judgeGuess(challenge, guess);
  const done = feedback === "win" || attemptNum >= MAX_GUESSES;
  return Response.json(
    { feedback, emoji: guessEmoji(challenge, guess), done, ...(done ? { reveal: challenge.reveal } : {}) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
