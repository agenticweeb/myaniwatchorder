import { onePieceArcMap } from "@/data/arc-maps/one-piece";
import { narutoArcMap } from "@/data/arc-maps/naruto";
import { shippudenArcMap } from "@/data/arc-maps/naruto-shippuden";
import { bleachArcMap } from "@/data/arc-maps/bleach";
import { dragonBallArcMap } from "@/data/arc-maps/dragon-ball";
import { dragonBallZArcMap } from "@/data/arc-maps/dragon-ball-z";
import { dragonBallGTArcMap } from "@/data/arc-maps/dragon-ball-gt";
import { dragonBallSuperArcMap } from "@/data/arc-maps/dragon-ball-super";
import { gintamaArcMap } from "@/data/arc-maps/gintama";
import { gintamaPrimeArcMap } from "@/data/arc-maps/gintama-prime";
import { gintamaDegreesArcMap } from "@/data/arc-maps/gintama-degrees";
import { fairyTailArcMap } from "@/data/arc-maps/fairy-tail";
import { detectiveConanArcMap } from "@/data/arc-maps/detective-conan";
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
    description: "Complete One Piece filler list and canon arc breakdown — skip non-canon filler while keeping G-8 and essential story arcs.",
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
    description: "Detective Conan (Case Closed) main-plot & Black Organization arc guide to navigate 1,100+ episodes.",
  },
];

export function getFillerListBySlug(slug: string): FillerListEntry | undefined {
  return FILLER_LISTS.find((item) => item.slug === slug);
}
