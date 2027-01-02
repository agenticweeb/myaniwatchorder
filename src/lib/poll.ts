/**
 * Debate poll of the week. Deterministic ISO-week rotation mirroring
 * scripts/debate-pack.mjs templates (minimal duplicate, fan voice).
 * Votes live in the visitor's localStorage only — there is no global
 * tally, and the UI says so. Never invent counts.
 */

export interface PollQuestion {
  id: string;
  question: string;
  context: string;
  options: string[];
}

export const POLL_QUESTIONS: PollQuestion[] = [
  {
    id: "conan-crown",
    question: "Conan is 47.7% filler. Still a masterpiece?",
    context: "584 of 1,225 verified episodes are anime-original. Skipping saves 233.6 hours.",
    options: ["Masterpiece, filler and all", "Great manga, bloated anime", "Skip-list or nothing"],
  },
  {
    id: "bleach-vs-naruto",
    question: "Which filler era actually broke you?",
    context: "Bleach is 44.5% filler. Naruto is 40.9%. One fandom has been lying to newcomers.",
    options: ["Bleach Bount arc", "Naruto post-Sasuke block", "I watched it all weekly"],
  },
  {
    id: "one-piece-g8",
    question: "G-8: does great filler stop being filler?",
    context: "One Piece: 94 filler (8.0%) in 1,168 checked eps, 83 skippable (7.1%), 1,085 core + recommended — 11 are G-8, the arc everyone keeps. Eps 1,169–1,180 aired, unchecked.",
    options: ["Keep G-8 forever", "Filler is filler, skip it", "Keep it, but label it"],
  },
  {
    id: "fate-order",
    question: "Fate/Zero first, or Unlimited Blade Works first?",
    context: "Chronology vs reveals. Both camps swear the other order ruins it.",
    options: ["Zero first (chronology)", "UBW first (reveals)", "Release order, always"],
  },
  {
    id: "shippuden-hours",
    question: "Shippuden hides 203 filler eps in 500. Your move?",
    context: "Skipping saves 81.2 hours — a full work week of your life.",
    options: ["Skip every filler ep", "Watch the famous ones", "Full completionist run"],
  },
  {
    id: "favourites-vs-score",
    question: "Picking your next watch: favourites or score?",
    context: "Loved most is not rated best. The charts prove it every year.",
    options: ["Favourites (the crowd)", "Score (the critics)", "Whatever my friends force on me"],
  },
  {
    id: "trending-vs-best",
    question: "Are you watching what is trending, or what is good?",
    context: "Momentum and merit are not the same chart.",
    options: ["Trending — join the moment", "Best rated — join late, win", "Hidden gems only"],
  },
  {
    id: "hours-back",
    question: "480 hours back from skipping filler. Spend them how?",
    context: "That is the total across the eight worst offenders in the Hall of Shame.",
    options: ["Finish another classic", "Rewatch a favourite", "Touch grass"],
  },
];

export function isoWeek(date: Date = new Date()): { year: number; week: number } {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const year = d.getUTCFullYear();
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { year, week };
}

export function pollForWeek(date: Date = new Date()): {
  poll: PollQuestion;
  year: number;
  week: number;
  storageKey: string;
} {
  const { year, week } = isoWeek(date);
  const poll = POLL_QUESTIONS[week % POLL_QUESTIONS.length];
  return { poll, year, week, storageKey: `poll-${year}-W${week}-${poll.id}` };
}
