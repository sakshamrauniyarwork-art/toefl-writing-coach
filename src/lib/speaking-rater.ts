import { withImprovementPrefix } from "./improvement";
import type { SpeakingDimension, SpeakingItemFeedback } from "./exam-types";

/**
 * Deterministic, offline practice rater for the Speaking section.
 *
 * It scores a TRANSCRIPT (typed or captured by browser speech recognition) and
 * answer timing, not the audio itself. Pronunciation, accent, and true
 * intelligibility are never graded here; the report says so explicitly.
 * Scores are 0–5 in whole points.
 */

export type SpeakingTaskKind = "listen_repeat" | "interview";

export interface SpeakingEvaluationInput {
  task_type: SpeakingTaskKind;
  /** Target sentence for Listen and Repeat, or the interview question. */
  prompt: string;
  /** Curated content keywords for an on-topic interview answer. */
  keywords?: string[];
  /** Interview hint (kept for feedback context; not scored directly). */
  hint?: string;
  transcript: string;
  duration_seconds: number;
  /** Target sentence (repeat) or original model answer (interview). */
  model_answer: string;
}

const ZERO_DISCLAIMER_NOTE = "Transcript-based practice estimate, not an official score.";

/* ------------------------------------------------------------------ */
/* Text helpers                                                        */
/* ------------------------------------------------------------------ */

