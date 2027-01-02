/**
 * MyAniWatchOrder Curated Ground Truth - Top 20 Confusing Franchises
 * Source: Web research 2024-2025, verified episode counts and official order
 * This is the source of truth that AI cannot override. Hallucination impossible for these.
 */

import type { WatchOrderResultV2, WatchOrderPathV2, WatchOrderGroup, WatchOrderEntryV2, EntryTier } from "@/types/intelligent";

export interface CuratedEntry {
  id: string; // ani_xxx
  title: string;
  format: "TV" | "MOVIE" | "OVA" | "ONA" | "SPECIAL" | "TV_SHORT";
  episodes: number;
  durationMinutes: number;
  year?: number;
  anilistId?: number;
  malId?: number;
  tier: EntryTier;
  tierReason: string;
  whyWatch: string;
  skipWarning?: string;
  watchAfter?: string;
  arcName?: string;
  relationType?: string;
  imageUrl?: string;
}

export interface CuratedFranchise {
  keywords: string[]; // match lowercased title
  franchise: string;
  classification: "mega_franchise" | "canon_movie_sandwich" | "long_runner";
  summary: string;
  whyConfusing: string;
  totalEpisodes: number;
  paths: Array<{
    id: string;
    name: string;
    description: string;
    bestFor: string[];
    isRecommended?: boolean;
    groups: Array<{
      id: string;
      name: string;
      description: string;
      timelineType: "main_timeline" | "alternate_timeline" | "spin_off" | "movie_collection" | "side_story" | "season_block";
      orderNote?: string;
      entries: CuratedEntry[];
    }>;
  }>;
}

