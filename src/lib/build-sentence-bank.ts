/**
 * Original "Build a Sentence" items for the 2026 TOEFL iBT Writing section.
 *
 * Format follows the official blueprint: each item gives scrambled words and
 * phrases that must be arranged into one complete, grammatical sentence.
 * Every sentence below was written from scratch for this app; none is taken
 * from an ETS test form.
 *
 * `answer` is the correct order of the tokens. The scrambled display order is
 * generated deterministically at run time (see `scrambleSentenceTokens` in
 * `exam-scoring.ts`) so a saved answer always lines up with its tokens.
 */

export interface BuildSentenceItem {
  id: string;
  /** Correct order of the tokens; joining them with spaces forms the sentence. */
  answer: string[];
  /** Grammar or writing skill practiced by the item. */
  skill: string;
  /** Short strategy hint shown after the section or in review. */
  hint: string;
  /** Why the tokens must appear in this order. */
  explanation: string;
  difficulty: "standard" | "hard";
}

export const BUILD_SENTENCE_BANK: BuildSentenceItem[] = [
  {
    id: "bs-present-perfect-continuous",
    answer: ["The research team", "has been studying", "the effects of sleep", "on memory", "for several years."],
    skill: "Present perfect continuous",
    hint: "\"For several years\" signals an action that started in the past and continues; put the time phrase last.",
    explanation: "The subject \"The research team\" takes \"has been studying,\" followed by the object and the duration phrase \"for several years.\"",
    difficulty: "standard",
  },
  {
    id: "bs-although-clause",
    answer: ["Although the experiment failed,", "the students", "learned", "more than", "they had expected."],
    skill: "Contrast clause + past perfect",
    hint: "A dependent \"Although\" clause comes first and ends with a comma; \"than\" must follow \"more\" and introduces the past perfect comparison.",
    explanation: "\"Although the experiment failed,\" is a dependent clause; the main clause needs a subject and verb (\"the students learned\") and \"more than they had expected\" completes the comparison.",
    difficulty: "standard",
  },
  {
    id: "bs-first-conditional",
    answer: ["If the library", "is open on Sunday,", "I will", "finish my research paper", "there."],
    skill: "First conditional",
    hint: "Use the present tense after \"If\" and \"will\" in the main clause; the place adverb \"there\" belongs at the end.",
    explanation: "First conditional sentences use present tense in the \"if\" clause (\"is open\") and \"will\" plus the base verb in the main clause; \"there\" refers to the library and closes the sentence.",
    difficulty: "standard",
  },
  {
    id: "bs-ask-someone-to",
    answer: ["The professor", "asked us", "to submit", "our drafts", "by Friday."],
    skill: "Verb pattern: ask + object + infinitive",
    hint: "\"Ask\" takes an object before the infinitive; the deadline phrase comes last.",
    explanation: "The pattern is \"ask\" + person (\"us\") + \"to\" + verb (\"submit\"). The object \"our drafts\" follows the verb, and \"by Friday\" gives the deadline.",
    difficulty: "standard",
  },
  {
    id: "bs-not-only-inversion",
    answer: ["Not only", "did the storm", "damage the roof,", "but it also", "flooded", "the basement."],
    skill: "Inversion with \"not only ... but also\"",
    hint: "After a fronted \"Not only,\" the auxiliary \"did\" comes before the subject; the second part uses \"but it also\" plus a past-tense verb.",
    explanation: "Fronted negative expressions like \"Not only\" trigger subject–auxiliary inversion: \"did the storm damage.\" The paired phrase \"but it also\" introduces the second past-tense verb \"flooded.\"",
    difficulty: "hard",
  },
  {
    id: "bs-relative-clause",
    answer: ["The study,", "which was published", "last month,", "suggests", "that regular exercise", "improves memory."],
    skill: "Non-defining relative clause + reported idea",
    hint: "The \"which\" clause is extra information set off by commas; the main verb is \"suggests,\" followed by a \"that\" clause.",
    explanation: "\"Which was published last month\" is a non-essential relative clause, so it is enclosed in commas. The main verb \"suggests\" introduces the \"that\" clause with its own subject \"regular exercise\" and verb \"improves.\"",
    difficulty: "standard",
  },
  {
    id: "bs-gerund-subject",
    answer: ["Walking", "to campus", "every morning", "helps me", "concentrate", "during lectures."],
    skill: "Gerund as subject",
    hint: "A gerund subject takes a singular verb; \"help\" is followed by an object and the bare infinitive \"concentrate.\"",
    explanation: "\"Walking to campus every morning\" acts as one gerund subject, so it takes the singular verb \"helps.\" The pattern \"help someone (to) do something\" gives \"helps me concentrate,\" and the time phrase comes last.",
    difficulty: "standard",
  },
  {
    id: "bs-object-relative",
    answer: ["The article", "that I recommended", "was written", "by a biologist", "from Norway."],
    skill: "Relative clause + passive voice",
    hint: "The main verb is the passive \"was written by\"; the person who wrote it is not the subject of the relative clause.",
    explanation: "\"That I recommended\" modifies \"The article.\" The main clause is passive: \"was written by a biologist,\" with \"from Norway\" describing the biologist.",
    difficulty: "standard",
  },
  {
    id: "bs-past-perfect-time-clause",
    answer: ["By the time", "we arrived", "at the station,", "the train", "had already left."],
    skill: "Past perfect with \"by the time\"",
    hint: "The earlier event uses \"had\" + past participle; the later event uses the simple past.",
    explanation: "\"By the time we arrived\" sets a later past moment. The train left before that moment, so it takes the past perfect \"had already left.\"",
    difficulty: "standard",
  },
  {
    id: "bs-negative-inversion",
    answer: ["Never have I", "seen such an", "impressive", "presentation."],
    skill: "Inversion after \"Never\"",
    hint: "\"Never\" at the start forces the question word order \"have I,\" not \"I have.\"",
    explanation: "When a negative adverb like \"Never\" begins a sentence, the auxiliary comes before the subject: \"Never have I seen.\" Use \"an\" before the vowel sound in \"impressive.\"",
    difficulty: "hard",
  },
  {
    id: "bs-plan-to-infinitive",
    answer: ["The city plans", "to plant", "two hundred trees", "along the river", "before next summer."],
    skill: "Verb pattern: plan + infinitive",
    hint: "Begin with the subject and verb; the object comes after the infinitive \"to plant,\" and the deadline closes the sentence.",
    explanation: "\"Plan\" is followed by the infinitive \"to plant.\" The object \"two hundred trees\" follows it, then the place and the time deadline.",
    difficulty: "standard",
  },
  {
    id: "bs-reduced-relative",
    answer: ["Students who", "review their notes", "regularly", "tend to perform", "better on exams."],
    skill: "Relative clause + \"tend to\"",
    hint: "\"Who\" refers to \"Students,\" so the verb must be plural; keep \"regularly\" close to the verb it modifies.",
    explanation: "The clause \"who review their notes regularly\" modifies \"Students.\" The main verb is the plural \"tend,\" followed by the infinitive \"to perform.\"",
    difficulty: "standard",
  },
  {
    id: "bs-it-is-important-for",
    answer: ["It is important", "for new students", "to register", "for classes", "as early as possible."],
    skill: "Dummy \"It\" + infinitive",
    hint: "Use the pattern \"It is\" + adjective + \"for someone\" + \"to\" + verb.",
    explanation: "\"It\" is a placeholder subject; \"for new students\" names who the advice applies to, and the infinitive \"to register\" is the real subject. The object and time phrase follow.",
    difficulty: "standard",
  },
  {
    id: "bs-non-defining-relative",
    answer: ["The museum's new exhibit,", "which opens", "next week,", "features", "paintings", "by local artists."],
    skill: "Non-defining relative clause",
    hint: "The \"which\" clause adds extra information and is wrapped in commas; the main verb is \"features.\"",
    explanation: "\"Which opens next week\" is extra information set off by commas. Removing it leaves the complete main clause \"The museum's new exhibit features paintings by local artists.\"",
    difficulty: "hard",
  },
  {
    id: "bs-neither-nor",
    answer: ["Neither the students", "nor the teacher", "was satisfied", "with the", "new schedule."],
    skill: "Agreement with \"neither ... nor\"",
    hint: "With \"neither ... nor,\" the verb agrees with the noun closest to it — \"the teacher.\"",
    explanation: "The subject closest to the verb is the singular \"the teacher,\" so the verb is \"was satisfied.\" The phrase \"with the new schedule\" completes the sentence.",
    difficulty: "hard",
  },
];

export const BUILD_SENTENCE_BY_ID: Map<string, BuildSentenceItem> = new Map(
  BUILD_SENTENCE_BANK.map((item) => [item.id, item]),
);