function wordsOf(text: string): string[] {
  return text.toLowerCase().replace(/[\u2018\u2019']/g, "").match(/[a-z0-9]+/g) ?? [];
}

function clamp01(x: number): number {
  return Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0;
}

function clampScore(x: number): number {
  return Math.max(0, Math.min(5, Math.round(Number.isFinite(x) ? x : 0)));
}

/** Word-level Levenshtein distance (insert, delete, substitute). */
export function wordEditDistance(a: string[], b: string[]): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array<number>(n + 1);
  let cur = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[n]!;
}

/** Length of the longest common subsequence of two word arrays. */
export function lcsLength(a: string[], b: string[]): number {
  const m = a.length;
  const n = b.length;
  if (m === 0 || n === 0) return 0;
  let prev = new Array<number>(n + 1).fill(0);
  let cur = new Array<number>(n + 1).fill(0);
  for (let i = 1; i <= m; i++) {
    cur[0] = 0;
    for (let j = 1; j <= n; j++) {
      cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1]! + 1 : Math.max(prev[j]!, cur[j - 1]!);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[n]!;
}

function tokenMatchesKeyword(token: string, keyword: string): boolean {
  if (token === keyword) return true;
  if (keyword.length >= 3 && token.startsWith(keyword)) return true;
  if (token.length >= 5 && keyword.startsWith(token)) return true;
  if (token.length >= 4 && keyword.length >= 4 && token.slice(0, 5) === keyword.slice(0, 5)) return true;
  return false;
}

/** Counts distinct curated keywords matched by the transcript. */
export function matchedInterviewKeywords(transcript: string, keywords: string[]): number {
  const tokens = wordsOf(transcript);
  let matched = 0;
  for (const raw of keywords) {
    const keyword = raw.toLowerCase();
    if (tokens.some((token) => tokenMatchesKeyword(token, keyword))) matched += 1;
  }
  return matched;
}

function countDistinctMatches(text: string, pattern: RegExp): number {
  const found = text.toLowerCase().match(pattern);
  return found ? new Set(found.map((m) => m.toLowerCase())).size : 0;
}

const CONNECTOR_RE =
  /\b(?:also|however|but|because|so|therefore|first|second|third|finally|for example|for instance|in addition|as a result|on the other hand|although|though|actually|basically|then|which means|such as|instead)\b/gi;

const FILLER_RE = /\b(?:um+|uh+|er+|you know|i mean|stuff|things|kind of|sort of)\b/gi;

const CONCRETE_PATTERNS: RegExp[] = [
  /\b(?:for example|for instance|such as)\b/i,
  /\b(?:because|since|so that|which means|as a result)\b/i,
  /\b(?:my|our) (?:city|town|school|campus|class|family|family's|friend|club|job|university|country|neighborhood|high school)\b/i,
  /\b(?:last|next) (?:year|summer|semester|week|month)\b|\bwhen i (?:was|worked|studied|lived|joined)\b/i,
  /\b\d+\b|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|fifty|hundred|several|most|many)\b/i,
];

function countConcreteMarkers(transcript: string): number {
  return CONCRETE_PATTERNS.reduce((count, re) => count + (re.test(transcript) ? 1 : 0), 0);
}

function estimateSentenceCount(transcript: string, wordCount: number): number {
  const raw = transcript
    .split(/[.!?]+/)
    .map((s) => wordsOf(s).length)
    .filter((len) => len >= 2).length;
  if (raw >= 2) return raw;
  if (wordCount >= 18) return Math.max(2, Math.round(wordCount / 14));
  return 1;
}

/* ------------------------------------------------------------------ */
/* Listen and Repeat                                                    */
/* ------------------------------------------------------------------ */

function evaluateRepeat(input: SpeakingEvaluationInput): SpeakingItemFeedback {
  const target = wordsOf(input.prompt);
  const said = wordsOf(input.transcript);
  const targetLen = target.length;
  const saidLen = said.length;
  const targetDisplay = input.prompt;

  if (saidLen === 0) {
    const dimensions: SpeakingDimension[] = [
      { name: "Accuracy", score: 0, comment: "No words were captured, so no target words could be matched." },
      { name: "Completeness", score: 0, comment: `0 of ${targetLen} target words were delivered.` },
      { name: "Intelligibility estimate", score: 0, comment: "No response was recorded or typed." },
    ];
    return {
      score: 0,
      dimensions,
      strengths: ["Nothing to credit yet: no spoken or typed response was captured for this item."],
      improvements: [
        "Press Play, listen to the whole sentence once, then repeat it aloud immediately.",
        "If your microphone is unavailable, type the sentence exactly as you heard it before the 25-second limit.",
      ],
      improvement_feedback: withImprovementPrefix(0, [
        `repeat the whole ${targetLen}-word sentence word for word, starting with "${target.slice(0, 4).join(" ")}...".`,
        "use the microphone for a spoken response so delivery can be estimated, or type every word you heard.",
      ]),
      model_answer: `Target sentence: ${targetDisplay}`,
    };
  }

  const dist = wordEditDistance(target, said);
  const maxLen = Math.max(targetLen, saidLen);
  const similarity = clamp01(1 - dist / maxLen);
  const lcs = lcsLength(target, said);
  const completeness = targetLen > 0 ? lcs / targetLen : 0;

  const accuracy = clampScore(similarity * 5);
  const completenessDim = clampScore(completeness * 5);

  const paceKnown = input.duration_seconds >= 1 && saidLen >= 3;
  let delivery: number;
  let wpm = 0;
  if (!paceKnown) {
    delivery = saidLen >= Math.ceil(targetLen * 0.8) ? 4 : 3;
  } else {
    wpm = (saidLen / input.duration_seconds) * 60;
    if (wpm >= 110 && wpm <= 185 && saidLen >= targetLen * 0.9) delivery = 5;
    else if (wpm >= 80 && wpm <= 210) delivery = 4;
    else if (wpm >= 60 && wpm <= 240) delivery = 3;
    else delivery = 2;
  }

  let score = clampScore(0.5 * accuracy + 0.3 * completenessDim + 0.2 * delivery);
  // Strict length and accuracy caps: a fragment cannot score high just for pace.
  if (saidLen < targetLen * 0.3) score = Math.min(score, 1);
  else if (saidLen < targetLen * 0.5) score = Math.min(score, 2);
  else if (saidLen < targetLen * 0.7) score = Math.min(score, 3);
  else if (saidLen < targetLen * 0.85) score = Math.min(score, 4);

  if (similarity < 0.4) score = Math.min(score, 1);
  else if (similarity < 0.55) score = Math.min(score, 2);
  else if (similarity < 0.7) score = Math.min(score, 3);
  else if (similarity < 0.85) score = Math.min(score, 4);

  const dimensions: SpeakingDimension[] = [
    {
      name: "Accuracy",
      score: accuracy,
      comment: `${lcs} of ${targetLen} target words appeared in the right order; the response is ${dist} word edit${dist === 1 ? "" : "s"} from the target.`,
    },
    {
      name: "Completeness",
      score: completenessDim,
      comment: `You delivered ${Math.round(completeness * 100)}% of the target in ${saidLen} word${saidLen === 1 ? "" : "s"} (target: ${targetLen}).`,
    },
    {
      name: "Intelligibility estimate",
      score: delivery,
      comment: paceKnown
        ? `Estimated pace: ${Math.round(wpm)} words per minute over ${Math.round(input.duration_seconds)} seconds. Pronunciation itself is not assessed from a transcript.`
        : "Timing was not captured, so fluency and pronunciation were not estimated. Only wording was scored.",
    },
  ];

  const strengths: string[] = [];
  if (accuracy >= 4) {
    strengths.push(`Accurate wording: ${lcs} of ${targetLen} target words were repeated in the right order.`);
  }
  if (completenessDim >= 4) {
    strengths.push(`Complete delivery: you produced ${Math.round(completeness * 100)}% of the target sentence in ${saidLen} words.`);
  }
  if (delivery >= 4 && paceKnown) {
    strengths.push(`Smooth length and pace: ${saidLen} words in ${Math.round(input.duration_seconds)} seconds (about ${Math.round(wpm)} wpm).`);
  }
  if (strengths.length === 0) {
    strengths.push(`You produced a ${saidLen}-word response, which gives the rater evidence to score.`);
  }

  const improvements: string[] = [];
  if (accuracy < 5) {
    improvements.push(
      `Match the exact words and order: ${dist} word${dist === 1 ? "" : "s"} differed from the target.`,
    );
  }
  if (completenessDim < 5) {
    improvements.push(
      `Include the missing words: ${Math.max(0, targetLen - lcs)} target word${targetLen - lcs === 1 ? "" : "s"} were omitted or out of order.`,
    );
  }
  if (!paceKnown) {
    improvements.push(
      "Respond with the microphone (or note your real speaking time) so fluency and pacing can be estimated; a typed transcript scores wording only.",
    );
  } else if (delivery < 5) {
    improvements.push(
      `Aim for a natural pace of roughly 120–170 words per minute; this attempt was about ${Math.round(wpm)} wpm.`,
    );
  }
  if (improvements.length < 2) {
    improvements.push("Keep the sentence's stress on its content words so the meaning stays clear when you repeat it.");
  }

  const feedbackItems: string[] = [];
  if (accuracy < 5) {
    feedbackItems.push(
      `repeat the sentence word for word; ${Math.max(dist, targetLen - lcs)} word${Math.max(dist, targetLen - lcs) === 1 ? "" : "s"} differed or went missing.`,
    );
  }
  if (completeness < 0.85) {
    feedbackItems.push(`include all ${targetLen} words in one continuous response; your answer had ${saidLen}.`);
  }
  if (!paceKnown) {
    feedbackItems.push("answer with the microphone at a steady pace so delivery can be estimated, not only wording.");
  } else if (delivery < 4) {
    feedbackItems.push(`slow down or speed up to a natural pace near 140 words per minute (yours was about ${Math.round(wpm)}).`);
  }
  if (feedbackItems.length < 2) {
    feedbackItems.push("say the sentence once more, linking the final consonant of each word to the next word's first vowel.");
  }
  if (feedbackItems.length < 2) {
    feedbackItems.push("stress the key content words and keep the structure words short and weak.");
  }

  return {
    score,
    dimensions,
    strengths: strengths.slice(0, 3),
    improvements: improvements.slice(0, 3),
    improvement_feedback: withImprovementPrefix(score, feedbackItems).slice(0, 4),
    model_answer: `Target sentence: ${targetDisplay}`,
  };
}

/* ------------------------------------------------------------------ */
/* Take an Interview                                                    */
/* ------------------------------------------------------------------ */

function evaluateInterview(input: SpeakingEvaluationInput): SpeakingItemFeedback {
  const said = wordsOf(input.transcript);
  const n = said.length;
  const question = input.prompt.trim();

  if (n === 0) {
    const dimensions: SpeakingDimension[] = [
      { name: "Topic development", score: 0, comment: "No answer was captured, so the question was not addressed." },
      { name: "Delivery and coherence", score: 0, comment: "No response was recorded or typed." },
      { name: "Language use", score: 0, comment: "No language sample was produced." },
    ];
    return {
      score: 0,
      dimensions,
      strengths: ["Nothing to credit yet: no spoken or typed answer was captured for this question."],
      improvements: [
        "Answer the question in your first sentence, reusing two or three key words from it.",
        "Add one reason with \"because\" and one concrete example from your own experience.",
      ],
      improvement_feedback: withImprovementPrefix(0, [
        "answer the question directly in your first sentence, reusing key words from the question.",
        "give a 30–45 second answer with one reason, one real example, and a concluding sentence.",
      ]),
      model_answer: input.model_answer,
    };
  }

  const keywords = (input.keywords ?? []).filter((k) => k.trim().length > 0);
  const effectiveKeywords =
    keywords.length > 0 ? keywords : wordsOf(question).filter((w) => w.length >= 4);
  const matched = matchedInterviewKeywords(input.transcript, effectiveKeywords);

  const relevance = matched === 0 ? 0 : matched === 1 ? 0.7 : 1;
  const concreteMarkers = countConcreteMarkers(input.transcript);

  let detailPoints = 0;
  if (n >= 15) detailPoints += 1;
  if (n >= 30) detailPoints += 1;
  if (n >= 50) detailPoints += 1;
  if (n >= 75) detailPoints += 1;
  detailPoints += Math.min(2, concreteMarkers);
  detailPoints = Math.min(5, detailPoints);

  const topicRaw = 0.6 * (relevance * 5) + 0.4 * detailPoints;
  const topicDevelopment = clampScore(topicRaw);

  const sentenceCount = estimateSentenceCount(input.transcript, n);
  const avgSentenceLen = n / Math.max(1, sentenceCount);
  const connectorCount = countDistinctMatches(input.transcript, CONNECTOR_RE);
  const fillerCount = (input.transcript.match(FILLER_RE) ?? []).length;
  const fillerRate = fillerCount / n;

  let coherenceRaw = 2;
  if (connectorCount >= 1) coherenceRaw += 1;
  if (connectorCount >= 2) coherenceRaw += 1;
  if (avgSentenceLen >= 8 && avgSentenceLen <= 25) coherenceRaw += 0.5;
  if (n >= 40) coherenceRaw += 0.5;
  if (fillerRate > 0.08) coherenceRaw -= 1;
  if (sentenceCount === 1 && n > 25) coherenceRaw -= 0.5;
  const coherence = clampScore(coherenceRaw);

  const contentTokens = said.filter((w) => w.length >= 3);
  const ttr = contentTokens.length > 0 ? new Set(contentTokens).size / contentTokens.length : 0;
  const longRatio = said.filter((w) => w.length >= 8).length / n;

  let languageRaw = 2;
  if (ttr >= 0.55) languageRaw += 0.5;
  if (ttr >= 0.7) languageRaw += 0.5;
  if (avgSentenceLen >= 11 && avgSentenceLen <= 26) languageRaw += 1;
  if (longRatio >= 0.12) languageRaw += 0.5;
  if (n >= 40) languageRaw += 0.5;
  if (fillerRate > 0.05) languageRaw -= 1;
  if (n < 12) languageRaw -= 1;
  const language = clampScore(languageRaw);

  let score = clampScore(0.4 * topicDevelopment + 0.3 * coherence + 0.3 * language);

  // Strict caps: short, off-topic, or disfluent answers cannot score high.
  if (n < 8) score = Math.min(score, 1);
  else if (n < 15) score = Math.min(score, 2);
  else if (n < 25) score = Math.min(score, 3);
  else if (n < 40) score = Math.min(score, 4);

  if (matched === 0) score = Math.min(score, 1);
  else if (matched === 1) score = Math.min(score, 3);

  const dims = [topicDevelopment, coherence, language];
  if (dims.filter((d) => d <= 2).length >= 2) score = Math.min(score, 2);
  if (topicDevelopment <= 1) score = Math.min(score, 1);
  if (coherence <= 1 || language <= 1) score = Math.min(score, 2);

  const dimensions: SpeakingDimension[] = [
    {
      name: "Topic development",
      score: topicDevelopment,
      comment:
        matched === 0
          ? "The answer did not pick up the question's key ideas; it reads as off-topic."
          : `Covered ${matched} key idea${matched === 1 ? "" : "s"} from the question and included ${Math.min(concreteMarkers, 5)} type${Math.min(concreteMarkers, 5) === 1 ? "" : "s"} of concrete detail (example, reason, number, or personal experience).`,
    },
    {
      name: "Delivery and coherence",
      score: coherence,
      comment: `About ${sentenceCount} sentence${sentenceCount === 1 ? "" : "s"}, ${Math.round(avgSentenceLen)} words long on average, with ${connectorCount} linking expression${connectorCount === 1 ? "" : "s"}${fillerCount > 0 ? ` and ${fillerCount} filler${fillerCount === 1 ? "" : "s"}` : ""}. Pace and pronunciation need audio to assess.`,
    },
    {
      name: "Language use",
      score: language,
      comment: `Vocabulary variety (type–token ratio) ${ttr.toFixed(2)}; ${Math.round(longRatio * 100)}% of words have 8+ letters. Estimated from the transcript only.`,
    },
  ];

  const strengths: string[] = [];
  if (matched >= 2) {
    strengths.push(`Stayed on topic: the answer used ${matched} ideas from the question (${effectiveKeywords.length} key ideas available).`);
  }
  if (topicDevelopment >= 4 && concreteMarkers > 0) {
    strengths.push(`Supported the answer with concrete detail: ${concreteMarkers} type${concreteMarkers === 1 ? "" : "s"} of example, reason, or number.`);
  }
  if (coherence >= 4) {
    strengths.push(`Connected ideas smoothly with ${connectorCount} linking expression${connectorCount === 1 ? "" : "s"} across about ${sentenceCount} sentence${sentenceCount === 1 ? "" : "s"}.`);
  }
  if (language >= 4) {
    strengths.push(`Used varied vocabulary (type–token ratio ${ttr.toFixed(2)}) in ${n} words.`);
  }
  if (strengths.length === 0) {
    strengths.push(`Produced a ${n}-word answer, which gives evidence of your fluency.`);
  }

  const improvements: string[] = [];
  if (matched === 0) {
    improvements.push("Answer the question that was asked: reuse 2–3 key words from the question in your first sentence.");
  } else if (matched === 1) {
    improvements.push("Address more parts of the question: mention at least two of its key ideas, not just one.");
  }
  if (n < 35) {
    improvements.push(`Extend the answer to roughly 40–60 words (currently ${n}) by adding a second reason or example.`);
  }
  if (coherence < 4) {
    improvements.push("Link ideas explicitly with connectors such as \"because,\" \"for example,\" and \"as a result.\"");
  }
  if (language < 4) {
    improvements.push("Use complete, varied sentences and cut filler words such as \"um,\" \"you know,\" or \"stuff.\"");
  }
  if (concreteMarkers === 0) {
    improvements.push("Add one concrete detail: a number, a place, or a short personal example.");
  }
  if (improvements.length < 2) {
    improvements.push("Finish with a short closing sentence that answers the question directly.");
  }
  if (improvements.length < 2) {
    improvements.push("Keep a steady speaking pace and stress the words that carry the main idea.");
  }

  const feedbackItems: string[] = [];
  if (matched === 0) {
    feedbackItems.push("restate the question's key words in your first sentence so the listener knows you are answering it.");
  } else if (matched === 1) {
    feedbackItems.push("address at least two key ideas from the question; this answer only touched one.");
  }
  if (n < 40) {
    feedbackItems.push(`extend the answer to 40–60 words (currently ${n}) with a second reason and a concrete example.`);
  }
  if (concreteMarkers === 0) {
    feedbackItems.push("add one specific detail such as a number, a place, or something that happened to you.");
  }
  if (coherence < 4) {
    feedbackItems.push("connect your reasons with \"because,\" \"for example,\" and \"as a result\" instead of separate short sentences.");
  }
  if (language < 4) {
    feedbackItems.push("use complete sentences and replace filler words with specific nouns and verbs.");
  }
  if (feedbackItems.length < 2) {
    feedbackItems.push("add a final sentence that directly answers the question and explains why your example matters.");
  }
  if (feedbackItems.length < 2) {
    feedbackItems.push("keep a steady pace and stress the key content words so the main idea is easy to follow.");
  }

  return {
    score,
    dimensions,
    strengths: strengths.slice(0, 3),
    improvements: improvements.slice(0, 3),
    improvement_feedback: withImprovementPrefix(score, feedbackItems).slice(0, 4),
    model_answer: input.model_answer,
  };
}

/** Scores one speaking response from its transcript and timing. */
export function evaluateSpeakingItem(input: SpeakingEvaluationInput): SpeakingItemFeedback {
  if (input.task_type === "listen_repeat") return evaluateRepeat(input);
  return evaluateInterview(input);
}

export const SPEAKING_TRANSCRIPT_DISCLAIMER = ZERO_DISCLAIMER_NOTE;