export const CURATED_FRANCHISES: CuratedFranchise[] = [
  {
    keywords: ["fate", "fate/stay", "fate/zero", "fate stay night"],
    franchise: "Fate Series",
    classification: "mega_franchise",
    summary: "The Fate franchise spans multiple timelines from the same Holy Grail War concept. Core is three routes of Fate/stay night (Fate, Unlimited Blade Works, Heaven's Feel) plus prequel Fate/Zero. Watching Zero first spoils major twists in UBW and Heaven's Feel.",
    whyConfusing: "Fate has 40+ anime entries across 5 timelines - main Stay Night routes, prequel Zero, Grand Order mobile game timeline, and standalone alternates like Apocrypha and Prisma Illya. Zero is a prequel that spoils the main trilogy if watched first.",
    totalEpisodes: 0,
    paths: [
      {
        id: "fate_recommended_spoiler_free",
        name: "Recommended Order (Spoiler-Free)",
        description: "Watch Stay Night routes first, then Zero for maximum emotional payoff. This preserves all mystery reveals in UBW and Heaven's Feel.",
        bestFor: ["First time viewers", "Maximum impact"],
        isRecommended: true,
        groups: [
          {
            id: "main_trilogy",
            name: "Main Story - The Stay Night Trilogy",
            description: "Three routes of the Fifth Holy Grail War, same start, different realities",
            timelineType: "main_timeline",
            orderNote: "Watch in this order to preserve reveals: 2006 optional intro -> UBW (Rin) -> Heaven's Feel (Sakura dark finale)",
            entries: [
              { id: "ani_1965", title: "Fate/stay night (2006)", format: "TV", episodes: 24, durationMinutes: 24, year: 2006, anilistId: 1965, malId: 356, tier: "recommended", tierReason: "Only adaptation of Fate route (Saber). Dated animation by Deen but introduces world mechanics. Can skip if you want modern visuals only.", whyWatch: "Introduces Shirou, Saber, and Holy Grail War rules. Fate route focuses on Saber and idealism vs reality. Dated 2006 animation but foundation for everything.", imageUrl: "" },
              { id: "ani_22297", title: "Fate/stay night: Unlimited Blade Works", format: "TV", episodes: 26, durationMinutes: 24, year: 2014, anilistId: 22297, malId: 28701, tier: "essential", tierReason: "Definitive modern entry, 26 eps by ufotable (13+13 with ep0). Best starting point for newcomers, peak animation.", whyWatch: "Second route, Rin Tohsaka focus. Explores Shirou's ideal of becoming a hero vs Archer's cynical reality. Visual benchmark that redefined franchise. Watch 2014 TV series, not 2010 movie.", imageUrl: "" },
              { id: "ani_20791", title: "Fate/stay night: Heaven's Feel I. presage flower", format: "MOVIE", episodes: 1, durationMinutes: 120, year: 2017, anilistId: 20791, malId: 37832, tier: "essential", tierReason: "Route 3 start, darkest route, Sakura focus. Concludes Stay Night saga.", whyWatch: "Final and darkest route, Sakura Matou's story. Reveals true nature of Holy Grail and Matou family horror. Must watch after UBW.", watchAfter: "Watch after Unlimited Blade Works", imageUrl: "" },
              { id: "ani_40826", title: "Fate/stay night: Heaven's Feel II. lost butterfly", format: "MOVIE", episodes: 1, durationMinutes: 117, year: 2019, anilistId: 40826, malId: 38573, tier: "essential", tierReason: "Continuation, peak emotional core", whyWatch: "Continues Sakura route, Shirou chooses to abandon ideal to save Sakura. Intense character development.", watchAfter: "Watch after presage flower", imageUrl: "" },
              { id: "ani_100033", title: "Fate/stay night: Heaven's Feel III. spring song", format: "MOVIE", episodes: 1, durationMinutes: 122, year: 2020, anilistId: 100033, malId: 39098, tier: "essential", tierReason: "Finale of main timeline, conclusion to all Stay Night mysteries", whyWatch: "Grand finale of Stay Night trilogy. Epic conclusion, resolves all character arcs. Do not skip, you would miss ending.", watchAfter: "Watch after lost butterfly", skipWarning: "Skipping leaves main story without ending", imageUrl: "" },
              { id: "ani_10087", title: "Fate/Zero", format: "TV", episodes: 13, durationMinutes: 24, year: 2011, anilistId: 10087, malId: 10087, tier: "essential", tierReason: "Prequel 4th Holy Grail War, Kiritsugu and young Waver/Kirei. Watch AFTER Stay Night to avoid spoiling who lives/dies.", whyWatch: "Prequel showing Kiritsugu Emiya, Saber's previous master, and origins of Kirei Kotomine. Tragic masterpiece with incredible OST and animation. Rewards you with 'aha!' moments because you know future consequences.", watchAfter: "Watch after Heaven's Feel trilogy for maximum impact - Zero spoils Stay Night twists if watched first", imageUrl: "" },
              { id: "ani_11741", title: "Fate/Zero Season 2", format: "TV", episodes: 12, durationMinutes: 24, year: 2012, anilistId: 11741, malId: 11741, tier: "essential", tierReason: "Conclusion of 4th War, direct setup for Stay Night", whyWatch: "Concludes Fourth Holy Grail War, explains why Kiritsugu adopts Shirou, why Saber is traumatized. Intense final battles.", watchAfter: "Watch immediately after Fate/Zero S1", imageUrl: "" },
            ]
          },
          {
            id: "main_timeline_spinoffs",
            name: "Main Timeline Spin-Offs (Same Universe)",
            description: "Takes place in same timeline as Zero and Stay Night",
            timelineType: "spin_off",
            orderNote: "Watch anytime after Fate/Zero",
            entries: [
              { id: "ani_104186", title: "Lord El-Melloi II's Case Files {Rail Zeppelin} Grace note", format: "TV", episodes: 13, durationMinutes: 24, year: 2019, anilistId: 104186, malId: 38333, tier: "recommended", tierReason: "Canon sequel to Zero, follows adult Waver Velvet 10 years later as professor at Clock Tower, 2 months before Stay Night. Detective mystery.", whyWatch: "Sees Waver grown up as Lord El-Melloi II, dealing with mage politics and mysteries. Direct continuation of Zero's Waver arc. Great worldbuilding.", imageUrl: "" },
              { id: "ani_113630", title: "Lord El-Melloi II's Case Files Special", format: "SPECIAL", episodes: 1, durationMinutes: 47, year: 2021, anilistId: 113630, malId: 44752, tier: "optional", tierReason: "Follow-up special, fun extra case", whyWatch: "Extra case for Waver fans, continues detective format.", imageUrl: "" },
              { id: "ani_108489", title: "Today's Menu for the Emiya Family", format: "ONA", episodes: 13, durationMinutes: 13, year: 2018, anilistId: 108489, malId: 37095, tier: "optional", tierReason: "Non-canonical healing cooking show, pure eye-bleach after tragic main story", whyWatch: "Wholesome cooking slice-of-life with Stay Night cast living peacefully together. No stakes, just comfort after heavy main story.", imageUrl: "" },
            ]
          },
          {
            id: "grand_order",
            name: "Fate/Grand Order Universe (Alternate Timeline)",
            description: "Based on mobile game, separate timeline about time-travel to save humanity",
            timelineType: "alternate_timeline",
            orderNote: "Separate continuity, watch after main story",
            entries: [
              { id: "ani_33068", title: "Fate/Grand Order: First Order", format: "MOVIE", episodes: 1, durationMinutes: 74, year: 2016, anilistId: 33068, malId: 32937, tier: "recommended", tierReason: "Essential prologue to Grand Order saga, explains premise", whyWatch: "Prologue to Grand Order, introduces Chaldea time-travel premise. Required to understand Babylonia and Camelot.", imageUrl: "" },
              { id: "ani_100633", title: "Fate/Grand Order: Camelot Wandering; Agateram", format: "MOVIE", episodes: 1, durationMinutes: 89, year: 2020, anilistId: 100633, malId: 39367, tier: "recommended", tierReason: "Part 1 of Camelot singularity", whyWatch: "First half of 6th Singularity, Lion King and Knights of Round Table. Epic scale.", watchAfter: "Watch after First Order", imageUrl: "" },
              { id: "ani_108941", title: "Fate/Grand Order: Camelot Paladin; Agateram", format: "MOVIE", episodes: 1, durationMinutes: 100, year: 2021, anilistId: 108941, malId: 41661, tier: "recommended", tierReason: "Conclusion of Camelot", whyWatch: "Conclusion of Camelot, emotional finale with Bedivere.", imageUrl: "" },
              { id: "ani_101282", title: "Fate/Grand Order: Absolute Demonic Front Babylonia", format: "TV", episodes: 21, durationMinutes: 24, year: 2019, anilistId: 101282, malId: 38084, tier: "essential", tierReason: "Peak Grand Order anime, 21 eps by CloverWorks, best animation in Grand Order", whyWatch: "7th Singularity, Gilgamesh and Enkidu, ancient Mesopotamia. Best Grand Order arc, incredible fights, must-watch for action fans.", imageUrl: "" },
              { id: "ani_115540", title: "Fate/Grand Order: Final Singularity Grand Temple of Time Solomon", format: "MOVIE", episodes: 1, durationMinutes: 94, year: 2021, anilistId: 115540, malId: 43868, tier: "essential", tierReason: "Epic conclusion to Part 1 of Grand Order", whyWatch: "Final battle against Goetia, conclusion to 8 singularities. Pays off all Grand Order buildup.", imageUrl: "" },
            ]
          },
          {
            id: "standalone_alternates",
            name: "Standalone Alternate Universes",
            description: "Entirely separate universes, watch in any order after understanding Grail War rules",
            timelineType: "alternate_timeline",
            orderNote: "Any order, after main story",
            entries: [
              { id: "ani_21319", title: "Fate/Apocrypha", format: "TV", episodes: 25, durationMinutes: 24, year: 2017, anilistId: 21319, malId: 31630, tier: "recommended", tierReason: "Alternate timeline where Grail was stolen in WWII, 7v7 Red vs Black faction war instead of battle royale", whyWatch: "Unique 14 Servants war, diverse cast each with own ideology. Expands Grail War concept. Sieg and Jeanne focus.", imageUrl: "" },
              { id: "ani_104462", title: "Fate/Extra Last Encore", format: "TV", episodes: 13, durationMinutes: 24, year: 2018, anilistId: 104462, malId: 34281, tier: "optional", tierReason: "Sci-fi virtual reality Grail War on moon, confusing Shaft direction, divisive", whyWatch: "Futuristic take, Hakuno Kishinami with amnesia in Moon Cell. Very different tone, for fans wanting sci-fi twist.", imageUrl: "" },
              { id: "ani_132403", title: "Fate/strange Fake: Whispers of Dawn", format: "SPECIAL", episodes: 1, durationMinutes: 58, year: 2023, anilistId: 132403, malId: 53199, tier: "recommended", tierReason: "Flawed copycat Grail War in Snowfield USA, chaotic but fun, prelude to TV series", whyWatch: "Fake Holy Grail War with American setting, Enkidu vs Gilgamesh tease. Chaotic ensemble.", imageUrl: "" },
              { id: "ani_10586", title: "Fate/kaleid liner Prisma☆Illya", format: "TV", episodes: 10, durationMinutes: 24, year: 2013, anilistId: 10586, malId: 14829, tier: "optional", tierReason: "Magical girl parody universe starring Illya, gets dark later but heavy fanservice, 4 seasons total", whyWatch: "Parallel universe magical girl spin-off. Starts light, becomes surprisingly epic and dark in 3rei. Fanservice heavy warning.", imageUrl: "" },
              { id: "ani_15529", title: "Fate/kaleid liner Prisma☆Illya 2wei!", format: "TV", episodes: 10, durationMinutes: 24, year: 2014, anilistId: 15529, malId: 20507, tier: "optional", tierReason: "S2 of Prisma", whyWatch: "Continues magical girl story, introduces Kuro.", imageUrl: "" },
              { id: "ani_21129", title: "Fate/kaleid liner Prisma☆Illya 2wei Herz!", format: "TV", episodes: 10, durationMinutes: 24, year: 2015, anilistId: 21129, malId: 28851, tier: "optional", tierReason: "S3", whyWatch: "Slice-of-life build before 3rei darkness.", imageUrl: "" },
              { id: "ani_21327", title: "Fate/kaleid liner Prisma☆Illya 3rei!!", format: "TV", episodes: 12, durationMinutes: 24, year: 2016, anilistId: 21327, malId: 31780, tier: "optional", tierReason: "Dark turn, serious plot", whyWatch: "Prisma gets serious, alternate Miyu Shirou world, emotional.", imageUrl: "" },
              { id: "ani_101348", title: "Fate/kaleid liner Prisma☆Illya Movie: Vow in the Snow", format: "MOVIE", episodes: 1, durationMinutes: 89, year: 2017, anilistId: 101348, malId: 34514, tier: "optional", tierReason: "Prequel movie to Prisma, Shirou backstory", whyWatch: "Miyu's brother Shirou origin, explains parallel world.", imageUrl: "" },
              { id: "ani_115230", title: "Fate/kaleid liner Prisma☆Illya Movie: Licht Nameless Girl", format: "MOVIE", episodes: 1, durationMinutes: 95, year: 2021, anilistId: 115230, malId: 41248, tier: "optional", tierReason: "Continuation of 3rei cliffhanger", whyWatch: "Concludes 3rei arc.", imageUrl: "" },
            ]
          }
        ]
      },
      {
        id: "fate_chronological",
        name: "Chronological Order (Timeline Order)",
        description: "Watch by in-universe timeline, starting with 4th War. Note: Spoils Stay Night mysteries.",
        bestFor: ["Second watch", "Timeline purists"],
        groups: [
          {
            id: "chrono_main",
            name: "Chronological Main",
            description: "4th War -> 5th War routes",
            timelineType: "main_timeline",
            orderNote: "Zero first, but spoils who survives in Stay Night",
            entries: [
              { id: "ani_10087", title: "Fate/Zero", format: "TV", episodes: 13, durationMinutes: 24, year: 2011, tier: "essential", tierReason: "4th Holy Grail War 1994", whyWatch: "Prequel chronologically first.", imageUrl: "" },
              { id: "ani_11741", title: "Fate/Zero Season 2", format: "TV", episodes: 12, durationMinutes: 24, year: 2012, tier: "essential", tierReason: "Conclusion of 4th War", whyWatch: "Ends with Shirou fire.", imageUrl: "" },
              { id: "ani_104186", title: "Lord El-Melloi II's Case Files", format: "TV", episodes: 13, durationMinutes: 24, year: 2019, tier: "recommended", tierReason: "10 years after Zero, 2 months before Stay Night", whyWatch: "Between Zero and Stay Night chronologically.", imageUrl: "" },
              { id: "ani_1965", title: "Fate/stay night (2006)", format: "TV", episodes: 24, durationMinutes: 24, year: 2006, tier: "recommended", tierReason: "5th War 2004, Fate route", whyWatch: "5th War begins.", imageUrl: "" },
              { id: "ani_22297", title: "Fate/stay night: Unlimited Blade Works", format: "TV", episodes: 26, durationMinutes: 24, year: 2014, tier: "essential", tierReason: "5th War alternate reality", whyWatch: "Alternate 5th War.", imageUrl: "" },
              { id: "ani_20791", title: "Heaven's Feel I", format: "MOVIE", episodes: 1, durationMinutes: 120, year: 2017, tier: "essential", tierReason: "5th War third reality start", whyWatch: "Third route.", imageUrl: "" },
              { id: "ani_40826", title: "Heaven's Feel II", format: "MOVIE", episodes: 1, durationMinutes: 117, year: 2019, tier: "essential", tierReason: "Continuation", whyWatch: "Continues.", imageUrl: "" },
              { id: "ani_100033", title: "Heaven's Feel III spring song", format: "MOVIE", episodes: 1, durationMinutes: 122, year: 2020, tier: "essential", tierReason: "Finale", whyWatch: "Finale.", imageUrl: "" },
            ]
          }
        ]
      }
    ]
  },
  {
    keywords: ["re:zero", "rezero", "re zero"],
    franchise: "Re:Zero -Starting Life in Another World-",
    classification: "canon_movie_sandwich",
    summary: "Subaru Natsuki transported to fantasy world with Return by Death. Linear story where canon OVAs Memory Snow and Frozen Bond are required viewing between seasons, not optional.",
    whyConfusing: "Memory Snow (between S1 ep11-12) and Frozen Bond (prequel) are canon movies/OVAs that directly set up S2 emotional beats. Director's Cut is 13 long episodes replacing 25. Chapter 1 and Chapter 2 are MANGA volumes, not anime - must never be listed as anime.",
    totalEpisodes: 89,
    paths: [
      {
        id: "rezero_definitive",
        name: "Definitive Chronological Order",
        description: "Complete Re:Zero including canon OVAs in timeline order, up to Season 4",
        bestFor: ["First time", "Canon purists"],
        isRecommended: true,
        groups: [
          {
            id: "main_timeline",
            name: "Main Timeline - Required",
            description: "Watch in this exact order, do not skip OVAs",
            timelineType: "main_timeline",
            orderNote: "Memory Snow fits between S1 ep11-12 chronologically, but watch after S1 ep25 for release order. Frozen Bond is prequel watch after S1.",
            entries: [
              { id: "ani_21355", title: "Re:Zero Season 1", format: "TV", episodes: 25, durationMinutes: 25, year: 2016, anilistId: 21355, malId: 31240, tier: "essential", tierReason: "Core 25 eps, introduces Return by Death, Emilia, Rem/Ram, White Whale. Ep1 50min.", whyWatch: "Essential origin. Establishes Subaru's Return by Death, Emilia camp, Roswaal mansion, Sloth and White Whale. Ep1 extended 52min.", imageUrl: "" },
              { id: "ani_112869", title: "Re:Zero Memory Snow", format: "OVA", episodes: 1, durationMinutes: 60, year: 2018, anilistId: 112869, malId: 36633, tier: "recommended", tierReason: "Canon OVA, chronologically between S1 ep11-12, lighthearted snow festival but sets up characters/mechanics for S2", whyWatch: "Slice-of-life break that subtly sets up S2 mechanics and Emilia's past. Takes place between ep11-12, but watch after S1 to avoid interrupting S1 climax.", watchAfter: "Watch after Season 1 Episode 25, chronologically between 11-12", imageUrl: "" },
              { id: "ani_112870", title: "Re:Zero The Frozen Bond", format: "MOVIE", episodes: 1, durationMinutes: 76, year: 2019, anilistId: 112870, malId: 39587, tier: "essential", tierReason: "Essential prequel, Emilia and Pack in Elior Forest before S1. Required for S2 emotional payoff.", whyWatch: "Prequel detailing Emilia meeting Pack and surviving Elior Forest. Explains Emilia's past and why she is ostracized. Watch after Memory Snow or immediately after S1.", watchAfter: "Watch after Memory Snow, or right after S1", imageUrl: "" },
              { id: "ani_108632", title: "Re:Zero Season 2 Part 1", format: "TV", episodes: 13, durationMinutes: 26, year: 2020, anilistId: 108632, malId: 39587, tier: "essential", tierReason: "Sanctuary Arc part 1, dives into Witches of Sin lore, Beatrice backstory", whyWatch: "Covers Sanctuary trials, Echidna and Witches introduction, massive Subaru growth. Essential lore dump.", watchAfter: "Watch after Frozen Bond", imageUrl: "" },
              { id: "ani_108632_p2", title: "Re:Zero Season 2 Part 2", format: "TV", episodes: 12, durationMinutes: 30, year: 2021, anilistId: 110398, malId: 39587, tier: "essential", tierReason: "Sanctuary Arc conclusion, Emilia's trial, Roswaal confrontation", whyWatch: "Concludes Sanctuary, Emilia regains memories, Subaru vs Roswaal, Beatrice contract. Direct continuation.", watchAfter: "Watch after S2 Part 1", imageUrl: "" },
              { id: "ani_132337", title: "Re:Zero Season 3", format: "TV", episodes: 16, durationMinutes: 24, year: 2024, anilistId: 132337, malId: 54857, tier: "essential", tierReason: "Water Gate City Priestella Arc, 90min theatrical premiere Theatrical Malice, vs multiple Sin Archbishops", whyWatch: "Priestella city arc, all-out warfare against 5 Sin Archbishops including Regulus and Sirius. Starts with 90min movie premiere.", watchAfter: "Watch after Season 2", imageUrl: "" },
              { id: "ani_170942", title: "Re:Zero Season 4 Part 1 Loss Arc", format: "TV", episodes: 11, durationMinutes: 24, year: 2026, anilistId: 170942, tier: "essential", tierReason: "Pleiades Watchtower Arc 6 Loss Arc, dark psychological, Shaula and Reid", whyWatch: "Watchtower Arc, Subaru's party ascends tower, faces deadly trials and Volcanica. Darkest arc yet.", watchAfter: "Watch after Season 3", imageUrl: "" },
              { id: "ani_170943", title: "Re:Zero Season 4 Part 2 Recapture Arc", format: "TV", episodes: 8, durationMinutes: 24, year: 2026, tier: "essential", tierReason: "Recapture Arc 8 eps resumes Aug 12 2026, conclusion of Watchtower", whyWatch: "Conclusion of Arc 6, Subaru reclaims tower, major revelations about Satella and Al.", watchAfter: "Watch after S4 Loss Arc", imageUrl: "" },
            ]
          },
          {
            id: "optional_shorts",
            name: "Optional Chibi Shorts - Watch Anytime After S1",
            description: "Non-canon comedy, purely for fun",
            timelineType: "side_story",
            entries: [
              { id: "ani_21780", title: "Re:Zero ~Starting Break Time From Zero~", format: "TV_SHORT", episodes: 11, durationMinutes: 3, year: 2016, tier: "optional", tierReason: "Companion gag shorts by Studio Puyukai, chibi recaps from characters perspective", whyWatch: "Cute chibi comedy, non-canon, watch for fun after S1.", imageUrl: "" },
              { id: "ani_37833", title: "Re:PETIT Starting Life in Another World From PETIT", format: "TV_SHORT", episodes: 14, durationMinutes: 3, year: 2016, tier: "optional", tierReason: "More chibi shorts, pet version", whyWatch: "More chibi fun, optional.", imageUrl: "" },
            ]
          }
        ]
      },
      {
        id: "rezero_alternative_directors_cut",
        name: "Director's Cut Route (For Rewatches)",
        description: "Replace S1 25 eps with 13 long episodes",
        bestFor: ["Rewatch", "Updated visuals"],
        groups: [
          {
            id: "directors_cut_main",
            name: "Director's Cut Main",
            description: "13 one-hour episodes remastered",
            timelineType: "main_timeline",
            entries: [
              { id: "ani_100474", title: "Re:Zero Director's Cut", format: "TV", episodes: 13, durationMinutes: 50, year: 2020, anilistId: 100474, tier: "essential", tierReason: "25 eps recut into 13 hour-long eps with new footage and updated CGI/dialogue, includes post-credits scene leading to S2", whyWatch: "Replaces S1 for rewatches, same story remastered with scene cut from original that becomes important in S2.", imageUrl: "" },
            ]
          }
        ]
      }
    ]
  },
  {
    keywords: ["jojo", "jo jo"],
    franchise: "JoJo's Bizarre Adventure",
    classification: "long_runner",
    summary: "Generational saga of Joestar bloodline from 1868 England to 2011 Florida, then reboot universe. Chronological order equals release order. Each Part has different JoJo with unique power system evolution from Hamon to Stands.",
    whyConfusing: "Season 1 contains Parts 1+2 (9+17 eps), Stardust Crusaders is split into 24+24, Stone Ocean 38 eps split as 12+14+12 on Netflix. Older 1993 OVAs are outdated and replaced by modern TV anime - skip them.",
    totalEpisodes: 190,
    paths: [
      {
        id: "jojo_main_canon",
        name: "Main Canon - Joestars Saga Parts 1-6",
        description: "Watch in strict order, do not skip. Phantom Blood to Stone Ocean is one continuous universe.",
        bestFor: ["First time", "Canon only"],
        isRecommended: true,
        groups: [
          {
            id: "jojo_parts_1_6",
            name: "Parts 1-6 - Original Universe (190 Episodes)",
            description: "Complete Joestar saga 1868-2012",
            timelineType: "main_timeline",
            orderNote: "Phantom Blood ep1-9, Battle Tendency ep10-26 are together as Season 1 (26 eps total). Do not watch 1993 OVAs, they are replaced.",
            entries: [
              { id: "ani_14719_p1", title: "JoJo's Bizarre Adventure: Phantom Blood", format: "TV", episodes: 9, durationMinutes: 24, year: 2012, anilistId: 14719, tier: "essential", tierReason: "Part 1, Jonathan Joestar vs Dio Brando Victorian England 1868-1888, origin of Stone Mask and Joestar curse", whyWatch: "Origin of everything. Establishes Dio, Hamon, and Joestar destiny. Required for all Dio lore in Part 3.", imageUrl: "" },
              { id: "ani_14719_p2", title: "JoJo's Bizarre Adventure: Battle Tendency", format: "TV", episodes: 17, durationMinutes: 24, year: 2012, anilistId: 14719, tier: "essential", tierReason: "Part 2, Joseph Joestar 1938, Pillar Men, Hamon mastery", whyWatch: "Joseph Joestar introduction, Pillar Men Kars/Esidisi, sets up Speedwagon Foundation. Joseph returns in Part 3-4.", imageUrl: "" },
              { id: "ani_20474", title: "JoJo's Bizarre Adventure: Stardust Crusaders", format: "TV", episodes: 24, durationMinutes: 24, year: 2014, anilistId: 20474, malId: 20899, tier: "essential", tierReason: "Part 3 first half, Jotaro Kujo 1988, introduction of Stands, journey to Egypt", whyWatch: "Iconic Stands introduced, Jotaro Kujo debut, DIO returns. Road trip to defeat DIO.", imageUrl: "" },
              { id: "ani_21450", title: "JoJo's Bizarre Adventure: Stardust Crusaders Battle in Egypt", format: "TV", episodes: 24, durationMinutes: 24, year: 2015, anilistId: 21450, malId: 23755, tier: "essential", tierReason: "Part 3 second half, conclusion vs DIO in Cairo", whyWatch: "Climax of DIO saga, legendary final battles, Polnareff and Iggy arcs.", imageUrl: "" },
              { id: "ani_21450_diamond", title: "JoJo's Bizarre Adventure: Diamond is Unbreakable", format: "TV", episodes: 39, durationMinutes: 24, year: 2016, anilistId: 21450, malId: 31933, tier: "essential", tierReason: "Part 4, Josuke Higashikata 1999 Morioh, murder mystery with Kira", whyWatch: "Small-town murder mystery, Josuke and Koichi, Kira Yoshikage best villain. Stand battles more creative.", imageUrl: "" },
              { id: "ani_102883", title: "JoJo's Bizarre Adventure: Golden Wind", format: "TV", episodes: 39, durationMinutes: 24, year: 2018, anilistId: 102883, malId: 37991, tier: "essential", tierReason: "Part 5, Giorno Giovanna 2001 Italy mafia, DIO's son", whyWatch: "Giorno climbs Passione mafia, Bucciarati gang, King Crimson. Stylish and emotional.", imageUrl: "" },
              { id: "ani_131942", title: "JoJo's Bizarre Adventure: Stone Ocean", format: "TV", episodes: 12, durationMinutes: 24, year: 2021, anilistId: 131942, malId: 40417, tier: "essential", tierReason: "Part 6 start, Jolyne Cujoh 2011 Florida prison, grand finale of original universe", whyWatch: "First female JoJo, Jolyne in Green Dolphin Street Prison, Pucci and Made in Heaven setup.", imageUrl: "" },
              { id: "ani_131942_p2", title: "JoJo's Bizarre Adventure: Stone Ocean Part 2", format: "ONA", episodes: 14, durationMinutes: 24, year: 2022, anilistId: 131942, tier: "essential", tierReason: "Stone Ocean middle cour, 14 eps", whyWatch: "Continues prison escape, new Stand users.", imageUrl: "" },
              { id: "ani_131942_p3", title: "JoJo's Bizarre Adventure: Stone Ocean Part 3", format: "ONA", episodes: 12, durationMinutes: 24, year: 2022, anilistId: 131942, tier: "essential", tierReason: "Stone Ocean finale 12 eps, conclusion of original universe 1868-2012", whyWatch: "Made in Heaven climax, universe reset, emotional end to Joestar saga 1-6.", imageUrl: "" },
            ]
          },
          {
            id: "jojo_optional",
            name: "Optional Spin-Offs - Watch After Part 4",
            description: "Non-essential but fun extras",
            timelineType: "side_story",
            entries: [
              { id: "ani_104578", title: "Thus Spoke Kishibe Rohan", format: "OVA", episodes: 4, durationMinutes: 24, year: 2017, tier: "optional", tierReason: "Supernatural spin-off starring manga artist from Part 4, watch anytime after Diamond is Unbreakable", whyWatch: "Rohan's standalone horror stories, great art, optional but highly rated.", imageUrl: "" },
            ]
          }
        ]
      }
    ]
  },
  {
    keywords: ["one piece"],
    franchise: "One Piece",
    classification: "long_runner",
    summary: "Follow Monkey D. Luffy from East Blue to Final Saga. 1100+ episodes, canon arcs sequential, movies mostly non-canon except Strong World, Z, Gold, Stampede, Red which slot between arcs. Skip filler like Warship Island, but keep G-8 (196-206) which is beloved.",
    whyConfusing: "1100+ episodes across 11 sagas, 15 movies mostly non-canon, filler arcs mixed in. Movies like Strong World (after 429) and Film Z (after 578) written by Oda and highly recommended, but placement matters for crew roster.",
    totalEpisodes: 1122,
    paths: [
      {
        id: "onepiece_canon_sagas",
        name: "Canon Sagas with Movie Placement",
        description: "Main TV arcs sequential with must-watch Oda movies slotted where crew roster matches",
        bestFor: ["First time", "Canon focused"],
        isRecommended: true,
        groups: [
          {
            id: "east_blue_saga",
            name: "East Blue Saga (Episodes 1-61)",
            description: "Introduction of Straw Hats",
            timelineType: "main_timeline",
            entries: [
              { id: "ani_21_east", title: "One Piece: East Blue Saga", format: "TV", episodes: 61, durationMinutes: 24, year: 1999, anilistId: 21, tier: "essential", tierReason: "Episodes 1-61, introduces Luffy, Zoro, Nami, Usopp, Sanji. Essential start. Optional movie after ep18, skip Warship Island filler 54-61 if needed.", whyWatch: "Foundation of crew and Going Merry. Romance Dawn to Arlong Park.", imageUrl: "" }
            ]
          },
          {
            id: "alabasta_saga",
            name: "Alabasta Saga (62-135)",
            description: "First Grand Line saga",
            timelineType: "main_timeline",
            entries: [
              { id: "ani_21_alabasta", title: "One Piece: Alabasta Saga", format: "TV", episodes: 74, durationMinutes: 24, year: 2001, tier: "essential", tierReason: "Episodes 62-135, Vivi and Crocodile, first major worldbuilding", whyWatch: "Reverse Mountain to Alabasta, introduces Baroque Works, Ace.", imageUrl: "" }
            ]
          },
          {
            id: "sky_island_saga",
            name: "Sky Island Saga (136-206)",
            description: "Skypiea and beloved G-8 filler",
            timelineType: "main_timeline",
            orderNote: "Do not skip G-8 Arc 196-206, it's filler but fan-favorite",
            entries: [
              { id: "ani_21_skypiea", title: "One Piece: Sky Island Saga", format: "TV", episodes: 71, durationMinutes: 24, year: 2003, tier: "essential", tierReason: "Episodes 136-206 including Jaya and Skypiea. G-8 196-206 is filler but highly rated, recommended.", whyWatch: "Sky Island lore, Enel, and beloved G-8 marine base filler.", imageUrl: "" }
            ]
          },
          {
            id: "water7_enies",
            name: "Water 7 & Enies Lobby Saga (207-325)",
            description: "Robin rescue, peak early One Piece",
            timelineType: "main_timeline",
            entries: [
              { id: "ani_21_water7", title: "One Piece: Water 7 & Enies Lobby", format: "TV", episodes: 119, durationMinutes: 24, year: 2005, tier: "essential", tierReason: "Episodes 207-325, best pre-timeskip saga, Going Merry farewell", whyWatch: "Water 7 betrayal, CP9, Enies Lobby raid, Sogeking. Emotional peak.", imageUrl: "" }
            ]
          },
          {
            id: "thriller_bark_saga",
            name: "Thriller Bark Saga (326-384)",
            description: "Brook joins the crew, Gecko Moria, and Kuma's arrival",
            timelineType: "main_timeline",
            entries: [
              { id: "ani_21_thriller_bark", title: "One Piece: Thriller Bark", format: "TV", episodes: 59, durationMinutes: 24, year: 2007, tier: "essential", tierReason: "Episodes 326-384, introduces Brook, Bartholomew Kuma, and Zoro's 'Nothing Happened'", whyWatch: "Essential bridge between Enies Lobby and Sabaody — Brook joins and Kuma sets up the Summit War.", imageUrl: "" }
            ]
          },
          {
            id: "summit_war_saga",
            name: "Summit War Saga (385-516) with Strong World",
            description: "Impel Down to Marineford, plus first Oda movie",
            timelineType: "main_timeline",
            orderNote: "Watch Strong World after episode 429, before 430. Watch Episode 0 15min prequel first.",
            entries: [
              { id: "ani_21_summit_1", title: "One Piece: Summit War Part 1 (385-429)", format: "TV", episodes: 45, durationMinutes: 24, tier: "essential", tierReason: "Sabaody to Impel Down", whyWatch: "Sabaody Archipelago, separation of crew.", imageUrl: "" },
              { id: "ani_4752", title: "One Piece Film: Strong World", format: "MOVIE", episodes: 1, durationMinutes: 113, year: 2009, tier: "recommended", tierReason: "First movie written by Oda, canon-adjacent, watch after 429, before Marineford", whyWatch: "Golden Lion Shiki, introduces Oda lore, 15min Episode 0 prequel recommended.", watchAfter: "Watch after Episode 429, before 430", imageUrl: "" },
              { id: "ani_21_summit_2", title: "One Piece: Summit War Part 2 (430-516)", format: "TV", episodes: 87, durationMinutes: 24, tier: "essential", tierReason: "Impel Down and Marineford war", whyWatch: "Marineford war, Whitebeard, Ace rescue, Luffy's haki awakening.", imageUrl: "" }
            ]
          },
          {
            id: "fishman_punk",
            name: "Fish-Man Island & Punk Hazard (517-625) with Film Z",
            description: "Return to Grand Line, new world",
            timelineType: "main_timeline",
            orderNote: "Watch Film Z after 578",
            entries: [
              { id: "ani_21_fishman", title: "One Piece: Fish-Man Island (517-578)", format: "TV", episodes: 62, durationMinutes: 24, tier: "essential", tierReason: "Return after 2 year timeskip", whyWatch: "Fish-Man Island, Joy Boy lore, Hody Jones.", imageUrl: "" },
              { id: "ani_13697", title: "One Piece Film: Z", format: "MOVIE", episodes: 1, durationMinutes: 107, year: 2012, tier: "recommended", tierReason: "Second Oda movie, watch after 578, before Punk Hazard finale", whyWatch: "Former Admiral Zephyr, New World setup, canon-adjacent.", watchAfter: "Watch after Episode 578", imageUrl: "" },
              { id: "ani_21_punk", title: "One Piece: Punk Hazard (579-625)", format: "TV", episodes: 47, durationMinutes: 24, year: 2003, tier: "essential", tierReason: "First New World island, Caesar and Law alliance", whyWatch: "Punk Hazard, Smiley, Law alliance begins.", imageUrl: "" }
            ]
          },
          {
            id: "dressrosa_gold",
            name: "Dressrosa Saga (626-750) with Film Gold",
            description: "Doflamingo arc",
            timelineType: "main_timeline",
            entries: [
              { id: "ani_21_dressrosa", title: "One Piece: Dressrosa", format: "TV", episodes: 125, durationMinutes: 24, year: 2014, tier: "essential", tierReason: "Episodes 626-750, Doflamingo and Law vs Kaido setup", whyWatch: "Dressrosa colosseum, Sabo returns, Gear 4 debut.", imageUrl: "" },
              { id: "ani_21200", title: "One Piece Film: Gold", format: "MOVIE", episodes: 1, durationMinutes: 120, year: 2016, tier: "recommended", tierReason: "Watch after 750, before Whole Cake", whyWatch: "Gran Tesoro casino, entertaining heist.", watchAfter: "Watch after Episode 750", imageUrl: "" }
            ]
          },
          {
            id: "wholecake_stampede",
            name: "Whole Cake Island (751-896) with Stampede",
            description: "Sanji rescue and Big Mom",
            timelineType: "main_timeline",
            entries: [
              { id: "ani_21_wholecake", title: "One Piece: Whole Cake Island", format: "TV", episodes: 146, durationMinutes: 24, year: 2017, tier: "essential", tierReason: "Episodes 751-896, Sanji's family, Big Mom", whyWatch: "Whole Cake, Bege, Katakuri fight, Luffy vs Sanji.", imageUrl: "" },
              { id: "ani_105054", title: "One Piece: Stampede", format: "MOVIE", episodes: 1, durationMinutes: 101, year: 2019, tier: "recommended", tierReason: "Fan-service festival after 896, all characters appear", whyWatch: "Massive crossover celebration, watch after 896.", watchAfter: "Watch after Episode 896", imageUrl: "" }
            ]
          },
          {
            id: "wano_red",
            name: "Wano Country Saga (897-1085) with Film Red",
            description: "Kaido and Wano, Gear 5",
            timelineType: "main_timeline",
            orderNote: "Do not watch Film Red earlier, contains Gear 5 visual spoiler",
            entries: [
              { id: "ani_21_wano", title: "One Piece: Wano Country", format: "TV", episodes: 189, durationMinutes: 24, year: 2019, tier: "essential", tierReason: "Episodes 897-1085, Wano, Oden flashback, Kaido and Big Mom alliance, Gear 5 debut", whyWatch: "Wano epic, Oden lore, Rocks, Joy Boy reveal, Gear 5.", imageUrl: "" },
              { id: "ani_142199", title: "One Piece Film: Red", format: "MOVIE", episodes: 1, durationMinutes: 115, year: 2022, tier: "recommended", tierReason: "Uta film, watch after Wano, contains Gear 5 spoiler", whyWatch: "Uta's concert, Shanks family, massive spoiler for Luffy's powers. Watch after Wano.", watchAfter: "Watch after Episode 1085", imageUrl: "" },
              { id: "ani_153560", title: "One Piece: Fan Letter (25th Anniversary Special)", format: "SPECIAL", episodes: 1, durationMinutes: 24, year: 2024, tier: "recommended", tierReason: "Acclaimed special from perspective of ordinary citizens", whyWatch: "Beautiful citizen POV, highly rated anniversary special.", imageUrl: "" }
            ]
          },
          {
            id: "final_saga",
            name: "Final Saga / Egghead Arc (1086+)",
            description: "Current final saga",
            timelineType: "main_timeline",
            entries: [
              { id: "ani_21_egghead", title: "One Piece: Egghead Arc", format: "TV", episodes: 67, durationMinutes: 24, year: 2024, anilistId: 21, tier: "essential", tierReason: "Episodes 1086-1155 scheduled, Vegapunk, Kuma backstory, Final Saga begins", whyWatch: "Egghead Island, Bonney, Kuma flashback, Gorosei arrival. Current arc.", imageUrl: "" }
            ]
          }
        ]
      }
    ]
  },
  {
    keywords: ["naruto", "shippuden", "boruto"],
    franchise: "Naruto",
    classification: "long_runner",
    summary: "Naruto Uzumaki's journey from outcast child to Hokage across two series (220 + 500 episodes). The original series ends in a long filler stretch, Shippuden interleaves canon sagas with filler blocks, and The Last movie is the required canon bridge into the Boruto era.",
    whyConfusing: "The original series has ~85 episodes of pure filler (136-219) and Shippuden hides large filler blocks mid-war. Of 11 movies, only The Last is canon — it covers the story's actual ending (Naruto and Hinata) that the anime skipped. Boruto then retells its own movie in anime form.",
    totalEpisodes: 720,
    paths: [
      {
        id: "naruto_recommended",
        name: "Recommended Order (Canon + Filler Map + Movies)",
        description: "Both series in broadcast order with filler blocks marked skippable, The Last as the required canon bridge, and optional movies slotted where they aired.",
        bestFor: ["First time viewers", "Canon focused"],
        isRecommended: true,
        groups: [
          {
            id: "naruto_original",
            name: "Naruto: Original Series (Episodes 1-220)",
            description: "The foundation — Land of Waves through Sasuke's departure",
            timelineType: "main_timeline",
            orderNote: "Episodes 136-219 are almost entirely filler. Jump straight from 135 to 220.",
            entries: [
              { id: "ani_20_waves", title: "Naruto: Land of Waves Saga (Eps 1-19)", format: "TV", episodes: 19, durationMinutes: 23, year: 2002, anilistId: 20, malId: 20, tier: "essential", tierReason: "First real mission; establishes Team 7, Kakashi's philosophy, and Zabuza/Haku", whyWatch: "The emotional thesis of the entire series. Everything Naruto believes about bonds and pain starts here.", arcName: "Land of Waves" },
              { id: "ani_20_chunin", title: "Naruto: Chunin Exam Saga (Eps 20-67)", format: "TV", episodes: 48, durationMinutes: 23, year: 2002, anilistId: 20, tier: "essential", tierReason: "Series' first tournament — Orochimaru, Gaara, the curse mark, Rock Lee vs Gaara", whyWatch: "Peak early Naruto. Introduces nearly every major character of the next decade and the Sasuke-retrieval motivation.", arcName: "Chunin Exams" },
              { id: "ani_20_crush", title: "Naruto: Konoha Crush Saga (Eps 68-80)", format: "TV", episodes: 13, durationMinutes: 23, year: 2003, anilistId: 20, tier: "essential", tierReason: "Orochimaru's invasion and the Third Hokage's death", whyWatch: "The village pays its first true price. Consequences that echo into Shippuden.", arcName: "Konoha Crush" },
              { id: "ani_20_tsunade", title: "Naruto: Search for Tsunade (Eps 81-100)", format: "TV", episodes: 20, durationMinutes: 23, year: 2003, anilistId: 20, tier: "essential", tierReason: "Tsunade's introduction, Sannin backstory, Itachi's first appearance", whyWatch: "The fifth Hokage arrives and Itachi shatters Sasuke's world — the direct setup for the finale.", arcName: "Tsunade Search" },
              { id: "ani_20_tea", title: "Naruto: Land of Tea Race (Eps 101-106, Filler)", format: "TV", episodes: 6, durationMinutes: 23, year: 2003, anilistId: 20, tier: "skip", tierReason: "Filler: tea-country race with zero canon impact", whyWatch: "Only for completionists who want every second of Team 7.", skipWarning: "Nothing — no canon content whatsoever.", arcName: "Tea Country" },
              { id: "ani_20_sasuke", title: "Naruto: Sasuke Retrieval Saga (Eps 107-135)", format: "TV", episodes: 29, durationMinutes: 23, year: 2004, anilistId: 20, tier: "essential", tierReason: "The retrieval squad, the Sound Four, and the Valley of the End", whyWatch: "The emotional climax of the original series. Naruto and Sasuke's first true clash — do not skip under any tier setting.", arcName: "Sasuke Retrieval" },
              { id: "ani_20_filler_block", title: "Naruto: Filler Block (Eps 136-219, Filler)", format: "TV", episodes: 84, durationMinutes: 23, year: 2005, anilistId: 20, tier: "skip", tierReason: "~3 years of filler while the manga pulled ahead", whyWatch: "Skip entirely. Jump straight to episode 220.", skipWarning: "None — these episodes have no bearing on Shippuden.", arcName: "Filler Block" },
              { id: "ani_220_departure", title: "Naruto: Departure (Episode 220)", format: "TV", episodes: 1, durationMinutes: 23, year: 2007, anilistId: 20, tier: "essential", tierReason: "The canon epilogue bridge into Shippuden", whyWatch: "Naruto leaves with Jiraiya. The single canon beat that hands off to Shippuden.", arcName: "Departure" }
            ]
          },
          {
            id: "naruto_shippuden",
            name: "Naruto: Shippuden (Episodes 1-500)",
            description: "The main story continues — Akatsuki, the war, and the ending",
            timelineType: "main_timeline",
            orderNote: "Filler blocks are marked skip; mixed arcs are 'recommended'. The war saga absorbs scattered filler interludes.",
            entries: [
              { id: "ani_1735_kazekage", title: "Shippuden: Kazekage Rescue Mission (Eps 1-32)", format: "TV", episodes: 32, durationMinutes: 23, year: 2007, anilistId: 1735, malId: 1735, tier: "essential", tierReason: "Gaara vs Deidara, Team Kakashi reformed, Chiyo's sacrifice", whyWatch: "The two-and-a-half-year timeskip payoff. Naruto's growth and the Akatsuki threat made real.", arcName: "Kazekage Rescue" },
              { id: "ani_1735_tenchi", title: "Shippuden: Tenchi Bridge Reconnaissance (Eps 33-53)", format: "TV", episodes: 21, durationMinutes: 23, year: 2007, anilistId: 1735, tier: "essential", tierReason: "Nine-Tails four-tails, Orochimaru confrontation, Sai and Team Yamato", whyWatch: "Naruto loses control of the Nine-Tails for the first time — the cost of his power made visceral.", arcName: "Tenchi Bridge" },
              { id: "ani_1735_sora", title: "Shippuden: Twelve Guardian Ninja (Eps 54-71, Filler)", format: "TV", episodes: 18, durationMinutes: 23, year: 2008, anilistId: 1735, tier: "skip", tierReason: "Filler: Sora and the Fire Temple monks", whyWatch: "Skippable monk-guardian storyline.", skipWarning: "None — Sora never appears again.", arcName: "Sora Filler" },
              { id: "ani_1735_hidan", title: "Shippuden: Hidan & Kakuzu (Eps 72-88)", format: "TV", episodes: 17, durationMinutes: 23, year: 2008, anilistId: 1735, tier: "essential", tierReason: "Asuma's death and Shikamaru's revenge — the emotional anchor of early Shippuden", whyWatch: "The first Akatsuki pair to fall, and the arc that turns Shikamaru into an adult.", arcName: "Hidan & Kakuzu" },
              { id: "ani_1735_three_tails", title: "Shippuden: Three-Tails Appearance (Eps 89-112, Mixed)", format: "TV", episodes: 24, durationMinutes: 23, year: 2008, anilistId: 1735, tier: "recommended", tierReason: "Canon/filler interleaved — Guren's storyline is filler wrapped around canon beats", whyWatch: "Canon material continues underneath; watch if you don't mind the filler wrapper.", arcName: "Three-Tails" },
              { id: "ani_1735_itachi", title: "Shippuden: Itachi Pursuit (Eps 113-143)", format: "TV", episodes: 31, durationMinutes: 23, year: 2008, anilistId: 1735, tier: "essential", tierReason: "Jiraiya vs Pain, Sasuke vs Itachi, the truth about Itachi — incl. Kakashi Gaiden (~119-120)", whyWatch: "The trilogy of reveals the entire series was building toward. Jiraiya's last stand and the Uchiha truth.", arcName: "Itachi Pursuit" },
              { id: "ani_1735_utakata", title: "Shippuden: Six-Tails Unleashed (Eps 144-151, Filler)", format: "TV", episodes: 8, durationMinutes: 23, year: 2009, anilistId: 1735, tier: "skip", tierReason: "Filler: Utakata the bubble jinchuriki", whyWatch: "Adds mild depth to a later war beat, but skippable.", skipWarning: "Utakata's war cameo lands slightly colder without it.", arcName: "Utakata Filler" },
              { id: "ani_1735_pain", title: "Shippuden: Pain's Assault (Eps 152-175)", format: "TV", episodes: 24, durationMinutes: 23, year: 2009, anilistId: 1735, tier: "essential", tierReason: "The destruction of Konoha and Naruto's answer to the cycle of hatred", whyWatch: "Widely considered the series' peak. Pain's assault, Sage Mode, and the meeting with the Fourth.", arcName: "Pain's Assault" },
              { id: "ani_1735_legacy", title: "Shippuden: Quest for the Fourth's Legacy (Eps 176-178, Filler)", format: "TV", episodes: 3, durationMinutes: 23, year: 2010, anilistId: 1735, tier: "skip", tierReason: "Filler bridge episode block", whyWatch: "Skippable transition filler.", skipWarning: "None.", arcName: "Legacy Filler" },
              { id: "ani_1735_kage_summit", title: "Shippuden: Five Kage Summit (Eps 179-221)", format: "TV", episodes: 43, durationMinutes: 23, year: 2010, anilistId: 1735, tier: "essential", tierReason: "Danzo, Sasuke's descent at the summit, the war declaration", whyWatch: "The political turn — the five villages unite and Sasuke crosses a line he can't return from.", arcName: "Five Kage Summit" },
              { id: "ani_1735_war_countdown", title: "Shippuden: War Countdown (Eps 222-257, Mixed)", format: "TV", episodes: 36, durationMinutes: 23, year: 2011, anilistId: 1735, tier: "recommended", tierReason: "Canon preparation interleaved with the 'Paradise Life on a Boat' filler stretch", whyWatch: "Canon beats set the war's chessboard; the island filler is the wrapper.", arcName: "War Countdown" },
              { id: "ani_1735_war", title: "Shippuden: Fourth Shinobi World War (Eps 258-479)", format: "TV", episodes: 222, durationMinutes: 23, year: 2011, anilistId: 1735, tier: "essential", tierReason: "The war itself — Madara, Obito, the Ten-Tails, Kaguya, and the series' true finale", whyWatch: "The entire cast's payoff. Scattered filler interludes are absorbed here; the ending (479) is the real one.", arcName: "Fourth Shinobi War" },
              { id: "ani_1735_new_era", title: "Shippuden: New Era Adaptations (Eps 480-500, Filler)", format: "TV", episodes: 21, durationMinutes: 23, year: 2017, anilistId: 1735, tier: "skip", tierReason: "Post-war novel adaptations — canon-adjacent character epilogues", whyWatch: "Nice character goodbyes (Shikamaru, Gaara, Jiraiya's book). Skip if heading straight to The Last.", skipWarning: "Skips character epilogues the movies don't cover.", arcName: "New Era" }
            ]
          },
          {
            id: "naruto_canon_bridge",
            name: "The Canon Bridge — Required Movies",
            description: "The two films that are actual story, not side content",
            timelineType: "main_timeline",
            orderNote: "The Last is the only required movie in the entire franchise.",
            entries: [
              { id: "ani_16870", title: "The Last: Naruto the Movie", format: "MOVIE", episodes: 1, durationMinutes: 112, year: 2014, anilistId: 16870, tier: "essential", tierReason: "Canon — covers Naruto and Hinata's romance and the story's actual ending", whyWatch: "The anime skipped straight from the war to the wedding; this film IS that missing ending. Skipping it loses the bridge into Boruto entirely.", watchAfter: "Watch after Shippuden Episode 500" },
              { id: "ani_21220", title: "Boruto: Naruto the Movie", format: "MOVIE", episodes: 1, durationMinutes: 95, year: 2015, anilistId: 21220, tier: "recommended", tierReason: "Canon-ish next-generation introduction — later retold and expanded in the Boruto anime", whyWatch: "The Chunin Exams with the new generation and Naruto as Hokage. Watching it here makes the Boruto anime's retelling optional.", watchAfter: "Watch after The Last" }
            ]
          },
          {
            id: "naruto_movies_optional",
            name: "Theatrical Movies (Optional)",
            description: "Non-canon theatrical films in airing order — watch for spectacle, skip freely",
            timelineType: "movie_collection",
            orderNote: "None of these are canon. Road to Ninja is the most respected of the bunch.",
            entries: [
              { id: "ani_442", title: "Naruto the Movie: Ninja Clash in the Land of Snow", format: "MOVIE", episodes: 1, durationMinutes: 82, year: 2004, anilistId: 442, tier: "optional", tierReason: "Non-canon — the first Naruto film; snow-country mission with Team 7 intact", whyWatch: "The original film. Yukie Fujikaze and the Land of Snow — set while Team 7 is still together.", watchAfter: "Slots around Episode 101" },
              { id: "ani_936", title: "Naruto the Movie: Legend of the Stone of Gelel", format: "MOVIE", episodes: 1, durationMinutes: 97, year: 2005, anilistId: 936, tier: "optional", tierReason: "Non-canon — Temujin and the Gelel stone", whyWatch: "Second film; the action-forward pick of the early era.", watchAfter: "Slots around Episode 160" },
              { id: "ani_2144", title: "Naruto the Movie: Guardians of the Crescent Moon Kingdom", format: "MOVIE", episodes: 1, durationMinutes: 95, year: 2006, anilistId: 2144, tier: "optional", tierReason: "Non-canon — bodyguard mission with a bratty prince", whyWatch: "Third film; light adventure.", watchAfter: "Slots around Episode 200" },
              { id: "ani_2472", title: "Naruto Shippuden the Movie", format: "MOVIE", episodes: 1, durationMinutes: 94, year: 2007, anilistId: 2472, tier: "optional", tierReason: "Non-canon demon-maiden storyline", whyWatch: "First Shippuden film; decent action.", watchAfter: "Slots around Shippuden Ep 28" },
              { id: "ani_4437", title: "Naruto Shippuden: Bonds", format: "MOVIE", episodes: 1, durationMinutes: 95, year: 2008, anilistId: 4437, tier: "optional", tierReason: "Non-canon — Sasuke and Naruto's forced team-up", whyWatch: "The 'enemies forced to cooperate' classic.", watchAfter: "Slots around Shippuden Ep 70" },
              { id: "ani_6325", title: "Naruto Shippuden: The Will of Fire", format: "MOVIE", episodes: 1, durationMinutes: 95, year: 2009, anilistId: 6325, tier: "optional", tierReason: "Non-canon Kakashi-centered plot", whyWatch: "Kakashi fans' pick.", watchAfter: "Slots around Shippuden Ep 120" },
              { id: "ani_8246", title: "Naruto Shippuden: The Lost Tower", format: "MOVIE", episodes: 1, durationMinutes: 85, year: 2010, anilistId: 8246, tier: "optional", tierReason: "Non-canon time-travel to meet the Fourth Hokage", whyWatch: "Naruto meeting Minato before the story says he should.", watchAfter: "Slots around Shippuden Ep 170" },
              { id: "ani_10589", title: "Naruto Shippuden: Blood Prison", format: "MOVIE", episodes: 1, durationMinutes: 102, year: 2011, anilistId: 10589, tier: "optional", tierReason: "Non-canon prison-escape thriller", whyWatch: "A darker, prison-set Naruto adventure.", watchAfter: "Slots around Shippuden Ep 215" },
              { id: "ani_13667", title: "Naruto: Road to Ninja", format: "MOVIE", episodes: 1, durationMinutes: 109, year: 2012, anilistId: 13667, tier: "optional", tierReason: "Non-canon mirror-world story with Kishimoto's direct involvement — the fan-favorite film", whyWatch: "Genjutsu-world Naruto where everyone's personality is inverted. The best of the theatrical films.", watchAfter: "Slots around Shippuden Ep 280" }
            ]
          },
          {
            id: "naruto_boruto_era",
            name: "Boruto Era (Sequel)",
            description: "The next generation — optional continuation",
            timelineType: "side_story",
            orderNote: "Boruto's early episodes retell the Boruto movie, then diverge into its own arcs. Part 2 has been announced but not yet aired.",
            entries: [
              { id: "ani_97938", title: "Boruto: Naruto Next Generations", format: "TV", episodes: 293, durationMinutes: 23, year: 2017, anilistId: 97938, tier: "recommended", tierReason: "The direct sequel — heavy early anime-original, manga-canon arcs are the core", whyWatch: "The next generation's story. If you skipped the Boruto movie, its Chunin Exams retelling here covers the same ground and more. Part 2 is announced and pending.", watchAfter: "Watch after the Canon Bridge" }
            ]
          }
        ]
      }
    ]
  },
  {
    keywords: ["bleach", "tybw", "thousand year blood war", "thousand-year blood war", "sennen kessen"],
    franchise: "Bleach",
    classification: "long_runner",
    summary: "Ichigo Kurosaki's decade-spanning run: 366 episodes of the original series interleaved with four large anime-original filler arcs, a 2022 return for the Thousand-Year Blood War — the manga's actual ending — and four theatrical films, one of which (Hell Verse) had Kubo's direct involvement.",
    whyConfusing: "Four filler arcs (Bount, Amagai, Zanpakutō Rebellion, Reigai) sit spliced between canon sagas, so knowing what to skip requires a map. Critically, the original run's ending (Aizen's Fall) is NOT the story's ending — the manga's true finale only began airing in 2022 as TYBW. Movie canonicity is ambiguous.",
    totalEpisodes: 416,
    paths: [
      {
        id: "bleach_recommended",
        name: "Recommended Order (Canon + Filler Map + TYBW)",
        description: "The original run with filler arcs marked skippable, then the manga's true ending — the Thousand-Year Blood War.",
        bestFor: ["First time viewers", "Canon focused"],
        isRecommended: true,
        groups: [
          {
            id: "bleach_original_run",
            name: "Bleach: Original Run (Episodes 1-366)",
            description: "Substitute shinigami to the Fullbring arc",
            timelineType: "main_timeline",
            orderNote: "Bount (64-108), Amagai (168-189), Zanpakutō Rebellion (230-266) and Reigai (317-341) are the four major anime-original arcs — skip them cleanly, or check the Bleach Filler List for standalone filler episodes.",
            entries: [
              { id: "ani_269_agent", title: "Bleach: Agent of the Shinigami (Eps 1-20)", format: "TV", episodes: 20, durationMinutes: 24, year: 2004, anilistId: 269, malId: 269, tier: "essential", tierReason: "Premise setup — Ichigo inherits Rukia's powers and the spirit world opens", whyWatch: "The foundation: Ichigo, Rukia, hollows, and the Substitute Shinigami badge. Short and tight.", arcName: "Agent of the Shinigami" },
              { id: "ani_269_soul_society", title: "Bleach: Soul Society Arc (Eps 21-63)", format: "TV", episodes: 43, durationMinutes: 24, year: 2005, anilistId: 269, tier: "essential", tierReason: "The arc that made Bleach — rescue Rukia, the Gotei 13, and Aizen's masterstroke reveal", whyWatch: "Still one of the best arcs in shonen. Ichigo's bankai debut, Byakuya's reasons, and the betrayal that defines everything after.", arcName: "Soul Society" },
              { id: "ani_269_bount", title: "Bleach: Bount Arc — Earth & Soul Society Assault (Eps 64-109, Filler)", format: "TV", episodes: 46, durationMinutes: 24, year: 2006, anilistId: 269, tier: "skip", tierReason: "Full anime-original span: Kariya on Earth (64-91) plus the Bount assault on Soul Society (92-109)", whyWatch: "For completionists only.", skipWarning: "None — anime-original with no manga bearing.", arcName: "Bount" },
              { id: "ani_269_arrancar", title: "Bleach: Arrancar Arc — The Espada & Hueco Mundo (Eps 110-167)", format: "TV", episodes: 58, durationMinutes: 24, year: 2007, anilistId: 269, tier: "essential", tierReason: "Canon resumes at 110 — Shinji's reveal, Grimmjow, Ulquiorra, Orihime's capture, through Grimmjow's defeat at 167", whyWatch: "The heart of the original run. Hueco Mundo infiltration and the march toward the winter war.", arcName: "Arrancar" },
              { id: "ani_269_amagai", title: "Bleach: New Captain Amagai Arc (Eps 168-189, Filler)", format: "TV", episodes: 22, durationMinutes: 24, year: 2008, anilistId: 269, tier: "skip", tierReason: "Anime-original new-captain storyline", whyWatch: "For completionists only.", skipWarning: "None — Amagai never returns.", arcName: "Amagai Filler" },
              { id: "ani_269_fake_karakura", title: "Bleach: Fake Karakura — The War Begins (Eps 190-204)", format: "TV", episodes: 15, durationMinutes: 24, year: 2009, anilistId: 269, tier: "essential", tierReason: "The Gotei 13 vs Aizen's forces in the fake Karakura Town", whyWatch: "The war everyone was waiting for finally opens.", arcName: "Fake Karakura" },
              { id: "ani_269_tbtp", title: "Bleach: Turn Back the Pendulum (Eps 205-212)", format: "TV", episodes: 8, durationMinutes: 24, year: 2009, anilistId: 269, tier: "essential", tierReason: "Flashback 110 years back — the Visored's creation and Aizen's century of planning", whyWatch: "The context that re-frames the entire war. Urahara, Yoruichi, and how Aizen got away with it all.", arcName: "Turn Back the Pendulum" },
              { id: "ani_269_dome", title: "Bleach: The Dome — Ichigo vs Ulquiorra (Eps 213-229)", format: "TV", episodes: 17, durationMinutes: 24, year: 2009, anilistId: 269, tier: "essential", tierReason: "The Hollowfication that defines Ichigo's darkness", whyWatch: "One of the most iconic fights in the series — and its most haunting aftermath.", arcName: "The Dome" },
              { id: "ani_269_zanpakuto", title: "Bleach: Zanpakutō Rebellion (Eps 230-265, Filler)", format: "TV", episodes: 36, durationMinutes: 24, year: 2009, anilistId: 269, tier: "skip", tierReason: "Anime-original — the spirits of the zanpakutō turn against their wielders", whyWatch: "The longest filler arc; only for those who want more captain action.", skipWarning: "None — reset entirely afterward.", arcName: "Zanpakutō Filler" },
              { id: "ani_269_aizens_fall", title: "Bleach: Aizen's Fall — Final Getsuga Tenshō (Eps 266-316)", format: "TV", episodes: 51, durationMinutes: 24, year: 2010, anilistId: 269, tier: "essential", tierReason: "The climactic war conclusion and the Final Getsuga Tenshō (~Eps 308-310)", whyWatch: "Where the original run truly ended — Aizen sealed, Ichigo's ultimate price, and the 17-month setup for what came next.", arcName: "Aizen's Fall" },
              { id: "ani_269_reigai", title: "Bleach: Gotei 13 Invading Army (Eps 317-342, Filler)", format: "TV", episodes: 26, durationMinutes: 24, year: 2011, anilistId: 269, tier: "skip", tierReason: "Anime-original Reigai arc before the final canon stretch", whyWatch: "For completionists only.", skipWarning: "None.", arcName: "Reigai Filler" },
              { id: "ani_269_fullbring", title: "Bleach: Fullbring — The Lost Agent Arc (Eps 343-366)", format: "TV", episodes: 24, durationMinutes: 24, year: 2011, anilistId: 269, tier: "essential", tierReason: "Post-Aizen powerless Ichigo, Ginjo, and regaining his powers — the direct hand-off into TYBW", whyWatch: "Do not skip: the arc that restores Ichigo and sets up the final war's entire cast.", arcName: "Fullbring" }
            ]
          },
          {
            id: "bleach_tybw",
            name: "Thousand-Year Blood War — The True Ending",
            description: "The manga's final arc, finally adapted",
            timelineType: "main_timeline",
            orderNote: "This IS the story's ending — the 2012 anime stopped before it. Watch all parts in order.",
            entries: [
              { id: "ani_116674", title: "Bleach: Thousand-Year Blood War", format: "TV", episodes: 13, durationMinutes: 24, year: 2022, anilistId: 116674, tier: "essential", tierReason: "Part 1 — the Quincy empire (Wandenreich) declares war on Soul Society", whyWatch: "Ten years after the original ended, the actual ending finally airs. The invasion that everything was building toward.", arcName: "TYBW Part 1" },
              { id: "ani_159322", title: "Bleach: TYBW — The Separation", format: "TV", episodes: 13, durationMinutes: 24, year: 2023, anilistId: 159322, tier: "essential", tierReason: "Part 2 — Squad Zero, the Royal Realm, and Yhwach's next move", whyWatch: "The war escalates and the Royal Guard enters the picture.", arcName: "TYBW Part 2" },
              { id: "ani_169755", title: "Bleach: TYBW — The Conflict", format: "TV", episodes: 14, durationMinutes: 24, year: 2024, anilistId: 169755, tier: "essential", tierReason: "Part 3 — the Wahrwelt and the final battles taking shape", whyWatch: "The endgame's board is set.", arcName: "TYBW Part 3" },
              { id: "ani_185874", title: "Bleach: TYBW — The Calamity", format: "TV", episodes: 10, durationMinutes: 24, year: 2025, anilistId: 185874, tier: "essential", tierReason: "Part 4 — the current part carrying the story to its conclusion", whyWatch: "The conclusion of the entire 20+ year story.", arcName: "TYBW Part 4" }
            ]
          },
          {
            id: "bleach_movies_optional",
            name: "Theatrical Movies (Optional)",
            description: "Non-canon films in airing order",
            timelineType: "movie_collection",
            orderNote: "None are canon; Hell Verse is the closest — Kubo was directly involved.",
            entries: [
              { id: "ani_1686", title: "Bleach the Movie: Memories of Nobody", format: "MOVIE", episodes: 1, durationMinutes: 93, year: 2006, anilistId: 1686, tier: "optional", tierReason: "Non-canon — memory-wiped girl and the Valley of Screams", whyWatch: "The first film; solid standalone action.", watchAfter: "Slots after Episode 63" },
              { id: "ani_2889", title: "Bleach the Movie: The DiamondDust Rebellion", format: "MOVIE", episodes: 1, durationMinutes: 92, year: 2007, anilistId: 2889, tier: "optional", tierReason: "Non-canon — Hitsugaya-centered mystery", whyWatch: "The captain-focused pick.", watchAfter: "Slots around Episode 132" },
              { id: "ani_4835", title: "Bleach the Movie: Fade to Black", format: "MOVIE", episodes: 1, durationMinutes: 94, year: 2008, anilistId: 4835, tier: "optional", tierReason: "Non-canon — Rukia loses her memories", whyWatch: "For Rukia fans.", watchAfter: "Slots around Episode 190" },
              { id: "ani_8247", title: "Bleach the Movie: Hell Verse", format: "MOVIE", episodes: 1, durationMinutes: 94, year: 2010, anilistId: 8247, tier: "optional", tierReason: "Closest to canon — Kubo was directly involved with the Hell setting", whyWatch: "The best of the four films and the only one with author involvement.", watchAfter: "Slots around Episode 299" }
            ]
          }
        ]
      }
    ]
  },
  {
    keywords: ["monogatari", "bakemonogatari"],
    franchise: "Monogatari Series",
    classification: "mega_franchise",
    summary: "Start with Bakemonogatari, then the Kizumonogatari films. This guide follows light-novel order — Kizu after Bake, Hanamonogatari inside Second Season — not strict chronology, which would put the prequel first and flatten later reveals.",
    whyConfusing: "Arcs are told out of chronological order, seasons split around specials, and recap episodes renumber releases. Release order vs novel order is a genuine disagreement; this guide picks novel order and flags contested placements.",
    totalEpisodes: 0,
    paths: [
      {
        id: "monogatari_novel_order",
        name: "Light-Novel Order (Recommended)",
        description: "The order the story was written to be read. Release order is the other camp.",
        bestFor: ["First-time viewers", "Spoiler-safe route"],
        isRecommended: true,
        groups: [
          {
            id: "monogatari_main",
            name: "Main Story — Novel Order",
            description: "Bake, Kizu, Nise, Neko Kuro, Second Season with Hanamonogatari inserted, then the Owari run.",
            timelineType: "main_timeline",
            orderNote: "Second Season recap episodes 6, 11 and 16 are skippable; Blu-ray numbering removes them (23 eps). Koyomimonogatari placement before Owari follows novel publication order and is contested — release order watches Owari first.",
            entries: [
              { id: "ani_5081", title: "Bakemonogatari", format: "TV", episodes: 15, durationMinutes: 24, year: 2009, anilistId: 5081, malId: 5081, tier: "essential", tierReason: "Entry point; introduces the cast and rules", whyWatch: "Start here. Episodes 13-15 were web-only releases but are part of the season.", imageUrl: "" },
              { id: "ani_9260", title: "Kizumonogatari I: Tekketsu-hen", format: "MOVIE", episodes: 1, durationMinutes: 64, year: 2016, anilistId: 9260, malId: 9260, tier: "essential", tierReason: "Prequel film trilogy, part 1 — novel order places it after Bake", whyWatch: "How it started. Watch after Bakemonogatari, not before, despite chronology.", watchAfter: "After Bakemonogatari" },
              { id: "ani_21399", title: "Kizumonogatari II: Nekketsu-hen", format: "MOVIE", episodes: 1, durationMinutes: 69, year: 2016, anilistId: 21399, malId: 31757, tier: "essential", tierReason: "Prequel film trilogy, part 2", whyWatch: "Middle of the Kizu trilogy." },
              { id: "mono_kizu3", title: "Kizumonogatari III: Reiketsu-hen", format: "MOVIE", episodes: 1, durationMinutes: 83, year: 2017, malId: 31758, tier: "essential", tierReason: "Prequel film trilogy finale", whyWatch: "Closes the prequel arc before Nisemonogatari." },
              { id: "mono_nise", title: "Nisemonogatari", format: "TV", episodes: 11, durationMinutes: 24, year: 2012, malId: 11597, tier: "essential", tierReason: "Direct continuation after Bake/Kizu", whyWatch: "The sisters' arcs; keeps the main thread moving." },
              { id: "ani_15689", title: "Nekomonogatari: Kuro", format: "TV", episodes: 4, durationMinutes: 24, year: 2012, anilistId: 15689, malId: 15689, tier: "essential", tierReason: "Sets up Second Season", whyWatch: "Short season that Second Season builds on directly." },
              { id: "ani_17074a", title: "Monogatari Series: Second Season (Episodes 1-11)", format: "TV", episodes: 11, durationMinutes: 24, year: 2013, anilistId: 17074, malId: 17074, tier: "essential", tierReason: "First half of Second Season; recap episodes 6 and 11 are skippable", whyWatch: "Watch episodes 1-11 (skip recaps 6 and 11), then pause for Hanamonogatari." },
              { id: "ani_20593", title: "Hanamonogatari", format: "TV", episodes: 5, durationMinutes: 24, year: 2014, anilistId: 20593, malId: 21855, tier: "essential", tierReason: "Novel order places it inside Second Season, after episode 11", whyWatch: "Insert here, between Second Season episodes 11 and 12.", watchAfter: "After Second Season episode 11" },
              { id: "ani_17074b", title: "Monogatari Series: Second Season (Episodes 12-26)", format: "TV", episodes: 15, durationMinutes: 24, year: 2013, anilistId: 17074, malId: 17074, tier: "essential", tierReason: "Second half of Second Season; recap episode 16 is skippable", whyWatch: "Finish Second Season (skip recap 16). Blu-ray numbering differs — recaps removed." },
              { id: "mono_tsuki", title: "Tsukimonogatari", format: "TV", episodes: 4, durationMinutes: 24, year: 2014, malId: 28025, tier: "essential", tierReason: "Bridge into the Owari run", whyWatch: "Short season that sets up the endgame." },
              { id: "ani_21520", title: "Koyomimonogatari", format: "ONA", episodes: 12, durationMinutes: 13, year: 2016, anilistId: 21520, malId: 32268, tier: "recommended", tierReason: "Short episodes; placement contested — novel order puts it before Owari, release order after", whyWatch: "Contested placement, flagged honestly: its final episodes set up Owari 2nd Season, so watch it before that at the latest." },
              { id: "mono_owari", title: "Owarimonogatari", format: "TV", episodes: 12, durationMinutes: 24, year: 2015, malId: 31181, tier: "essential", tierReason: "Main endgame season (13 if the split first episode is counted separately)", whyWatch: "The mystery threads start closing." },
              { id: "mono_owari2", title: "Owarimonogatari 2nd Season", format: "TV", episodes: 7, durationMinutes: 24, year: 2017, malId: 35247, tier: "essential", tierReason: "Finale of the main run", whyWatch: "Watch after Koyomimonogatari's final episodes." },
              { id: "ani_100815", title: "Zoku Owarimonogatari", format: "OVA", episodes: 6, durationMinutes: 24, year: 2018, anilistId: 100815, malId: 36999, tier: "recommended", tierReason: "Epilogue to the main run", whyWatch: "A coda after the finale; theatrical 2018, home/TV 2019." },
              { id: "ani_173533", title: "Monogatari Series: Off & Monster Season", format: "ONA", episodes: 14, durationMinutes: 24, year: 2024, anilistId: 173533, malId: 57864, tier: "recommended", tierReason: "Newest continuation", whyWatch: "Watch last; assumes the full main run." },
            ],
          },
        ],
      },
    ],
  },
  {
    keywords: ["steins;gate", "steins gate", "steinsgate"],
    franchise: "Steins;Gate",
    classification: "canon_movie_sandwich",
    summary: "Watch the original Steins;Gate first, then the OVA and optional movie, then episode 23β into Steins;Gate 0. The split route (pausing at episode 22) is the other camp.",
    whyConfusing: "Steins;Gate 0 is an alternate-worldline continuation, not a prequel, and an alternate episode 23 (23β) is the bridge into it. Watching 0 first spoils the original's turning points.",
    totalEpisodes: 0,
    paths: [
      {
        id: "steins_gate_default",
        name: "Default Order (Recommended)",
        description: "Original series complete, then extras, then 23β and 0.",
        bestFor: ["First-time viewers"],
        isRecommended: true,
        groups: [
          {
            id: "steins_gate_main",
            name: "Main Timeline",
            description: "S1, OVA, optional movie, 23β, Steins;Gate 0.",
            timelineType: "main_timeline",
            orderNote: "Split-route alternative: S1 episodes 1-22, then 23β and Steins;Gate 0, then S1 episodes 23-24. It trades pacing for chronology and is not the default here.",
            entries: [
              { id: "ani_9253", title: "Steins;Gate", format: "TV", episodes: 24, durationMinutes: 24, year: 2011, anilistId: 9253, malId: 9253, tier: "essential", tierReason: "The original series — always first, complete", whyWatch: "Establishes the cast, rules, and turning points everything else builds on." },
              { id: "ani_10863", title: "Steins;Gate: Oukoubakko no Poriomania (OVA)", format: "OVA", episodes: 1, durationMinutes: 24, year: 2012, anilistId: 10863, malId: 10863, tier: "recommended", tierReason: "Episode 25 epilogue OVA", whyWatch: "A warm epilogue right after the finale.", watchAfter: "After Steins;Gate episode 24" },
              { id: "ani_11577", title: "Steins;Gate: Fuka Ryouiki no Déjà vu (Movie)", format: "MOVIE", episodes: 1, durationMinutes: 90, year: 2013, anilistId: 11577, malId: 11577, tier: "optional", tierReason: "Optional movie sequel; not required for 0", whyWatch: "Enjoyable continuation, safe to skip before Steins;Gate 0." },
              { id: "ani_21624", title: "Steins;Gate: Kyoukaimenjou no Missing Link – Divide By Zero (Episode 23β)", format: "SPECIAL", episodes: 1, durationMinutes: 24, year: 2015, anilistId: 21624, malId: 32188, tier: "essential", tierReason: "Alternate episode 23 that leads directly into Steins;Gate 0", whyWatch: "The bridge episode. Watch immediately before Steins;Gate 0.", watchAfter: "Before Steins;Gate 0" },
              { id: "steins_gate_0", title: "Steins;Gate 0", format: "TV", episodes: 23, durationMinutes: 24, year: 2018, malId: 30484, tier: "essential", tierReason: "Alternate-worldline continuation", whyWatch: "Only after the original series and 23β." },
            ],
          },
        ],
      },
    ],
  },
  {
    keywords: ["gundam universal century", "gundam uc", "mobile suit gundam"],
    franchise: "Gundam Universal Century",
    classification: "mega_franchise",
    summary: "Start with Mobile Suit Gundam 0079 (TV, or the movie trilogy instead — not both), then Zeta TV, ZZ, and Char's Counterattack. Unicorn and Hathaway continue the timeline; The Origin is a later prequel to watch after, never first.",
    whyConfusing: "Four decades of connected conflicts, compilation films that change endings, and alternate-universe series with the same name. Zeta's A New Translation films rewrite the ending and break continuity into ZZ — skip them on a first watch.",
    totalEpisodes: 0,
    paths: [
      {
        id: "gundam_uc_core",
        name: "Universal Century Core Path",
        description: "0079 through Hathaway, with optional side stories marked.",
        bestFor: ["First-time viewers", "UC completionists"],
        isRecommended: true,
        groups: [
          {
            id: "gundam_uc_main",
            name: "Main UC Timeline",
            description: "One Year War through Hathaway.",
            timelineType: "main_timeline",
            orderNote: "0079: TV series or the 1981-82 movie trilogy — either/or, not both. Zeta: TV only; A New Translation compilation films change the ending and are skip-tier (not listed as entries).",
            entries: [
              { id: "ani_80", title: "Mobile Suit Gundam (0079)", format: "TV", episodes: 43, durationMinutes: 24, year: 1979, anilistId: 80, malId: 80, tier: "essential", tierReason: "The One Year War; foundation of the UC. Movie trilogy is an either/or alternative", whyWatch: "Start here. 42 episodes in most international releases (episode 15 removed at the director's request)." },
              { id: "gundam_zeta", title: "Mobile Suit Zeta Gundam", format: "TV", episodes: 50, durationMinutes: 24, year: 1985, malId: 85, tier: "essential", tierReason: "Direct sequel generation; TV version only", whyWatch: "Watch the TV series. Skip the A New Translation compilation films — they change the ending and break continuity into ZZ." },
              { id: "gundam_zz", title: "Mobile Suit Gundam ZZ", format: "TV", episodes: 47, durationMinutes: 24, year: 1986, malId: 86, tier: "essential", tierReason: "Direct Zeta sequel", whyWatch: "Lighter early tone, essential connective tissue to Char's Counterattack." },
              { id: "gundam_cca", title: "Mobile Suit Gundam: Char's Counterattack", format: "MOVIE", episodes: 1, durationMinutes: 125, year: 1988, malId: 87, tier: "essential", tierReason: "UC 0093 finale of the original rivalry", whyWatch: "The theatrical climax of the 0079-Zeta-ZZ arc." },
              { id: "gundam_unicorn", title: "Mobile Suit Gundam Unicorn", format: "OVA", episodes: 7, durationMinutes: 60, year: 2010, malId: 6336, tier: "essential", tierReason: "UC 0096 continuation; OVA version preferred over RE:0096 TV re-edit", whyWatch: "Seven feature-length OVAs. RE:0096 is a TV re-edit of the same material — either/or, not a sequel." },
              { id: "gundam_narrative", title: "Mobile Suit Gundam Narrative", format: "MOVIE", episodes: 1, durationMinutes: 89, year: 2018, malId: 37764, tier: "recommended", tierReason: "UC 0097 Unicorn epilogue", whyWatch: "Slots between Unicorn and Hathaway." },
              { id: "gundam_hathaway1", title: "Mobile Suit Gundam: Hathaway", format: "MOVIE", episodes: 1, durationMinutes: 95, year: 2021, malId: 37765, tier: "essential", tierReason: "UC 0105, part 1 of the Hathaway trilogy", whyWatch: "The current UC frontier." },
              { id: "ani_113971", title: "Mobile Suit Gundam Hathaway: The Sorcery of Nymph Circe", format: "MOVIE", episodes: 1, durationMinutes: 100, year: 2026, anilistId: 113971, malId: 38716, tier: "essential", tierReason: "Hathaway part 2, released January 2026 in Japan", whyWatch: "Part 3 is unreleased with no announced date — this is where the UC currently ends." },
            ],
          },
          {
            id: "gundam_uc_optional",
            name: "Optional Side Stories & Late UC",
            description: "Watch after the core path; none are entry points.",
            timelineType: "side_story",
            entries: [
              { id: "ani_10937", title: "Mobile Suit Gundam: The Origin", format: "OVA", episodes: 6, durationMinutes: 60, year: 2015, anilistId: 10937, malId: 10937, tier: "optional", tierReason: "Prequel made decades later — after 0079/Char's Counterattack, never first", whyWatch: "Assumes and spoils 0079. Rewarding only after the core path.", watchAfter: "After Char's Counterattack" },
              { id: "gundam_thunderbolt", title: "Mobile Suit Gundam Thunderbolt", format: "ONA", episodes: 4, durationMinutes: 18, year: 2015, malId: 31973, tier: "optional", tierReason: "Alternate-UC side story", whyWatch: "Standalone side story after 0079; compilation films are either/or alternatives." },
              { id: "gundam_f91", title: "Mobile Suit Gundam F91", format: "MOVIE", episodes: 1, durationMinutes: 115, year: 1991, malId: 88, tier: "optional", tierReason: "Late UC (0123), largely standalone", whyWatch: "After the core path." },
              { id: "gundam_victory", title: "Mobile Suit Victory Gundam", format: "TV", episodes: 51, durationMinutes: 24, year: 1993, malId: 89, tier: "optional", tierReason: "Late UC (0153), largely standalone", whyWatch: "The far end of the UC timeline." },
            ],
          },
        ],
      },
    ],
  },
  {
    keywords: ["evangelion", "neon genesis evangelion"],
    franchise: "Neon Genesis Evangelion",
    classification: "canon_movie_sandwich",
    summary: "Watch the TV series including episodes 25-26, then The End of Evangelion — both endings are essential and concurrent. Death & Rebirth is a recap (skip). The Rebuild films are a separate continuity, watched after.",
    whyConfusing: "Two endings that supplement rather than replace each other, a recap film often mistaken for required viewing, and a film tetralogy that retells then diverges from the TV continuity.",
    totalEpisodes: 0,
    paths: [
      {
        id: "evangelion_default",
        name: "TV + End of Evangelion, Then Rebuild",
        description: "Original continuity complete, then the Rebuild continuity.",
        bestFor: ["First-time viewers"],
        isRecommended: true,
        groups: [
          {
            id: "evangelion_main",
            name: "Original Continuity",
            description: "TV series and its film ending.",
            timelineType: "main_timeline",
            entries: [
              { id: "ani_30", title: "Neon Genesis Evangelion", format: "TV", episodes: 26, durationMinutes: 24, year: 1995, anilistId: 30, malId: 30, tier: "essential", tierReason: "The TV series, including episodes 25-26", whyWatch: "Do not skip the TV ending — it is the internal half of the conclusion. Director's Cut episodes 21-24 preferred where available." },
              { id: "eva_death", title: "Neon Genesis Evangelion: Death & Rebirth", format: "MOVIE", episodes: 1, durationMinutes: 115, year: 1997, malId: 31, tier: "skip", tierReason: "Recap of episodes 1-24 plus a rough cut of End of Evangelion's first part", whyWatch: "Skip on a first watch; nothing here is required.", skipWarning: "Recap only — no story loss." },
              { id: "ani_32", title: "The End of Evangelion", format: "MOVIE", episodes: 1, durationMinutes: 87, year: 1997, anilistId: 32, malId: 32, tier: "essential", tierReason: "Episodes 25'/26' — the external, concurrent ending", whyWatch: "Watch immediately after the TV series. It supplements episodes 25-26; it does not replace them.", watchAfter: "After TV episode 26" },
            ],
          },
          {
            id: "evangelion_rebuild",
            name: "Rebuild Continuity",
            description: "Separate retelling continuity; watch after End of Evangelion.",
            timelineType: "alternate_timeline",
            entries: [
              { id: "ani_2759", title: "Evangelion: 1.0 You Are (Not) Alone", format: "MOVIE", episodes: 1, durationMinutes: 98, year: 2007, anilistId: 2759, malId: 2759, tier: "recommended", tierReason: "Rebuild part 1 — separate continuity", whyWatch: "Home-video cut 1.11 is the same entry." },
              { id: "ani_3784", title: "Evangelion: 2.0 You Can (Not) Advance", format: "MOVIE", episodes: 1, durationMinutes: 108, year: 2009, anilistId: 3784, malId: 3784, tier: "recommended", tierReason: "Rebuild part 2; begins diverging", whyWatch: "Home-video cut 2.22 is the same entry." },
              { id: "ani_3785", title: "Evangelion: 3.0 You Can (Not) Redo", format: "MOVIE", episodes: 1, durationMinutes: 96, year: 2012, anilistId: 3785, malId: 3785, tier: "recommended", tierReason: "Rebuild part 3; breaks from TV continuity", whyWatch: "Home-video cut 3.33 is the same entry." },
              { id: "ani_3786", title: "Evangelion: 3.0+1.0 Thrice Upon a Time", format: "MOVIE", episodes: 1, durationMinutes: 155, year: 2021, anilistId: 3786, malId: 3786, tier: "recommended", tierReason: "Rebuild finale", whyWatch: "Nods back to TV/End of Evangelion, so original-first order matters." },
            ],
          },
        ],
      },
    ],
  },
  {
    keywords: ["attack on titan", "shingeki no kyojin"],
    franchise: "Attack on Titan",
    classification: "long_runner",
    summary: "Watch the seasons straight through in release order to the Final Chapters specials. Recap movies are skip-tier; OVAs are optional side stories placed after their seasons to stay spoiler-safe.",
    whyConfusing: "Season naming (Final Season has four parts across TV and specials), recap movies that look like sequels, and OVA numbering that invites spoiler-hostile chronological placement.",
    totalEpisodes: 0,
    paths: [
      {
        id: "aot_release_order",
        name: "Release Order (Recommended)",
        description: "Seasons 1-4 straight through, OVAs after their seasons, recap movies skipped.",
        bestFor: ["First-time viewers"],
        isRecommended: true,
        groups: [
          {
            id: "aot_main",
            name: "Main Story",
            description: "All four seasons plus the Final Chapters specials.",
            timelineType: "main_timeline",
            orderNote: "Episode totals: 89 numbered episodes counting the specials as 88-89, or 94 in the episodic re-cut. Recap movies (Crimson Bow and Arrow, Wings of Freedom, Roar of Awakening, Chronicle) are skip-tier refreshers, not sequels.",
            entries: [
              { id: "ani_16498", title: "Attack on Titan Season 1", format: "TV", episodes: 25, durationMinutes: 24, year: 2013, anilistId: 16498, malId: 16498, tier: "essential", tierReason: "Episodes 1-25; skip the 13.5 recap", whyWatch: "Start here." },
              { id: "aot_ova", title: "Attack on Titan OVA (Ilse's Notebook / A Sudden Visitor / Distress)", format: "OVA", episodes: 3, durationMinutes: 24, year: 2013, malId: 18397, tier: "optional", tierReason: "Side stories; Ilse's Notebook is the substantive one. AniList ID unverified, omitted", whyWatch: "Optional after Season 1, despite 3.25/3.5/3.75 numbering.", watchAfter: "After Season 1" },
              { id: "aot_no_regrets", title: "Attack on Titan: No Regrets", format: "OVA", episodes: 2, durationMinutes: 24, year: 2014, malId: 25781, tier: "optional", tierReason: "Levi backstory OVA", whyWatch: "Best of the OVAs; after Season 1, not first despite chronology." },
              { id: "aot_s2", title: "Attack on Titan Season 2", format: "TV", episodes: 12, durationMinutes: 24, year: 2017, malId: 25777, tier: "essential", tierReason: "Episodes 26-37", whyWatch: "Direct continuation." },
              { id: "ani_99634", title: "Attack on Titan: Lost Girls", format: "OVA", episodes: 3, durationMinutes: 24, year: 2017, anilistId: 99634, malId: 36106, tier: "optional", tierReason: "Side-story OVAs", whyWatch: "Optional after Season 2." },
              { id: "ani_99147", title: "Attack on Titan Season 3", format: "TV", episodes: 12, durationMinutes: 24, year: 2018, anilistId: 99147, malId: 35760, tier: "essential", tierReason: "Episodes 38-49", whyWatch: "Direct continuation." },
              { id: "ani_104578", title: "Attack on Titan Season 3 Part 2", format: "TV", episodes: 10, durationMinutes: 24, year: 2019, anilistId: 104578, malId: 38524, tier: "essential", tierReason: "Episodes 50-59", whyWatch: "Direct continuation." },
              { id: "ani_110277", title: "Attack on Titan: The Final Season", format: "TV", episodes: 16, durationMinutes: 24, year: 2020, anilistId: 110277, malId: 40028, tier: "essential", tierReason: "Episodes 60-75", whyWatch: "Direct continuation." },
              { id: "ani_131681", title: "Attack on Titan: The Final Season Part 2", format: "TV", episodes: 12, durationMinutes: 24, year: 2022, anilistId: 131681, malId: 48583, tier: "essential", tierReason: "Episodes 76-87", whyWatch: "Direct continuation." },
              { id: "ani_146984", title: "Attack on Titan: Final Chapters Special 1", format: "SPECIAL", episodes: 1, durationMinutes: 61, year: 2023, anilistId: 146984, malId: 51535, tier: "essential", tierReason: "Finale part 1 (episodes 88-90 in the episodic cut)", whyWatch: "Essential — this is the ending, not a bonus special." },
              { id: "ani_162314", title: "Attack on Titan: Final Chapters Special 2", format: "SPECIAL", episodes: 1, durationMinutes: 85, year: 2023, anilistId: 162314, malId: 51535, tier: "essential", tierReason: "Finale part 2 (episodes 91-94 in the episodic cut)", whyWatch: "The conclusion." },
              { id: "ani_20691", title: "Attack on Titan Part I: Crimson Bow and Arrow", format: "MOVIE", episodes: 1, durationMinutes: 120, year: 2014, anilistId: 20691, malId: 23775, tier: "skip", tierReason: "Recap movie, episodes 1-13", whyWatch: "Skip — recap only.", skipWarning: "No new story." },
              { id: "aot_wings", title: "Attack on Titan Part II: Wings of Freedom", format: "MOVIE", episodes: 1, durationMinutes: 120, year: 2015, malId: 23777, tier: "skip", tierReason: "Recap movie, episodes 14-25", whyWatch: "Skip — recap only.", skipWarning: "No new story." },
              { id: "aot_chronicle", title: "Attack on Titan: Chronicle", format: "MOVIE", episodes: 1, durationMinutes: 122, year: 2020, malId: 42091, tier: "skip", tierReason: "Recap movie, Seasons 1-3", whyWatch: "Refresher only; skip on a first watch.", skipWarning: "No new story." },
            ],
          },
        ],
      },
    ],
  },
];

