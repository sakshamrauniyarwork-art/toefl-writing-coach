/**
 * Original offline Speaking content for the 2026 TOEFL iBT practice exam.
 *
 * Two task types, matching the official blueprint:
 * - Listen and Repeat: hear one sentence, then repeat it accurately (7 items).
 * - Take an Interview: hear a scenario and four questions; answer each one
 *   with a clear, developed spoken response (4 items in one set).
 *
 * Every sentence, scenario, question, and model answer was written from
 * scratch for this app. Nothing is copied from ETS audio, scripts, or items.
 * Audio is rendered with the browser's SpeechSynthesis; nothing is stored.
 */

export interface ListenRepeatItem {
  id: string;
  /** The sentence the student hears once and repeats. */
  text: string;
  /** Pronunciation or rhythm focus for practice. */
  focus: string;
  /** Strategy hint shown after the item in the report. */
  tip: string;
  difficulty: "standard" | "hard";
}

export interface InterviewQuestion {
  id: string;
  question: string;
  /** What a strong answer should include. */
  hint: string;
  /**
   * Curated content words (lemmas/synonyms) an on-topic answer is likely to
   * use. Used only by the offline practice rater to estimate relevance.
   */
  keywords: string[];
  /** Original model answer for study after the exam. */
  model_answer: string;
}

export interface InterviewSet {
  id: string;
  title: string;
  /** Who is interviewing the student. */
  role: string;
  /** Short scenario played or shown before Question 1. */
  scenario: string;
  questions: [InterviewQuestion, InterviewQuestion, InterviewQuestion, InterviewQuestion];
  difficulty: "standard" | "hard";
}

export const LISTEN_REPEAT_BANK: ListenRepeatItem[] = [
  {
    id: "lr-library-friday",
    text: "The library will close early on Friday for a staff meeting.",
    focus: "Clear final consonants and the /kl/ sound in \"close\" and \"early\".",
    tip: "Chunk the sentence into \"The library will close early\" + \"on Friday\" + \"for a staff meeting,\" keeping stress on CLOSE, EARLY, FRI, and MEET.",
    difficulty: "standard",
  },
  {
    id: "lr-bring-questions",
    text: "If you finish the reading before class, bring two questions to discuss.",
    focus: "Rising then falling intonation across the \"If\" clause.",
    tip: "Pause slightly after \"before class,\" and link \"bring two\" smoothly rather than saying each word separately.",
    difficulty: "standard",
  },
  {
    id: "lr-samples",
    text: "Most of the samples were collected from the river last summer.",
    focus: "Past passive rhythm: \"were collected\" and the weak \"of\".",
    tip: "Say \"most of the\" quickly as one unit and stress SAM-ples, COL-lect-ed, RI-ver, SUM-mer.",
    difficulty: "standard",
  },
  {
    id: "lr-office-hours",
    text: "The professor suggested that we meet during office hours instead.",
    focus: "Reduced \"that\" and the linking in \"meet during\".",
    tip: "Keep \"that\" short and unstressed; the key information is MEET, OF-fice HOURS, and in-STEAD.",
    difficulty: "standard",
  },
  {
    id: "lr-museum-crowded",
    text: "Although the museum was crowded, we managed to see the entire exhibit.",
    focus: "Contrast stress on \"Although\" and \"entire\".",
    tip: "Hold the first idea as one phrase, pause at the comma, then make your voice fall at \"exhibit.\"",
    difficulty: "hard",
  },
  {
    id: "lr-student-id",
    text: "Please remember to bring your student ID to the advising appointment.",
    focus: "Polite request melody and the letters \"ID.\"",
    tip: "Stress re-MEM-ber, BRING, STU-dent, ap-POINT-ment; say \"I-D\" clearly as two letter names.",
    difficulty: "standard",
  },
  {
    id: "lr-research-team",
    text: "The research team expects the results to be published by December.",
    focus: "Consonant clusters in \"expects\" and \"results\".",
    tip: "Say \"expects the\" without an extra vowel between the /k/ and /s/ sounds; stress ex-PECTS, re-SULTS, pub-lished, De-CEM-ber.",
    difficulty: "hard",
  },
  {
    id: "lr-bicycle",
    text: "Would you mind moving your bicycle so the delivery truck can pass?",
    focus: "Polite question intonation and the \"Would you\" blend.",
    tip: "Blend \"Would you\" into one sound, keep the question rising at \"pass,\" and stress MIND, BI-cy-cle, de-LIV-er-y.",
    difficulty: "standard",
  },
  {
    id: "lr-bike-lanes",
    text: "The city plans to add more bike lanes near the train station.",
    focus: "Linking in \"add more\" and the /tr/ cluster in \"train.\"",
    tip: "Keep the sentence in two smooth parts: \"The city plans to add more bike lanes\" + \"near the train station.\"",
    difficulty: "standard",
  },
  {
    id: "lr-review-notes",
    text: "Students who review their notes regularly tend to remember more.",
    focus: "Chunking the relative clause \"who review their notes regularly\".",
    tip: "Do not pause inside the relative clause; make a small break only before \"tend to remember more.\"",
    difficulty: "hard",
  },
];

