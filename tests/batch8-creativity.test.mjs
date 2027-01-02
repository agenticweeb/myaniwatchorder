import test from "node:test";
import assert from "node:assert/strict";
import { mulberry32, hashSeed, seededPick, seededShuffle, roulettePool, dailyCursedArc, rouletteShareText } from "../src/lib/roulette.ts";
import { guessPool, dailyChallenge, judgeGuess, guessEmoji, shareGrid, nextStreak, toPublicChallenge, MAX_GUESSES } from "../src/lib/guess-game.ts";
import { dailyLaneOrder, weekdayLane, WEEKDAY_LANES, shuffleRoast, rerollRoast, shuffleDeprioritizing } from "../src/lib/discover-rotation.ts";

test("mulberry32 + hashSeed deterministic, in range, seed-sensitive", () => {
  const a = mulberry32(42), b = mulberry32(42), c = mulberry32(43);
  const seqA = [a(), a(), a()], seqB = [b(), b(), b()];
  assert.deepEqual(seqA, seqB);
  assert.ok(seqA.every((n) => n >= 0 && n < 1));
  assert.notEqual(c(), seqA[0]);
  assert.equal(hashSeed("2026-12-27"), hashSeed("2026-12-27"));
  assert.notEqual(hashSeed("2026-12-27"), hashSeed("2026-12-28"));
});