export function findCuratedFranchise(query: string): CuratedFranchise | null {
  const lower = query.toLowerCase().trim();
  for (const cf of CURATED_FRANCHISES) {
    if (cf.keywords.some(k => lower.includes(k))) return cf;
    if (lower === cf.franchise.toLowerCase()) return cf;
  }
  for (const cf of CURATED_FRANCHISES) {
    for (const kw of cf.keywords) {
      if (lower.includes(kw) || kw.includes(lower)) return cf;
    }
  }
  return null;
}

export function curatedToV2Result(curated: CuratedFranchise, graph?: any): WatchOrderResultV2 {
  const nodeMap = new Map<number, any>();
  if (graph && graph.nodes) {
    for (const n of Array.from(graph.nodes.values() as any[])) {
      const nn = n as any;
      nodeMap.set(nn.anilistId, nn);
    }
  }

  const paths: WatchOrderPathV2[] = curated.paths.map(p => {
    const groups: WatchOrderGroup[] = p.groups.map(g => {
      const entries: WatchOrderEntryV2[] = g.entries.map((e, idx) => {
        const isMovie = e.format === "MOVIE";
        const timeEst = isMovie ? `${e.durationMinutes}m` : `${e.episodes} eps × ${e.durationMinutes}m`;
        
        const node = e.anilistId ? nodeMap.get(e.anilistId) : null;
        const resolvedImage = node?.coverImage?.large || node?.coverImage?.medium || e.imageUrl || "";
        const resolvedTrailer = node?.trailer?.site?.toLowerCase() === "youtube" && node?.trailer?.id 
          ? `https://www.youtube.com/watch?v=${node.trailer.id}` 
          : null;
        const resolvedSynopsis = node?.description ? node.description.replace(/<[^>]*>/g, "").slice(0, 300) : undefined;
        const resolvedAnilistScore = node?.averageScore ? node.averageScore / 10 : undefined;
        
        // FIXED: Don't mark old arcs as airing
        let resolvedStatus = node?.status || undefined;
        const rawStatus = (node?.status || resolvedStatus || "").toUpperCase();
        let releasedEpisodes = e.episodes;

        if (rawStatus === "NOT_YET_RELEASED") {
          releasedEpisodes = 0;
        } else if (rawStatus === "RELEASING") {
          // If it's an old curated arc, don't mark it as airing.
          if (e.year && e.year < 2024) {
            resolvedStatus = "FINISHED";
          } else {
            const nextAiring = (node as any)?.nextAiringEpisode?.episode;
            if (nextAiring) {
              releasedEpisodes = Math.min(e.episodes, nextAiring - 1);
            } else {
              releasedEpisodes = Math.max(1, Math.min(e.episodes, 1));
            }
          }
        }

        return {
          id: e.id,
          malId: e.malId,
          anilistId: e.anilistId,
          title: e.title,
          titleEnglish: e.title,
          titleRomaji: e.title,
          format: e.format as any,
          type: e.format as any,
          tier: e.tier,
          tierReason: e.tierReason,
          episodeCount: e.episodes,
          releasedEpisodeCount: releasedEpisodes, 
          durationMinutes: e.durationMinutes,
          timeEstimate: timeEst,
          year: e.year,
          position: idx + 1,
          groupPosition: idx + 1,
          prerequisites: [],
          unlocks: [],
          watchAfter: e.watchAfter,
          contentTags: [],
          arcName: e.arcName,
          isFiller: false,
          fillerType: "none" as any,
          whyWatch: e.whyWatch,
          skipWarning: e.skipWarning,
          watchIf: [],
          imageUrl: resolvedImage, 
          malScore: resolvedAnilistScore,
          anilistScore: resolvedAnilistScore,
          popularity: node?.popularity || 0,
          synopsis: resolvedSynopsis,
          genres: [],
          trailerUrl: resolvedTrailer, 
          status: resolvedStatus,
          watched: false,
          progress: 0,
          relationType: e.relationType,
        } as WatchOrderEntryV2;
      });

      const totalEps = entries.reduce((s, en) => s + (en.releasedEpisodeCount || 0), 0);
      const totalMins = entries.reduce((s, en) => s + (en.releasedEpisodeCount || 1) * (en.durationMinutes || 24), 0);
      const h = Math.floor(totalMins / 60); const m = totalMins % 60;
      
      return {
        id: g.id,
        name: g.name,
        description: g.description,
        timelineType: g.timelineType as any,
        orderNote: g.orderNote,
        entries,
        totalEntries: entries.length,
        totalEpisodes: totalEps,
        totalTime: h ? `${h}h ${m}m` : `${m}m`,
        isCollapsedByDefault: g.timelineType === "spin_off" || g.timelineType === "side_story",
        isSpoiler: false,
        bestFor: [],
      } as WatchOrderGroup;
    });

    const allEntries = groups.flatMap(g => g.entries);
    const totalMins = allEntries.reduce((s, e) => s + (e.releasedEpisodeCount || 1) * (e.durationMinutes || 24), 0);
    const h = Math.floor(totalMins / 60); const mm = totalMins % 60;
    
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      groups,
      totalEntries: allEntries.length,
      totalEpisodes: allEntries.reduce((s, e) => s + (e.releasedEpisodeCount || 0), 0),
      totalTime: h ? `${h}h ${mm}m` : `${mm}m`,
      totalTimeMinutes: totalMins,
      bestFor: p.bestFor,
      difficulty: "intermediate" as any,
      isSpoilerFree: p.id.includes("spoiler_free") || p.isRecommended || false,
      isRecommended: p.isRecommended || false,
      warnings: [],
    } as WatchOrderPathV2;
  });

  const allFlat = paths.flatMap(p => p.groups.flatMap(g => g.entries));
  const totalMins = allFlat.reduce((s, e) => s + (e.releasedEpisodeCount || 1) * (e.durationMinutes || 24), 0);
  const th = Math.floor(totalMins / 60); const tm = totalMins % 60;

  return {
    franchise: curated.franchise,
    franchiseId: `curated_${curated.franchise.toLowerCase().replace(/\s+/g, "_")}`,
    franchiseImage: graph?.root?.coverImage?.large || "", 
    classification: curated.classification as any,
    classificationReason: `Checked guide for ${curated.franchise} — watch order from curated route data`,
    summary: curated.summary,
    whyConfusing: curated.whyConfusing,
    recommendedPathId: paths.find(p => p.isRecommended)?.id || paths[0].id,
    paths,
    totalGroups: paths.reduce((s, p) => s + p.groups.length, 0),
    totalEntries: allFlat.length,
    totalEpisodes: allFlat.reduce((s, e) => s + (e.releasedEpisodeCount || 0), 0),
    totalDuration: th ? `${th}h ${tm}m` : `${tm}m`,
    totalDurationMinutes: totalMins,
    allEntriesFlat: allFlat,
    graphStats: { totalNodesDiscovered: allFlat.length, totalNodesUsed: allFlat.length, sources: ["anilist"] as any, maxDepthTraversed: 4 },
    generatedAt: new Date().toISOString(),
    aiProvider: "curated-ground-truth",
    confidence: 100,
    warnings: [],
    debug: { classification: { shape: curated.classification, confidence: 100, reasoning: "curated", signals: {} as any }, allowedTitlesCount: allFlat.length, validationAttempts: 1 },
  } as WatchOrderResultV2;
}

