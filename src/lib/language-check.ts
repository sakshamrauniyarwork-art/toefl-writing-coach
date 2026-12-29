import type { Correction, VocabularyUpgrade } from "./types";

/**
 * Rule-based language checks used by the built-in practice rater.
 *
 * These are conservative, high-precision ESL patterns (e.g. "have do" -> "have
 * done", lowercase "i", common misspellings). They are NOT a spell checker or
 * a replacement for a teacher: the built-in rater only reports rules it can
 * point to with the student's exact words.
 */

export interface LanguageIssue extends Correction {
  /** 6 = meaning-changing grammar, lower = mechanics. */
  priority: number;
  /** Weighted contribution to the error-density estimate. */
  weight: number;
  start: number;
  end: number;
}

const BASE_TO_PARTICIPLE: Record<string, string> = {
  do: "done", go: "gone", eat: "eaten", see: "seen", take: "taken", write: "written",
  give: "given", make: "made", know: "known", begin: "begun", drink: "drunk",
  speak: "spoken", break: "broken", choose: "chosen", drive: "driven", fall: "fallen",
  forget: "forgotten", get: "gotten", hide: "hidden", ride: "ridden", ring: "rung",
  sing: "sung", swim: "swum", wear: "worn", win: "won", be: "been", have: "had",
  find: "found", lose: "lost", pay: "paid", say: "said", sell: "sold", send: "sent",
  build: "built", bring: "brought", buy: "bought", catch: "caught", teach: "taught",
  think: "thought", understand: "understood", tell: "told", feel: "felt", leave: "left",
  meet: "met", keep: "kept", sleep: "slept", spend: "spent", sit: "sat", stand: "stood",
  wake: "woken", run: "run",
};

const PAST_TO_PARTICIPLE: Record<string, string> = {
  went: "gone", saw: "seen", ate: "eaten", did: "done", took: "taken", wrote: "written",
  gave: "given", came: "come", knew: "known", began: "begun", drank: "drunk",
  spoke: "spoken", broke: "broken", chose: "chosen", drove: "driven", fell: "fallen",
  forgot: "forgotten", hid: "hidden", rode: "ridden", rang: "rung", sang: "sung",
  swam: "swum", wore: "worn", won: "won", ran: "run",
};

const PAST_TO_BASE: Record<string, string> = {
  went: "go", saw: "see", ate: "eat", did: "do", took: "take", wrote: "write",
  gave: "give", came: "come", knew: "know", began: "begin", drank: "drink",
  spoke: "speak", broke: "break", chose: "choose", drove: "drive", fell: "fall",
  forgot: "forget", got: "get", had: "have", ran: "run", sang: "sing", swam: "swim",
  wore: "wear", won: "win", made: "make", said: "say", told: "tell", thought: "think",
  bought: "buy", brought: "bring", caught: "catch", taught: "teach", found: "find",
  sent: "send", spent: "spend", built: "build",
};

const MISSPELLINGS: Record<string, string> = {
  dont: "don't", cant: "can't", wont: "won't", im: "I'm", ive: "I've",
  doesnt: "doesn't", didnt: "didn't", isnt: "isn't", wasnt: "wasn't", werent: "weren't",
  couldnt: "couldn't", shouldnt: "shouldn't", wouldnt: "wouldn't", hasnt: "hasn't",
  havent: "haven't", thats: "that's", alot: "a lot", recieve: "receive",
  recieved: "received", definately: "definitely", seperate: "separate",
  becuase: "because", becasue: "because", freind: "friend", accomodate: "accommodate",
  wich: "which", thier: "their", untill: "until", realy: "really", finaly: "finally",
  writting: "writing", begining: "beginning", enviroment: "environment",
  goverment: "government", importent: "important", intresting: "interesting",
  knowlege: "knowledge", libary: "library", febuary: "February", wensday: "Wednesday",
  scedule: "schedule", recomend: "recommend", sugest: "suggest", opinon: "opinion",
  beatiful: "beautiful", tommorow: "tomorrow", tommorrow: "tomorrow", adress: "address",
  buisness: "business", occured: "occurred", planing: "planning", studing: "studying",
  comming: "coming", runing: "running", stoped: "stopped", wating: "waiting",
  acheive: "achieve", arguement: "argument", calender: "calendar", concious: "conscious",
  embarass: "embarrass", existance: "existence", foriegn: "foreign", grammer: "grammar",
  harrass: "harass", immediatly: "immediately", independant: "independent",
  neccessary: "necessary", noticable: "noticeable", occassion: "occasion",
  persue: "pursue", prefered: "preferred", priviledge: "privilege", publically: "publicly",
  refered: "referred", relevent: "relevant", rythm: "rhythm", succesful: "successful",
  sucessful: "successful", tendancy: "tendency", truely: "truly", wierd: "weird",
};

