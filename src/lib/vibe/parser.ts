/**
 * Pure Vibe Search prompt parser (Batch 6).
 *
 * Maps free-text prompts to AniList genres/tags/constraints. Every tag
 * string below is a real AniList tag name (anilist.co/search/anime tag
 * list, checked 2026-12-19); a wrong tag string silently returns zero
 * results from AniList, so uncertain tags are deliberately omitted
 * rather than guessed (e.g. no "Art" — AniList's tag is "Drawing";
 * no "Idol" — covered by the Music genre/tag; no "Racing" — "Cars").
 */

export type VibeConstraints = {
  genres: string[];
  excludedGenres: string[];
  tags: string[];
  excludedTags: string[];
  maxEpisodes?: number;
  minEpisodes?: number;
  /** Relative to the reference title; resolved once its episode count is known. */
  shorterThanReference?: boolean;
  longerThanReference?: boolean;
  minScore?: number;
  yearRange?: { label: string; startYear: number; endYear: number };
  formats?: string[];
  status?: "FINISHED" | "RELEASING";
  hiddenGem?: boolean;
};

export type ParsedVibePrompt = {
  reference?: string;
  modifiers: string[];
  constraints: VibeConstraints;
};

/** AniList genres (complete list) keyed by prompt vocabulary. */
export const GENRE_PATTERNS: Array<[RegExp, string]> = [
  [/\baction\b/, "Action"],
  [/\badventure\b/, "Adventure"],
  [/\b(?:comedy|funny|funnier|hilarious|parody|gag)\b/, "Comedy"],
  [/\b(?:drama|emotional|sad|sadder|tearjerker|cry|melodrama)\b/, "Drama"],
  [/\b(?:fantasy|magic|magical|sword and sorcery)\b/, "Fantasy"],
  [/\b(?:horror|scary|scarier|creepy|gore|disturbing|terrifying)\b/, "Horror"],
  [/\b(?:magical girl|mahou shoujo)\b/, "Mahou Shoujo"],
  [/\b(?:mecha|giant robot|gundam)\b/, "Mecha"],
  [/\b(?:music|idol|band|rock|j-?pop|hip[- ]?hop|dj)\b/, "Music"],
  [/\b(?:mystery|detective|whodunit|puzzle)\b/, "Mystery"],
  [/\b(?:psychological|mind[- ]?bending|mindfuck|dark|darker|grim|philosophical)\b/, "Psychological"],
  [/\b(?:romance|romantic|love story|rom[- ]?com)\b/, "Romance"],
  [/\b(?:sci[- ]?fi|science fiction|scifi|cyberpunk|space|futuristic)\b/, "Sci-Fi"],
  [/\b(?:slice of life|cozy|cozier|chill|relaxing|healing|iyashikei|wholesome|comfort|comfy)\b/, "Slice of Life"],
  [/\b(?:sports?|basketball|volleyball|soccer|football|baseball|tennis|boxing|cycling|swimming)\b/, "Sports"],
  [/\b(?:supernatural|ghost|demon|occult|youkai|yokai)\b/, "Supernatural"],
  [/\b(?:thriller|suspense|intense|cat and mouse)\b/, "Thriller"],
  [/\becchi\b/, "Ecchi"],
];

