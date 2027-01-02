import { onePieceArcMap } from "../../data/arc-maps/one-piece.ts";
import { narutoArcMap } from "../../data/arc-maps/naruto.ts";
import { shippudenArcMap } from "../../data/arc-maps/naruto-shippuden.ts";
import { bleachArcMap } from "../../data/arc-maps/bleach.ts";
import { dragonBallArcMap } from "../../data/arc-maps/dragon-ball.ts";
import { dragonBallZArcMap } from "../../data/arc-maps/dragon-ball-z.ts";
import { dragonBallGTArcMap } from "../../data/arc-maps/dragon-ball-gt.ts";
import { dragonBallSuperArcMap } from "../../data/arc-maps/dragon-ball-super.ts";
import { gintamaArcMap } from "../../data/arc-maps/gintama.ts";
import { gintamaPrimeArcMap } from "../../data/arc-maps/gintama-prime.ts";
import { gintamaDegreesArcMap } from "../../data/arc-maps/gintama-degrees.ts";
import { fairyTailArcMap } from "../../data/arc-maps/fairy-tail.ts";
import { detectiveConanArcMap } from "../../data/arc-maps/detective-conan.ts";
import type { FranchiseArcMap } from "@/types/arc-map";

export interface FillerListEntry {
  slug: string;
  watchOrderSlug?: string;
  arcMap: FranchiseArcMap;
  description: string;
}

export const FILLER_LISTS: FillerListEntry[] = [
  {
    slug: "one-piece",
    watchOrderSlug: "one-piece",
    arcMap: onePieceArcMap,
    description: "One Piece filler list: 83 skippable filler episodes (7.1% of 1,168 checked; 94 filler total, 1,085 core and recommended), G-8 marked worth watching. Episodes 1,169–1,180 aired, unchecked.",
  },
  {
    slug: "naruto",
    watchOrderSlug: "naruto",
    arcMap: narutoArcMap,
    description: "Exact Naruto (2002) filler episode list and canon arc guide so you can skip the post-Sasuke-Retrieval filler block cleanly.",
  },
  {
    slug: "naruto-shippuden",
    watchOrderSlug: "naruto",
    arcMap: shippudenArcMap,
    description: "Naruto: Shippuden filler list with exact episode ranges separating manga-canon arcs, mixed episodes, and anime-original filler.",
  },
  {
    slug: "bleach",
    watchOrderSlug: "bleach",
    arcMap: bleachArcMap,
    description: "Bleach filler list and canon episode guide — skip Bount, New Captain, Zanpakuto, and Invading Army filler arcs cleanly.",
  },
  {
    slug: "dragon-ball",
    watchOrderSlug: "dragon-ball",
    arcMap: dragonBallArcMap,
    description: "Original Dragon Ball arc and filler episode guide from Emperor Pilaf through Piccolo Jr.",
  },
  {
    slug: "dragon-ball-z",
    watchOrderSlug: "dragon-ball",
    arcMap: dragonBallZArcMap,
    description: "Dragon Ball Z filler list and saga breakdown — see which episodes are canon vs Garlic Jr. and Other World filler.",
  },
  {
    slug: "dragon-ball-gt",
    watchOrderSlug: "dragon-ball",
    arcMap: dragonBallGTArcMap,
    description: "Dragon Ball GT arc guide covering Black Star Dragon Balls, Baby, Super 17, and Shadow Dragons.",
  },
  {
    slug: "dragon-ball-super",
    watchOrderSlug: "dragon-ball",
    arcMap: dragonBallSuperArcMap,
    description: "Dragon Ball Super canon vs filler episode breakdown from Battle of Gods through the Tournament of Power.",
  },
  {
    slug: "gintama",
    watchOrderSlug: "gintama",
    arcMap: gintamaArcMap,
    description: "Gintama (2006) episode and serious arc guide — separate core story arcs from standalone comedy and recap episodes.",
  },
  {
    slug: "gintama-prime",
    watchOrderSlug: "gintama",
    arcMap: gintamaPrimeArcMap,
    description: "Gintama' (2011) arc breakdown and episode guide.",
  },
  {
    slug: "gintama-degrees",
    watchOrderSlug: "gintama",
    arcMap: gintamaDegreesArcMap,
    description: "Gintama° (2015) arc breakdown including Shogun Assassination and Farewell, Shinsengumi.",
  },
  {
    slug: "fairy-tail",
    arcMap: fairyTailArcMap,
    description: "Fairy Tail filler list and arc guide separating manga-canon arcs from Key of the Starry Sky and Eclipse Celestial Spirits.",
  },
  {
    slug: "detective-conan",
    watchOrderSlug: "detective-conan",
    arcMap: detectiveConanArcMap,
    description: "Detective Conan filler list: 584 anime-original episodes flagged through ep 1,225 (verified against AnimeFillerList), plus the Black Organization era map.",
  },
];

export function getFillerListBySlug(slug: string): FillerListEntry | undefined {
  return FILLER_LISTS.find((item) => item.slug === slug);
}
