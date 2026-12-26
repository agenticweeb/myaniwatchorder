import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import {
  entriesForView,
  getYearChart,
  parseChartView,
  parseChartYear,
  VIEW_LABELS,
} from "@/lib/charts/year-chart";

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
  const year = parseChartYear(searchParams.get("year"));
  const view = parseChartView(searchParams.get("view") ?? "top-rated");
  if (year == null || view == null) {
    return Response.json(
      { error: "Invalid year or view. Use year=YYYY&view=top-rated|most-popular|non-sequel|risers" },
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
          padding: "56px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <div style={{ display: "flex", fontSize: 54, fontWeight: 900 }}>
            {`Best Anime of ${year} - ${VIEW_LABELS[view]}`}
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#f5a623", fontWeight: 700 }}>@WatchOrderHQ</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 36, gap: 14 }}>
          {entries.length === 0 ? (
            <div style={{ display: "flex", fontSize: 36, color: "#a8a3b8" }}>
              {cardText(chart.risersNotice ?? "Collecting data - chart unlocks soon.")}
            </div>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.anilistId}
                style={{ display: "flex", alignItems: "baseline", gap: 28, fontSize: 38 }}
              >
                <div style={{ display: "flex", width: 64, color: "#f5a623", fontWeight: 900 }}>{entry.rank}</div>
                <div style={{ display: "flex", flex: 1, fontWeight: 700 }}>
                  {cardText(entry.title).length > 52 ? `${cardText(entry.title).slice(0, 52)}...` : cardText(entry.title)}
                </div>
                <div style={{ display: "flex", color: "#a8a3b8", fontSize: 32 }}>
                  {entry.scoreDelta != null
                    ? `${entry.scoreDelta > 0 ? "+" : ""}${entry.scoreDelta} pts`
                    : entry.score != null
                      ? `${entry.score}%`
                      : "-"}
                </div>
              </div>
            ))
          )}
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
      width: 1600,
      height: 900,
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" },
    }
  );
}