const UNCOUNTABLE_FIXES: Record<string, string> = {
  informations: "information", advices: "advice", equipments: "equipment",
  furnitures: "furniture", homeworks: "homework", knowledges: "knowledge",
  luggages: "luggage", researches: "research", evidences: "evidence",
  feedbacks: "feedback", softwares: "software",
};

function preserveCase(original: string, replacement: string): string {
  if (original.length > 0 && original[0] === original[0]!.toUpperCase() && original[0] !== original[0]!.toLowerCase()) {
    return replacement[0]!.toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

interface RuleDef {
  pattern: RegExp;
  replace: string | ((...groups: string[]) => string);
  rule: string;
  priority: number;
  weight: number;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildRules(): RuleDef[] {
  const rules: RuleDef[] = [];

  // --- High-impact grammar ------------------------------------------------
  const baseKeys = Object.keys(BASE_TO_PARTICIPLE)
    .filter((k) => BASE_TO_PARTICIPLE[k] !== k)
    .sort((a, b) => b.length - a.length)
    .join("|");
  rules.push({
    pattern: new RegExp(`\\b(have|has|had|having)\\s+(${baseKeys})\\b`, "gi"),
    replace: (_m, aux, verb) => `${aux} ${BASE_TO_PARTICIPLE[verb.toLowerCase()] ?? verb}`,
    rule: "Use the past participle after have/has/had (e.g. \"have done\", not \"have do\").",
    priority: 6,
    weight: 1.5,
  });
  const pastKeys = Object.keys(PAST_TO_PARTICIPLE).join("|");
  rules.push({
    pattern: new RegExp(`\\b(have|has|had|having)\\s+(${pastKeys})\\b`, "gi"),
    replace: (_m, aux, verb) => `${aux} ${PAST_TO_PARTICIPLE[verb.toLowerCase()] ?? verb}`,
    rule: "Use the past participle after have/has/had (e.g. \"have gone\", not \"have went\").",
    priority: 6,
    weight: 1.5,
  });

  // Present perfect with a finished past time expression -> simple past.
  rules.push({
    pattern:
      /\b(have|has|had)\s+((?:\w+ed|finished|completed|done|seen|gone|written|taken|given|made|sent|paid|bought|found|left|met|kept|spent|built|told|said|heard|felt))\b([^.!?]{0,40}?)\b(yesterday|last\s+(?:week|month|year|night|weekend|summer|winter|spring|fall)|ago|earlier\s+today)\b/gi,
    replace: (_m, _aux, verb, between, time) => `${verb}${between}${time}`,
    rule: "Use the simple past, not the present perfect, with a finished past time (e.g. \"finished ... yesterday\").",
    priority: 6,
    weight: 1.2,
  });

  // Modals / auxiliaries with a past form.
  const pastBaseKeys = Object.keys(PAST_TO_BASE).join("|");
  rules.push({
    pattern: new RegExp(`\\b(didn't|did not|doesn't|does not|don't|do not|didn't|did|does|do)\\s+(${pastBaseKeys})\\b`, "gi"),
    replace: (_m, aux, verb) => `${aux} ${PAST_TO_BASE[verb.toLowerCase()] ?? verb}`,
    rule: "Use the base verb after do/does/did (e.g. \"didn't go\", not \"didn't went\").",
    priority: 6,
    weight: 1.4,
  });

  rules.push({
    pattern: /\b(he|she|it)\s+don't\b/gi,
    replace: (_m, subject) => `${subject} doesn't`,
    rule: "Use \"doesn't\" with he/she/it.",
    priority: 6,
    weight: 1.3,
  });
  rules.push({
    pattern: /\b(he|she|it)\s+have\b/gi,
    replace: (_m, subject) => `${subject} has`,
    rule: "Use \"has\" with he/she/it.",
    priority: 6,
    weight: 1.3,
  });
  rules.push({
    pattern: /\b(he|she|it)\s+are\b/gi,
    replace: (_m, subject) => `${subject} is`,
    rule: "Use \"is\" with he/she/it.",
    priority: 6,
    weight: 1.3,
  });
  rules.push({
    pattern: /\b(they|we|you)\s+was\b/gi,
    replace: (_m, subject) => `${subject} were`,
    rule: "Use \"were\" with they/we/you.",
    priority: 6,
    weight: 1.3,
  });
  rules.push({
    pattern: /\bi\s+is\b/gi,
    replace: "I am",
    rule: "Use \"I am\", not \"I is\".",
    priority: 6,
    weight: 1.3,
  });
  rules.push({
    pattern: /\bi\s+am\s+(agree|disagree)\b/gi,
    replace: (_m, verb) => `I ${verb}`,
    rule: "Say \"I agree\" / \"I disagree\" (no \"am\").",
    priority: 6,
    weight: 1.3,
  });
  rules.push({
    pattern: /\b(people|children|students|teachers|residents|workers|commuters|drivers)\s+(is|has|doesn't|was)\b/gi,
    replace: (_m, subject, verb) => {
      const map: Record<string, string> = { is: "are", has: "have", "doesn't": "don't", was: "were" };
      return `${subject} ${map[verb.toLowerCase()] ?? verb}`;
    },
    rule: "Plural subjects take a plural verb (e.g. \"people are\").",
    priority: 6,
    weight: 1.3,
  });
  rules.push({
    pattern: /\b(everyone|everybody|someone|somebody|anyone|anybody|nobody)\s+(are|have|were|don't)\b/gi,
    replace: (_m, subject, verb) => {
      const map: Record<string, string> = { are: "is", have: "has", were: "was", "don't": "doesn't" };
      return `${subject} ${map[verb.toLowerCase()] ?? verb}`;
    },
    rule: "Indefinite pronouns (everyone, someone) take a singular verb.",
    priority: 6,
    weight: 1.3,
  });
  rules.push({
    pattern: /\bthere\s+is\s+(many|several|lots of|a lot of|some|two|three|four|five|several)\b/gi,
    replace: (_m, quantifier) => `there are ${quantifier}`,
    rule: "Use \"there are\" before plural quantities.",
    priority: 6,
    weight: 1.2,
  });
  rules.push({
    pattern: /\bmore\s+(better|easier|faster|cheaper|bigger|smaller|happier|worse|harder)\b/gi,
    replace: (_m, comparative) => comparative,
    rule: "Do not use \"more\" with a comparative already ending in -er.",
    priority: 6,
    weight: 1.2,
  });
  rules.push({
    pattern: /\bmost\s+(best|easiest|fastest|cheapest|biggest|smallest|worst|hardest)\b/gi,
    replace: (_m, superlative) => superlative,
    rule: "Do not use \"most\" with a superlative already ending in -est.",
    priority: 6,
    weight: 1.2,
  });
  rules.push({
    pattern: /\bcan\s+be\s+able\s+to\b/gi,
    replace: "can",
    rule: "\"Can be able to\" is redundant; use \"can\".",
    priority: 6,
    weight: 1.2,
  });

  // --- Preposition / article patterns -------------------------------------
  rules.push({
    pattern: /\b(do|did|does|doing|done)\s+(lab report|report|homework|assignment|project|dishes|reading)\b/gi,
    replace: (_m, verb, noun) => `${verb} the ${noun}`,
    rule: "Add the definite article \"the\" before this specific noun.",
    priority: 4,
    weight: 0.8,
  });
  rules.push({
    pattern: /\b(ride|rides|riding|rode|drive|drives|driving|drove|buy|buys|buying|bought|own|owns|owning|owned)\s+(bicycle|bike|car|house|apartment|computer|phone|laptop)\b/gi,
    replace: (_m, verb, noun) => `${verb} a ${noun}`,
    rule: "Add the article \"a\" before a singular countable noun.",
    priority: 4,
    weight: 0.8,
  });
  rules.push({
    pattern: /\b(for|in|from|of)\s+(city|country|world|environment|government|company|community|future)\b/gi,
    replace: (_m, prep, noun) => `${prep} the ${noun}`,
    rule: "Add the definite article \"the\" before this noun.",
    priority: 4,
    weight: 0.8,
  });
  rules.push({
    pattern: /\b(in|at)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi,
    replace: (_m, _prep, day) => `on ${day}`,
    rule: "Use \"on\" with days of the week.",
    priority: 4,
    weight: 0.9,
  });
  rules.push({
    pattern: /\bon\s+the\s+(morning|afternoon|evening)\b/gi,
    replace: (_m, part) => `in the ${part}`,
    rule: "Use \"in the morning/afternoon/evening\".",
    priority: 4,
    weight: 0.9,
  });
  rules.push({
    pattern: /\b(in|on)\s+night\b/gi,
    replace: "at night",
    rule: "Use \"at night\".",
    priority: 4,
    weight: 0.9,
  });
  rules.push({
    pattern: /\bdiscuss\s+about\b/gi,
    replace: "discuss",
    rule: "\"Discuss\" takes no preposition (\"discuss the problem\").",
    priority: 4,
    weight: 0.9,
  });
  rules.push({
    pattern: /\bexplain\s+me\b/gi,
    replace: "explain to me",
    rule: "Use \"explain to me\" (explain something to someone).",
    priority: 4,
    weight: 0.9,
  });
  rules.push({
    pattern: /\bdepends?\s+of\b/gi,
    replace: (m) => (m.toLowerCase().endsWith("s") ? "depends on" : "depend on"),
    rule: "Use \"depend(s) on\".",
    priority: 4,
    weight: 0.9,
  });
  rules.push({
    pattern: /\binterested\s+for\b/gi,
    replace: "interested in",
    rule: "Use \"interested in\".",
    priority: 4,
    weight: 0.9,
  });
  rules.push({
    pattern: /\bsince\s+(two|three|four|five|six|seven|eight|nine|ten|several|many|\d+)\s+(days|weeks|months|years|hours|minutes)\b/gi,
    replace: (_m, number, unit) => `for ${number} ${unit}`,
    rule: "Use \"for\" with a length of time (e.g. \"for three days\").",
    priority: 4,
    weight: 0.9,
  });

  // look forward to + base verb -> -ing
  const ingMap: Record<string, string> = {
    hear: "hearing", meet: "meeting", see: "seeing", receive: "receiving", get: "getting",
    work: "working", visit: "visiting", talk: "talking", discuss: "discussing",
    come: "coming", go: "going", start: "starting", begin: "beginning", join: "joining",
    learn: "learning", read: "reading", use: "using", share: "sharing", help: "helping",
  };
  rules.push({
    pattern: new RegExp(`\\blook\\s+forward\\s+to\\s+(${Object.keys(ingMap).join("|")})\\b`, "gi"),
    replace: (m, verb) => {
      const lower = verb.toLowerCase();
      const replaced = `look forward to ${ingMap[lower] ?? verb}`;
      return preserveCase(m, replaced);
    },
    rule: "Use the -ing form after \"look forward to\" (e.g. \"look forward to hearing\").",
    priority: 5,
    weight: 1.1,
  });

  // a / an
  rules.push({
    pattern: /\ba\s+(?!one|once|uni|use|usu|eur|ewe|ub)([aeio][a-z]+|hour\w*|honest\w*|honou?r\w*)\b/gi,
    replace: (m, noun) => preserveCase(m, `an ${noun}`),
    rule: "Use \"an\" before a vowel sound.",
    priority: 4,
    weight: 0.8,
  });
  rules.push({
    pattern: /\ban\s+(?!hour|honest|honou?r)([bcdfghjklmnpqrstvwxyz][a-z]+|uni\w*|use\w*|usu\w*|eur\w*)\b/gi,
    replace: (m, noun) => preserveCase(m, `a ${noun}`),
    rule: "Use \"a\" before a consonant sound.",
    priority: 4,
    weight: 0.8,
  });

  // Uncountable nouns
  for (const [wrong, right] of Object.entries(UNCOUNTABLE_FIXES)) {
    rules.push({
      pattern: new RegExp(`\\b${escapeRegExp(wrong)}\\b`, "gi"),
      replace: (m) => preserveCase(m, right),
      rule: `"${right}" is uncountable and does not take a plural -s.`,
      priority: 4,
      weight: 0.9,
    });
  }

  // Common misspellings
  for (const [wrong, right] of Object.entries(MISSPELLINGS)) {
    rules.push({
      pattern: new RegExp(`\\b${escapeRegExp(wrong)}\\b`, "gi"),
      replace: (m) => preserveCase(m, right),
      rule: `Spelling: "${wrong}" should be "${right}".`,
      priority: 4,
      weight: 0.9,
    });
  }

  // Repeated words
  rules.push({
    pattern: /\b([a-z]{2,})\s+\1\b/gi,
    replace: (_m, word) => word,
    rule: "A word is repeated twice in a row; keep it once.",
    priority: 4,
    weight: 0.9,
  });

  // Lowercase pronoun "I" and contractions
  rules.push({
    pattern: /\bi'(m|ve|d|ll)\b/g,
    replace: (_m, suffix) => `I'${suffix}`,
    rule: "Capitalize the pronoun \"I\" (also in contractions like \"I'm\").",
    priority: 4,
    weight: 0.6,
  });
  rules.push({
    pattern: /(?<![A-Za-z'])i(?![A-Za-z'])/g,
    replace: "I",
    rule: "Capitalize the pronoun \"I\".",
    priority: 4,
    weight: 0.6,
  });

  // Lowercase days / months / nationality words (exclude modal "may")
  rules.push({
    pattern: /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|june|july|august|september|october|november|december|english|spanish|french|chinese|japanese)\b/g,
    replace: (m) => m[0]!.toUpperCase() + m.slice(1),
    rule: "Capitalize days, months, and languages.",
    priority: 4,
    weight: 0.8,
  });

  return rules;
}

const RULES = buildRules();

/**
 * Finds rule-based language issues in student text. Matches never overlap:
 * higher-priority grammar rules claim their exact text first.
 */
export function analyzeLanguageIssues(text: string): LanguageIssue[] {
  const accepted: LanguageIssue[] = [];
  const overlaps = (start: number, end: number) =>
    accepted.some((issue) => start < issue.end && end > issue.start);

  // Sentence-start capitalization is handled as a rule so it competes fairly.
  const sentenceStart = /(^|[.!?]["')\]]?\s+|\n+)([a-z][a-z']+)/g;
  for (const m of text.matchAll(sentenceStart)) {
    const prefix = m[1]!;
    const word = m[2]!;
    const start = m.index! + prefix.length;
    const end = start + word.length;
    if (word === "i") continue; // pronoun rule covers it
    if (overlaps(start, end)) continue;
    accepted.push({
      original: word,
      corrected: word[0]!.toUpperCase() + word.slice(1),
      rule: "Capitalize the first word of a sentence.",
      priority: 4,
      weight: 0.8,
      start,
      end,
    });
  }

  for (const rule of RULES) {
    const flags = rule.pattern.flags.includes("g") ? rule.pattern.flags : `${rule.pattern.flags}g`;
    const global = new RegExp(rule.pattern.source, flags);
    for (const match of text.matchAll(global)) {
      const original = match[0];
      if (!original) continue;
      const start = match.index!;
      const end = start + original.length;
      if (overlaps(start, end)) continue;
      const single = new RegExp(rule.pattern.source, rule.pattern.flags.replace(/g/g, ""));
      let corrected: string;
      if (typeof rule.replace === "string") {
        corrected = original.replace(single, rule.replace);
      } else {
        corrected = original.replace(single, (...args: unknown[]) => {
          const groups = args.slice(0, -2).map(String) as string[];
          return rule.replace instanceof Function ? rule.replace(...groups) : original;
        });
      }
      if (!corrected || corrected === original) continue;
      accepted.push({
        original,
        corrected,
        rule: rule.rule,
        priority: rule.priority,
        weight: rule.weight,
        start,
        end,
      });
    }
  }

  return accepted.sort((a, b) => a.start - b.start);
}

export interface CorrectionSummary {
  /** Up to `limit` unique corrections, ordered by impact (highest first). */
  corrections: Correction[];
  /** Weighted issue count used for the language-use estimate. */
  weightedIssues: number;
  /** Total raw issues detected (including duplicates). */
  rawIssues: number;
}

export function findCorrections(text: string, limit = 8): CorrectionSummary {
  const issues = analyzeLanguageIssues(text);
  const weightedIssues = issues.reduce((sum, issue) => sum + issue.weight, 0);
  const ordered = [...issues].sort(
    (a, b) => b.priority - a.priority || a.start - b.start,
  );
  const seen = new Set<string>();
  const corrections: Correction[] = [];
  for (const issue of ordered) {
    if (corrections.length >= limit) break;
    const key = `${issue.original.toLowerCase()}=>${issue.corrected.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    corrections.push({
      original: issue.original,
      corrected: issue.corrected,
      rule: issue.rule,
    });
  }
  return { corrections, weightedIssues, rawIssues: issues.length };
}

const UPGRADE_TABLE: { word: string; upgrade: string; example: string }[] = [
  { word: "good", upgrade: "effective", example: "The new policy was effective in reducing waste." },
  { word: "bad", upgrade: "harmful", example: "The harmful effects of the delay were easy to see." },
  { word: "very", upgrade: "particularly", example: "The results were particularly encouraging." },
  { word: "really", upgrade: "genuinely", example: "The proposal was genuinely useful." },
  { word: "a lot of", upgrade: "numerous", example: "The city faces numerous transportation challenges." },
  { word: "lots of", upgrade: "numerous", example: "The library offers numerous online resources." },
  { word: "things", upgrade: "factors", example: "Several factors influenced the final decision." },
  { word: "stuff", upgrade: "materials", example: "Please bring the necessary materials to class." },
  { word: "get", upgrade: "obtain", example: "Students can obtain a free pass at the front desk." },
  { word: "got", upgrade: "received", example: "I received a reply the next morning." },
  { word: "big", upgrade: "substantial", example: "The project required a substantial investment." },
  { word: "small", upgrade: "modest", example: "A modest change to the schedule solved the problem." },
  { word: "help", upgrade: "assist", example: "The tutor will assist students with their essays." },
  { word: "show", upgrade: "demonstrate", example: "The data demonstrate a clear pattern." },
  { word: "shows", upgrade: "demonstrates", example: "The graph demonstrates a steady increase." },
  { word: "tell", upgrade: "inform", example: "Please inform the office if your plans change." },
  { word: "want", upgrade: "wish", example: "I wish to request a short extension." },
  { word: "think", upgrade: "believe", example: "I believe the benefits outweigh the costs." },
  { word: "problem", upgrade: "issue", example: "The committee discussed the issue at length." },
  { word: "problems", upgrade: "challenges", example: "The program addresses several challenges facing new students." },
  { word: "fix", upgrade: "resolve", example: "The technician resolved the problem quickly." },
  { word: "give", upgrade: "provide", example: "The school provides additional funding for the trip." },
  { word: "need", upgrade: "require", example: "This task requires careful planning." },
  { word: "happy", upgrade: "pleased", example: "I was pleased to receive the invitation." },
  { word: "hard", upgrade: "challenging", example: "The course was challenging but rewarding." },
  { word: "easy", upgrade: "straightforward", example: "The instructions were straightforward." },
  { word: "important", upgrade: "essential", example: "Sleep is essential for good health." },
  { word: "interesting", upgrade: "fascinating", example: "She shared a fascinating story about her travels." },
  { word: "said", upgrade: "stated", example: "The author stated her position clearly." },
  { word: "say", upgrade: "state", example: "Please state your reasons clearly." },
  { word: "many", upgrade: "numerous", example: "Numerous students attended the lecture." },
  { word: "enough", upgrade: "sufficient", example: "We have sufficient time to finish the report." },
  { word: "money", upgrade: "funds", example: "The city allocated funds for new bike lanes." },
  { word: "job", upgrade: "position", example: "She applied for a summer position at the library." },
  { word: "kids", upgrade: "children", example: "The program gives children a safe place to study." },
  { word: "way", upgrade: "method", example: "The team found a practical method to reduce waste." },
  { word: "ways", upgrade: "methods", example: "There are several methods to solve the problem." },
  { word: "wrong", upgrade: "incorrect", example: "The report contained incorrect data." },
  { word: "maybe", upgrade: "perhaps", example: "Perhaps the meeting can be moved to Friday." },
  { word: "also", upgrade: "in addition", example: "In addition, the program offers free tutoring." },
  { word: "finish", upgrade: "complete", example: "Please complete the form before Friday." },
  { word: "cheap", upgrade: "affordable", example: "The city needs more affordable housing." },
  { word: "nice", upgrade: "thoughtful", example: "It was a thoughtful gesture." },
  { word: "sure", upgrade: "certain", example: "I am certain that the schedule changed." },
  { word: "whole", upgrade: "entire", example: "The entire class attended the workshop." },
  { word: "make", upgrade: "create", example: "The new rules may create confusion." },
];

/** Basic words found in the response with a stronger alternative and example. */
export function findVocabularyUpgrades(text: string, limit = 6): VocabularyUpgrade[] {
  const upgrades: VocabularyUpgrade[] = [];
  const seen = new Set<string>();
  for (const entry of UPGRADE_TABLE) {
    if (upgrades.length >= limit) break;
    if (seen.has(entry.word)) continue;
    const pattern = new RegExp(`\\b${entry.word.replace(/\s+/g, "\\s+")}\\b`, "i");
    const match = pattern.exec(text);
    if (!match) continue;
    seen.add(entry.word);
    upgrades.push({
      original: match[0],
      upgrade: entry.upgrade,
      example: entry.example,
    });
  }
  return upgrades;
}
