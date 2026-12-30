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

/** Cover params (ca/cb) are user-supplied URLs rendered server-side:
 *  AniList CDN host only, https only — no SSRF / arbitrary image proxy. */
function validCover(v: string | null): string | null {
  if (!v || v.length > 300) return null;
  try { const u = new URL(v); return u.protocol === "https:" && u.hostname === "s4.anilist.co" ? u.toString() : null; }
  catch { return null; }
}

/** 1600x900 chart card. Ink-black, paper-white, signal. No gradients. */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const pin = searchParams.get("size") === "pin";
  const cardW = pin ? 1000 : 1600;
  const cardH = pin ? 1500 : 900;

  const genericView = searchParams.get("view");
  // Versus card: both fighters + disputed numbers on the card itself.
  if (genericView === "versus") {
    const clean = (v: string | null, max: number) => truncateWords(cardText(v ?? ""), max);
    const label = clean(searchParams.get("label"), 40) || "Versus";
    const a = clean(searchParams.get("a"), 44); const b = clean(searchParams.get("b"), 44);
    const am = clean(searchParams.get("am"), 44); const bm = clean(searchParams.get("bm"), 44);
    const ta = clean(searchParams.get("ta"), 48); const tb = clean(searchParams.get("tb"), 48);
    const ca = validCover(searchParams.get("ca")); const cb = validCover(searchParams.get("cb"));
    if (!a || !b || !am || !bm) return Response.json({ error: "Versus needs a, am, b, bm." }, { status: 400 });
    const side = (name: string, metric: string, color: string, cover: string | null, top: string) => (
      <div style={{ display: "flex", flex: 1, gap: 30, padding: "36px", borderRadius: 8, background: "#1a191f", border: `4px solid ${color}` }}>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" width={250} height={356} style={{ display: "flex", borderRadius: 8, objectFit: "cover" }} />
        ) : (
          <div style={{ display: "flex", width: 250, height: 356, borderRadius: 8, background: "#26242e", alignItems: "center", justifyContent: "center", fontSize: 90, fontWeight: 900, color }}>{name.slice(0, 1)}</div>
        )}
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 20, justifyContent: "center" }}>
          <div style={{ display: "flex", fontSize: 50, fontWeight: 900, lineHeight: 1.08 }}>{name}</div>
          <div style={{ display: "flex", fontSize: 36, fontWeight: 800, color, lineHeight: 1.2 }}>{metric}</div>
          {top ? <div style={{ display: "flex", fontSize: 30, color: "#a8a3b8", lineHeight: 1.25 }}>{top}</div> : null}
        </div>
      </div>
    );
    return new ImageResponse(
      (<div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#111014", color: "#f2ead9", borderTop: "18px solid #e63b2e", padding: "56px 72px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 900 }}>{label}</div>
          <div style={{ display: "flex", fontSize: 28, color: "#e63b2e", fontWeight: 700 }}>@WatchOrderHQ</div>
        </div>
        <div style={{ display: "flex", alignItems: "stretch", gap: 28, marginTop: 40 }}>
          {side(a, am, "#38bdf8", ca, ta)}
          <div style={{ display: "flex", alignItems: "center", fontSize: 64, fontWeight: 900, color: "#f87171" }}>VS</div>
          {side(b, bm, "#f472b6", cb, tb)}
        </div>
        <div style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", fontSize: 26, color: "#a8a3b8" }}>
          <div style={{ display: "flex" }}>aniwatchorder.cc</div>
          <div style={{ display: "flex" }}>Pick a side - no fence-sitting</div>
        </div>
      </div>),
      { width: cardW, height: cardH, headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" } }
    );
  }
  // Tier-list rows + roulette slot card: image must show the format
  // the text sells, not a generic filler-shame list.
  if (genericView === "tier" || genericView === "roulette") {
    const clean = (v: string | null, max: number) => truncateWords(cardText(v ?? ""), max);
    const franchise = clean(searchParams.get("franchise"), 36);
    const arc = clean(searchParams.get("arc"), 52);
    const eps = clampCardInt(searchParams.get("eps"), 10000);
    const hours = clampCardHours(searchParams.get("hours"));
    if (!franchise || !arc || eps < 1) return Response.json({ error: "Tier/roulette needs franchise, arc, eps." }, { status: 400 });
    const cover = validCover(searchParams.get("ca"));
    const sArc = clean(searchParams.get("s"), 52);
    const sEps = clampCardInt(searchParams.get("seps"), 10000);
    const rows = genericView === "tier" ? [
      { tier: "S", color: "#e63b2e", name: sArc || "G-8 Arc (One Piece)", metric: sEps ? `${sEps} eps - filler fans defend` : "filler fans defend" },
      { tier: "A", color: "#4ade80", name: "Your pick goes here", metric: "fight in replies" },
      { tier: "B", color: "#38bdf8", name: "Skippable but harmless", metric: "background noise tier" },
      { tier: "F", color: "#f87171", name: `${franchise} - ${arc}`, metric: `${eps} eps - ${hours}h skippable` },
    ] : null;
    const reels = genericView === "roulette" ? [
      { label: "FRANCHISE", value: franchise, color: "#38bdf8" },
      { label: "CURSED ARC", value: arc, color: "#f472b6" },
      { label: "AT STAKE", value: `${eps} eps - ${hours}h`, color: "#f87171" },
    ] : null;
    return new ImageResponse(
      (<div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#111014", color: "#f2ead9", borderTop: "18px solid #e63b2e", padding: "56px 72px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 900 }}>{genericView === "tier" ? "Arc Tier List" : "Filler Roulette"}</div>
          <div style={{ display: "flex", fontSize: 28, color: "#e63b2e", fontWeight: 700 }}>@WatchOrderHQ</div>
        </div>
        <div style={{ display: "flex", marginTop: 40, gap: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        {rows ? (<div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {rows.map((r) => (
            <div key={r.tier} style={{ display: "flex", alignItems: "center", gap: 28, padding: "18px 28px", borderRadius: 8, background: "#1a191f", border: `3px solid ${r.color}` }}>
              <div style={{ display: "flex", width: 72, fontSize: 52, fontWeight: 900, color: r.color }}>{r.tier}</div>
              <div style={{ display: "flex", flex: 1, fontSize: 34, fontWeight: 700 }}>{r.name}</div>
              <div style={{ display: "flex", fontSize: 28, color: "#a8a3b8" }}>{r.metric}</div>
            </div>))}
        </div>) : null}
        {reels ? (<div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", gap: 24 }}>
            {reels.map((r) => (
              <div key={r.label} style={{ display: "flex", flexDirection: "column", flex: 1, gap: 14, padding: "30px 28px", borderRadius: 8, background: "#1a191f", border: `4px solid ${r.color}` }}>
                <div style={{ display: "flex", fontSize: 24, fontWeight: 800, color: r.color }}>{r.label}</div>
                <div style={{ display: "flex", fontSize: 36, fontWeight: 900, lineHeight: 1.15 }}>{r.value}</div>
              </div>))}
          </div>
          <div style={{ display: "flex", justifyContent: "center", gap: 32, marginTop: 12 }}>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 900, color: "#4ade80" }}>ENDURE</div>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 900, color: "#a8a3b8" }}>or</div>
            <div style={{ display: "flex", fontSize: 40, fontWeight: 900, color: "#f87171" }}>SKIP</div>
          </div>
        </div>) : null}
        </div>
        {cover ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cover} alt="" width={300} height={428} style={{ display: "flex", borderRadius: 8, objectFit: "cover" }} />
            <div style={{ display: "flex", fontSize: 28, fontWeight: 800, color: "#f87171" }}>{franchise}</div>
          </div>
        ) : null}
        </div>
        <div style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", fontSize: 26, color: "#a8a3b8" }}>
          <div style={{ display: "flex" }}>aniwatchorder.cc/charts/filler-hall-of-shame</div>
          <div style={{ display: "flex" }}>{genericView === "tier" ? "S tier is correct - fight us on F" : "Spin your suffering"}</div>
        </div>
      </div>),
      { width: cardW, height: cardH, headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" } }
    );
  }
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
      (<div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#111014", color: "#f2ead9", borderTop: "18px solid #e63b2e", padding: pin ? "64px 56px" : "56px 72px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div style={{ display: "flex", fontSize: pin ? 50 : 54, fontWeight: 900 }}>{cardText(heading)}</div>
          <div style={{ display: "flex", fontSize: 28, color: "#e63b2e", fontWeight: 700 }}>@WatchOrderHQ</div>
        </div>
        <div style={{ display: "flex", marginTop: 44, gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: pin ? 34 : 22 }}>
            {lines.map((line, i) => (
              <div key={i} style={{ display: "flex", alignItems: "baseline", gap: 24, fontSize: 36 }}>
                <div style={{ display: "flex", flex: 1, fontWeight: 700 }}>{cardText(line.name)}</div>
                {line.metric ? <div style={{ display: "flex", color: "#e63b2e", fontWeight: 900 }}>{line.metric}</div> : null}
              </div>
            ))}
          </div>
          {!pin && cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" width={252} height={357} style={{ display: "flex", borderRadius: 8, objectFit: "cover" }} />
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
      const slug = searchParams.get("slug");
      const focus = slug ? buildFillerShameTable().ranked.find((r) => fillerShameSlug(r) === slug) : undefined;
      if (slug && !focus) return Response.json({ error: "Unknown play slug." }, { status: 400 });
      heading = focus ? `Guess: ${focus.franchiseName} filler %` : "Guess the Filler %";
      sub = "aniwatchorder.cc/play";
      lines = [
        ...(focus ? [{ name: `${focus.totalEps.toLocaleString()} mapped episodes`, metric: "answer in game" }] : []),
        { name: "Daily game - 5 guesses", metric: "higher / lower" },
        { name: "Filler Roulette", metric: "endure or skip" },
        { name: "Streak on your device", metric: "no fake tally" },
      ];
    } else {
      const slug = searchParams.get("slug");
      const all = buildTimeCost().filter((r) => !(r.fillerEps === 0 && !r.verified));
      const focus = slug ? all.find((r) => fillerShameSlug(r) === slug) : undefined;
      if (slug && !focus) return Response.json({ error: "Unknown time-cost slug." }, { status: 400 });
      heading = focus ? `${focus.franchiseName}: ${focus.shortestHours}h shortest path` : "What Will It Cost Your Life?";
      sub = "aniwatchorder.cc/charts/time-cost";
      lines = (focus ? [focus, ...all.filter((r) => r !== focus)] : all).slice(0, 10)
        .map((r) => ({ name: r.franchiseName, metric: `${r.shortestEps} eps - ${r.shortestHours}h` }));
    }
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#111014", color: "#f2ead9", borderTop: "18px solid #e63b2e", padding: pin ? "64px 56px" : "56px 72px", fontFamily: "sans-serif" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ display: "flex", fontSize: pin ? 54 : 56, fontWeight: 900 }}>{heading}</div>
            <div style={{ display: "flex", fontSize: 28, color: "#e63b2e", fontWeight: 700 }}>@WatchOrderHQ</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", marginTop: 40, gap: pin ? 30 : 15 }}>
            {lines.length === 0 ? (
              <div style={{ display: "flex", fontSize: 38, color: "#a8a3b8" }}>Collecting the first snapshot - no invented ranking.</div>
            ) : lines.map((line, i) => (
              <div key={`${line.name}-${i}`} style={{ display: "flex", alignItems: "baseline", gap: 24, fontSize: pin ? 36 : 36 }}>
                <div style={{ display: "flex", width: 64, color: "#e63b2e", fontWeight: 900 }}>{i + 1}</div>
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
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#111014", color: "#f2ead9", borderTop: "18px solid #e63b2e", padding: pin ? "64px 56px" : "56px 72px", fontFamily: "sans-serif" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ display: "flex", fontSize: pin ? 58 : 54, fontWeight: 900 }}>{focus ? cardText(`${focus.franchiseName}: ${focus.fillerPct}% filler`) : "Filler Hall of Shame"}</div>
            <div style={{ display: "flex", fontSize: 28, color: "#e63b2e", fontWeight: 700 }}>@WatchOrderHQ</div>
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
      { error: "Invalid year or view. Use year=YYYY&view=top-rated|most-popular|non-sequel|risers|most-favourited|trending|hidden-gems|filler-shame|characters|studios|time-cost|play|passport|court|panic|guide|versus|tier|roulette" },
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
          color: "#f2ead9",
          padding: pin ? "64px 56px" : "56px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div style={{ display: "flex", fontSize: pin ? 52 : 54, fontWeight: 900 }}>
            {`Best Anime of ${year} - ${VIEW_LABELS[view]}`}
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#e63b2e", fontWeight: 700 }}>@WatchOrderHQ</div>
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
                <div style={{ display: "flex", width: 64, color: "#e63b2e", fontWeight: 900 }}>{entry.rank}</div>
                <div style={{ display: "flex", flex: 1, fontWeight: 700 }}>
                  {truncateWords(cardText(entry.title), 52)}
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
          {!pin && (validCover(searchParams.get("ca")) || entries.slice(0, 3).some((e) => e.coverImage)) ? (
            <div style={{ display: "flex", gap: 18 }}>
              {entries.slice(0, 3).map((entry, idx) => (
                <div key={`cover-${entry.anilistId}`} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
                  {(idx === 0 && validCover(searchParams.get("ca"))) || entry.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={(idx === 0 && validCover(searchParams.get("ca"))) || entry.coverImage || ""} alt="" width={168} height={238}
                         style={{ display: "flex", borderRadius: 16, objectFit: "cover" }} />
                  ) : (
                    <div style={{ display: "flex", width: 168, height: 238, borderRadius: 16, background: "#1a191f" }} />
                  )}
                  <div style={{ display: "flex", fontSize: 30, fontWeight: 900, color: "#e63b2e" }}>{`#${entry.rank}`}</div>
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
          <div style={{ display: "flex" }}>{`${year} slate - AniList${chart.snapshotDate ? ` ${Number(chart.snapshotDate.slice(8, 10))} ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][Number(chart.snapshotDate.slice(5, 7)) - 1]}` : ""}`}</div>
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
