import {
  EMAIL_ACTION_VERBS,
  EMAIL_CRITERIA,
  DISCUSSION_CRITERIA,
  SCORE_LABELS,
} from "./constants";
import { collectPromptText, enforceCaps } from "./grading";
import { findCorrections, findVocabularyUpgrades } from "./language-check";
import { getModelResponse } from "./model-responses";
import type { ValidatedGradeRequest } from "./schemas";
import type {
  Correction,
  CriterionResult,
  DiscussionPrompt,
  EmailPrompt,
  Feedback,
  InstructionStatus,
  Prompt,
  VocabularyUpgrade,
} from "./types";
import { countWords, STOPWORDS } from "./words";

/**
 * Built-in, offline "practice rater" for TOEFL Writing Coach.
 *
 * This is a deterministic heuristic estimator: it measures task coverage,
 * email conventions, organization, peer engagement, elaboration, grammar
 * evidence, and lexical range with transparent rules, then applies the same
 * ETS-calibrated 0–5 scale and hard caps as the AI grader (`enforceCaps`).
 *
 * It is NOT an official ETS score and is not a substitute for a human rater.
 * It exists so the app can grade practice responses with no API key, no
 * network, and no student text leaving the server. When LLM_API_KEY and
 * GRADING_MODEL are configured, /api/grade uses the LLM grader instead.
 *
 * Design notes:
 * - Every quote in `evidence`, `corrections`, and `vocabulary_upgrades` is a
 *   literal substring of the student's text (never invented or paraphrased).
 * - Calibration: `tests/builtin-grader.test.ts` checks all 8 original
 *   calibration responses (2×2, 2×3, 2×4, 2×5 across both tasks) within ±1.
 * - Email text statistics use the message body only (greeting and sign-off
 *   stripped), so formatting conventions are scored separately from content.
 */

/* ------------------------------------------------------------------ */
/* Small utilities                                                     */
/* ------------------------------------------------------------------ */

const MASK = "\u0001";

function toScore(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(5, Math.round(raw)));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function lowerFirst(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  // Keep acronyms intact ("Use ..." stays "use ...", "TOEFL" stays "TOEFL").
  if (trimmed.length > 1 && trimmed[1] === trimmed[1]!.toUpperCase()) return trimmed;
  return trimmed[0]!.toLowerCase() + trimmed.slice(1);
}

function stripTrailingPunctuation(value: string): string {
  return value.trim().replace(/[.!?]+$/, "");
}

/** Clips to a prefix that is still an exact contiguous substring of the text. */
function clipQuote(text: string, maxLen = 160): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  const cut = trimmed.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 60 ? cut.slice(0, lastSpace) : cut).trim();
}

function countMatches(text: string, pattern: RegExp): number {
  const global = pattern.global ? pattern : new RegExp(pattern.source, `${pattern.flags}g`);
  return text.match(global)?.length ?? 0;
}

function distinctMatches(text: string, pattern: RegExp): string[] {
  const global = pattern.global ? pattern : new RegExp(pattern.source, `${pattern.flags}g`);
  const found = new Set<string>();
  for (const match of text.matchAll(global)) {
    if (match[0]) found.add(match[0].toLowerCase());
  }
  return [...found];
}

/* ------------------------------------------------------------------ */
/* Sentence splitting & email body extraction                          */
/* ------------------------------------------------------------------ */

/**
 * Protects periods inside abbreviations and decimals so they are not
 * mistaken for sentence boundaries. For "p.m." only the first period is
 * masked, so "5 p.m. I was ill" still ends the sentence after "p.m." while
 * "at 5 p.m. on Wednesday" stays one sentence.
 */
