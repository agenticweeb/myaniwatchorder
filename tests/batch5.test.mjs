import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildCatchUpRedditMarkdown,
  catchUpFinishDate,
  computeCatchUp,
  decodeCatchUpParam,
  encodeCatchUpParam,
} from "../src/lib/catch-up.ts";
import {
  ORDER_DEBATES,
  buildDebateRedditMarkdown,
  debateForSlug,
} from "../src/lib/seo/order-debates.ts";

const ENTRIES = [
  { id: "s1", title: "Season 1", episodeCount: 12, durationMinutes: 24, tier: "essential" },
  { id: "filler-movie", title: "Filler Movie", episodeCount: 1, durationMinutes: 90, tier: "skip", isFiller: true },
  { id: "s2", title: "Season 2", episodeCount: 12, durationMinutes: 24, tier: "essential" },
  { id: "ova", title: "Side OVA", episodeCount: 2, durationMinutes: 24, tier: "optional" },
];

// --- Catch-Up Bridge math ---

test("catch-up from beginning, skip filler on", () => {
  const r = computeCatchUp(ENTRIES, { lastWatchedIndex: -1, skipFiller: true });
  assert.equal(r.caughtUp, false);
  assert.equal(r.entriesLeft, 2);
  assert.equal(r.episodesToWatch, 24);
  assert.equal(r.canonEpisodesLeft, 24);
  assert.equal(r.fillerSkipped, 3); // 1 movie + 2 optional OVA eps
  assert.equal(r.totalMinutes, 24 * 24);
  assert.equal(r.totalHours, 9.6);
});

test("catch-up skip toggle off includes filler honestly", () => {
  const r = computeCatchUp(ENTRIES, { lastWatchedIndex: -1, skipFiller: false });
  assert.equal(r.entriesLeft, 4);
  assert.equal(r.episodesToWatch, 27);
  assert.equal(r.fillerSkipped, 0);
  assert.equal(r.fillerIncluded, 3);
  assert.equal(r.totalMinutes, 24 * 24 + 90 + 2 * 24);
});

test("catch-up mid-series drop-off", () => {
  const r = computeCatchUp(ENTRIES, { lastWatchedIndex: 0, skipFiller: true });
  assert.equal(r.entriesLeft, 1);
  assert.equal(r.episodesToWatch, 12);
  assert.equal(r.fillerSkipped, 3);
});

test("catch-up already caught up", () => {
  const r = computeCatchUp(ENTRIES, { lastWatchedIndex: 3, skipFiller: true });
  assert.equal(r.caughtUp, true);
  assert.equal(r.episodesToWatch, 0);
  assert.equal(r.totalHours, 0);
  const md = buildCatchUpRedditMarkdown("Test Series", r, {
    url: "https://aniwatchorder.cc/watch-order/test?cu=3.0.1",
    droppedAt: "Side OVA",
    skipFiller: true,
  });
  assert.match(md, /already caught up/);
});

test("catch-up episode-level drop-off uses innerOrder ranges", () => {
  const longRunner = [
    {
      id: "op",
      title: "Long Runner",
      episodeCount: 100,
      durationMinutes: 24,
      tier: "essential",
      innerOrder: {
        totalEpisodes: 100,
        canonEpisodes: 80,
        fillerEpisodes: 20,
        ranges: [
          { start: 1, end: 50, type: "canon" },
          { start: 51, end: 70, type: "pure_filler" },
          { start: 71, end: 100, type: "canon" },
        ],
      },
    },
  ];
  // Dropped at ep 60: 10 filler eps left (61-70), 30 canon (71-100).
  const r = computeCatchUp(longRunner, {
    lastWatchedIndex: 0,
    lastWatchedEpisode: 60,
    skipFiller: true,
  });
  assert.equal(r.episodesToWatch, 30);
  assert.equal(r.fillerSkipped, 10);
  const r2 = computeCatchUp(longRunner, {
    lastWatchedIndex: 0,
    lastWatchedEpisode: 60,
    skipFiller: false,
  });
  assert.equal(r2.episodesToWatch, 40);
  assert.equal(r2.fillerIncluded, 10);
});

test("catch-up finish date math", () => {
  const from = new Date(2026, 11, 18);
  const f = catchUpFinishDate(24, 3, from);
  assert.equal(f.days, 8);
  assert.equal(f.finish.getDate(), 25);
  assert.equal(catchUpFinishDate(24, 0, from), null);
  assert.equal(catchUpFinishDate(0, 3, from).days, 0);
});