export const INTERVIEW_SET_BANK: InterviewSet[] = [
  {
    id: "int-research-topic",
    title: "Choosing a Research Topic",
    role: "academic advisor",
    scenario:
      "You are meeting with your academic advisor to talk about a research paper for your environmental science course. Your advisor asks you about your topic, your preparation so far, and your plan for completing the project.",
    difficulty: "standard",
    questions: [
      {
        id: "int-topic-q1",
        question: "What topic are you considering for your paper, and why does it interest you?",
        hint: "Name the topic in one sentence, then give a concrete reason from your own experience or a class.",
        keywords: ["topic","paper","research","project","considering","consider","subject","study","studying","interest","interested","focus","explore","investigate","effect","effects","affect","affects","important","reason","city","school","students","people","health","environment","technology","education","climate","learning","behavior"],
        model_answer:
          "I'm considering how street trees affect summer temperatures in my city, because my neighborhood has been planting trees along busy roads and I want to find out whether they really make those blocks cooler.",
      },
      {
        id: "int-topic-q2",
        question: "What have you already done to learn more about this topic?",
        hint: "Describe two concrete steps you have taken (reading, data, a conversation) rather than a general plan.",
        keywords: ["already","done","read","reading","learn","learned","article","articles","book","books","research","researched","reviewed","data","website","source","sources","asked","interviewed","observed","collected","checked","visited","spoke","survey","experiment","professor","teacher","expert","information","library","course","class"],
        model_answer:
          "So far I have read two review articles about urban heat, and I compared summer temperature maps from our city's open data portal. I also spoke with a family friend who works for the parks department.",
      },
      {
        id: "int-topic-q3",
        question: "What challenge do you expect to face while researching, and how will you handle it?",
        hint: "Name one realistic obstacle and give a specific alternative or step you will take.",
        keywords: ["challenge","difficulty","problem","obstacle","issue","struggle","handle","plan","solution","solve","overcome","manage","instead","approach","access","data","time","backup","lack","limited","funding","participants","equipment","schedule","difficult"],
        model_answer:
          "The hardest part will probably be finding temperature data for specific streets, so I plan to combine the city's weather stations with a short survey of residents and use satellite data as a backup.",
      },
      {
        id: "int-topic-q4",
        question: "How will you decide whether the topic is narrow enough for the assignment?",
        hint: "Explain a practical test you would use and how your advisor or sources fit in.",
        keywords: ["decide","narrow","enough","topic","assignment","outline","scope","focus","focused","specific","sources","weeks","advisor","professor","question","sections","section","research","paper","test","fit","limit","limits"],
        model_answer:
          "I will outline five pages of possible sections and check whether I can answer each one with sources I can realistically find in four weeks. If the outline keeps growing, I will narrow the paper to one neighborhood.",
      },
    ],
  },
  {
    id: "int-campus-event",
    title: "Planning a Campus Event",
    role: "student activities coordinator",
    scenario:
      "You are the treasurer of a student club and you are meeting with the student activities coordinator to plan an event for this semester. The coordinator wants to understand your idea, your budget, and how you will measure success.",
    difficulty: "standard",
    questions: [
      {
        id: "int-event-q1",
        question: "What event does your club want to organize this semester, and why?",
        hint: "Give the event name and format, then connect it to a clear need on campus.",
        keywords: ["event","club","organize","organizing","host","activity","semester","workshop","festival","market","competition","because","reason","need","students","campus","help","community","raise","money","awareness","charity","sports","music","food","cultural","film","book","clothing","donation","drive"],
        model_answer:
          "Our club wants to host an evening repair café where students bring broken lamps, backpacks, and small appliances, because many students throw away items that only need a simple fix and our campus has no regular repair service.",
      },
      {
        id: "int-event-q2",
        question: "How many people do you expect to attend, and what will they do there?",
        hint: "Give a realistic number and describe the flow of activities in two or three steps.",
        keywords: ["people","attend","attendance","expect","students","participants","visitors","plan","activity","activities","stations","sessions","join","number","hours","workshops","booths","tables","play","watch","learn","make","create","work","buy","perform","present","discuss","games"],
        model_answer:
          "We expect about eighty students over three hours. They will sign in, choose a repair station for electronics, clothing, or bicycles, and work with a volunteer. We will also have a short table with tips for maintaining everyday items.",
      },
      {
        id: "int-event-q3",
        question: "What is the biggest problem in planning the event, and what is your solution?",
        hint: "Name one concrete obstacle and explain a specific fix; if helpful, mention a fallback.",
        keywords: ["problem","challenge","difficulty","biggest","planning","event","solution","solve","plan","budget","volunteers","space","funding","partner","schedule","approach","equipment","speakers","venue","advertise","permission","insurance","training","recruit","cost","money","donations","sponsors","fixed"],
        model_answer:
          "Our biggest problem is finding enough volunteers with repair skills, so we are partnering with the engineering club and a local bike shop. Each partner will send two people and help us train a few student assistants in advance.",
      },
      {
        id: "int-event-q4",
        question: "How will you know afterward whether the event was successful?",
        hint: "Describe one quantitative measure and one qualitative measure.",
        keywords: ["afterward","success","successful","measure","survey","feedback","count","number","goal","attendance","data","rate","participants","compare","evaluate","results","after","happy","satisfied","learned","improved","sign","registration","tickets","waste","costs"],
        model_answer:
          "We will count how many items are repaired and kept instead of discarded, and we will compare that with our waste estimate. We will also ask participants to rate their experience and tell us one thing they learned.",
      },
    ],
  },
  {
    id: "int-campus-transport",
    title: "Improving Campus Transportation",
    role: "campus planning committee member",
    scenario:
      "You are a student representative on the campus planning committee. The committee is collecting student ideas about transportation, and the chair has asked you to describe one change you would support.",
    difficulty: "hard",
    questions: [
      {
        id: "int-transport-q1",
        question: "What transportation problem on campus would you most like to fix, and why?",
        hint: "Describe the problem with one concrete example and explain who it affects.",
        keywords: ["transportation","transport","campus","problem","shuttle","bus","buses","parking","traffic","commute","commuters","fix","because","students","crowded","late","delay","delays","expensive","cost","far","walking","bike","bicycles","roads","sidewalks","safety","accessible","disability","wheelchair","night","evening","weekend"],
        model_answer:
          "The biggest problem is the crowded shuttle between the main campus and the north residence halls. Between eight and nine in the morning, two or three buses pass full, and students who live there often arrive late to lab classes.",
      },
      {
        id: "int-transport-q2",
        question: "What is one solution that has worked in another place or in your experience?",
        hint: "Name a concrete solution and one specific result you know of.",
        keywords: ["solution","worked","another","place","experience","example","high","school","city","district","tried","fixed","improved","changed","stop","route","system","started","program","programme","policy","plan","free","pass","passes","app","bikes","bike","bicycle","bicycles","shuttle","bus","buses","lane","lanes","reservation","reserved","signs","schedule","frequency","electric","online"],
        model_answer:
          "At my high school, the district added a second shuttle stop behind the gym instead of making everyone queue at the main gate. That split the crowd, and the morning buses left almost empty by the second stop.",
      },
      {
        id: "int-transport-q3",
        question: "What would that solution cost or require, and who should pay for it?",
        hint: "Mention a resource need (people, vehicles, or a modest cost) and a reasonable source of funding.",
        keywords: ["cost","costs","require","requires","pay","price","budget","money","funding","fund","fee","fees","driver","drivers","sign","system","city","campus","government","students","university","parking","tax","taxes","donations","sponsor","sponsors","expensive","cheap","afford","vehicles","buses","electric","staff","training","maintenance"],
        model_answer:
          "Adding a stop and an early extra shuttle would mainly require one more driver and a small sign-up system. The campus could cover it from parking fees, since better shuttle service may convince more students to leave their cars at home.",
      },
      {
        id: "int-transport-q4",
        question: "How would you persuade students who disagree with your idea?",
        hint: "Acknowledge their concern first, then answer it with evidence or a compromise.",
        keywords: ["persuade","disagree","students","concern","trial","data","evidence","listen","compromise","show","convince","oppose","argue","proposal","pilot","committee","because","understand","survey","results","numbers","facts","benefits","cost","cheaper","temporary","test","opinions","opposite"],
        model_answer:
          "Some commuters will say an extra shuttle wastes money on a route that only serves residence halls. I would show them the morning boarding counts and propose a six-week trial, so the committee can stop the extra bus if it runs mostly empty.",
      },
    ],
  },
];

export const LISTEN_REPEAT_BY_ID: Map<string, ListenRepeatItem> = new Map(
  LISTEN_REPEAT_BANK.map((item) => [item.id, item]),
);

export const INTERVIEW_SET_BY_ID: Map<string, InterviewSet> = new Map(
  INTERVIEW_SET_BANK.map((set) => [set.id, set]),
);
