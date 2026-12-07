import type { FranchiseArcMap } from "@/types/arc-map";

export const dragonBallSuperArcMap: FranchiseArcMap = {
  rootAnilistId: 21175,
  franchiseName: "Dragon Ball Super",
  primaryMediaIds: [21175],
  version: 2,
  updatedAt: "2026-12-07",
  arcs: [
    // Verified 1:1 against AnimeFillerList: 14 pure filler eps, 117 canon/anime-canon eps (total 131).
    {
      id: "battle-of-gods",
      name: "Battle of Gods Arc",
      shortName: "BoG",
      order: 1,
      importance: "core",
      ranges: [
        { mediaId: 21175, startEpisode: 1, endEpisode: 3 },
        { mediaId: 21175, startEpisode: 5, endEpisode: 14 },
      ],
    },
    {
      id: "resurrection-f",
      name: "Resurrection 'F' Arc",
      shortName: "Resurrection F",
      order: 2,
      importance: "core",
      ranges: [{ mediaId: 21175, startEpisode: 16, endEpisode: 27 }],
    },
    {
      id: "universe-6",
      name: "Universe 6 Arc (Champa Tournament)",
      shortName: "Universe 6",
      order: 3,
      importance: "core",
      ranges: [{ mediaId: 21175, startEpisode: 28, endEpisode: 41 }],
    },
    {
      id: "copy-vegeta-filler",
      name: "Copy Vegeta Arc (Filler)",
      shortName: "Copy Vegeta",
      order: 4,
      importance: "skippable",
      ranges: [{ mediaId: 21175, startEpisode: 42, endEpisode: 46 }],
    },
    {
      id: "future-trunks",
      name: "Future Trunks Arc (Goku Black)",
      shortName: "Future Trunks",
      order: 5,
      importance: "core",
      ranges: [
        { mediaId: 21175, startEpisode: 47, endEpisode: 67 },
        { mediaId: 21175, startEpisode: 71, endEpisode: 72 },
      ],
    },
    {
      id: "slice-of-life-filler",
      name: "Standalone Slice-of-Life & Crossover Specials (Filler)",
      shortName: "Filler Specials",
      order: 6,
      importance: "skippable",
      ranges: [
        { mediaId: 21175, startEpisode: 4, endEpisode: 4 },
        { mediaId: 21175, startEpisode: 15, endEpisode: 15 },
        { mediaId: 21175, startEpisode: 68, endEpisode: 70 },
        { mediaId: 21175, startEpisode: 73, endEpisode: 76 },
      ],
    },
    {
      id: "universe-survival",
      name: "Universe Survival Arc (Tournament of Power)",
      shortName: "Tournament of Power",
      order: 7,
      importance: "core",
      ranges: [{ mediaId: 21175, startEpisode: 77, endEpisode: 131 }],
    },
  ],
};