test("seededPick/shuffle deterministic; shuffle is a permutation, input untouched", () => {
  const items = [1, 2, 3, 4, 5, 6, 7, 8];
  assert.equal(seededPick(items, "x"), seededPick(items, "x"));
  const s1 = seededShuffle(items, "day1"), s2 = seededShuffle(items, "day1");
  assert.deepEqual(s1, s2);
  assert.deepEqual([...s1].sort(), items);
  assert.deepEqual(items, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.throws(() => seededPick([], "x"));
});

test("roulette pool non-empty, valid arcs, Conan scattered entry present", () => {
  const pool = roulettePool();
  assert.ok(pool.length >= 30, `pool ${pool.length}`);
  for (const arc of pool) {
    assert.ok(arc.eps >= 2 && arc.hours > 0 && arc.franchiseName && arc.arcName);
    assert.ok(Math.abs(arc.hours - Math.floor(((arc.eps * 24) / 60) * 10) / 10) < 0.01);
  }
  const conan = pool.find((a) => a.franchiseName === "Detective Conan");
  assert.ok(conan?.scattered && conan.eps === 584 && conan.verified);
  assert.ok(pool.some((a) => a.arcName.includes("Bount")));
});

test("daily cursed arc deterministic per date, rotates across dates", () => {
  const d1 = dailyCursedArc(new Date("2026-12-27T10:00:00Z"));
  assert.deepEqual(d1, dailyCursedArc(new Date("2026-12-27T23:59:00Z")));
  const picks = new Set();
  for (let i = 0; i < 14; i++) {
    const d = new Date(Date.UTC(2026, 11, 1 + i));
    picks.add(`${dailyCursedArc(d).franchiseName}:${dailyCursedArc(d).arcName}`);
  }
  assert.ok(picks.size >= 5, `only ${picks.size} distinct in 14 days`);
  assert.match(rouletteShareText(d1, "skip", 12.3), /device/);
});

test("guess pool expands past 13: franchise % + arc eps, answers real", () => {
  const pool = guessPool();
  assert.ok(pool.length > 30, `pool ${pool.length}`);
  const pct = pool.filter((c) => c.kind === "franchise-pct");
  assert.equal(pct.length, 8);
  assert.equal(pct.find((c) => c.prompt.startsWith("Detective Conan")).answer, 47.7);
  assert.equal(pct.find((c) => c.prompt.startsWith("One Piece")).answer, 7.1);
  for (const c of pool) {
    assert.ok(c.answer > 0 && c.prompt && c.reveal);
    assert.ok(!c.prompt.includes(String(c.answer)), `prompt leaks answer: ${c.prompt}`);
  }
  const ids = new Set(pool.map((c) => c.id));
  assert.equal(ids.size, pool.length);
});

test("daily challenge deterministic, rotates by date", () => {
  assert.equal(dailyChallenge(new Date("2026-12-27T01:00:00Z")).id,
    dailyChallenge(new Date("2026-12-27T23:00:00Z")).id);
  const ids = new Set();
  for (let i = 0; i < 14; i++) ids.add(dailyChallenge(new Date(Date.UTC(2027, 0, 1 + i))).id);
  assert.ok(ids.size >= 5, `only ${ids.size} distinct challenges in 14 days`);
});

test("judge higher/lower/win with tolerances", () => {
  const pct = { kind: "franchise-pct", answer: 47.7, unit: "%", prompt: "", hint: "", reveal: "", id: "x", verified: true };
  assert.equal(judgeGuess(pct, 47), "win");
  assert.equal(judgeGuess(pct, 48.7), "win");
  assert.equal(judgeGuess(pct, 30), "higher");
  assert.equal(judgeGuess(pct, 55), "lower");
  const arc = { ...pct, kind: "arc-eps", answer: 22, unit: "eps" };
  assert.equal(judgeGuess(arc, 22), "win");
  assert.equal(judgeGuess(arc, 21), "higher");
  const big = { ...arc, answer: 82 };
  assert.equal(judgeGuess(big, 80), "win");
  assert.equal(judgeGuess(big, 70), "higher");
});

test("emoji grid closeness + share text", () => {
  const c = guessPool().find((x) => x.prompt.startsWith("Detective Conan"));
  assert.equal(guessEmoji(c, 47.7), "🟩");
  assert.equal(guessEmoji(c, 40), "🟨");
  assert.equal(guessEmoji(c, 10), "⬛");
  const grid = shareGrid([10, 40, 47.7].map((g) => guessEmoji(c, g)), true, "2026-12-27");
  assert.match(grid, /3\/5/);
  assert.match(grid, /⬛🟨🟩/);
  assert.ok(!grid.includes("47.7") && !grid.includes(c.reveal), "share grid must not leak answer");
  assert.match(shareGrid(["⬛","⬛","⬛","⬛","⬛"], false, "2026-12-27"), new RegExp(`X/${MAX_GUESSES}`));
});

test("streak: extend consecutive wins, reset on gap/loss, no same-day double count", () => {
  const s0 = { streak: 0, best: 0, lastPlayedDay: null, lastWon: false };
  const s1 = nextStreak(s0, "2026-12-26", true);
  assert.deepEqual([s1.streak, s1.best], [1, 1]);
  const s2 = nextStreak(s1, "2026-12-27", true);
  assert.deepEqual([s2.streak, s2.best], [2, 2]);
  assert.deepEqual(nextStreak(s2, "2026-12-27", true), s2);
  const gap = nextStreak(s2, "2026-12-30", true);
  assert.deepEqual([gap.streak, gap.best], [1, 2]);
  const loss = nextStreak(s2, "2026-12-28", false);
  assert.deepEqual([loss.streak, loss.best], [0, 2]);
  const afterLoss = nextStreak(loss, "2026-12-29", true);
  assert.equal(afterLoss.streak, 1);
});

test("discover daily lane order deterministic + rotates; weekday lane sane", () => {
  const lanes = ["Cry", "Hype", "Brain", "Cozy", "Weird"].map((label) => ({ label }));
  const o1 = dailyLaneOrder(lanes, new Date("2026-12-27T00:00:00Z")).map((l) => l.label);
  assert.deepEqual(o1, dailyLaneOrder(lanes, new Date("2026-12-27T20:00:00Z")).map((l) => l.label));
  assert.deepEqual([...o1].sort(), lanes.map((l) => l.label).sort());
  const orders = new Set();
  for (let i = 0; i < 10; i++) orders.add(dailyLaneOrder(lanes, new Date(Date.UTC(2026, 11, 1 + i))).map((l) => l.label).join(","));
  assert.ok(orders.size >= 4, `lane order barely rotates: ${orders.size}/10`);
  assert.equal(WEEKDAY_LANES.length, 7);
  assert.equal(weekdayLane(new Date("2026-12-28T12:00:00Z")).day, "Monday"); // 2026-12-28 is a Monday
  assert.match(weekdayLane(new Date("2026-12-28T12:00:00Z")).label, /cozy/i);
});

test("roasts escalate; shuffle deprioritizes watchlisted", () => {
  assert.notEqual(shuffleRoast(1), shuffleRoast(3));
  assert.equal(shuffleRoast(99), shuffleRoast(50));
  assert.notEqual(rerollRoast(0), rerollRoast(2));
  const items = [
    { slug: "a", anilistId: 1 }, { slug: "b", anilistId: 2 },
    { slug: "c", anilistId: 3 }, { slug: "d", anilistId: 4 },
  ];
  const out = shuffleDeprioritizing(items, new Set(["b", "3"]), "seed");
  assert.deepEqual(out.slice(0, 2).map((i) => i.slug).sort(), ["a", "d"]);
  assert.deepEqual(out.slice(2).map((i) => i.slug).sort(), ["b", "c"]);
});

test("public challenge strips answer and reveal", () => {
  const pub = toPublicChallenge(dailyChallenge(new Date("2026-12-27T12:00:00Z")));
  assert.ok(!("answer" in pub) && !("reveal" in pub));
  assert.ok(pub.prompt && pub.hint);
});