function maskPeriods(text: string): string {
  let masked = text.replace(/\r\n?/g, "\n");
  masked = masked.replace(/\b([ap])\.(m)\./gi, (_m, a: string, b: string) => `${a}${MASK}${b}.`);
  masked = masked.replace(/(\d)\.(\d)/g, `$1${MASK}$2`);
  masked = masked.replace(
    /\b(e\.g|i\.e|etc|vs|mr|mrs|ms|dr|prof|st|ave|fig|no|vol|ed|pp|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\./gi,
    (m) => m.replace(/\./g, MASK),
  );
  return masked;
}

/**
 * Splits text into sentences at . ! ? followed by whitespace and a capital
 * letter, digit, or opening quote, and at paragraph breaks (newlines).
 */
export function splitSentences(text: string): string[] {
  const masked = maskPeriods(text);
  const chunks = masked.split(/(?<=[.!?])["')\]]*\s+(?=[A-Z0-9"'(])|\n+/);
  return chunks
    .map((chunk) => chunk.replaceAll(MASK, ".").trim())
    .filter((chunk) => /[A-Za-z0-9]/.test(chunk));
}

/**
 * Matches an opening greeting at the start of an email. Name tokens may
 * contain periods ("Dear Mr. Saunders,") or hyphens ("Study-Abroad Advisor"),
 * and a greeting ends at its comma/!/:/newline. Up to 6 tokens are consumed so
 * "Dear team, I am writing..." still leaves the body intact.
 */
const GREETING_WORDS =
  "(?:[ \\t]+(?!(?:I|I'm|I’m|We|My|Our|The|This|It|Thank|Thanks|Please|Sorry|Could|Would|Can|May|Do|Does|Did|Is|Are|Hope|Welcome|Just|Hi|Hello)\\b)[A-Za-z][A-Za-z'’.-]*){0,6}";
const GREETING_RE = new RegExp(
  `^\\s*(?:dear|hi|hello|good\\s+(?:morning|afternoon|evening))\\b${GREETING_WORDS}[ \\t]*[,!:]?[ \\t]*(?:\\n+)?`,
  "i",
);
const GREETING_EVIDENCE_RE = new RegExp(
  `^\\s*(?:dear|hi|hello|good\\s+(?:morning|afternoon|evening))\\b${GREETING_WORDS}[ \\t]*[,!:]?`,
  "i",
);

const SIGNOFF_WORD =
  "(?:[Bb]est|[Ss]incerely|[Rr]egards|[Bb]est [Rr]egards|[Kk]ind [Rr]egards|[Ww]arm [Rr]egards|[Yy]ours [Tt]ruly|[Yy]ours [Ss]incerely|[Tt]ake [Cc]are|[Cc]heers|[Rr]espectfully|[Ww]ith [Bb]est [Ww]ishes|[Tt]hank [Yy]ou|[Tt]hanks|[Mm]any [Tt]hanks)";

/** Sign-off plus a typed name at the end of the email ("Best, Alex"). */
const SIGNOFF_FULL_RE = new RegExp(
  `\\s+${SIGNOFF_WORD}\\b[^.!?\\n]*[,.]?\\s*(?:\\n\\s*)?(?:[A-Z][A-Za-z'-]+\\.?\\s*){1,3}$`,
);
/** A closing word at the very end even without a name ("... thank you"). */
const SIGNOFF_PARTIAL_RE = new RegExp(`\\b${SIGNOFF_WORD}\\b[.!]?\\s*$`);

function extractEmailBody(text: string): string {
  let body = text.replace(GREETING_RE, "");
  if (SIGNOFF_FULL_RE.test(body)) body = body.replace(SIGNOFF_FULL_RE, "");
  else if (SIGNOFF_PARTIAL_RE.test(body)) body = body.replace(SIGNOFF_PARTIAL_RE, "");
  body = body.replace(/^[\s,]+/, "").trim();
  return /[A-Za-z]/.test(body) ? body : text.trim();
}

/* ------------------------------------------------------------------ */
/* Text statistics                                                     */
/* ------------------------------------------------------------------ */

/**
 * Curated academic/general vocabulary used as a rough lexical-range signal
 * (a small subset of the kind of words that distinguish C1 writing).
 */
const ADVANCED_WORDS = new Set(
  `academic allocate alternative analysis analyze appreciate approach appropriate approximately assess assume assure benefit challenge circumstance clearly communicate community complex conclude consequence considerable consider consistent constant contribute convenient crucial demonstrate determine develop disruption effective efficient emphasize encourage ensure environment essential establish evaluate evidence expand fascinating flexibility frequent fundamental furthermore generate genuinely identify impact implement importance improve indicate individual influence infrastructure interpretation interpret introduce issue maintain method minimize moreover necessary nevertheless noticeable objective obtain occur opportunity oppose particular particularly perspective policy potential practical prefer primarily principle priority probably procedure process produce provide purchase purpose recently recommend recover reduce regard relate reliable require research respond responsibility reveal significant similar solution specific strategy structure substantial suggest suitable support therefore traditional typically understand understanding various whereas whether within extension deadline submit considering request allocate congestion commuters subsidizing efficiency stress calculations reaction rates margins riders transit hubs neighborhoods`.split(
    /\s+/,
  ),
);

export interface TextStats {
  /** Body used for content statistics (greeting/sign-off stripped for email). */
  body: string;
  sentences: string[];
  sentenceLengths: number[];
  avgSentenceLength: number;
  bodyWords: number;
  alphaWords: string[];
  longWordRatio: number;
  avgWordLength: number;
  advancedDensity: number;
}

function stemWord(word: string): string {
  let w = word.toLowerCase().replace(/['’]s$/, "");
  if (w.length > 4) {
    if (w.endsWith("ies")) w = `${w.slice(0, -3)}y`;
    else if (w.endsWith("ing")) w = w.slice(0, -3);
    else if (w.endsWith("ed")) w = w.slice(0, -2);
    else if (w.endsWith("es") && /(?:ch|sh|x|z|ss)es$/.test(w)) w = w.slice(0, -2);
    else if (w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  }
  return w;
}

/** Loose stem compatibility: equal stems, or one 4+ char stem prefixes the other. */
function stemsCompatible(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  return a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a));
}

function isAdvancedWord(word: string): boolean {
  const base = word.toLowerCase().replace(/['’]s$/, "");
  return ADVANCED_WORDS.has(base) || ADVANCED_WORDS.has(stemWord(base));
}

export function analyzeText(text: string, isEmail: boolean): TextStats {
  const body = isEmail ? extractEmailBody(text) : text.trim();
  const sentences = splitSentences(body);
  const sentenceLengths = sentences.map((s) => countWords(s)).filter((n) => n > 0);
  const avgSentenceLength =
    sentenceLengths.length > 0
      ? sentenceLengths.reduce((sum, n) => sum + n, 0) / sentenceLengths.length
      : 0;
  const alphaWords = body.toLowerCase().match(/[a-z][a-z'-]*/g) ?? [];
  const cleaned = alphaWords.map((w) => w.replace(/['-]/g, ""));
  const totalLen = cleaned.reduce((sum, w) => sum + w.length, 0);
  const longCount = cleaned.filter((w) => w.length >= 7).length;
  const advancedCount = alphaWords.filter(isAdvancedWord).length;
  return {
    body,
    sentences,
    sentenceLengths,
    avgSentenceLength,
    bodyWords: countWords(body),
    alphaWords,
    longWordRatio: cleaned.length > 0 ? longCount / cleaned.length : 0,
    avgWordLength: cleaned.length > 0 ? totalLen / cleaned.length : 0,
    advancedDensity: alphaWords.length > 0 ? advancedCount / alphaWords.length : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Language-use estimate (shared by both tasks)                        */
/* ------------------------------------------------------------------ */

const SUBORDINATOR_RE =
  /\b(?:because|since|although|though|while|whereas|when|if|unless|until|before|after|once|so that|rather than|whether|which|that|who|whom|whose|where|as)\b/i;

/**
 * Language-use estimate: a modest base for comprehensible English, plus
 * measured sentence/clause variety and lexical range, minus a penalty
 * proportional to rule-based grammar/mechanics issues per 100 words.
 */
export function scoreLanguageRaw(stats: TextStats, weightedIssues: number): number {
  if (stats.bodyWords === 0) return 0;
  let bonus = 0;

  const avg = stats.avgSentenceLength;
  if (avg >= 18) bonus += 0.35;
  else if (avg >= 16) bonus += 0.25;
  else if (avg >= 13) bonus += 0.2;
  else if (avg >= 9) bonus += 0.08;

  const subordinators = countMatches(stats.body, SUBORDINATOR_RE) + countMatches(stats.body, /;/);
  const density = subordinators / Math.max(1, stats.sentences.length);
  if (density >= 0.8) bonus += 0.3;
  else if (density >= 0.45) bonus += 0.2;
  else if (density >= 0.2) bonus += 0.08;

  if (stats.sentenceLengths.some((n) => n >= 24) || stats.body.includes(";")) bonus += 0.1;

  if (stats.longWordRatio >= 0.3) bonus += 0.4;
  else if (stats.longWordRatio >= 0.22) bonus += 0.3;
  else if (stats.longWordRatio >= 0.17) bonus += 0.2;
  else if (stats.longWordRatio >= 0.12) bonus += 0.08;

  if (stats.advancedDensity >= 0.09) bonus += 0.45;
  else if (stats.advancedDensity >= 0.06) bonus += 0.25;
  else if (stats.advancedDensity >= 0.03) bonus += 0.15;
  else if (stats.advancedDensity > 0) bonus += 0.06;

  if (stats.avgWordLength >= 4.5) bonus += 0.2;
  else if (stats.avgWordLength >= 4.0) bonus += 0.12;

  const errorRate = (weightedIssues / Math.max(1, stats.bodyWords)) * 100;
  return Math.max(1, 3.0 + bonus - errorRate * 0.2);
}

/* ------------------------------------------------------------------ */
/* Email instruction coverage                                          */
/* ------------------------------------------------------------------ */

const INSTRUCTION_META_WORDS = new Set<string>([
  ...STOPWORDS,
  ...EMAIL_ACTION_VERBS.map((verb) => verb.toLowerCase()),
  "include",
  "mention",
  "provide",
  "give",
  "tell",
  "identify",
  "confirm",
  "clarify",
  "list",
  "outline",
  "specify",
  "detail",
  "summarize",
  "note",
  "indicate",
  "politely",
  "specific",
  "new",
  "briefly",
  "clearly",
  "relevant",
  "appropriate",
  "professional",
  "short",
  "brief",
  "already",
  "still",
  "yet",
  "soon",
  "currently",
  "exactly",
  "particular",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
]);

/**
 * Concept synonyms / patterns for instruction keywords, so a student who
 * paraphrases ("hand it in on Wednesday" for "request a new deadline") is
 * credited. Keyed by keyword or stem. Patterns are case-sensitive only where
 * proper-noun evidence matters.
 */
const CONCEPT_PATTERNS: Record<string, RegExp> = {
  extension:
    /\b(extend\w*|extension\w*|more time|extra time|additional time|late|postpone\w*|delay\w*|hand (?:it|this|them|the \w+) in|hand in|turn (?:it|this|them) in|submit\w*|instead)\b/i,
  need: /\b(need\w*|require\w*|have to|has to|had to|must|could not|couldn't|cannot|can't|unable|not able)\b/i,
  deadline:
    /\b(deadline\w*|due|by (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|tonight|noon|midnight|\d)|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday) (?:morning|afternoon|evening|at|noon)|tomorrow|tonight|next (?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:january|february|march|april|may|june|july|august|september|october|november|december) \d{1,2}|\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?|o'clock)|noon|midnight|end of (?:the )?(?:week|month|day)|date)\b/i,
  finished:
    /\b(finish\w*|complete\w*|done|already|wrote|written|prepared|ready|data|table|graph\w*|chart\w*|draft\w*|outline\w*|section\w*|part\w*|half|most of)\b/i,
  part: /\b(part\w*|section\w*|analysis|introduction|conclusion|reference\w*|method\w*|result\w*|discussion|table\w*|graph\w*|chart\w*|data|half|most|portion\w*|draft\w*|outline\w*)\b/i,
  damage: /\b(damag\w*|torn|tore|broken|ripped|cracked|missing|stain\w*|scratch\w*|cover|pages?|defect\w*)\b/i,
  missing: /\b(missing|torn|tore|absent|left out|not included|blank|cut out|pages? \d+)\b/i,
  replacement: /\b(replace\w*|new copy|another copy|refund|exchange|return|send (?:me )?(?:a|another))\b/i,
  refund: /\b(refund|money back|reimburs\w*|return|replacement|exchange)\b/i,
  collect: /\b(collect\w*|pick (?:it |them )?up|drop (?:it |them )?off|return\w*|send (?:someone|a staff|it)|come (?:by|to)|arrange\w*|courier|mail)\b/i,
  apologize: /\b(sorry|apolog\w*|apologies|regret\w*|my fault|feel awful|feel bad)\b/i,
  information: /\b(information|details?|citations?|references?|sources?|data|missing|omitted|left out|included|added)\b/i,
  fix: /\b(fix\w*|correct\w*|repair\w*|solve\w*|resolve\w*|update\w*|revise\w*|reupload|edit\w*|meet\w*|together|before)\b/i,
  invitation: /\b(invit\w*|invitation|talk|speak\w*|exhibition|event|honor\w*|thank\w*)\b/i,
  decline:
    /\b(decline\w*|cannot|can't|unable|won't be able|will not be able|not able|have to miss|can't make it|cannot make it|regret\w*)\b/i,
  country: /\b(abroad|out of (?:the )?country|travel\w*|trip|away|family|may \d+|from \w+ \d+ to \w+ \d+)\b/i,
  recommend:
    /\b(recommend\w*|suggest\w*|propose\w*|would be (?:a |an )?(?:great|excellent|wonderful|perfect)|ideal|strong fit|nominate\w*)\b/i,
  strengths:
    /\b(strength\w*|skill\w*|talent\w*|reliable|careful|detail|experience\w*|excellent|great at|good at|ability|dedicated|creative|patient|organized)\b/i,
  situation:
    /\b(situation|when|last (?:month|week|year|semester)|once|example|for instance|client|customer|project|problem|challenge)\b/i,
  problem: /\b(problem\w*|issue\w*|challenge\w*|difficult\w*|error\w*|mistake\w*|trouble|complaint|wrong|missing|broken|damaged|out of order)\b/i,
  questions: /\b(question\w*|ask\w*|happy to answer|glad to answer|let me know|contact me|feel free)\b/i,
  invite: /\b(invit\w*|join\w*|come\w*|would you like|hope you can|please come|dinner|party|event)\b/i,
  date: /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|tonight|next (?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:january|february|march|april|may|june|july|august|september|october|november|december) \d{1,2}|\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)|noon|midnight)\b/i,
  time: /\b(\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?|o'clock)|noon|midnight|morning|afternoon|evening|at \d)\b/i,
  place: /\b(?:room|hall|house|center|centre|building|library|cafeteria|restaurant|park|campus|street|avenue|road|station)\b/i,
  enjoy: /\b(enjoy\w*|fun|interesting|exciting|meet\w*|friends?|exchange students?|international|learn\w*|experience\w*)\b/i,
  reply: /\b(reply|respond\w*|let me know|confirm\w*|rsvp|answer\w*|by (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|as soon as possible)\b/i,
  improve: /\b(improve\w*|change\w*|better|suggest\w*|recommend\w*|would help|more (?:time|practice|examples?|feedback)|add\w*|reduce\w*|instead)\b/i,
  thank: /\b(thank\w*|grateful|appreciate\w*)\b/i,
  workshop: /\b(workshop|session|conference|presentation|attend\w*|part of|activity|exercise)\b/i,
  conflict: /\b(conflict\w*|same time|overlap\w*|clash\w*|work\w*|job|schedule\w*|cannot attend|can't attend|required to work|every thursday)\b/i,
  transfer: /\b(transfer\w*|switch\w*|move\w*|change\w*|another (?:section|lab|class)|different (?:section|lab|class))\b/i,
  forms: /\b(forms?|paperwork|application|complete\w*|fill out|fill in|submit\w*|sign\w*|add deadline)\b/i,
  applied: /\b(appl\w*|submitted|application|scholarship|on (?:january|february|march|april|may|june|july|august|september|october|november|december) \d{1,2}|heard back|reply|response)\b/i,
  decision: /\b(decision|announce\w*|result\w*|notif\w*|selection|committee|expect\w*|hear\w*|reply)\b/i,
  confirmation: /\b(confirm\w*|confirmation|complete|received|file|check\w*|verify)\b/i,
  broken: /\b(broken|out of order|not working|repair\w*|fix\w*|malfunction\w*|down|out of service)\b/i,
  affected: /\b(affect\w*|residents?|students?|tenants?|laundry|laundromat|paid|trips?|inconvenien\w*|problem|difficult\w*|weeks?|days?)\b/i,
  repair: /\b(repair\w*|fix\w*|technician|service|maintenance|machines?|working)\b/i,
  access: /\b(access|another floor|temporary|use|available|laundry|machines?|permission)\b/i,
  informed: /\b(inform\w*|noti[cs]\w*|sign\w*|email\w*|update\w*|schedule|let (?:us|residents) know|post\w*|announce\w*)\b/i,
  schedule: /\b(schedule|pickup|collect\w*|weekly|every (?:week|two weeks)|twice|days?|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
  working: /\b(work\w*|effective|not working|overflow\w*|full|pickup|schedule|problem|issue|because|since)\b/i,
  weekly: /\b(weekly|every week|once a week|twice a week|more frequent|more often|pickup)\b/i,
  bin: /\b(bin\w*|recycling|trash|garbage|container\w*|dumpster)\b/i,
  duty: /\b(duty|schedule|rotate\w*|take turns|responsible|each|everyone|tenants?|roommates?|week\w*)\b/i,
  tenants: /\b(tenants?|roommates?|residents?|we|everyone|each)\b/i,
  materials: /\b(materials?|letters?|photographs?|documents?|archives?|collection|sources?|records?|newspapers?|manuscripts?|consult\w*|research)\b/i,
  consult: /\b(consult\w*|read\w*|use\w*|look at|examine\w*|study\w*|need\w*|access\w*|view\w*)\b/i,
  open: /\b(open\w*|hours?|close\w*|closed|schedule|available|weekend|saturday|sunday|afternoon|morning|time)\b/i,
  times: /\b(\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?|o'clock)|hours?|open\w*|close\w*|noon|morning|afternoon|evening)\b/i,
  name: /\b(name|contact|staff member|librarian|who|email|address)\b/i,
  email: /\b(email|e-mail|address|contact|reach|send)\b/i,
  address: /\b(address|email|e-mail|contact)\b/i,
  confirm: /\b(confirm\w*|verify|check\w*|let me know|make sure|reservation|booking)\b/i,
  reservation: /\b(reservation|book\w*|visit|room|confirm\w*|schedule|appointment)\b/i,
};

function instructionKeywords(instruction: string): string[] {
  const raw = instruction.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const seen = new Set<string>();
  const keywords: string[] = [];
  for (const token of raw) {
    if (/\d/.test(token)) {
      if (token.length < 2) continue;
    } else if (token.length < 3) {
      continue;
    }
    if (INSTRUCTION_META_WORDS.has(token)) continue;
    const key = stemWord(token);
    if (seen.has(key)) continue;
    seen.add(key);
    keywords.push(token);
  }
  return keywords;
}

function keywordMatched(
  keyword: string,
  bodyTokens: string[],
  bodyStems: string[],
  body: string,
): boolean {
  const kStem = stemWord(keyword);
  for (let i = 0; i < bodyTokens.length; i++) {
    const token = bodyTokens[i]!;
    if (token === keyword || token === kStem) return true;
    if (stemsCompatible(kStem, bodyStems[i]!)) return true;
  }
  const concept = CONCEPT_PATTERNS[keyword] ?? CONCEPT_PATTERNS[kStem];
  return concept ? concept.test(body) : false;
}

/** Pragmatic cues for instructions whose leading verb demands a speech act. */
const FUNCTION_CUES: Record<string, RegExp> = {
  request:
    /\b(please\s+(?:give|send|let|tell|confirm|provide|extend|allow|consider|contact|reply|respond)|could (?:i|you|we)|would (?:it be possible|you)|can (?:i|you)|may i|i (?:am|'m) writing to (?:ask|request)|i would like (?:to )?(?:ask|request)|i(?:'d| would) (?:like|appreciate)|give me|let me know|send me|tell me)\b/i,
  ask: /\b(please|could (?:i|you|we)|would (?:it be possible|you)|can (?:i|you)|may i|i (?:am|'m) writing to (?:ask|request)|i would like to know|do you know|let me know|tell me|send me|when|whether|if)\b/i,
  apologize: /\b(sorry|apologize|apologise|apologies|regret|my fault|feel awful|feel bad about)\b/i,
  thank: /\b(thank|thanks|grateful|appreciate)\b/i,
  decline: /\b(decline|cannot|can't|unable|won't be able|will not be able|not able|have to miss|can't make it|cannot make it)\b/i,
  recommend:
    /\b(recommend|suggest|propose|nominate|would be (?:a |an )?(?:excellent|great|wonderful|ideal|perfect)|i (?:strongly )?(?:recommend|believe (?:she|he)|think (?:she|he))|(?:she|he) would)\b/i,
  suggest: /\b(suggest|recommend|propose|should|could|would be (?:a |an )?(?:good|better|excellent|helpful)|what about|how about|why not|i (?:would )?advise)\b/i,
  propose: /\b(propose|suggest|recommend|should|could|would be (?:a |an )?(?:good|better|excellent|helpful)|what about|how about|why not)\b/i,
  offer:
    /\b(offer|happy to|glad to|willing to|i(?:'m| am) (?:happy|glad|pleased)|let me know|feel free|would be (?:happy|glad)|i can)\b/i,
  invite: /\b(invite|invitation|join|come to|would you like to|hope you can|please come|join us|we would love)\b/i,
  accept: /\b(accept|glad|happy|love to|would be (?:glad|happy|delighted)|look forward to|count me in)\b/i,
  congratulate: /\b(congratulat\w*|well deserved|so happy for|proud of)\b/i,
  encourage: /\b(keep|don't give up|believe in|you can|proud of|encourage)\b/i,
  remind: /\b(remind|don't forget|remember|due|deadline|bring|remember to)\b/i,
  warn: /\b(warn|caution|careful|risk|danger|problem|issue|be aware|note that)\b/i,
  persuade: /\b(because|since|reason|evidence|for example|for instance|therefore|as a result|benefit|advantage)\b/i,
  justify: /\b(because|since|reason|evidence|for example|for instance|therefore|as a result|benefit|advantage)\b/i,
  support: /\b(because|since|reason|evidence|for example|for instance|therefore|as a result|benefit|advantage)\b/i,
  compare: /\b(compare|both|while|whereas|however|difference|similar|unlike|on the other hand)\b/i,
  choose: /\b(choose|prefer|better|rather than|instead|would like)\b/i,
  follow: /\b(follow(?:ing)? up|check(?:ing)? (?:on|in)|status|update|heard|reply|respond|still waiting|application)\b/i,
};

function functionCueFor(instruction: string, body: string): boolean | null {
  const verb = instruction.trim().toLowerCase().match(/^[a-z]+/)?.[0] ?? "";
  const cue = FUNCTION_CUES[verb];
  return cue ? cue.test(body) : null;
}

const REASON_CUE_RE =
  /\b(because|since|so that|as i\b|due to|for (?:three|two|four|five|several|\d+) days|ill|sick|unable|could not|couldn't|cannot|can't|not able|rather than|instead of|so i\b|so we\b|so they\b|interested in|fascinat\w*|would (?:really )?(?:enjoy|love|like|find|appreciate)|the reason|that is why|this is why)\b/i;

/** Dates, times, numbers, and counts that make an email concrete. */
const DETAIL_MARKER_RE =
  /(?:\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|today|tonight|noon|midnight|january|february|march|april|june|july|august|september|october|november|december|one|two|three|four|five|six|seven|eight|nine|ten|first|second|third)\b|\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?|o'clock)|\d+)/gi;

interface InstructionCheck {
  instruction: string;
  status: InstructionStatus;
  comment: string;
  matchedKeywords: string[];
  keywords: string[];
}

function checkInstructions(
  prompt: EmailPrompt,
  totalWords: number,
  fullText: string,
): InstructionCheck[] {
  // Match against the full email so the recipient named in the greeting
  // ("Dear Mr. Alvarez," / "Hi Jonah,") counts toward name-based instructions.
  const textTokens = fullText.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const textStems = textTokens.map(stemWord);
  const lengthOk = totalWords >= 40;

  return prompt.instructions.map((instruction) => {
    const keywords = instructionKeywords(instruction);
    const matched = keywords.filter((k) => keywordMatched(k, textTokens, textStems, fullText));
    const cue = functionCueFor(instruction, fullText);
    const cueOk = cue === null ? true : cue;
    const ratio = keywords.length > 0 ? matched.length / keywords.length : cueOk ? 1 : 0;
    const asksWhy = /\bwhy\b/i.test(instruction);
    const reasonOk = !asksWhy || REASON_CUE_RE.test(fullText);

    let status: InstructionStatus;
    if (ratio >= 0.6 && lengthOk && reasonOk && cueOk) status = "full";
    else if (ratio >= 0.5 || cue === true) status = "partial";
    else status = "missing";

    const shown = matched.slice(0, 3).join(", ");
    let comment: string;
    if (status === "full") {
      comment = shown
        ? `Covered clearly with relevant detail (matched: ${shown}).`
        : "Covered clearly with relevant detail.";
    } else if (status === "partial") {
      if (matched.length > 0 && !lengthOk) {
        comment = "Touched on, but the email is too short to develop it fully; add a specific sentence.";
      } else if (matched.length > 0) {
        comment = `Only partly covered (matched: ${shown}); make this instruction explicit and specific.`;
      } else {
        comment = "Only implied; state this part of the request explicitly in its own sentence.";
      }
    } else {
      comment = "Not addressed; add a clear sentence covering this instruction.";
    }
    return { instruction, status, comment, matchedKeywords: matched, keywords };
  });
}

/* ------------------------------------------------------------------ */
/* Feedback assembly helpers                                           */
/* ------------------------------------------------------------------ */

const DISCLAIMER = "Practice estimate, not an official ETS score." as const;

/** ETS-calibrated holistic mapping from the four rounded criterion scores. */
export function holisticFromCriteria(criteria: CriterionResult[]): number {
  const scores = criteria.map((c) => c.score);
  const mean = scores.reduce((sum, n) => sum + n, 0) / Math.max(1, scores.length);
  const min = scores.length > 0 ? Math.min(...scores) : 0;
  if (mean >= 4.5 && min >= 4) return 5;
  if (mean >= 4.0 && min >= 3) return 4;
  if (mean >= 2.8) return 3;
  if (mean >= 1.5) return 2;
  if (mean >= 0.75) return 1;
  return 0;
}

/** Picks the first sentence matching `preferred` (or the first usable one) as a quote. */
function pickSentenceQuote(
  fullText: string,
  sentences: string[],
  preferred?: RegExp,
  minWords = 3,
): string {
  const usable = sentences.filter((s) => countWords(s) >= minWords);
  const pool = usable.length > 0 ? usable : sentences;
  let chosen = preferred ? pool.find((s) => preferred.test(s)) ?? "" : "";
  if (!chosen) chosen = pool[0] ?? "";
  if (!chosen || !fullText.includes(chosen)) return "none";
  return clipQuote(chosen);
}

/** Finds the sentence that covers the most instruction keywords. */
function bestKeywordQuote(
  fullText: string,
  sentences: string[],
  keywords: string[],
): string {
  let best = "";
  let bestHits = 0;
  for (const sentence of sentences) {
    if (countWords(sentence) < 3) continue;
    const tokens = sentence.toLowerCase().match(/[a-z0-9]+/g) ?? [];
    const stems = tokens.map(stemWord);
    const hits = keywords.filter((k) => keywordMatched(k, tokens, stems, sentence)).length;
    if (hits > bestHits) {
      bestHits = hits;
      best = sentence;
    }
  }
  if (best && fullText.includes(best)) return clipQuote(best);
  return pickSentenceQuote(fullText, sentences);
}

function longestSentence(sentences: string[]): string {
  let best = "";
  for (const s of sentences) {
    if (countWords(s) > countWords(best)) best = s;
  }
  return best;
}

interface RankedText {
  weight: number;
  text: string;
}

/** Dedupes, orders by weight, and pads with fallbacks so counts satisfy the schema. */
function pickTopTexts(
  candidates: RankedText[],
  pads: string[],
  maxCount: number,
  minCount: number,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (text: string) => {
    const t = text.trim();
    if (t.length < 3 || seen.has(t)) return;
    seen.add(t);
    out.push(t);
  };
  for (const c of [...candidates].sort((a, b) => b.weight - a.weight)) {
    if (out.length >= maxCount) break;
    push(c.text);
  }
  for (const p of pads) {
    if (out.length >= minCount) break;
    push(p);
  }
  return out.slice(0, maxCount);
}

function countLowercaseSentenceStarts(text: string): number {
  // Mask abbreviation and decimal periods ("p.m.", "Mr.", "e.g.", "3.5") so
  // "at 5 p.m. this Wednesday" is not mistaken for a new lowercase sentence.
  const masked = text
    .replace(/\b([ap])\.(m)\./gi, `$1${MASK}$2${MASK}`)
    .replace(/(\d)\.(\d)/g, `$1${MASK}$2`)
    .replace(
      /\b(e\.g|i\.e|etc|vs|mr|mrs|ms|dr|prof|st|ave|fig|no|vol|ed|pp)\./gi,
      (m) => m.replace(/\./g, MASK),
    );
  const re = /(?:^|[.!?]["')\]]?\s+|\n+)([a-z][a-z']+)/g;
  let count = 0;
  for (const match of masked.matchAll(re)) {
    if (match[1] === "i") continue;
    count++;
  }
  return count;
}

function repeatedOpener(stats: TextStats): { word: string; count: number } | null {
  const counts = new Map<string, number>();
  for (const sentence of stats.sentences) {
    const first = sentence.match(/[A-Za-z']+/)?.[0]?.toLowerCase() ?? "";
    if (!first) continue;
    counts.set(first, (counts.get(first) ?? 0) + 1);
  }
  let best: { word: string; count: number } | null = null;
  for (const [word, count] of counts) {
    if (count >= 3 && (!best || count > best.count)) best = { word, count };
  }
  return best;
}

const VAGUE_RE = /\b(good|bad|things?|stuff|nice|a lot|lots of|very|really|big|small)\b/gi;

function vagueWords(text: string): string[] {
  return distinctMatches(text, VAGUE_RE);
}

function listJoin(items: string[]): string {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

/* ------------------------------------------------------------------ */
/* Email grading                                                       */
/* ------------------------------------------------------------------ */

const PURPOSE_RE =
  /\b(i(?:'m| am) writing|i(?:'m| am) (?:so |very )?(?:sorry|apolog\w*)|i apologi[sz]e|i(?:'m| am) (?:sick|ill)|i (?:was|have been) (?:sick|ill)|i can't|cannot|could not|unable to|i need|i would like|i(?:'m| am) (?:contacting|reaching out)|i want to|i(?:'m| am) (?:happy|glad|pleased|delighted) to|thank you (?:very much )?for)\b/i;

const POLITE_PATTERNS: RegExp[] = [
  /\bplease\b/i,
  /\bthank(?:s| you)\b/i,
  /\b(?:could|would|can|may) (?:i|you|we)\b/i,
  /\bwould it be possible\b/i,
  /\bi(?:'m| am) (?:so |very )?sorry\b|\bapologi[sz]e\b|\bapologies\b/i,
  /\bi (?:really |truly |especially |greatly |sincerely )?appreciat\w*\b|\bgrateful\b/i,
  /\bi(?:'m| am) (?:very |so |truly )?(?:pleased|glad|happy|delighted|honou?red)\b/i,
  /\bi hope\b/i,
  /\bi(?:'m| am) writing (?:to|because|about|regarding|in regard)\b|\bi(?:'m| am) (?:contacting|reaching out)\b/i,
  /\bif you (?:can|could|agree|have time|are able)\b|\bif (?:it is|it's|this is) (?:okay|ok|possible|convenient)\b/i,
  /\bi would (?:like|appreciate|be glad|be happy)\b|\bi'd (?:like|appreciate)\b/i,
  /\blet me know\b|\bfeel free\b/i,
];

const INFORMAL_PATTERNS: RegExp[] = [
  /\bgive me\b/i,
  /\bi want\b/i,
  /\bi need you to\b/i,
  /\basap\b/i,
  /\bhey\b/i,
  /\bgonna\b/i,
  /\bwanna\b/i,
  /\bdo it\b/i,
];

const ORG_MARKER_PATTERNS: RegExp[] = [
  /\bbut\b/i,
  /\bhowever\b/i,
  /\binstead\b/i,
  /\brather than\b/i,
  /\bto date\b/i,
  /\bfirst\b/i,
  /\bsecond\b/i,
  /\bfinally\b/i,
  /\boverall\b/i,
  /\balso\b/i,
  /\bthen\b/i,
  /\bin addition\b/i,
  /\bfurthermore\b/i,
  /\bmoreover\b/i,
  /\btherefore\b/i,
  /\bas a result\b/i,
  /\bfor example\b/i,
  /\bfor instance\b/i,
  /\bafter that\b/i,
  /\bonce\b/i,
  /\bwhile\b/i,
  /\balthough\b/i,
  /\bthough\b/i,
  /\bwhereas\b/i,
  /\byet\b/i,
  /\beven though\b/i,
  /\bon the other hand\b/i,
];

const ORG_MARKER_SENTENCE_RE =
  /\b(?:but|however|instead|rather than|to date|first|second|finally|overall|also|then|in addition|furthermore|moreover|therefore|as a result|for example|for instance|after that|once|while|although|though|whereas|yet|even though|on the other hand)\b/i;

const EMAIL_FIX_PADS = [
  "Proofread the final email once for missing words and punctuation.",
  "Keep every sentence focused on the recipient's needs and the next step.",
  "Read the email aloud to check that the tone sounds natural and respectful.",
];

function gradeEmailResponse(
  request: ValidatedGradeRequest,
  prompt: EmailPrompt,
  fullText: string,
): Feedback {
  const totalWords = countWords(fullText);
  const stats = analyzeText(fullText, true);
  const body = stats.body;
  const { corrections, weightedIssues } = findCorrections(fullText, 8);
  const upgrades = findVocabularyUpgrades(fullText, 6);
  const checks = checkInstructions(prompt, totalWords, fullText);
  const fullCount = checks.filter((c) => c.status === "full").length;
  const partialCount = checks.filter((c) => c.status === "partial").length;
  const missingCount = checks.filter((c) => c.status === "missing").length;

  /* ---- Task completion ---- */
  const detailMarkers = distinctMatches(fullText, DETAIL_MARKER_RE);
  const detailBonus = Math.min(0.24, 0.06 * detailMarkers.length);
  const statusBase: Record<InstructionStatus, number> = { full: 2.8, partial: 1.5, missing: 0.2 };
  const avgBase =
    checks.reduce((sum, c) => sum + statusBase[c.status], 0) / Math.max(1, checks.length);
  const lengthTier =
    totalWords >= 100 ? 1.5 : totalWords >= 85 ? 0.9 : totalWords >= 60 ? 0.4 : totalWords >= 45 ? 0.2 : 0;
  const taskRaw = avgBase + lengthTier + detailBonus;
  const taskScore = toScore(taskRaw);

  /* ---- Social conventions ---- */
  const greetingMatch = fullText.match(GREETING_EVIDENCE_RE);
  const hasGreeting = Boolean(greetingMatch);
  const trimmedText = fullText.trimEnd();
  const closingFullMatch = trimmedText.match(SIGNOFF_FULL_RE);
  const closingPartialMatch = closingFullMatch ? null : trimmedText.match(SIGNOFF_PARTIAL_RE);
  const hasClosingFull = Boolean(closingFullMatch);
  const hasClosingPartial = Boolean(closingPartialMatch);
  const politeMatches = POLITE_PATTERNS.map((re) => fullText.match(re)?.[0]).filter(
    (m): m is string => Boolean(m),
  );
  const lowerICount = countMatches(fullText, /(?<![A-Za-z'’])i(?![A-Za-z'’])/g);
  const lowerStarts = countLowercaseSentenceStarts(fullText);
  const informalHits = INFORMAL_PATTERNS.filter((re) => re.test(fullText)).length;
  const politeBonus = Math.min(1.25, politeMatches.length * 0.25);
  const lowerIPenalty = Math.min(0.6, lowerICount * 0.3);
  const lowerStartPenalty = Math.min(0.45, lowerStarts * 0.15);
  const informalPenalty = Math.min(0.5, informalHits * 0.25);
  const socialRaw =
    1.5 +
    (hasGreeting ? 0.8 : 0) +
    (hasClosingFull ? 0.8 : hasClosingPartial ? 0.35 : 0) +
    politeBonus -
    lowerIPenalty -
    lowerStartPenalty -
    informalPenalty;
  const socialScore = toScore(socialRaw);

  /* ---- Organization ---- */
  const first25 = body.split(/\s+/).slice(0, 25).join(" ");
  const hasPurposeEarly = PURPOSE_RE.test(first25);
  const markerHits = ORG_MARKER_PATTERNS.filter((re) => re.test(body)).length;
  const markerBonus = Math.min(0.6, markerHits * 0.25);
  const avgLen = stats.avgSentenceLength;
  const choppy = stats.sentenceLengths.filter((n) => n <= 7).length;
  const longVariety = stats.sentenceLengths.filter((n) => n >= 18).length;
  const bodyLines = body.split(/\n+/).map((l) => l.trim()).filter(Boolean).length;
  const multiLine = bodyLines >= 2;
  let orgRaw =
    1.8 +
    (hasPurposeEarly ? 0.8 : 0) +
    markerBonus +
    (stats.bodyWords >= 80 ? 0.25 : 0) +
    (multiLine ? 0.3 : 0);
  if (avgLen >= 15) orgRaw += 0.4;
  else if (avgLen >= 11) orgRaw += 0.2;
  else if (avgLen < 8) orgRaw -= 0.25;
  orgRaw -= Math.min(0.4, choppy * 0.08);
  orgRaw += Math.min(0.3, longVariety * 0.15);
  const orgScore = toScore(orgRaw);

  /* ---- Language use ---- */
  const langRaw = scoreLanguageRaw(stats, weightedIssues);
  const langScore = toScore(langRaw);

  /* ---- Evidence (exact substrings only) ---- */
  const allKeywords = checks.flatMap((c) => c.keywords);
  const taskEvidence =
    stats.sentences.length > 0
      ? bestKeywordQuote(fullText, stats.sentences, allKeywords)
      : "none";
  let socialEvidence = "none";
  if (greetingMatch) socialEvidence = clipQuote(greetingMatch[0]);
  else if (closingFullMatch) socialEvidence = clipQuote(closingFullMatch[0]);
  else if (closingPartialMatch) socialEvidence = clipQuote(closingPartialMatch[0]);
  else socialEvidence = pickSentenceQuote(fullText, stats.sentences);
  const orgEvidence = pickSentenceQuote(fullText, stats.sentences, ORG_MARKER_SENTENCE_RE);
  const languageEvidence = corrections[0]
    ? clipQuote(corrections[0].original)
    : pickSentenceQuote(fullText, stats.sentences, undefined, 5);
  const longest = longestSentence(stats.sentences);
  if (!corrections[0] && longest && fullText.includes(longest) && socialEvidence === "none") {
    socialEvidence = clipQuote(longest);
  }

  /* ---- Criterion comments ---- */
  let taskComment: string;
  if (fullCount === 3) {
    taskComment = `All three instructions are fully covered with specific detail (${detailMarkers.length} concrete date${detailMarkers.length === 1 ? "" : "s"}, time${detailMarkers.length === 1 ? "" : "s"}, or number${detailMarkers.length === 1 ? "" : "s"}).`;
  } else {
    const parts: string[] = [];
    if (fullCount > 0) parts.push(`${fullCount} fully covered`);
    if (partialCount > 0) parts.push(`${partialCount} partly covered`);
    if (missingCount > 0) parts.push(`${missingCount} missing`);
    taskComment = `${parts.join(", ")}. ${
      missingCount > 0
        ? "A missing instruction caps the holistic score at 3."
        : "Make the partly covered items explicit and specific."
    }`;
  }

  const socialPositives: string[] = [];
  if (hasGreeting) socialPositives.push("a greeting");
  if (hasClosingFull) socialPositives.push("a complete sign-off");
  else if (hasClosingPartial) socialPositives.push("a closing courtesy");
  if (politeMatches.length > 0) socialPositives.push(`${politeMatches.length} courteous phrase${politeMatches.length === 1 ? "" : "s"}`);
  const socialIssues: string[] = [];
  if (!hasGreeting) socialIssues.push("add a greeting");
  if (!hasClosingFull && !hasClosingPartial) socialIssues.push("add a sign-off with your name");
  else if (hasClosingPartial && !hasClosingFull) socialIssues.push("add your name after the closing");
  if (lowerICount > 0) socialIssues.push(`capitalize the pronoun "I" (${lowerICount} lowercase)`);
  if (lowerStarts > 0) socialIssues.push(`capitalize ${lowerStarts} sentence opening${lowerStarts === 1 ? "" : "s"}`);
  if (informalHits > 0) socialIssues.push("replace blunt or informal phrasing with a polite request");
  if (politeMatches.length === 0) socialIssues.push("add courteous phrasing such as \"Could I please...\" or \"I would appreciate...\"");

  let socialComment: string;
  if (socialIssues.length === 0) {
    socialComment = `Polished, appropriate frame: ${listJoin(socialPositives)}; the tone fits the recipient.`;
  } else if (socialRaw >= 3.5) {
    socialComment = `Appropriate overall (${listJoin(socialPositives) || "clear message"}), but ${socialIssues.join("; ")}.`;
  } else {
    socialComment = `Email conventions need work: ${socialIssues.join("; ")}.`;
  }

  const orgGood: string[] = [];
  if (hasPurposeEarly) orgGood.push("purpose stated early");
  if (markerHits > 0) orgGood.push(`${markerHits} linking word${markerHits === 1 ? "" : "s"}`);
  if (multiLine) orgGood.push("clear paragraphing");
  if (longVariety > 0) orgGood.push("varied sentence length");
  const orgIssues: string[] = [];
  if (!hasPurposeEarly) orgIssues.push("state the purpose in the first sentence");
  if (markerHits === 0) orgIssues.push("connect ideas with transitions (e.g., \"however,\" \"instead,\" \"also\")");
  if (choppy > 0) orgIssues.push(`${choppy} very short sentence${choppy === 1 ? "" : "s"} (7 words or fewer) makes it choppy`);
  if (!multiLine && stats.bodyWords >= 70) orgIssues.push("break the body into paragraphs");

  let orgComment: string;
  if (orgScore >= 4) {
    orgComment = `Logically organized (${listJoin(orgGood) || "clear flow"}); average sentence length ${avgLen.toFixed(1)} words.`;
  } else if (orgRaw >= 2.5) {
    orgComment = `Understandable, but ${orgIssues.join("; ") || "the flow could be tighter"}.`;
  } else {
    orgComment = `Organization needs work: ${orgIssues.join("; ") || "add a clear purpose and transitions"}.`;
  }

  let languageComment: string;
  if (corrections.length === 0) {
    languageComment =
      langScore >= 4
        ? `Clean grammar and mechanics, with varied sentences and precise vocabulary (average sentence ${avgLen.toFixed(1)} words).`
        : `No rule-based grammar errors detected, but sentence structure and word choice are basic (average sentence ${avgLen.toFixed(1)} words); add variety and more precise words.`;
  } else {
    const rules = [...new Set(corrections.map((c) => c.rule))]
      .slice(0, 2)
      .map((r) => lowerFirst(stripTrailingPunctuation(r)))
      .join("; ");
    languageComment = `${corrections.length} language issue${corrections.length === 1 ? "" : "s"} detected (${rules}). ${
      langScore >= 4
        ? "Meaning stays clear; fix the listed corrections."
        : langScore >= 3
          ? "These errors are noticeable but rarely obscure meaning."
          : "Frequent errors make the writing harder to follow."
    }`;
  }

  const criteria: CriterionResult[] = [
    { name: EMAIL_CRITERIA[0], score: taskScore, comment: taskComment, evidence: taskEvidence },
    { name: EMAIL_CRITERIA[1], score: socialScore, comment: socialComment, evidence: socialEvidence },
    { name: EMAIL_CRITERIA[2], score: orgScore, comment: orgComment, evidence: orgEvidence },
    { name: EMAIL_CRITERIA[3], score: langScore, comment: languageComment, evidence: languageEvidence },
  ];
  const score = holisticFromCriteria(criteria);

  /* ---- Strengths (2–3) ---- */
  const strengths: RankedText[] = [];
  if (fullCount === 3) strengths.push({ weight: 100, text: "Covers all three instructions with relevant detail." });
  else if (fullCount > 0) strengths.push({ weight: 60, text: `${fullCount} of the 3 instructions are fully addressed.` });
  if (hasGreeting && hasClosingFull) {
    strengths.push({
      weight: 82,
      text: `Opens with a greeting and closes with a sign-off ("${clipQuote(closingFullMatch![0])}").`,
    });
  }
  if (politeMatches.length >= 2) {
    strengths.push({
      weight: 74,
      text: `Keeps a polite tone with ${politeMatches.length} courteous phrases (e.g., "${politeMatches[0]}").`,
    });
  }
  if (orgRaw >= 3.5) {
    strengths.push({ weight: 76, text: "Organizes the message logically: purpose early, connecting words, and varied sentence length." });
  }
  if (langRaw >= 4) {
    strengths.push({ weight: 79, text: "Uses varied sentence structures and precise, academic vocabulary." });
  }
  if (corrections.length === 0) {
    strengths.push({ weight: 73, text: "Grammar and mechanics are clean — no rule-based errors detected." });
  }
  if (totalWords >= 80) {
    strengths.push({ weight: 52, text: `Develops the message with specific details (${detailMarkers.length} dates, times, or numbers).` });
  }
  if (fullCount === 0 && partialCount > 0) {
    strengths.push({ weight: 40, text: "Attempts the main parts of the message and gives the reader something to respond to." });
  }
  const strengthPads = [
    "The email is on topic and addresses the recipient directly.",
    "The response is long enough to be understood.",
    "The tone is generally appropriate for the situation.",
  ];

  /* ---- Priority fixes (exactly 3) ---- */
  const fixes: RankedText[] = [];
  checks.forEach((check, i) => {
    if (check.status === "missing") {
      fixes.push({
        weight: 100,
        text: `Add a clear sentence covering instruction ${i + 1} ("${check.instruction}"); it is missing from the email.`,
      });
    } else if (check.status === "partial") {
      fixes.push({
        weight: 62,
        text: `Make instruction ${i + 1} ("${check.instruction}") fully explicit with a specific detail.`,
      });
    }
  });
  if (totalWords < 60) {
    fixes.push({
      weight: 88,
      text: `Develop the email to about 100–150 words; at ${totalWords} words, key details are missing.`,
    });
  } else if (totalWords < 85) {
    fixes.push({
      weight: 58,
      text: `Add one or two specific details to reach about 100–150 words (currently ${totalWords}).`,
    });
  }
  corrections.slice(0, 2).forEach((correction, i) => {
    fixes.push({
      weight: i === 0 ? 82 : 55,
      text: `Fix this language issue: change "${correction.original}" to "${correction.corrected}" (${lowerFirst(stripTrailingPunctuation(correction.rule))}).`,
    });
  });
  if (socialRaw < 3.0) {
    fixes.push({
      weight: 70,
      text: !hasGreeting
        ? `Open with a polite greeting that names the recipient (e.g., "Dear ${prompt.recipient},").`
        : !hasClosingFull
          ? 'Close with a sign-off and your name (e.g., "Sincerely," followed by your name).'
          : lowerICount > 0 || lowerStarts > 0
            ? 'Capitalize the pronoun "I" and the first word of every sentence.'
            : 'Use polite request forms (e.g., "Would it be possible to ...?", "Could I please ...?").',
    });
  }
  if (orgRaw < 3.0) {
    fixes.push({
      weight: 66,
      text: 'State your purpose in the first sentence and link ideas with transitions (e.g., "however," "instead," "to date").',
    });
  }
  if (choppy >= 2 && totalWords >= 50) {
    fixes.push({
      weight: 52,
      text: `Combine some very short sentences (${choppy} have 7 words or fewer) so the email reads more smoothly.`,
    });
  }
  if (langRaw < 3.5 && corrections.length === 0) {
    fixes.push({
      weight: 60,
      text: "Vary sentence structure and use more precise vocabulary; mix short sentences with longer ones that add detail.",
    });
  }
  const criterionFixes: Record<string, string> = {
    "Task completion":
      fullCount === 3
        ? "Reread the three instructions before submitting and tick off where each one is answered."
        : "Reread the three instructions and check that each one is answered explicitly in its own sentence.",
    "Social conventions":
      socialScore >= 4
        ? "Fine-tune the email frame: keep polite request forms, a formal greeting, and a complete sign-off."
        : "Match the tone to the recipient: use polite request forms and a formal greeting and closing.",
    Organization:
      orgScore >= 4
        ? "Tighten the flow further: trim any sentence that repeats a point already made."
        : "Open with your purpose, connect ideas with transitions, and vary sentence length.",
    "Language use": "Proofread for grammar and punctuation, then replace basic words with more precise ones.",
  };
  const weakest = [...criteria].sort((a, b) => a.score - b.score)[0];
  if (weakest) {
    fixes.push({
      weight: 57,
      text: criterionFixes[weakest.name] ?? "Work on the lowest-scoring criterion before your next attempt.",
    });
  }
  const opener = repeatedOpener(stats);
  if (opener) {
    fixes.push({
      weight: 50,
      text: `Vary sentence openings; ${opener.count} sentences begin with "${opener.word === "i" ? "I" : opener.word}".`,
    });
  }
  if (upgrades[0]) {
    fixes.push({
      weight: 40,
      text: `Replace basic wording such as "${upgrades[0].original}" with a more precise choice like "${upgrades[0].upgrade}".`,
    });
  }

  /* ---- Improvement feedback (2–4 steps tied to the next score) ---- */
  const improvementItems: RankedText[] = [];
  checks.forEach((check, i) => {
    if (check.status === "missing") {
      improvementItems.push({
        weight: 100,
        text: `add a sentence that covers instruction ${i + 1} ("${check.instruction}"), which is currently missing.`,
      });
    } else if (check.status === "partial") {
      improvementItems.push({
        weight: 82,
        text: `make instruction ${i + 1} ("${check.instruction}") fully explicit by adding one specific detail.`,
      });
    }
  });
  if (totalWords < 85) {
    improvementItems.push({
      weight: 86,
      text: `expand the email to about 110–140 words so each instruction has supporting detail (it is currently ${totalWords} words).`,
    });
  }
  corrections.slice(0, 2).forEach((correction, i) => {
    improvementItems.push({
      weight: i === 0 ? 78 : 54,
      text: `fix "${correction.original}" to "${correction.corrected}" (${lowerFirst(stripTrailingPunctuation(correction.rule))}).`,
    });
  });
  if (!hasGreeting || !hasClosingFull) {
    improvementItems.push({
      weight: 70,
      text: !hasGreeting
        ? `open with a greeting that addresses ${prompt.recipient} directly (e.g., "Dear ${prompt.recipient},").`
        : 'close with a formal sign-off and your name (e.g., "Sincerely," followed by your name).',
    });
  }
  if (lowerICount > 0 || lowerStarts > 0) {
    improvementItems.push({
      weight: 68,
      text: `capitalize the pronoun "I" and the first word of every sentence (${lowerICount + lowerStarts} slip${lowerICount + lowerStarts === 1 ? "" : "s"} found).`,
    });
  }
  if (informalHits > 0) {
    improvementItems.push({
      weight: 64,
      text: 'replace blunt or informal wording with a polite request form such as "Would it be possible to ...?".',
    });
  }
  if (politeMatches.length === 0) {
    improvementItems.push({
      weight: 66,
      text: 'add at least one courteous request phrase (e.g., "Could I please ...?" or "I would appreciate ...").',
    });
  }
  if (!hasPurposeEarly) {
    improvementItems.push({
      weight: 74,
      text: "state the purpose of the email in the very first sentence so the reader knows immediately why you are writing.",
    });
  }
  if (markerHits === 0) {
    improvementItems.push({
      weight: 62,
      text: 'link your ideas with transitions such as "however," "instead," or "to date" instead of listing short sentences.',
    });
  }
  if (choppy >= 2) {
    improvementItems.push({
      weight: 56,
      text: `combine ${choppy} very short sentences (7 words or fewer) with connectors so the email reads more smoothly.`,
    });
  }
  const emailVague = vagueWords(body);
  if (emailVague.length > 0) {
    improvementItems.push({
      weight: 60,
      text: `replace vague wording such as "${emailVague[0]}" with a specific detail (a date, a part of the work, or a reason).`,
    });
  }
  if (opener) {
    improvementItems.push({
      weight: 50,
      text: `vary sentence openings; ${opener.count} sentences begin with "${opener.word === "i" ? "I" : opener.word}".`,
    });
  }
  if (upgrades[0]) {
    improvementItems.push({
      weight: 46,
      text: `replace basic wording such as "${upgrades[0].original}" with a more precise choice like "${upgrades[0].upgrade}".`,
    });
  }
  improvementItems.push({
    weight: 20,
    text: "add one more concrete detail (an exact date, time, or number) that makes your request easier to grant.",
  });
  const emailImprovementPads = [
    "reread the three instructions against your email and add a specific detail wherever a reader would have to guess.",
    "vary two sentence openings so the email does not rely on the same subject-first pattern.",
    "proofread once for missing articles, prepositions, and end punctuation before submitting.",
  ];
  const improvementFeedback = pickTopTexts(improvementItems, emailImprovementPads, 4, 2);

  /* ---- Next focus ---- */
  let nextFocus: string;
  if (missingCount > 0 || partialCount > 0) {
    nextFocus = "Before submitting, check off each of the three instructions and write one explicit sentence for any instruction that is only implied.";
  } else if (corrections[0]) {
    nextFocus = `Proofread for this pattern before your next email: ${lowerFirst(stripTrailingPunctuation(corrections[0].rule))}.`;
  } else if (socialRaw < 4) {
    nextFocus = "Practice a polished email frame: greeting, purpose sentence, polite request forms, and a formal sign-off.";
  } else if (orgRaw < 3.5) {
    nextFocus = "Practice organizing emails with the purpose first, supporting details next, and a closing line linked with transitions.";
  } else if (langRaw < 4) {
    nextFocus = "Practice sentence variety: combine short sentences with connectors and replace basic words with precise vocabulary.";
  } else {
    nextFocus = "Keep your clear structure and polite tone; next time, add one more concrete detail and vary how sentences begin.";
  }

  const feedback: Feedback = {
    task_type: "email",
    score,
    score_label: SCORE_LABELS[score] ?? "No credit",
    criteria,
    instruction_check: checks.map((c) => ({
      instruction: c.instruction,
      status: c.status,
      comment: c.comment,
    })),
    strengths: pickTopTexts(strengths, strengthPads, 3, 2),
    priority_fixes: pickTopTexts(fixes, EMAIL_FIX_PADS, 3, 3),
    improvement_feedback: improvementFeedback,
    score_limiter: weakest?.name,
    corrections,
    vocabulary_upgrades: upgrades,
    model_response: getModelResponse(prompt),
    word_count: totalWords,
    next_focus: nextFocus,
    disclaimer: DISCLAIMER,
    grader: "builtin",
  };

  return enforceCaps(feedback, prompt, request.response);
}

/* ------------------------------------------------------------------ */
/* Discussion grading                                                  */
/* ------------------------------------------------------------------ */

const STRONG_STANCE_RE =
  /\b(?:i (?:strongly )?(?:agree|side|sided|stand) with|i support|i (?:strongly )?believe|in my view|my position|i favor|i favour|i would prioritize|i prioritize|the better (?:option|choice|approach))\b/i;
const MODERATE_STANCE_RE = /\bi (?:think|feel|would say)\b|\bin my opinion\b|\bfrom my perspective\b|\bi believe\b/i;
const WEAK_STANCE_RE = /\b(?:should|must|ought to|needs? to|has to|better|important|necessary)\b/i;
const STANCE_EVIDENCE_RE =
  /\b(?:i (?:strongly )?(?:agree|side|sided|stand) with|i support|i (?:strongly )?believe|in my view|my position|i favor|i favour|i would prioritize|i prioritize|i think|i feel|in my opinion)\b/i;
const REASON_MARKER_RE =
  /\b(?:because|since|so that|therefore|as a result|for this reason|thus|hence|suggesting(?: that)?|which means|so)\b/i;
const CAUSAL_MARKER_RE =
  /\b(?:because|since|so that|therefore|as a result|thus|hence|consequently|suggesting(?: that)?|which means|so)\b/i;
const EXAMPLE_PHRASE_RE =
  /\b(?:for example|for instance|such as|on my campus|in my city|in my (?:neighborhood|school|country|town|experience|hometown)|in my (?:[a-z-]+ )?(?:course|class|seminar|lab)|at my (?:school|university|workplace|company|office|firm)|when my city|last (?:summer|winter|spring|fall|autumn|year|semester)|my (?:sister|brother|cousin|friend|roommate|aunt|uncle|neighbou?r|colleague|classmate|mother|father|parents|family|aunt))\b/i;
const EXAMPLE_PLACE_RE =
  /\b[A-Z][a-z]+ (?:Street|Road|Avenue|Boulevard|Park|Station|City|University|College|School|Harbor|River|Lane|Drive)\b/g;
const ENGAGEMENT_CUES: RegExp[] = [
  /\b(?:agree|agrees|agreed|side|sides|sided)\s+with\b/i,
  /\b(?:is|was|are|were)\s+(?:right|correct|wrong|mistaken)\b/i,
  /\b(?:says?|said|states?|stated|points? out|pointed out|argues?|argued|believes?|believed|suggests?|suggested|suggesting|thinks?|thought|mentions?|mentioned|notes?|noted|explains?|explained|claims?|claimed|writes?|wrote)\b/i,
  /\b(?:concern|worr(?:y|ies|ied)|fear|objection|argument|position|view|opinion|reasoning|perspective)\b/i,
  /\b(?:understand|understands|understood|appreciate|acknowledge|recognize|admit|grant)\b/i,
  /\b(?:classmate|student|peer|response|comment)\b/i,
  /\b(?:disagree|disagrees|disagreed|oppose|opposes|challenge|challenges|question|questions)\b/i,
];
const PEER_CONCESSION_RE = /\b(?:but|however|yet|although|though|whereas|nevertheless)\b/i;
const PEER_RIGHT_RE =
  /\b(?:is|are|was|were)\s+(?:right|correct|true|fair|reasonable|valid)\b|\b(?:makes?|made)\s+(?:a\s+)?(?:valid|fair|good|strong|reasonable)\s+point\b|\bhas\s+(?:a\s+)?(?:valid|fair|good|strong|reasonable)\s+point\b/i;
const PEER_UNDERSTAND_RE = /\b(?:understand|understands|understood|acknowledge|acknowledges|acknowledged)\b/i;
const PEER_REBUTTAL_RE =
  /\b(?:but|however|yet)\b[^.!?]{0,80}\b(?:did not|does not|doesn't|don't|overlook\w*|fails? to|ignores?|misses?|not enough)\b/i;
const GENERIC_PEER_RE =
  /\b(?:some (?:people|students|classmates)|others (?:say|think|believe|argue)|one (?:student|classmate)|a classmate|another student)\b/i;

const DISCUSSION_FIX_PADS = [
  "Plan two reasons and one example for each before you start writing (about 2 minutes).",
  "Reread your post to check that every sentence connects to your position.",
  "Leave 1–2 minutes to proofread for grammar, punctuation, and capital letters.",
];

function peerNameRegex(name: string): RegExp {
  const first = name.split(/\s+/)[0] ?? name;
  return new RegExp(`\\b${escapeRegExp(name)}\\b|\\b${escapeRegExp(first)}\\b`, "i");
}

function gradeDiscussionResponse(
  request: ValidatedGradeRequest,
  prompt: DiscussionPrompt,
  fullText: string,
): Feedback {
  const n = countWords(fullText);
  const stats = analyzeText(fullText, false);
  const { corrections, weightedIssues } = findCorrections(fullText, 8);
  const upgrades = findVocabularyUpgrades(fullText, 6);

  /* ---- Peer engagement features ---- */
  const peerNames = prompt.student_posts.map((p) => p.name.trim()).filter(Boolean);
  const mentioned = peerNames.filter((name) => peerNameRegex(name).test(fullText));
  const missingNames = peerNames.filter((name) => !mentioned.includes(name));
  const genericPeerRef = GENERIC_PEER_RE.test(fullText);
  const cueHits = ENGAGEMENT_CUES.filter((re) => re.test(fullText)).length;
  const concession =
    mentioned.length > 0 &&
    ((PEER_CONCESSION_RE.test(fullText) &&
      (PEER_RIGHT_RE.test(fullText) ||
        PEER_UNDERSTAND_RE.test(fullText) ||
        PEER_REBUTTAL_RE.test(fullText))) ||
      PEER_UNDERSTAND_RE.test(fullText));
  const engagementBase = mentioned.length >= 2 ? 3.2 : mentioned.length === 1 ? 2.2 : 0.6;
  const cueBonus =
    mentioned.length > 0 ? Math.min(1.0, cueHits * 0.25) : genericPeerRef ? 0.3 : 0;
  const engagementRaw = engagementBase + cueBonus + (concession ? 0.4 : 0);
  const engagementScore = toScore(engagementRaw);

  /* ---- Position & support features ---- */
  let stanceBonus = 0;
  const firstSentenceText = stats.sentences[0] ?? "";
  if (STRONG_STANCE_RE.test(fullText)) stanceBonus = 2.0;
  else if (MODERATE_STANCE_RE.test(fullText)) stanceBonus = 1.3;
  else if (WEAK_STANCE_RE.test(firstSentenceText)) stanceBonus = 1.6;
  else if (WEAK_STANCE_RE.test(fullText)) stanceBonus = 0.4;

  const examplePhraseCount = countMatches(fullText, EXAMPLE_PHRASE_RE);
  const examplePlaces = new Set(
    (fullText.match(EXAMPLE_PLACE_RE) ?? []).map((m) => m.toLowerCase()),
  );
  const positionExamples = Math.min(
    0.5,
    examplePhraseCount * 0.4 + Math.min(0.4, examplePlaces.size * 0.2),
  );
  const positionReasons = Math.min(0.75, countMatches(fullText, REASON_MARKER_RE) * 0.25);
  const positionLength =
    n >= 110 ? 0.5 : n >= 90 ? 0.3 : n >= 70 ? 0.2 : n >= 50 ? 0.1 : n < 35 ? -0.2 : 0;
  const positionRaw =
    0.8 + stanceBonus + positionReasons + positionExamples + positionLength + (concession ? 0.3 : 0);
  const positionScore = toScore(positionRaw);

  /* ---- Elaboration features ---- */
  const elaborationExamples = Math.min(
    1.0,
    examplePhraseCount * 0.45 + Math.min(0.5, examplePlaces.size * 0.25),
  );
  const causalBonus = Math.min(0.8, countMatches(fullText, CAUSAL_MARKER_RE) * 0.2);
  const elabLength =
    n >= 120 ? 2.0 : n >= 100 ? 1.5 : n >= 80 ? 0.9 : n >= 60 ? 0.45 : n >= 50 ? 0.3 : n < 40 ? -0.3 : 0;
  const vague = vagueWords(fullText);
  const avgLen = stats.avgSentenceLength;
  let elaborationRaw = 1.2 + elabLength + elaborationExamples + causalBonus;
  if (avgLen >= 16) elaborationRaw += 0.4;
  else if (avgLen >= 12) elaborationRaw += 0.2;
  else if (avgLen < 9) elaborationRaw -= 0.1;
  elaborationRaw -= Math.min(0.4, vague.length * 0.2);
  const elaborationScore = toScore(elaborationRaw);

  /* ---- Language use ---- */
  const langRaw = scoreLanguageRaw(stats, weightedIssues);
  const langScore = toScore(langRaw);

  /* ---- Evidence (exact substrings only) ---- */
  const positionEvidence = pickSentenceQuote(fullText, stats.sentences, STANCE_EVIDENCE_RE);
  const peerSentence = stats.sentences.find((s) => mentioned.some((name) => peerNameRegex(name).test(s)));
  const engagementEvidence =
    peerSentence && fullText.includes(peerSentence) ? clipQuote(peerSentence) : "none";
  const elaborationSentence =
    stats.sentences.find(
      (s) => EXAMPLE_PHRASE_RE.test(s) || (s.match(EXAMPLE_PLACE_RE) ?? []).length > 0,
    ) ?? longestSentence(stats.sentences);
  const elaborationEvidence =
    elaborationSentence && fullText.includes(elaborationSentence)
      ? clipQuote(elaborationSentence)
      : "none";
  const languageEvidence = corrections[0]
    ? clipQuote(corrections[0].original)
    : elaborationEvidence !== "none"
      ? elaborationEvidence
      : positionEvidence;

  /* ---- Criterion comments ---- */
  let positionComment: string;
  if (positionScore >= 5) {
    positionComment = "Clear, well-supported position: reasons, concrete examples, and a response to the other side.";
  } else if (positionScore === 4) {
    positionComment = "Clear position with solid support, though one reason or example could be developed further.";
  } else if (positionScore === 3) {
    positionComment = "A position is visible, but support is general; add specific reasons and examples.";
  } else {
    positionComment = "The position is unclear or unsupported; state your view in the first sentence and explain why.";
  }

  let engagementComment: string;
  if (mentioned.length >= 2) {
    engagementComment = `Engages with both ${peerNames[0]} and ${peerNames[1]}${concession ? ", conceding a fair point before responding" : ""}.`;
  } else if (mentioned.length === 1) {
    engagementComment = `Engages with ${mentioned[0]} but does not respond to ${missingNames[0] ?? "the other classmate"}.`;
  } else {
    engagementComment = `Does not engage with either classmate's post${genericPeerRef ? " by name" : ""}; this caps the holistic score at 3.`;
  }

  let elaborationComment: string;
  if (elaborationScore >= 5) {
    elaborationComment = "Well elaborated: concrete examples, causal explanation, and developed sentences.";
  } else if (elaborationScore === 4) {
    elaborationComment = "Adequate elaboration with at least one specific example and a causal explanation.";
  } else if (elaborationScore === 3) {
    elaborationComment = "Some explanation, but examples and causal links are thin; add specifics.";
  } else {
    elaborationComment = "Little elaboration: reasons are asserted rather than explained with examples.";
  }

  let languageComment: string;
  if (corrections.length === 0) {
    languageComment =
      langScore >= 4
        ? `Clean grammar and mechanics, with varied sentences and precise vocabulary (average sentence ${avgLen.toFixed(1)} words).`
        : `No rule-based grammar errors detected, but sentence structure and word choice are basic (average sentence ${avgLen.toFixed(1)} words); add variety and more precise words.`;
  } else {
    const rules = [...new Set(corrections.map((c) => c.rule))]
      .slice(0, 2)
      .map((r) => lowerFirst(stripTrailingPunctuation(r)))
      .join("; ");
    languageComment = `${corrections.length} language issue${corrections.length === 1 ? "" : "s"} detected (${rules}). ${
      langScore >= 4
        ? "Meaning stays clear; fix the listed corrections."
        : langScore >= 3
          ? "These errors are noticeable but rarely obscure meaning."
          : "Frequent errors make the writing harder to follow."
    }`;
  }

  const criteria: CriterionResult[] = [
    { name: DISCUSSION_CRITERIA[0], score: positionScore, comment: positionComment, evidence: positionEvidence },
    { name: DISCUSSION_CRITERIA[1], score: engagementScore, comment: engagementComment, evidence: engagementEvidence },
    { name: DISCUSSION_CRITERIA[2], score: elaborationScore, comment: elaborationComment, evidence: elaborationEvidence },
    { name: DISCUSSION_CRITERIA[3], score: langScore, comment: languageComment, evidence: languageEvidence },
  ];
  const score = holisticFromCriteria(criteria);

  /* ---- Strengths (2–3) ---- */
  const strengths: RankedText[] = [];
  if (stanceBonus >= 2.0) {
    strengths.push({
      weight: 92,
      text: `States a clear position up front (${positionEvidence !== "none" ? `"${positionEvidence}"` : "clear stance"}).`,
    });
  }
  if (mentioned.length >= 2) {
    strengths.push({ weight: 86, text: `Engages with both classmates (${peerNames.join(" and ")}).` });
  }
  if (elaborationExamples > 0) {
    strengths.push({ weight: 76, text: "Supports the argument with concrete examples from a specific place or experience." });
  }
  if (langRaw >= 4) {
    strengths.push({ weight: 79, text: "Uses varied, academic vocabulary and complex sentence structures." });
  }
  if (corrections.length === 0) {
    strengths.push({ weight: 73, text: "Grammar and mechanics are clean — no rule-based errors detected." });
  }
  if (concession) {
    strengths.push({ weight: 72, text: "Acknowledges a classmate's point before answering it (concession plus response)." });
  }
  if (mentioned.length === 1) {
    strengths.push({ weight: 56, text: `Engages directly with ${mentioned[0]}'s post.` });
  }
  if (n >= 100) {
    strengths.push({ weight: 52, text: "Meets the 100-word minimum with a developed response." });
  }
  const strengthPads = [
    "The response is on topic and states an opinion.",
    "The post is long enough to be understood.",
    "The tone is appropriate for an academic discussion.",
  ];

  /* ---- Priority fixes (exactly 3) ---- */
  const fixes: RankedText[] = [];
  if (mentioned.length === 0) {
    fixes.push({
      weight: 95,
      text: `Engage with a classmate by name: agree or disagree with a specific point from ${peerNames[0] ?? "a classmate"} or ${peerNames[1] ?? "another classmate"}, and explain why.`,
    });
  } else if (mentioned.length === 1) {
    fixes.push({
      weight: 50,
      text: `Also respond to ${missingNames[0] ?? "the other classmate"}'s point so both classmates are part of your discussion.`,
    });
  }
  if (n < 100) {
    fixes.push({
      weight: 92,
      text: `Write at least 100 words (currently ${n}); add a concrete example and a second reason.`,
    });
  }
  if (stanceBonus === 0) {
    fixes.push({
      weight: 85,
      text: `State your position clearly in the first sentence (e.g., "I agree with ${peerNames[0] ?? "a classmate"} that ...").`,
    });
  }
  if (corrections[0]) {
    fixes.push({
      weight: 82,
      text: `Fix this language issue: change "${corrections[0].original}" to "${corrections[0].corrected}" (${lowerFirst(stripTrailingPunctuation(corrections[0].rule))}).`,
    });
  }
  if (corrections[1]) {
    fixes.push({
      weight: 55,
      text: `Fix this language issue: change "${corrections[1].original}" to "${corrections[1].corrected}" (${lowerFirst(stripTrailingPunctuation(corrections[1].rule))}).`,
    });
  }
  if (elaborationRaw < 3.0) {
    fixes.push({
      weight: 66,
      text: 'Add a concrete example (a place, experience, or number) and explain the link with "because" or "as a result".',
    });
  }
  if (positionRaw < 3.0) {
    fixes.push({
      weight: 60,
      text: "Support your opinion with two clear reasons and a specific example instead of general statements.",
    });
  }
  if (engagementRaw < 3.5 && mentioned.length > 0) {
    fixes.push({
      weight: 58,
      text: "Respond to a classmate's reasoning: say what they get right, then add, qualify, or challenge one point.",
    });
  }
  if (vague.length > 0) {
    fixes.push({
      weight: 52,
      text: `Replace vague wording such as "${vague[0]}" with a precise term (for example, a specific group, effect, or place).`,
    });
  }
  const criterionFixes: Record<string, string> = {
    "Position and support":
      positionScore >= 4
        ? "Strengthen your position further with a second distinct reason and a concrete example for each reason."
        : "State your opinion clearly in the first sentence and support it with two reasons and an example.",
    "Engagement with peers":
      engagementScore >= 4
        ? "Deepen the exchange: add one sentence that qualifies a classmate's point and explains why your position still stands."
        : "Name a classmate, restate their point in your own words, and agree, disagree, or qualify it.",
    Elaboration:
      elaborationScore >= 4
        ? "Push the elaboration one step further: explain the consequence of your example for the professor's question."
        : 'Explain each reason with a concrete example and a causal link ("because ...", "as a result ...").',
    "Language use": "Proofread for grammar and punctuation, then vary sentence length and word choice.",
  };
  const weakest = [...criteria].sort((a, b) => a.score - b.score)[0];
  if (weakest) {
    fixes.push({
      weight: 57,
      text: criterionFixes[weakest.name] ?? "Work on the lowest-scoring criterion before your next attempt.",
    });
  }
  const opener = repeatedOpener(stats);
  if (opener) {
    fixes.push({
      weight: 50,
      text: `Vary sentence openings; ${opener.count} sentences begin with "${opener.word === "i" ? "I" : opener.word}".`,
    });
  }
  if (upgrades[0]) {
    fixes.push({
      weight: 40,
      text: `Replace basic wording such as "${upgrades[0].original}" with a more precise choice like "${upgrades[0].upgrade}".`,
    });
  }

  /* ---- Improvement feedback (2–4 steps tied to the next score) ---- */
  const improvementItems: RankedText[] = [];
  if (mentioned.length === 0) {
    improvementItems.push({
      weight: 100,
      text: `engage with a classmate by name: agree or disagree with a specific point from ${peerNames[0] ?? "a classmate"} or ${peerNames[1] ?? "another classmate"}, and explain why.`,
    });
  } else if (mentioned.length === 1) {
    improvementItems.push({
      weight: 90,
      text: `respond to ${missingNames[0] ?? "the other classmate"} as well: say what they get right and then add, qualify, or challenge one point.`,
    });
  }
  if (n < 100) {
    improvementItems.push({
      weight: 92,
      text: `write at least 100 words (currently ${n}) by adding a concrete example and a second distinct reason.`,
    });
  }
  if (stanceBonus === 0) {
    improvementItems.push({
      weight: 86,
      text: `state your position clearly in the first sentence (e.g., "I agree with ${peerNames[0] ?? "a classmate"} that ...").`,
    });
  }
  corrections.slice(0, 2).forEach((correction, i) => {
    improvementItems.push({
      weight: i === 0 ? 78 : 54,
      text: `fix "${correction.original}" to "${correction.corrected}" (${lowerFirst(stripTrailingPunctuation(correction.rule))}).`,
    });
  });
  if (elaborationRaw < 3.5) {
    improvementItems.push({
      weight: 76,
      text: 'add a concrete example (a place, experience, or number) and explain the link with "because" or "as a result".',
    });
  }
  if (positionRaw < 3.5) {
    improvementItems.push({
      weight: 72,
      text: "support your opinion with two distinct reasons, each followed by an example from a specific place or experience.",
    });
  }
  if (concession && positionRaw < 4.5) {
    improvementItems.push({
      weight: 66,
      text: "sharpen the concession to a classmate: name their strongest reason and add one sentence explaining why your position still stands.",
    });
  }
  if (vague.length > 0) {
    improvementItems.push({
      weight: 62,
      text: `replace vague wording such as "${vague[0]}" with a precise term (a specific group, effect, or place).`,
    });
  }
  if (opener) {
    improvementItems.push({
      weight: 50,
      text: `vary sentence openings; ${opener.count} sentences begin with "${opener.word === "i" ? "I" : opener.word}".`,
    });
  }
  if (upgrades[0]) {
    improvementItems.push({
      weight: 46,
      text: `replace basic wording such as "${upgrades[0].original}" with a more precise choice like "${upgrades[0].upgrade}".`,
    });
  }
  improvementItems.push({
    weight: 20,
    text: "add one quantified detail (a number, time, or cost) to show the size of the effect you describe.",
  });
  const discussionImprovementPads = [
    "add one quantified detail (a number, time, or cost) to show the size of the effect you describe.",
    'explain the consequence of your strongest example with a "which means" or "as a result" sentence.',
    "reread your post and trim any sentence that does not support your position or respond to a classmate.",
  ];
  const improvementFeedback = pickTopTexts(improvementItems, discussionImprovementPads, 4, 2);

  /* ---- Next focus ---- */
  let nextFocus: string;
  if (mentioned.length === 0) {
    nextFocus = 'Practice the "agree–extend–qualify" move: name a classmate, state what they get right, then add or challenge one point.';
  } else if (n < 100) {
    nextFocus = "Aim for 120–150 words: a clear position, two reasons with an example each, and a response to both classmates.";
  } else if (elaborationRaw < 3.5) {
    nextFocus = 'For each reason, add a concrete example and a "because" sentence that explains how it supports your position.';
  } else if (corrections[0]) {
    nextFocus = `Proofread for this pattern before your next post: ${lowerFirst(stripTrailingPunctuation(corrections[0].rule))}.`;
  } else if (positionRaw < 4) {
    nextFocus = "Make your position sharper: state which side you take in the first sentence and give two distinct reasons.";
  } else if (engagementRaw < 4) {
    nextFocus = "Engage with both classmates: add one sentence that concedes a fair point and one that explains why your position still stands.";
  } else {
    nextFocus = "Keep engaging with both classmates and grounding each reason in a specific example; next time, sharpen your concession with a brief rebuttal.";
  }

  const feedback: Feedback = {
    task_type: "discussion",
    score,
    score_label: SCORE_LABELS[score] ?? "No credit",
    criteria,
    instruction_check: [],
    strengths: pickTopTexts(strengths, strengthPads, 3, 2),
    priority_fixes: pickTopTexts(fixes, DISCUSSION_FIX_PADS, 3, 3),
    improvement_feedback: improvementFeedback,
    score_limiter: weakest?.name,
    corrections,
    vocabulary_upgrades: upgrades,
    model_response: getModelResponse(prompt),
    word_count: n,
    next_focus: nextFocus,
    disclaimer: DISCLAIMER,
    grader: "builtin",
  };

  return enforceCaps(feedback, prompt, request.response);
}

/* ------------------------------------------------------------------ */
/* Off-topic / non-English handling                                    */
/* ------------------------------------------------------------------ */

const COMMON_ENGLISH_WORDS = new Set(
  `the a an and or but i you we they he she it is are was were be been being to of in on at for with that this these those my your our their his her its have has had do does did not can will would could should from by as if so because there them me us him who what when where why how all any some more most very just also about into over after before than then once`.split(
    /\s+/,
  ),
);

function isEnglishLike(text: string): boolean {
  const latinLetters = (text.match(/[A-Za-z]/g) ?? []).length;
  const otherScript = (
    text.match(/[\u0400-\u04FF\u0590-\u06FF\u0900-\u097F\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/g) ?? []
  ).length;
  if (latinLetters < 3) return false;
  if (otherScript > 0 && otherScript * 2 >= latinLetters) return false;
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  if (words.length < 6) return true;
  const hits = words.filter((w) => COMMON_ENGLISH_WORDS.has(w)).length;
  return hits / words.length >= 0.12;
}

function isOffTopic(prompt: Prompt, fullText: string): boolean {
  const promptStems = new Set(
    (collectPromptText(prompt).toLowerCase().match(/[a-z]{3,}/g) ?? []).map(stemWord),
  );
  const contentWords = (fullText.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter(
    (w) => !STOPWORDS.has(w) && !COMMON_ENGLISH_WORDS.has(w),
  );
  if (contentWords.length < 6) return false;
  const shared = contentWords.filter(
    (w) => promptStems.has(w) || promptStems.has(stemWord(w)),
  ).length;
  return shared / contentWords.length < 0.06;
}

function buildOffTopicFeedback(
  prompt: Prompt,
  fullText: string,
  reason: "off_topic" | "not_english",
): Feedback {
  const criteriaNames = prompt.type === "email" ? EMAIL_CRITERIA : DISCUSSION_CRITERIA;
  const criterionComment =
    reason === "not_english"
      ? "Cannot be evaluated: the response is not written in English."
      : "Cannot be evaluated: the response does not address the prompt.";
  const criteria: CriterionResult[] = criteriaNames.map((name) => ({
    name,
    score: 0,
    comment: criterionComment,
    evidence: "none",
  }));
  const instructionCheck =
    prompt.type === "email"
      ? prompt.instructions.map((instruction) => ({
          instruction,
          status: "missing" as InstructionStatus,
          comment: "Not addressed.",
        }))
      : [];

  const feedback: Feedback = {
    task_type: prompt.type,
    score: 0,
    score_label: SCORE_LABELS[0] ?? "No credit",
    criteria,
    instruction_check: instructionCheck,
    strengths: [
      reason === "not_english"
        ? "No clear strengths yet — the response is not written in English."
        : "No clear strengths yet — the response does not address the prompt.",
      "Start by answering the prompt directly in complete English sentences.",
    ],
    priority_fixes: [
      reason === "not_english"
        ? "Write your response in English so it can be evaluated."
        : "Read the prompt again and answer its question or request directly.",
      prompt.type === "email"
        ? "For an email, state your purpose in the first sentence and cover all three instructions."
        : "For an academic discussion, state your opinion and respond to a classmate by name.",
      "Add one concrete reason or example that explains your answer.",
    ],
    improvement_feedback: [
      reason === "not_english"
        ? "rewrite your answer in English so a reader can follow your ideas."
        : "answer the prompt's question directly in your own words before adding background information.",
      prompt.type === "email"
        ? 'open with a greeting to the recipient, state your purpose, and cover all three instructions in separate sentences.'
        : "state your opinion in the first sentence and respond to one classmate's point by name.",
      "add one concrete reason or example that explains your answer.",
    ],
    score_limiter: prompt.type === "email" ? EMAIL_CRITERIA[0] : DISCUSSION_CRITERIA[0],
    corrections: [],
    vocabulary_upgrades: [],
    model_response: getModelResponse(prompt),
    word_count: countWords(fullText),
    next_focus: "Read the prompt carefully and write several complete English sentences that answer it directly.",
    disclaimer: DISCLAIMER,
    grader: "builtin",
  };

  return enforceCaps(feedback, prompt, fullText);
}

/**
 * Grades a validated response with the built-in, deterministic practice rater.
 * Returns a feedback object that passes `feedbackSchema` and the same hard
 * caps as the AI grader.
 */
export function gradeWithBuiltin(request: ValidatedGradeRequest): Feedback {
  const { prompt, response } = request;
  const fullText = response.trim();

  if (!isEnglishLike(fullText)) {
    return buildOffTopicFeedback(prompt, fullText, "not_english");
  }
  if (isOffTopic(prompt, fullText)) {
    return buildOffTopicFeedback(prompt, fullText, "off_topic");
  }
  if (prompt.type === "email") {
    return gradeEmailResponse(request, prompt as EmailPrompt, fullText);
  }
  return gradeDiscussionResponse(request, prompt as DiscussionPrompt, fullText);
}