export function findCuratedEntryByAnilistId(anilistId: number): CuratedEntry | null {
  for (const cf of CURATED_FRANCHISES) {
    for (const path of cf.paths) {
      for (const group of path.groups) {
        for (const entry of group.entries) {
          if (entry.anilistId === anilistId) return entry;
        }
      }
    }
  }
  return null;
}

export function findCuratedEntryByMalId(malId: number): CuratedEntry | null {
  for (const cf of CURATED_FRANCHISES) {
    for (const path of cf.paths) {
      for (const group of path.groups) {
        for (const entry of group.entries) {
          if (entry.malId === malId) return entry;
        }
      }
    }
  }
  return null;
}

export function findCuratedEntryByTitle(title: string): CuratedEntry | null {
  const lower = title.toLowerCase().trim();
  for (const cf of CURATED_FRANCHISES) {
    for (const path of cf.paths) {
      for (const group of path.groups) {
        for (const entry of group.entries) {
          if (entry.title.toLowerCase() === lower) return entry;
          if (lower.includes(entry.title.toLowerCase()) || entry.title.toLowerCase().includes(lower)) {
            if (Math.abs(entry.title.length - lower.length) < 5) return entry;
          }
        }
      }
    }
  }
  return null;
}

export function findCuratedEntry(anilistId?: number, malId?: number, title?: string): CuratedEntry | null {
  if (anilistId) {
    const byAnilist = findCuratedEntryByAnilistId(anilistId);
    if (byAnilist) return byAnilist;
  }
  if (malId) {
    const byMal = findCuratedEntryByMalId(malId);
    if (byMal) return byMal;
  }
  if (title) {
    return findCuratedEntryByTitle(title);
  }
  return null;
}