test("catch-up ?cu= param round-trips and validates", () => {
  const encoded = encodeCatchUpParam({
    lastWatchedIndex: 2,
    lastWatchedEpisode: 115,
    skipFiller: true,
  });
  assert.equal(encoded, "2.115.1");
  assert.deepEqual(decodeCatchUpParam(encoded, 10), {
    lastWatchedIndex: 2,
    lastWatchedEpisode: 115,
    skipFiller: true,
  });
  assert.deepEqual(decodeCatchUpParam("-1.0.0", 10), {
    lastWatchedIndex: -1,
    lastWatchedEpisode: undefined,
    skipFiller: false,
  });
  assert.equal(decodeCatchUpParam("99.0.1", 10), null);
  assert.equal(decodeCatchUpParam("garbage", 10), null);
  assert.equal(decodeCatchUpParam("1.999999.1", 10), null);
  assert.equal(decodeCatchUpParam(null, 10), null);
});

test("catch-up reddit markdown is self-contained with one link", () => {
  const r = computeCatchUp(ENTRIES, { lastWatchedIndex: 0, skipFiller: true });
  const md = buildCatchUpRedditMarkdown("Test Series", r, {
    url: "https://aniwatchorder.cc/watch-order/test?cu=0.0.1",
    droppedAt: "Season 1",
    skipFiller: true,
  });
  assert.match(md, /Season 2/);
  assert.match(md, /skipping 3 filler\/optional episodes/);
  assert.equal(md.match(/https:\/\//g).length, 1);
  assert.match(md, /no video streams/);
});

// --- Order Debate Diff data integrity ---

test("debates cover the 4 contested curated franchises", () => {
  assert.deepEqual(
    ORDER_DEBATES.map((d) => d.slug).sort(),
    ["fate-series", "gundam-uc", "monogatari-series", "steins-gate"],
  );
  for (const debate of ORDER_DEBATES) {
    assert.ok(debate.camps.length >= 2, `${debate.slug} needs >=2 camps`);
    assert.ok(debate.divergences.length >= 2, `${debate.slug} divergences`);
    assert.ok(debate.summary.length > 80, `${debate.slug} summary`);
    assert.ok(debate.verdict.length > 40, `${debate.slug} verdict`);
    for (const camp of debate.camps) {
      assert.ok(camp.order.length >= 3, `${debate.slug}/${camp.id} order`);
      assert.ok(camp.preserves && camp.tradeoff && camp.bestFor);
    }
    assert.equal(debateForSlug(debate.slug), debate);
  }
  assert.equal(debateForSlug("one-piece"), undefined);
});

test("debate spoiler notes never appear in plain summary/camp text", () => {
  for (const debate of ORDER_DEBATES) {
    const plain = [
      debate.summary,
      debate.verdict,
      ...debate.camps.flatMap((c) => [c.preserves, c.tradeoff, c.bestFor]),
      ...debate.divergences.map((d) => d.detail),
    ].join(" ");
    for (const divergence of debate.divergences) {
      if (divergence.spoilerNote) {
        assert.ok(
          !plain.includes(divergence.spoilerNote),
          `${debate.slug}: spoilerNote leaked into plain text`,
        );
      }
    }
    assert.ok(!/>!/.test(plain), `${debate.slug}: spoiler syntax in plain text`);
  }
});

test("debate reddit markdown wraps spoiler notes in [Show] >!...!<", () => {
  for (const debate of ORDER_DEBATES) {
    const md = buildDebateRedditMarkdown(
      debate,
      `https://aniwatchorder.cc/watch-order/${debate.slug}`,
    );
    const notes = debate.divergences.filter((d) => d.spoilerNote);
    for (const note of notes) {
      assert.ok(
        md.includes(`[${debate.franchise}] >!${note.spoilerNote}!<`),
        `${debate.slug}: spoiler note not wrapped`,
      );
    }
    // No unwrapped spoiler note: every occurrence sits inside >!...!<
    for (const note of notes) {
      const idx = md.indexOf(note.spoilerNote);
      assert.ok(md.slice(Math.max(0, idx - 30), idx).includes(">!"));
    }
    assert.match(md, /no video streams/);
    assert.equal(md.match(/https:\/\//g).length, 1);
  }
});

test("debate content matches curated accuracy notes", () => {
  const mono = debateForSlug("monogatari-series");
  assert.match(mono.verdict, /Kizumonogatari immediately after Bakemonogatari/);
  const gundam = debateForSlug("gundam-uc");
  assert.match(JSON.stringify(gundam), /A New Translation/);
  assert.match(JSON.stringify(gundam), /never first/);
  const steins = debateForSlug("steins-gate");
  assert.match(steins.verdict, /23β/);
  const fate = debateForSlug("fate-series");
  assert.equal(fate.camps.length, 3);
});
