import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { buildFillerShameTable, buildTimeCost, fillerShameSlug } from "@/lib/charts/filler-shame";
import { getCharacters, getStudios } from "@/lib/charts/people-charts";
import {
  entriesForView,
  getYearChart,
  parseChartView,
  parseChartYear,
  VIEW_LABELS,
} from "@/lib/charts/year-chart";
import { clampCardInt, clampCardHours } from "@/lib/passport";
import { parsePanicLevel, panicLevelLabel } from "@/lib/panic";
import { truncateWords } from "@/lib/card-text";
import { allTrials, verdictLabel } from "@/lib/court";
import { getFranchiseBySlug } from "@/lib/seo/franchises";
import { debateForSlug } from "@/lib/seo/order-debates";

export const runtime = "nodejs";

/** Satori default font lacks some glyphs (curly quotes, em dashes, CJK):
 *  a title containing one 500s the whole card in prod. Render ASCII-safe. */
function cardText(t: string): string {
  return t
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** 1600x900 chart card. Ink-black, paper-white, amber. No gradients. */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const pin = searchParams.get("size") === "pin";
  const cardW = pin ? 1000 : 1600;
  const cardH = pin ? 1500 : 900;

  const genericView = searchParams.get("view");
  // Batch9 share cards: passport (clamped local numbers), court verdict
  // stamp (validated slug+camp), panic (validated slug+level), guide OG.
  if (genericView === "passport" || genericView === "court" || genericView === "panic" || genericView === "guide") {
    let heading = ""; let sub = ""; let lines: { name: string; metric: string }[] = [];
    let cover: string | null = null;
    if (genericView === "passport") {
      const stamps = clampCardInt(searchParams.get("stamps"), 500);
      const completed = clampCardInt(searchParams.get("completed"), 500);
      const hours = clampCardHours(searchParams.get("hours"));
      const rare = clampCardInt(searchParams.get("rare"), 6);
      heading = "Anime Passport"; sub = "aniwatchorder.cc/passport";
      lines = stamps === 0 && hours === 0
        ? [{ name: "Blank passport", metric: "earn your first stamp" }, { name: "Stamps from your tracked progress", metric: "local data" }, { name: "Rare stamps for marathons", metric: "no fake rank" }]
        : [{ name: "Franchise stamps", metric: String(stamps) }, { name: "Completed", metric: String(completed) }, { name: "Hours traveled", metric: `${hours}h` }, { name: "Rare stamps", metric: `${rare}/6` }];
    } else if (genericView === "court") {
      const slug = searchParams.get("slug") ?? ""; const camp = searchParams.get("camp") ?? "";
      const trial = allTrials().find((t) => t.slug === slug);
      const label = trial ? verdictLabel(trial, camp) : null;
      if (!trial || !label) return Response.json({ error: "Unknown court slug/camp." }, { status: 400 });
      heading = `Order Court: ${trial.franchise}`; sub = "aniwatchorder.cc/court";
      lines = [{ name: "Verdict stamped", metric: "" }, { name: truncateWords(cardText(label), 60), metric: "" }, { name: truncateWords(cardText(trial.question), 60), metric: "" }];
      cover = getFranchiseBySlug(slug)?.coverImage ?? null;
    } else if (genericView === "panic") {
      const slug = searchParams.get("slug");
      const level = parsePanicLevel(searchParams.get("level") ?? "unrated-no-date");
      if (!level) return Response.json({ error: "Unknown panic level." }, { status: 400 });
      const franchise = slug ? getFranchiseBySlug(slug) : undefined;
      if (slug && !franchise) return Response.json({ error: "Unknown panic slug." }, { status: 400 });
      heading = franchise ? `Sequel Panic: ${franchise.name}` : "Sequel Panic Room"; sub = "aniwatchorder.cc/panic";
      lines = [{ name: "Panic level", metric: (panicLevelLabel(level) ?? "unrated - episode total unknown").toUpperCase() }, { name: "Casual / Grind / No Sleep tiers", metric: "catch-up math" }, { name: "TBA stays TBA", metric: "no fake countdown" }];
      cover = franchise?.coverImage ?? null;
    } else {
      const slug = searchParams.get("slug") ?? "";
      const franchise = getFranchiseBySlug(slug);
      if (!franchise) return Response.json({ error: "Unknown guide slug." }, { status: 400 });
      heading = truncateWords(cardText(franchise.h1), 54); sub = `aniwatchorder.cc/watch-order/${slug}`;
      const debate = debateForSlug(slug);
      const entries = clampCardInt(searchParams.get("entries"), 10000);
      const guideHours = clampCardInt(searchParams.get("hours"), 100000);
      lines = [{ name: truncateWords(cardText(franchise.description), 64), metric: "" },
        ...(entries > 0 ? [{ name: "Watch-order route", metric: guideHours > 0 ? `${entries} entries - ${guideHours}h` : `${entries} entries` }] : []),
        ...(debate ? [{ name: `Debate: ${truncateWords(cardText(debate.question), 56)}`, metric: "" }] : []),
        { name: "Spoiler-safe route + filler ranges", metric: "" }];
      cover = franchise.coverImage ?? null;
    }
    return new ImageResponse(
      (<div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#0e0e10", color: "#f4efe6", padding: pin ? "64px 56px" : "56px 72px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div style={{ display: "flex", fontSize: pin ? 50 : 54, fontWeight: 900 }}>{cardText(heading)}</div>
          <div style={{ display: "flex", fontSize: 28, color: "#f5a623", fontWeight: 700 }}>@WatchOrderHQ</div>
        </div>
        <div style={{ display: "flex", marginTop: 44, gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: pin ? 34 : 22 }}>
            {lines.map((line, i) => (
              <div key={i} style={{ display: "flex", alignItems: "baseline", gap: 24, fontSize: 36 }}>
                <div style={{ display: "flex", flex: 1, fontWeight: 700 }}>{cardText(line.name)}</div>
                {line.metric ? <div style={{ display: "flex", color: "#f5a623", fontWeight: 900 }}>{line.metric}</div> : null}
              </div>
            ))}
          </div>
          {!pin && cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" width={252} height={357} style={{ display: "flex", borderRadius: 20, objectFit: "cover" }} />
          ) : null}
        </div>
        <div style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", fontSize: 26, color: "#a8a3b8" }}>
          <div style={{ display: "flex" }}>{sub}</div>
          <div style={{ display: "flex" }}>Watch orders, no filler</div>
        </div>
      </div>),
      { width: cardW, height: cardH, headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" } }
    );
  }
  if (genericView === "characters" || genericView === "studios" || genericView === "time-cost" || genericView === "play") {
    let heading = "Anime Charts";
    let sub = "aniwatchorder.cc/charts";
    let lines: { name: string; metric: string }[] = [];
    if (genericView === "characters") {
      const chart = await getCharacters();
      heading = "Most Loved Characters";
      sub = "aniwatchorder.cc/charts/characters";
      lines = chart.items.slice(0, 10).map((e) => ({ name: e.name, metric: `${e.favourites.toLocaleString()} favs` }));
    } else if (genericView === "studios") {
      const chart = await getStudios();
      heading = "Studio Wars";
      sub = "aniwatchorder.cc/charts/studios";
      lines = chart.items.slice(0, 10).map((e) => ({ name: e.name, metric: `${e.favourites.toLocaleString()} favs` }));
    } else if (genericView === "play") {
      heading = "Guess the Filler %";
      sub = "aniwatchorder.cc/play";
      lines = [
        { name: "Daily game - 5 guesses", metric: "higher / lower" },
        { name: "Filler Roulette", metric: "endure or skip" },
        { name: "Streak on your device", metric: "no fake tally" },
      ];
    } else {
      heading = "What Will It Cost Your Life?";
      sub = "aniwatchorder.cc/charts/time-cost";
      lines = buildTimeCost().filter((r) => !(r.fillerEps === 0 && !r.verified)).slice(0, 10)
        .map((r) => ({ name: r.franchiseName, metric: `${r.shortestHours}h shortest path` }));
    }
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#0e0e10", color: "#f4efe6", padding: pin ? "64px 56px" : "56px 72px", fontFamily: "sans-serif" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ display: "flex", fontSize: pin ? 54 : 56, fontWeight: 900 }}>{heading}</div>
            <div style={{ display: "flex", fontSize: 28, color: "#f5a623", fontWeight: 700 }}>@WatchOrderHQ</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 40, gap: pin ? 30 : 15 }}>
            {lines.length === 0 ? (
              <div style={{ display: "flex", fontSize: 38, color: "#a8a3b8" }}>Collecting the first snapshot - no invented ranking.</div>
            ) : lines.map((line, i) => (
              <div key={`${line.name}-${i}`} style={{ display: "flex", alignItems: "baseline", gap: 24, fontSize: pin ? 36 : 36 }}>
                <div style={{ display: "flex", width: 64, color: "#f5a623", fontWeight: 900 }}>{i + 1}</div>
                <div style={{ display: "flex", flex: 1, fontWeight: 700 }}>{cardText(line.name).slice(0, 52)}</div>
                <div style={{ display: "flex", color: "#a8a3b8", fontSize: 31 }}>{line.metric}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", fontSize: 26, color: "#a8a3b8" }}>
            <div style={{ display: "flex" }}>{sub}</div>
            <div style={{ display: "flex" }}>Watch orders, no filler</div>
          </div>
        </div>
      ),
      { width: cardW, height: cardH, headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" } }
    );
  }
  if (searchParams.get("view") === "filler-shame") {
    const allRows = buildFillerShameTable().ranked;
    const slug = searchParams.get("slug");
    const focus = slug ? allRows.find((r) => fillerShameSlug(r) === slug) : undefined;
    if (slug && !focus) {
      return Response.json({ error: "Unknown filler-shame slug." }, { status: 400 });
    }
    const rows = focus ? [focus, ...allRows.filter((r) => r !== focus)].slice(0, 5) : allRows.slice(0, 10);
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#0e0e10", color: "#f4efe6", padding: pin ? "64px 56px" : "56px 72px", fontFamily: "sans-serif" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ display: "flex", fontSize: pin ? 58 : 54, fontWeight: 900 }}>{focus ? cardText(`${focus.franchiseName}: ${focus.fillerPct}% filler`) : "Filler Hall of Shame"}</div>
            <div style={{ display: "flex", fontSize: 28, color: "#f5a623", fontWeight: 700 }}>@WatchOrderHQ</div>
          </div>
          <div style={{ display: "flex", marginTop: 36, gap: 48 }}>
            <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: pin ? 34 : 13 }}>
              {rows.map((row, i) => (
                <div key={row.rootAnilistId} style={{ display: "flex", alignItems: "baseline", gap: 24, fontSize: pin ? 36 : 35 }}>
                  <div style={{ display: "flex", width: 64, color: "#f87171", fontWeight: 900 }}>{i + 1}</div>
                  <div style={{ display: "flex", flex: 1, fontWeight: 700 }}>{cardText(row.franchiseName)}</div>
                  <div style={{ display: "flex", color: "#f87171", fontSize: 32 }}>{`${row.fillerPct}% filler`}</div>
                </div>
              ))}
            </div>
            {pin ? null : (<div style={{ display: "flex", gap: 18 }}>
              {rows.slice(0, 3).map((row, i) => (
                <div key={`cover-${row.rootAnilistId}`} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
                  {row.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={row.coverImage} alt="" width={168} height={238} style={{ display: "flex", borderRadius: 16, objectFit: "cover" }} />
                  ) : (
                    <div style={{ display: "flex", width: 168, height: 238, borderRadius: 16, background: "#1a191f" }} />
                  )}
                  <div style={{ display: "flex", fontSize: 30, fontWeight: 900, color: "#f87171" }}>{`#${i + 1}`}</div>
                </div>
              ))}
            </div>)}
          </div>
          <div style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", fontSize: 26, color: "#a8a3b8" }}>
            <div style={{ display: "flex" }}>aniwatchorder.cc/charts/filler-hall-of-shame</div>
            <div style={{ display: "flex" }}>Skippable filler only - G-8 kept</div>
          </div>
        </div>
      ),
      { width: cardW, height: cardH, headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" } }
    );
  }
  const year = parseChartYear(searchParams.get("year"));
  const view = parseChartView(searchParams.get("view") ?? "top-rated");
  if (year == null || view == null) {
    return Response.json(
      { error: "Invalid year or view. Use year=YYYY&view=top-rated|most-popular|non-sequel|risers|most-favourited|trending|hidden-gems|filler-shame|characters|studios|time-cost|play|passport|court|panic|guide" },
      { status: 400 }
    );
  }
  const chart = await getYearChart(year);
  const entries = entriesForView(chart, view).slice(0, 10);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#0e0e10",
          color: "#f4efe6",
          padding: pin ? "64px 56px" : "56px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div style={{ display: "flex", fontSize: pin ? 52 : 54, fontWeight: 900 }}>
            {`Best Anime of ${year} - ${VIEW_LABELS[view]}`}
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#f5a623", fontWeight: 700 }}>@WatchOrderHQ</div>
        </div>
        <div style={{ display: "flex", marginTop: 36, gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 13 }}>
          {entries.length === 0 ? (
            <div style={{ display: "flex", fontSize: 36, color: "#a8a3b8" }}>
              {cardText(chart.risersNotice ?? "Collecting data - chart unlocks soon.")}
            </div>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.anilistId}
                style={{ display: "flex", alignItems: "baseline", gap: 24, fontSize: 35 }}
              >
                <div style={{ display: "flex", width: 64, color: "#f5a623", fontWeight: 900 }}>{entry.rank}</div>
                <div style={{ display: "flex", flex: 1, fontWeight: 700 }}>
                  {cardText(entry.title).length > 52 ? `${cardText(entry.title).slice(0, 52)}...` : cardText(entry.title)}
                </div>
                <div style={{ display: "flex", color: "#a8a3b8", fontSize: 32 }}>
                  {entry.scoreDelta != null
                    ? `${entry.scoreDelta > 0 ? "+" : ""}${entry.scoreDelta} pts`
                    : view === "most-favourited"
                      ? `${entry.favourites.toLocaleString()} favs`
                      : view === "trending"
                        ? `trend ${entry.trending.toLocaleString()}`
                        : view === "hidden-gems" && entry.divergence != null
                          ? `loved +${entry.divergence}`
                          : entry.score != null
                            ? `${entry.score}%`
                            : "-"}
                </div>
              </div>
            ))
          )}
          </div>
          {!pin && entries.slice(0, 3).some((e) => e.coverImage) ? (
            <div style={{ display: "flex", gap: 18 }}>
              {entries.slice(0, 3).map((entry) => (
                <div key={`cover-${entry.anilistId}`} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
                  {entry.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={entry.coverImage} alt="" width={168} height={238}
                         style={{ display: "flex", borderRadius: 16, objectFit: "cover" }} />
                  ) : (
                    <div style={{ display: "flex", width: 168, height: 238, borderRadius: 16, background: "#1a191f" }} />
                  )}
                  <div style={{ display: "flex", fontSize: 30, fontWeight: 900, color: "#f5a623" }}>{`#${entry.rank}`}</div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <div
          style={{
            marginTop: "auto",
            display: "flex",
            justifyContent: "space-between",
            fontSize: 26,
            color: "#a8a3b8",
          }}
        >
          <div style={{ display: "flex" }}>{`aniwatchorder.cc/charts/${year}`}</div>
          <div style={{ display: "flex" }}>{`AniList data${chart.snapshotDate ? ` - ${chart.snapshotDate}` : ""}`}</div>
        </div>
      </div>
    ),
    {
      width: cardW,
      height: cardH,
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" },
    }
  );
}