/** AniList tags keyed by prompt vocabulary. Only verified tag names. */
export const TAG_PATTERNS: Array<[RegExp, string]> = [
  // Everyday life / settings
  [/\b(?:cooking|cook|chef|food|restaurant|baking|cuisine|culinary)\b/, "Food"],
  [/\b(?:school|high school|middle school|student|classroom)\b/, "School"],
  [/\b(?:college|university)\b/, "College"],
  [/\b(?:workplace|office|job|career|working adult)\b/, "Work"],
  [/\b(?:farming|farm|agriculture)\b/, "Agriculture"],
  [/\bfishing\b/, "Fishing"],
  [/\b(?:camping|outdoors|hiking)\b/, "Camping"],
  [/\b(?:parenting|raising a (?:kid|child)|single (?:dad|mom|parent))\b/, "Parenting"],
  [/\b(?:family life|family)\b/, "Family Life"],
  [/\bfound family\b/, "Found Family"],
  [/\b(?:pets?|cats?|dogs?|animals?)\b/, "Animals"],
  [/\b(?:hospital|medical|doctor|nurse)\b/, "Hospital"],
  [/\b(?:rural|countryside|small town|village)\b/, "Rural"],
  [/\b(?:travel|journey|road trip)\b/, "Travel"],
  [/\bcoming of age\b/, "Coming of Age"],
  [/\bensemble cast\b/, "Ensemble Cast"],
  // Creative / hobbies
  [/\b(?:art|drawing|painting|artist|manga artist)\b/, "Drawing"],
  [/\bphotography\b/, "Photography"],
  [/\b(?:acting|theater|theatre|stage play)\b/, "Acting"],
  [/\b(?:dancing|ballet|dance)\b/, "Dancing"],
  [/\b(?:writer|author|writing|novelist)\b/, "Writing"],
  [/\b(?:video games?|gaming|gamer)\b/, "Video Games"],
  [/\besports?\b/, "Esports"],
  [/\b(?:vr|virtual reality|mmo|mmorpg|virtual world)\b/, "Virtual World"],
  [/\bgambling|casino|poker\b/, "Gambling"],
  // Conflict / crime / institutions
  [/\b(?:military|soldier|army|navy)\b/, "Military"],
  [/\b(?:war|wartime|battlefield)\b/, "War"],
  [/\bpolitics|political\b/, "Politics"],
  [/\bmafia\b/, "Mafia"],
  [/\byakuza\b/, "Yakuza"],
  [/\bgangs?\b/, "Gangs"],
  [/\b(?:delinquents?|yankee|biker gang)\b/, "Delinquents"],
  [/\b(?:police|cop|detective)\b/, "Detective"],
  [/\b(?:spy|espionage|secret agent)\b/, "Espionage"],
  [/\bassassins?\b/, "Assassins"],
  [/\b(?:crime|criminal|heist|thief|robbery)\b/, "Crime"],
  [/\b(?:martial arts|kung fu|karate|judo)\b/, "Martial Arts"],
  [/\b(?:swordplay|swordsman|katana)\b/, "Swordplay"],
  [/\b(?:cars?|racing|street racing|drifting)\b/, "Cars"],
  [/\btrains?\b/, "Trains"],
  [/\b(?:aviation|pilots?|airplanes?|fighter jet)\b/, "Aviation"],
  // Speculative / creatures
  [/\bspace opera\b/, "Space Opera"],
  [/\b(?:space|spaceship|astronaut)\b/, "Space"],
  [/\bcyberpunk\b/, "Cyberpunk"],
  [/\bsteampunk\b/, "Steampunk"],
  [/\b(?:aliens?|extraterrestrial)\b/, "Aliens"],
  [/\b(?:robots?|androids?)\b/, "Robots"],
  [/\b(?:artificial intelligence|\bai\b)\b/, "Artificial Intelligence"],
  [/\bpost[- ]?apocalyptic|apocalypse\b/, "Post-Apocalyptic"],
  [/\b(?:dystopia|dystopian)\b/, "Dystopian"],
  [/\bsurvival\b/, "Survival"],
  [/\bdungeons?\b/, "Dungeon"],
  [/\bdemons?\b/, "Demons"],
  [/\bangels?\b/, "Angels"],
  [/\bdragons?\b/, "Dragons"],
  [/\b(?:witch|witches)\b/, "Witch"],
  [/\bghosts?\b/, "Ghost"],
  [/\bmonsters?\b/, "Monsters"],
  [/\bvampires?\b/, "Vampire"],
  [/\bzombies?\b/, "Zombie"],
  [/\bwerewol(?:f|ves)\b/, "Werewolf"],
  [/\bmagic\b/, "Magic"],
  [/\b(?:super ?powers?|superhero|superheroes)\b/, "Super Power"],
  [/\b(?:time travel)\b/, "Time Travel"],
  [/\btime loop\b/, "Time Loop"],
  [/\b(?:reincarnation|reincarnated|regression|reborn)\b/, "Reincarnation"],
  [/\bisekai\b/, "Isekai"],
  // Historical / archetypes
  [/\b(?:historical|history|period piece)\b/, "Historical"],
  [/\bsamurai\b/, "Samurai"],
  [/\bninja\b/, "Ninja"],
  [/\bpirates?\b/, "Pirates"],
  [/\bvikings?\b/, "Vikings"],
  [/\bmythology|mythological\b/, "Mythology"],
  [/\b(?:anti[- ]?hero|villain|evil protagonist|morally gr[ae]y)\b/, "Anti-Hero"],
  [/\b(?:female lead|female protagonist|woman lead)\b/, "Female Protagonist"],
  [/\b(?:male lead|male protagonist|man lead)\b/, "Male Protagonist"],
  [/\b(?:adult cast|adult protagonists?|grown[- ]?up cast)\b/, "Primarily Adult Cast"],
  [/\b(?:revenge|vengeance)\b/, "Revenge"],
  [/\bharem\b/, "Harem"],
  [/\b(?:fanservice|fan service)\b/, "Ecchi"],
  [/\bnoir\b/, "Noir"],
  [/\bseinen\b/, "Seinen"],
  [/\bshounen\b/, "Shounen"],
  [/\bshoujo\b/, "Shoujo"],
  [/\bjosei\b/, "Josei"],
  // Specific sports (AniList tags)
  [/\bbaseball\b/, "Baseball"],
  [/\bbasketball\b/, "Basketball"],
  [/\b(?:soccer|football)\b/, "Football"],
  [/\bvolleyball\b/, "Volleyball"],
  [/\btennis\b/, "Tennis"],
  [/\bboxing\b/, "Boxing"],
  [/\bcycling\b/, "Cycling"],
];

