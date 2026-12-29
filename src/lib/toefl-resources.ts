/**
 * Official TOEFL iBT Writing resources used by the prompt generator and grader.
 *
 * Everything here is either (a) a citation to a public ETS page/PDF or
 * (b) rubric / direction text quoted or closely paraphrased from those public
 * ETS documents, with attribution. No ETS test item is copied: the app always
 * generates original practice prompts and flags them as unofficial.
 *
 * Sources were retrieved on 2026-12-25; the four-section exam blueprint
 * sources (exam-content, exam-specs-2026) were retrieved on 2026-12-26.
 */

export interface ToeflSource {
  id: string;
  title: string;
  publisher: string;
  url: string;
  accessed: string;
  /** What this app uses from the source. */
  used_for: string;
}

export const TOEFL_SOURCES: ToeflSource[] = [
  {
    id: "writing-section",
    title: "TOEFL iBT Test Writing Section",
    publisher: "ETS",
    url: "https://www.ets.org/toefl/test-takers/ibt/about/content/writing.html",
    accessed: "2026-12-25",
    used_for:
      "Task descriptions for Write an Email (academic or social situation: making a request, giving information, proposing a solution) and Write for an Academic Discussion (online classroom discussion; state and support an opinion, respond to others' viewpoints, academic tone), plus the rule that topics need no specialized background knowledge.",
  },
  {
    id: "writing-rubrics",
    title: "TOEFL iBT Writing Rubrics (Writing for an Academic Discussion Rubric)",
    publisher: "ETS",
    url: "https://www.ets.org/pdfs/toefl/toefl-ibt-writing-rubrics.pdf",
    accessed: "2026-12-25",
    used_for:
      "Verbatim 0–5 descriptors for the Writing for an Academic Discussion task, embedded in SCORING_GUIDE.",
  },
  {
    id: "writing-rubrics-enhanced",
    title: "TOEFL iBT Writing Rubrics (accessible/enhanced version)",
    publisher: "ETS",
    url: "https://www.ets.org/pdfs/toefl/toefl-ibt-writing-rubrics-enhanced.pdf",
    accessed: "2026-12-25",
    used_for:
      "Accessible cross-check of the same Academic Discussion rubric wording used in SCORING_GUIDE.",
  },
  {
    id: "writing-practice-sets",
    title: "TOEFL iBT Writing Practice Questions (Practice Sets)",
    publisher: "ETS",
    url: "https://www.ets.org/pdfs/toefl/toefl-ibt-writing-practice-sets.pdf",
    accessed: "2026-12-25",
    used_for:
      "Exact-style task directions and response tips for Write for an Academic Discussion: 10 minutes, at least 100 words, express and support your opinion, make a contribution to the discussion, add your own perspective and disagree respectfully. Used as format reference only — none of its items or sample responses are reproduced.",
  },
  {
    id: "exam-content",
    title: "TOEFL iBT Test Content",
    publisher: "ETS",
    url: "https://www.ets.org/toefl/test-takers/ibt/about/content.html",
    accessed: "2026-12-26",
    used_for:
      "2026 TOEFL iBT section structure and timing used by the full-exam practice mode: Reading 50 items / about 30 minutes (Complete the Words 30, Read in Daily Life 5–15, Read an Academic Passage 5–15); Listening 47 items / about 29 minutes (Listen and Choose a Response 15–19, Listen to a Conversation 10, Listen to an Announcement 6–10, Listen to an Academic Talk 8–16); Writing 12 items / about 23 minutes (Build a Sentence 10, Write an Email 1, Write for an Academic Discussion 1); Speaking 11 items / about 8 minutes (Listen and Repeat 7, Take an Interview 4). Blueprint reference only — no ETS questions, passages, audio scripts, or prompts are reproduced.",
  },
  {
    id: "exam-specs-2026",
    title: "TOEFL iBT Test Specifications (2026)",
    publisher: "ETS",
    url: "https://www.ets.org/content/dam/ets-org/pdfs/toefl/toefl-ibt-test-specifications-2026.pdf",
    accessed: "2026-12-26",
    used_for:
      "Task counts and score ranges for each section, item scoring (1 point per correct Reading, Listening, and Build a Sentence item; 0–5 for Write an Email, Write for an Academic Discussion, Listen and Repeat, and Take an Interview), the 1–6 section score scale in half bands, and the rule that the overall score during the transition is the average of the four section scores rounded to the nearest half band. Band cutoffs and the 0–120 comparable approximation in exam-blueprint.ts are this app's own practice estimates, not ETS conversions.",
  },
];

export const TOEFL_SOURCE_URLS = {
  writing_section: TOEFL_SOURCES[0]!.url,
  writing_rubrics: TOEFL_SOURCES[1]!.url,
  writing_rubrics_enhanced: TOEFL_SOURCES[2]!.url,
  writing_practice_sets: TOEFL_SOURCES[3]!.url,
  exam_content: TOEFL_SOURCES[4]!.url,
  exam_specs_2026: TOEFL_SOURCES[5]!.url,
} as const;

/**
 * Sources that describe the four-section exam blueprint (used on the exam
 * overview and results pages). The Writing-only sources above stay in
 * TOEFL_SOURCES for the prompt generator and grader.
 */
export const TOEFL_EXAM_SOURCES: ToeflSource[] = TOEFL_SOURCES.filter(
  (source) => source.id === "exam-content" || source.id === "exam-specs-2026",
);

/**
 * Official ETS rubric descriptors for "Writing for an Academic Discussion".
 * Quoted from the ETS TOEFL iBT Writing Rubric PDF (see `TOEFL_SOURCES`).
 */
