import type { FranchiseArcMap } from "@/types/arc-map";

export const detectiveConanArcMap: FranchiseArcMap = {
  rootAnilistId: 235, // VERIFIED via curl (Meitantei Conan, episodes: null, RELEASING)
  franchiseName: "Detective Conan",
  primaryMediaIds: [235],
  version: 2,
  updatedAt: "2026-12-18",
  // Anime-original (pure filler) episodes, verified 2026-12-18 against
  // AnimeFillerList (animefillerlist.com/shows/detective-conan: 584 of
  // 1,225 episodes) via scripts/verify-filler-maps.mjs --sync-check.
  // Conan filler is scattered single cases, not arcs, so it lives in
  // fillerRanges alongside the era map instead of splitting every era.
  // Episodes past 1,225 are airing and not yet filler-verified.
  fillerVerifiedThrough: 1225,
  fillerRanges: [
    { mediaId: 235, startEpisode: 6, endEpisode: 6 }, { mediaId: 235, startEpisode: 14, endEpisode: 14 }, { mediaId: 235, startEpisode: 17, endEpisode: 17 }, { mediaId: 235, startEpisode: 19, endEpisode: 19 },
    { mediaId: 235, startEpisode: 21, endEpisode: 21 }, { mediaId: 235, startEpisode: 24, endEpisode: 26 }, { mediaId: 235, startEpisode: 29, endEpisode: 30 }, { mediaId: 235, startEpisode: 33, endEpisode: 33 },
    { mediaId: 235, startEpisode: 36, endEpisode: 37 }, { mediaId: 235, startEpisode: 41, endEpisode: 41 }, { mediaId: 235, startEpisode: 44, endEpisode: 45 }, { mediaId: 235, startEpisode: 47, endEpisode: 47 },
    { mediaId: 235, startEpisode: 51, endEpisode: 51 }, { mediaId: 235, startEpisode: 53, endEpisode: 53 }, { mediaId: 235, startEpisode: 55, endEpisode: 56 }, { mediaId: 235, startEpisode: 59, endEpisode: 59 },
    { mediaId: 235, startEpisode: 61, endEpisode: 62 }, { mediaId: 235, startEpisode: 64, endEpisode: 67 }, { mediaId: 235, startEpisode: 71, endEpisode: 71 }, { mediaId: 235, startEpisode: 73, endEpisode: 74 },
    { mediaId: 235, startEpisode: 79, endEpisode: 80 }, { mediaId: 235, startEpisode: 83, endEpisode: 83 }, { mediaId: 235, startEpisode: 87, endEpisode: 90 }, { mediaId: 235, startEpisode: 92, endEpisode: 95 },
    { mediaId: 235, startEpisode: 97, endEpisode: 97 }, { mediaId: 235, startEpisode: 106, endEpisode: 111 }, { mediaId: 235, startEpisode: 119, endEpisode: 120 }, { mediaId: 235, startEpisode: 123, endEpisode: 127 },
    { mediaId: 235, startEpisode: 135, endEpisode: 135 }, { mediaId: 235, startEpisode: 140, endEpisode: 140 }, { mediaId: 235, startEpisode: 143, endEpisode: 143 }, { mediaId: 235, startEpisode: 148, endEpisode: 152 },
    { mediaId: 235, startEpisode: 155, endEpisode: 155 }, { mediaId: 235, startEpisode: 158, endEpisode: 161 }, { mediaId: 235, startEpisode: 165, endEpisode: 165 }, { mediaId: 235, startEpisode: 169, endEpisode: 169 },
    { mediaId: 235, startEpisode: 175, endEpisode: 175 }, { mediaId: 235, startEpisode: 179, endEpisode: 187 }, { mediaId: 235, startEpisode: 196, endEpisode: 198 }, { mediaId: 235, startEpisode: 201, endEpisode: 204 },
    { mediaId: 235, startEpisode: 207, endEpisode: 211 }, { mediaId: 235, startEpisode: 214, endEpisode: 216 }, { mediaId: 235, startEpisode: 225, endEpisode: 225 }, { mediaId: 235, startEpisode: 232, endEpisode: 232 },
    { mediaId: 235, startEpisode: 235, endEpisode: 237 }, { mediaId: 235, startEpisode: 245, endEpisode: 245 }, { mediaId: 235, startEpisode: 248, endEpisode: 248 }, { mediaId: 235, startEpisode: 251, endEpisode: 252 },
    { mediaId: 235, startEpisode: 255, endEpisode: 257 }, { mediaId: 235, startEpisode: 260, endEpisode: 262 }, { mediaId: 235, startEpisode: 264, endEpisode: 265 }, { mediaId: 235, startEpisode: 273, endEpisode: 273 },
    { mediaId: 235, startEpisode: 276, endEpisode: 276 }, { mediaId: 235, startEpisode: 281, endEpisode: 283 }, { mediaId: 235, startEpisode: 294, endEpisode: 300 }, { mediaId: 235, startEpisode: 303, endEpisode: 303 },
    { mediaId: 235, startEpisode: 314, endEpisode: 315 }, { mediaId: 235, startEpisode: 318, endEpisode: 322 }, { mediaId: 235, startEpisode: 328, endEpisode: 328 }, { mediaId: 235, startEpisode: 337, endEpisode: 337 },
    { mediaId: 235, startEpisode: 342, endEpisode: 342 }, { mediaId: 235, startEpisode: 348, endEpisode: 349 }, { mediaId: 235, startEpisode: 352, endEpisode: 353 }, { mediaId: 235, startEpisode: 357, endEpisode: 357 },
    { mediaId: 235, startEpisode: 360, endEpisode: 360 }, { mediaId: 235, startEpisode: 363, endEpisode: 365 }, { mediaId: 235, startEpisode: 368, endEpisode: 370 }, { mediaId: 235, startEpisode: 373, endEpisode: 373 },
    { mediaId: 235, startEpisode: 376, endEpisode: 380 }, { mediaId: 235, startEpisode: 384, endEpisode: 384 }, { mediaId: 235, startEpisode: 388, endEpisode: 389 }, { mediaId: 235, startEpisode: 392, endEpisode: 393 },
    { mediaId: 235, startEpisode: 397, endEpisode: 397 }, { mediaId: 235, startEpisode: 403, endEpisode: 405 }, { mediaId: 235, startEpisode: 409, endEpisode: 410 }, { mediaId: 235, startEpisode: 413, endEpisode: 414 },
    { mediaId: 235, startEpisode: 418, endEpisode: 420 }, { mediaId: 235, startEpisode: 423, endEpisode: 424 }, { mediaId: 235, startEpisode: 426, endEpisode: 426 }, { mediaId: 235, startEpisode: 433, endEpisode: 434 },
    { mediaId: 235, startEpisode: 437, endEpisode: 437 }, { mediaId: 235, startEpisode: 439, endEpisode: 442 }, { mediaId: 235, startEpisode: 448, endEpisode: 448 }, { mediaId: 235, startEpisode: 450, endEpisode: 452 },
    { mediaId: 235, startEpisode: 456, endEpisode: 456 }, { mediaId: 235, startEpisode: 459, endEpisode: 459 }, { mediaId: 235, startEpisode: 461, endEpisode: 461 }, { mediaId: 235, startEpisode: 468, endEpisode: 468 },
    { mediaId: 235, startEpisode: 471, endEpisode: 471 }, { mediaId: 235, startEpisode: 475, endEpisode: 475 }, { mediaId: 235, startEpisode: 478, endEpisode: 478 }, { mediaId: 235, startEpisode: 480, endEpisode: 480 },
    { mediaId: 235, startEpisode: 483, endEpisode: 483 }, { mediaId: 235, startEpisode: 486, endEpisode: 486 }, { mediaId: 235, startEpisode: 489, endEpisode: 489 }, { mediaId: 235, startEpisode: 512, endEpisode: 512 },
    { mediaId: 235, startEpisode: 518, endEpisode: 520 }, { mediaId: 235, startEpisode: 527, endEpisode: 527 }, { mediaId: 235, startEpisode: 536, endEpisode: 536 }, { mediaId: 235, startEpisode: 539, endEpisode: 541 },
    { mediaId: 235, startEpisode: 544, endEpisode: 544 }, { mediaId: 235, startEpisode: 547, endEpisode: 548 }, { mediaId: 235, startEpisode: 553, endEpisode: 556 }, { mediaId: 235, startEpisode: 562, endEpisode: 562 },
    { mediaId: 235, startEpisode: 565, endEpisode: 567 }, { mediaId: 235, startEpisode: 570, endEpisode: 570 }, { mediaId: 235, startEpisode: 577, endEpisode: 577 }, { mediaId: 235, startEpisode: 582, endEpisode: 582 },
    { mediaId: 235, startEpisode: 588, endEpisode: 588 }, { mediaId: 235, startEpisode: 591, endEpisode: 591 }, { mediaId: 235, startEpisode: 594, endEpisode: 596 }, { mediaId: 235, startEpisode: 599, endEpisode: 599 },
    { mediaId: 235, startEpisode: 602, endEpisode: 607 }, { mediaId: 235, startEpisode: 629, endEpisode: 631 }, { mediaId: 235, startEpisode: 634, endEpisode: 641 }, { mediaId: 235, startEpisode: 658, endEpisode: 658 },
    { mediaId: 235, startEpisode: 663, endEpisode: 666 }, { mediaId: 235, startEpisode: 669, endEpisode: 670 }, { mediaId: 235, startEpisode: 677, endEpisode: 680 }, { mediaId: 235, startEpisode: 686, endEpisode: 689 },
    { mediaId: 235, startEpisode: 692, endEpisode: 698 }, { mediaId: 235, startEpisode: 707, endEpisode: 709 }, { mediaId: 235, startEpisode: 716, endEpisode: 721 }, { mediaId: 235, startEpisode: 726, endEpisode: 726 },
    { mediaId: 235, startEpisode: 729, endEpisode: 730 }, { mediaId: 235, startEpisode: 733, endEpisode: 733 }, { mediaId: 235, startEpisode: 735, endEpisode: 737 }, { mediaId: 235, startEpisode: 742, endEpisode: 743 },
    { mediaId: 235, startEpisode: 750, endEpisode: 750 }, { mediaId: 235, startEpisode: 753, endEpisode: 753 }, { mediaId: 235, startEpisode: 757, endEpisode: 758 }, { mediaId: 235, startEpisode: 761, endEpisode: 762 },
    { mediaId: 235, startEpisode: 767, endEpisode: 769 }, { mediaId: 235, startEpisode: 774, endEpisode: 778 }, { mediaId: 235, startEpisode: 784, endEpisode: 784 }, { mediaId: 235, startEpisode: 789, endEpisode: 791 },
    { mediaId: 235, startEpisode: 794, endEpisode: 807 }, { mediaId: 235, startEpisode: 813, endEpisode: 813 }, { mediaId: 235, startEpisode: 816, endEpisode: 821 }, { mediaId: 235, startEpisode: 824, endEpisode: 826 },
    { mediaId: 235, startEpisode: 829, endEpisode: 829 }, { mediaId: 235, startEpisode: 833, endEpisode: 835 }, { mediaId: 235, startEpisode: 838, endEpisode: 842 }, { mediaId: 235, startEpisode: 845, endEpisode: 846 },
    { mediaId: 235, startEpisode: 851, endEpisode: 852 }, { mediaId: 235, startEpisode: 855, endEpisode: 860 }, { mediaId: 235, startEpisode: 865, endEpisode: 865 }, { mediaId: 235, startEpisode: 868, endEpisode: 871 },
    { mediaId: 235, startEpisode: 875, endEpisode: 877 }, { mediaId: 235, startEpisode: 880, endEpisode: 880 }, { mediaId: 235, startEpisode: 883, endEpisode: 884 }, { mediaId: 235, startEpisode: 891, endEpisode: 893 },
    { mediaId: 235, startEpisode: 898, endEpisode: 900 }, { mediaId: 235, startEpisode: 903, endEpisode: 908 }, { mediaId: 235, startEpisode: 911, endEpisode: 915 }, { mediaId: 235, startEpisode: 918, endEpisode: 918 },
    { mediaId: 235, startEpisode: 921, endEpisode: 924 }, { mediaId: 235, startEpisode: 929, endEpisode: 940 }, { mediaId: 235, startEpisode: 943, endEpisode: 951 }, { mediaId: 235, startEpisode: 955, endEpisode: 970 },
    { mediaId: 235, startEpisode: 975, endEpisode: 982 }, { mediaId: 235, startEpisode: 985, endEpisode: 992 }, { mediaId: 235, startEpisode: 996, endEpisode: 999 }, { mediaId: 235, startEpisode: 1002, endEpisode: 1002 },
    { mediaId: 235, startEpisode: 1006, endEpisode: 1010 }, { mediaId: 235, startEpisode: 1013, endEpisode: 1017 }, { mediaId: 235, startEpisode: 1021, endEpisode: 1023 }, { mediaId: 235, startEpisode: 1026, endEpisode: 1028 },
    { mediaId: 235, startEpisode: 1030, endEpisode: 1032 }, { mediaId: 235, startEpisode: 1036, endEpisode: 1037 }, { mediaId: 235, startEpisode: 1039, endEpisode: 1041 }, { mediaId: 235, startEpisode: 1043, endEpisode: 1044 },
    { mediaId: 235, startEpisode: 1047, endEpisode: 1052 }, { mediaId: 235, startEpisode: 1055, endEpisode: 1058 }, { mediaId: 235, startEpisode: 1062, endEpisode: 1070 }, { mediaId: 235, startEpisode: 1073, endEpisode: 1076 },
    { mediaId: 235, startEpisode: 1080, endEpisode: 1084 }, { mediaId: 235, startEpisode: 1087, endEpisode: 1092 }, { mediaId: 235, startEpisode: 1095, endEpisode: 1097 }, { mediaId: 235, startEpisode: 1100, endEpisode: 1104 },
    { mediaId: 235, startEpisode: 1107, endEpisode: 1108 }, { mediaId: 235, startEpisode: 1111, endEpisode: 1114 }, { mediaId: 235, startEpisode: 1117, endEpisode: 1122 }, { mediaId: 235, startEpisode: 1125, endEpisode: 1129 },
    { mediaId: 235, startEpisode: 1132, endEpisode: 1134 }, { mediaId: 235, startEpisode: 1137, endEpisode: 1143 }, { mediaId: 235, startEpisode: 1146, endEpisode: 1147 }, { mediaId: 235, startEpisode: 1152, endEpisode: 1163 },
    { mediaId: 235, startEpisode: 1168, endEpisode: 1168 }, { mediaId: 235, startEpisode: 1173, endEpisode: 1177 }, { mediaId: 235, startEpisode: 1180, endEpisode: 1183 }, { mediaId: 235, startEpisode: 1186, endEpisode: 1186 },
    { mediaId: 235, startEpisode: 1188, endEpisode: 1192 }, { mediaId: 235, startEpisode: 1195, endEpisode: 1203 }, { mediaId: 235, startEpisode: 1206, endEpisode: 1213 }, { mediaId: 235, startEpisode: 1217, endEpisode: 1225 },
  ],
  arcs: [
    // DESIGN: era/storyline blocks marking the Black Organization landmarks
    // viewers hunt for. Anime-original cases ARE filler by the manga-canon
    // definition (~48% of the show) and are flagged in fillerRanges above;
    // they are standalone mysteries, so skipping them loses no plot.
    // CONFIRMED anchors: 1 (start), 48 (Heiji debut), 129 (Haibara debut).
    // Finite arcs tile to 862; Rum era is open-ended (currently airing).
    // Tiling check: 47+81+101+79+116+40+32+8+58+300 = 862 ✓
    {
      id: "early-cases",
      name: "Early Cases — The Shrunken Detective (Eps 1-47)",
      shortName: "Early Cases",
      order: 1,
      importance: "core",
      ranges: [{ mediaId: 235, startEpisode: 1, endEpisode: 47 }], // confirmed: Heiji debuts at 48
    },
    {
      id: "heiji-era",
      name: "Heiji Era — The Detective of the West (Eps 48-128)",
      shortName: "Heiji Era",
      order: 2,
      importance: "core",
      ranges: [{ mediaId: 235, startEpisode: 48, endEpisode: 128 }], // confirmed both ends
    },
    {
      id: "haibara-era",
      name: "Haibara Debut — First Black Organization Shadows (Eps 129-229)",
      shortName: "Haibara Era",
      order: 3,
      importance: "core",
      ranges: [{ mediaId: 235, startEpisode: 129, endEpisode: 229 }], // 129 confirmed; end VERIFY
    },
    {
      id: "vermouth-arc",
      name: "Vermouth Arc",
      shortName: "Vermouth",
      order: 4,
      importance: "core",
      ranges: [{ mediaId: 235, startEpisode: 230, endEpisode: 308 }], // VERIFY both — the disguise web; identity stakes
    },
    {
      id: "post-vermouth",
      name: "Interim Cases (Eps 309-424)",
      shortName: "Interim Cases",
      order: 5,
      importance: "core",
      ranges: [{ mediaId: 235, startEpisode: 309, endEpisode: 424 }], // VERIFY end (Kir start)
    },
    {
      id: "kir-arc",
      name: "Kir Arc — The CIA Infiltration (Eps 425-464)",
      shortName: "Kir",
      order: 6,
      importance: "core",
      ranges: [{ mediaId: 235, startEpisode: 425, endEpisode: 464 }], // VERIFY both — Rena Mizunashi/Kir
    },
    {
      id: "pre-clash",
      name: "Interim Cases (Eps 465-496)",
      shortName: "Interim Cases",
      order: 7,
      importance: "core",
      ranges: [{ mediaId: 235, startEpisode: 465, endEpisode: 496 }], // VERIFY end
    },
    {
      id: "clash-red-black",
      name: "Clash of Red and Black",
      shortName: "Red vs Black",
      order: 8,
      importance: "core",
      ranges: [{ mediaId: 235, startEpisode: 497, endEpisode: 504 }], // VERIFY span — the famous BO-police war
    },
    {
      id: "post-clash",
      name: "Interim Cases (Eps 505-562)",
      shortName: "Interim Cases",
      order: 9,
      importance: "core",
      ranges: [{ mediaId: 235, startEpisode: 505, endEpisode: 562 }], // VERIFY end (Bourbon start)
    },
    {
      id: "bourbon-era",
      name: "Bourbon Era — Amuro & the Alliance (Eps 563-862)",
      shortName: "Bourbon Era",
      order: 10,
      importance: "core",
      // Amuro's debut ~563; the Scarlet series sits inside this span.
      ranges: [{ mediaId: 235, startEpisode: 563, endEpisode: 862 }], // VERIFY both
    },
    {
      id: "rum-era",
      name: "Rum Era — Present (Eps 863-)",
      shortName: "Rum Era",
      order: 11,
      importance: "core",
      ranges: [{ mediaId: 235, startEpisode: 863, endEpisode: Infinity }], // VERIFY start; open-ended — airing
    },
  ],
};