const NEGATION_RE =
  /\b(?:without|exclude|excluding|avoid|no|not|never)\s+([^,.;]+?)(?=\s+(?:but|with|from|and with)\s+|[,.;]|$)/g;

/** Split "dark mystery without harem or isekai" into positive/negative text. */
export function splitClauses(lower: string): { positive: string; negative: string } {
  const negMatches = [...lower.matchAll(NEGATION_RE)];
  const negative = negMatches.map((m) => m[1]).join(" ");
  let positive = lower;
  for (const m of negMatches) {
    positive = positive.replace(m[0], " ");
  }
  return { positive, negative };
}

const MODIFIER_PATTERNS: Array<[RegExp, string]> = [
  [/\bshorter\b/, "shorter"],
  [/\blonger\b/, "longer"],
  [/\bdarker\b/, "darker"],
  [/\bfunnier\b/, "funnier"],
  [/\bscarier\b/, "scarier"],
  [/\bsadder\b/, "sadder"],
  [/\bcozier\b/, "cozier"],
  [/\bmore (?:action|romance|comedy|drama|horror|mystery)\b/, "more-genre"],
  [/\bless (?:fanservice|ecchi|filler)\b/, "less-fanservice"],
];

export function parseVibePrompt(prompt: string): ParsedVibePrompt {
  const value = prompt.trim();
  const lower = value.toLowerCase();

  // Reference: "like X but shorter", "similar to X without romance", "same vibe as X"
  const referenceMatch = lower.match(
    /(?:like|similar to|same vibe as)\s+(.+?)(?=\s+(?:but|without|with|no|from|except)\s+|$)/i
  );
  const reference = referenceMatch?.[1]?.replace(/["“”]/g, "").trim() || undefined;

  const { positive: positiveRaw, negative } = splitClauses(lower);
  // Don't let words inside the reference title (e.g. "Gundam") add genres.
  const positive = reference ? positiveRaw.replace(reference, " ") : positiveRaw;

  const genres = new Set<string>();
  const excludedGenres = new Set<string>();
  const tags = new Set<string>();
  const excludedTags = new Set<string>();

  for (const [pattern, name] of GENRE_PATTERNS) {
    // "horror but not gore": a negated synonym must not exclude a genre
    // the user explicitly asked for. Exclusion wins only when the genre
    // itself is named in the negative clause, or it isn't asked for.
    const inNegative = pattern.test(negative);
    const inPositive = pattern.test(positive);
    if (inNegative && !(inPositive && !negative.includes(name.toLowerCase()))) {
      excludedGenres.add(name);
    } else if (inPositive) genres.add(name);
  }
  for (const [pattern, name] of TAG_PATTERNS) {
    if (name === "Ecchi") {
      // Ecchi is a genre on AniList, not a tag.
      if (pattern.test(negative)) excludedGenres.add("Ecchi");
      else if (pattern.test(positive)) genres.add("Ecchi");
      continue;
    }
    const inNegative = pattern.test(negative);
    const inPositive = pattern.test(positive);
    if (inNegative && !(inPositive && !negative.includes(name.toLowerCase()))) {
      excludedTags.add(name);
    } else if (inPositive) tags.add(name);
  }
  // A thing can't be both required and excluded; exclusion wins.
  for (const g of excludedGenres) genres.delete(g);
  for (const t of excludedTags) tags.delete(t);

  const modifiers = MODIFIER_PATTERNS.filter(([p]) => p.test(lower)).map(([, name]) => name);

  const constraints: VibeConstraints = {
    genres: [...genres],
    excludedGenres: [...excludedGenres],
    tags: [...tags],
    excludedTags: [...excludedTags],
  };

  // Episode bounds: explicit numbers first, then relative, then vague.
  const underMatch = positive.match(/\b(?:under|at most|max(?:imum)?|<=?)\s*(\d{1,3})\s*(?:eps?|episodes?)?\b/);
  const atLeastMatch = positive.match(/\b(?:at least|min(?:imum)?|>=?|over)\s*(\d{1,3})\s*(?:eps?|episodes?)\b/);
  const exactEpsMatch = positive.match(/\b(\d{1,3})\s*(?:eps?|episodes?)\b/);
  if (/\b(?:movie|film|one sitting|single sitting)\b/.test(positive)) {
    constraints.formats = ["MOVIE"];
  } else if (/\btv series\b/.test(positive)) {
    constraints.formats = ["TV"];
  }
  if (underMatch) {
    constraints.maxEpisodes = Number(underMatch[1]);
  } else if (atLeastMatch) {
    constraints.minEpisodes = Number(atLeastMatch[1]);
  } else if (exactEpsMatch && Number(exactEpsMatch[1]) <= 200) {
    constraints.maxEpisodes = Number(exactEpsMatch[1]);
  } else if (/\b(?:very short|mini|one cour)\b/.test(positive)) {
    constraints.maxEpisodes = 13;
  } else if (/\btwo cours?\b/.test(positive)) {
    constraints.maxEpisodes = 26;
  } else if (reference && /\bshorter\b/.test(positive)) {
    // Relative to the reference — an absolute 26-ep cap is wrong for
    // "like One Piece but shorter".
    constraints.shorterThanReference = true;
  } else if (reference && /\blonger\b/.test(positive)) {
    constraints.longerThanReference = true;
  } else if (/\b(?:short|quick|brief)\b/.test(positive)) {
    constraints.maxEpisodes = 26;
  } else if (/\b(?:long|epic|multi-season|binge)\b/.test(positive)) {
    constraints.minEpisodes = 50;
  }

  // Score: explicit "8+", "above 8.5" first, then qualitative.
  const scoreMatch = positive.match(/\b(?:rated\s*)?(\d(?:\.\d)?)\s*\+/) ||
    positive.match(/\b(?:above|over|at least)\s*(\d(?:\.\d)?)\b/);
  if (scoreMatch) {
    constraints.minScore = Number(scoreMatch[1]);
  } else if (/\b(?:10\/10|masterpiece|peak|best|top rated|highly rated|well rated|excellent)\b/.test(positive)) {
    constraints.minScore = 8;
  } else if (/\b(?:good|decent|solid)\b/.test(positive)) {
    constraints.minScore = 7;
  }

  if (/\b(?:hidden gem|underrated|overlooked|obscure)\b/.test(positive)) {
    constraints.hiddenGem = true;
  }
  if (/\b(?:completed|finished|fully aired)\b/.test(positive)) {
    constraints.status = "FINISHED";
  } else if (/\b(?:currently airing|airing now|ongoing)\b/.test(positive)) {
    constraints.status = "RELEASING";
  }

  // Years: explicit ranges/points first, then decades.
  const afterMatch = positive.match(/\b(?:after|since|from)\s+(19|20)(\d{2})\b/);
  const beforeMatch = positive.match(/\bbefore\s+(19|20)(\d{2})\b/);
  if (afterMatch) {
    const year = Number(`${afterMatch[1]}${afterMatch[2]}`);
    constraints.yearRange = { label: `${year}+`, startYear: year, endYear: 2099 };
  } else if (beforeMatch) {
    const year = Number(`${beforeMatch[1]}${beforeMatch[2]}`);
    constraints.yearRange = { label: `Before ${year}`, startYear: 1960, endYear: year - 1 };
  } else if (/\b(?:2020s|recent|modern|new)\b/.test(positive)) {
    constraints.yearRange = { label: "2020s", startYear: 2020, endYear: 2029 };
  } else if (/\b2010s\b/.test(positive)) {
    constraints.yearRange = { label: "2010s", startYear: 2010, endYear: 2019 };
  } else if (/\b2000s\b/.test(positive)) {
    constraints.yearRange = { label: "2000s", startYear: 2000, endYear: 2009 };
  } else if (/\b(?:1990s|90s)\b/.test(positive)) {
    constraints.yearRange = { label: "1990s", startYear: 1990, endYear: 1999 };
  } else if (/\b(?:1980s|80s|retro|classic|vintage)\b/.test(positive)) {
    constraints.yearRange = { label: "Pre-1995 Classic", startYear: 1960, endYear: 1995 };
  }

  return { reference, modifiers, constraints };
}

/** Human-readable list of what the parser understood, for the UI. */
export function describeConstraints(c: VibeConstraints, referenceTitle?: string): string[] {
  return [
    ...(referenceTitle ? [`Like: ${referenceTitle}`] : []),
    ...c.genres,
    ...c.tags,
    ...c.excludedGenres.map((g) => `No ${g}`),
    ...c.excludedTags.map((t) => `No ${t}`),
    ...(c.maxEpisodes ? [`≤ ${c.maxEpisodes} eps`] : []),
    ...(c.minEpisodes ? [`≥ ${c.minEpisodes} eps`] : []),
    ...(c.shorterThanReference ? ["Shorter than reference"] : []),
    ...(c.longerThanReference ? ["Longer than reference"] : []),
    ...(c.minScore ? [`${c.minScore}★+`] : []),
    ...(c.yearRange ? [c.yearRange.label] : []),
    ...(c.formats ? c.formats : []),
    ...(c.status === "FINISHED" ? ["Completed"] : []),
    ...(c.status === "RELEASING" ? ["Currently airing"] : []),
    ...(c.hiddenGem ? ["Hidden gem"] : []),
  ];
}