export const OFFICIAL_ACADEMIC_DISCUSSION_RUBRIC = {
  5: {
    label: "A fully successful response",
    description:
      "The response is a relevant and very clearly expressed contribution to the online discussion, and it demonstrates consistent facility in the use of language. A typical response displays the following:",
    bullets: [
      "Relevant and well-elaborated explanations, exemplifications, and/or details",
      "Effective use of a variety of syntactic structures and precise, idiomatic word choice",
      "Almost no lexical or grammatical errors other than those expected from a competent writer writing under timed conditions (e.g., common typos or common misspellings or substitutions like there/their)",
    ],
  },
  4: {
    label: "A generally successful response",
    description:
      "The response is a relevant contribution to the online discussion, and facility in the use of language allows the writer's ideas to be easily understood. A typical response displays the following:",
    bullets: [
      "Relevant and adequately elaborated explanations, exemplifications, and/or details",
      "A variety of syntactic structures and appropriate word choice",
      "Few lexical or grammatical errors",
    ],
  },
  3: {
    label: "A partially successful response",
    description:
      "The response is a mostly relevant and mostly understandable contribution to the online discussion, and there is some facility in the use of language. A typical response displays the following:",
    bullets: [
      "Elaboration in which part of an explanation, example, or detail may be missing, unclear, or irrelevant",
      "Some variety in syntactic structures and a range of vocabulary",
      "Some noticeable lexical and grammatical errors in sentence structure, word form, or use of idiomatic language",
    ],
  },
  2: {
    label: "A mostly unsuccessful response",
    description:
      "The response reflects an attempt to contribute to the online discussion, but limitations in the use of language may make ideas hard to follow. A typical response displays the following:",
    bullets: [
      "Ideas that may be poorly elaborated or only partially relevant",
      "A limited range of syntactic structures and vocabulary",
      "An accumulation of errors in sentence structure, word forms, or use",
    ],
  },
  1: {
    label: "An unsuccessful response",
    description:
      "The response reflects an ineffective attempt to contribute to the online discussion, and limitations in the use of language may prevent the expression of ideas. A typical response may display the following:",
    bullets: [
      "Words and phrases that indicate an attempt to address the task but with few or no coherent ideas",
      "Severely limited range of syntactic structures and vocabulary",
      "Serious and frequent errors in the use of language",
      "Minimal original language; any coherent language is mostly borrowed from the stimulus",
    ],
  },
  0: {
    label: "No credit",
    description:
      "The response is blank, rejects the topic, is not in English, is entirely copied from the prompt, is entirely unconnected to the prompt, or consists of arbitrary keystrokes.",
    bullets: [],
  },
} as const;

/** Renders the official Academic Discussion rubric as plain text for the grader prompt. */
export function formatOfficialDiscussionRubric(): string {
  return ([5, 4, 3, 2, 1, 0] as const)
    .map((score) => {
      const entry = OFFICIAL_ACADEMIC_DISCUSSION_RUBRIC[score];
      const bullets = entry.bullets.map((b) => `- ${b}`).join("\n");
      return `${score} — ${entry.label}: ${entry.description}${bullets ? `\n${bullets}` : ""}`;
    })
    .join("\n\n");
}

/** Writing-section facts from the official ETS page, summarized for prompts and docs. */
export const TOEFL_WRITING_FACTS = {
  task_types: ["Build a Sentence", "Write an Email", "Write for an Academic Discussion"],
  email_purpose:
    "Write an email in an academic or social situation, such as making a request, giving information, or proposing a solution. This task measures your ability to write clearly, stay on topic, and follow basic writing conventions.",
  discussion_purpose:
    "Contribute to an online classroom discussion by stating and supporting your opinion. This task measures your ability to develop ideas, respond to others' viewpoints, and write in an academic tone.",
  design_principles: [
    "Topics are designed so that no specialized background knowledge is needed.",
    "Scoring focuses on how clearly and effectively you communicate your ideas, not on writing a perfect first draft.",
  ],
} as const;

/** Official-style task directions rendered in the UI and referenced by the generator. */
export const TOEFL_TASK_FRAMES = {
  email: {
    lead: (recipient: string) =>
      `Write an email to ${recipient}. In your email, do the following:`,
    time_note: "You will have 7 minutes to write the email. An effective email is usually about 100–150 words.",
    time_seconds: 420,
  },
  discussion: {
    lead: (course: string) =>
      `Your professor is teaching a class on ${course}. Write a post responding to the professor's question.`,
    bullets: ["express and support your opinion", "make a contribution to the discussion"],
    time_note:
      "An effective response will contain at least 100 words. You will have 10 minutes to write it.",
    hint: "Aim for 120–150 words. Length alone does not earn points.",
    time_seconds: 600,
    min_words: 100,
  },
} as const;

/** Format reference supplied to the prompt-generation model. */
export const TOEFL_PROMPT_FORMAT_REFERENCE = `
Official TOEFL iBT Writing format (ETS; paraphrased from ets.org):
- Write an Email is set in an academic or social situation (making a request, giving information, proposing a solution). It tests clear, on-topic writing that follows basic writing conventions. The prompt gives a brief scenario, names a recipient, and lists three specific things to do in the email. Time: 7 minutes. An effective email is usually about 100–150 words.
- Write for an Academic Discussion gives a course title, a professor's post ending in an opinion question, and two classmate posts. Official directions: "Your professor is teaching a class on [subject]. Write a post responding to the professor's question. In your response you should: express and support your opinion; make a contribution to the discussion. An effective response will contain at least 100 words. You will have 10 minutes to write it."
- No specialized background knowledge is needed for any topic.
`.trim();
