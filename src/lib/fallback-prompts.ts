import type {
  Difficulty,
  DiscussionPrompt,
  DiscussionTopic,
  EmailPrompt,
  Prompt,
  PromptFingerprint,
  PromptSummary,
  TaskType,
} from "./types";
import { fingerprintPrompt, hasSignificantOverlap } from "./dedupe";

/**
 * Built-in ORIGINAL prompt bank used when no LLM key is configured on the
 * server (or when the LLM is unreachable), so the app stays usable in offline
 * / demo mode. All scenarios, names, courses, and questions below were written
 * from scratch for this app and do not copy any ETS item or test-prep source.
 *
 * When LLM_API_KEY + QUESTION_MODEL are configured, /api/generate-prompt uses
 * the AI generator instead and never touches this bank.
 */

export const EMAIL_PROMPT_BANK: EmailPrompt[] = [
  {
    type: "email",
    category: "request information",
    setting: "academic",
    recipient: "library staff",
    situation:
      "You are writing a research paper on local labor history and need to use the library's special collections room this weekend. The online calendar shows conflicting opening hours, so you need to confirm the schedule before you travel across town.",
    instructions: [
      "Explain which materials you need to consult during your visit.",
      "Ask whether the special collections room will be open on Saturday afternoon, and at what times.",
      "Request the name and email address of a staff member who can confirm your reservation.",
    ],
    difficulty: "standard",
    time_limit_seconds: 420,
  },
  {
    type: "email",
    category: "request an extension",
    setting: "academic",
    recipient: "Professor Lindqvist",
    situation:
      "You have been ill for three days and cannot finish the lab report that is due on Monday at 5 p.m. You have already completed the data table and the graph, but the analysis is not done.",
    instructions: [
      "Explain why you need more time to finish the lab report.",
      "Request a specific new deadline of Wednesday at 5 p.m.",
      "Describe which parts of the report are already complete.",
    ],
    difficulty: "standard",
    time_limit_seconds: 420,
  },
  {
    type: "email",
    category: "report a problem",
    setting: "academic",
    recipient: "the campus bookstore",
    situation:
      "You ordered a required chemistry textbook online from the campus bookstore. The package arrived yesterday, but the back cover is torn and pages 210 to 240 are missing. Your first assignment using the book is due this Friday.",
    instructions: [
      "Describe the damage to the textbook and which pages are missing.",
      "Request a replacement copy or a full refund before Friday's assignment.",
      "Suggest one practical way the bookstore can collect the damaged book from you.",
    ],
    difficulty: "standard",
    time_limit_seconds: 420,
  },
  {
    type: "email",
    category: "apologize for a mistake",
    setting: "social",
    recipient: "your group project partner",
    situation:
      "You accidentally uploaded the group's draft to the course website before your partner had added the citations. The version now visible to the professor is incomplete, and the final draft is due tomorrow at noon.",
    instructions: [
      "Apologize for uploading the incomplete draft before checking with your partner.",
      "Explain exactly what information was missing from the version you sent.",
      "Suggest how the two of you can fix the mistake before the professor reviews the draft.",
    ],
    difficulty: "standard",
    time_limit_seconds: 420,
  },
  {
    type: "email",
    category: "decline an invitation",
    setting: "social",
    recipient: "the club president",
    situation:
      "The president of the photography club has invited you to give a short talk at the club's annual exhibition next month. You will be traveling abroad with your family from May 12 to May 20 and cannot attend the event.",
    instructions: [
      "Thank the club president for the invitation to speak at the exhibition.",
      "Decline the invitation and explain why you will be out of the country from May 12 to May 20.",
      "Recommend another photography student who could give the talk instead.",
    ],
    difficulty: "standard",
    time_limit_seconds: 420,
  },
  {
    type: "email",
    category: "recommend someone",
    setting: "academic",
    recipient: "your employer",
    situation:
      "Your employer is choosing one junior staff member to lead a new client project and has asked for your opinion. A colleague named Priya, who joined the company eight months ago, is interested in the role.",
    instructions: [
      "Recommend Priya for the project and name two of her specific strengths.",
      "Describe one situation in which she solved a difficult problem for a client.",
      "Offer to answer any questions your employer has about her work.",
    ],
    difficulty: "hard",
    time_limit_seconds: 420,
  },
  {
    type: "email",
    category: "invite someone",
    setting: "social",
    recipient: "a classmate",
    situation:
      "You are organizing a farewell dinner for the exchange students in your program. The dinner will be held at the International House on Friday at 6:30 p.m., and you are hoping your classmate Jonah can join.",
    instructions: [
      "Invite Jonah to the farewell dinner and give the date, time, and place.",
      "Explain why you think Jonah would enjoy meeting the exchange students.",
      "Ask Jonah to reply by Wednesday so you can confirm the number of guests.",
    ],
    difficulty: "standard",
    time_limit_seconds: 420,
  },
  {
    type: "email",
    category: "give feedback",
    setting: "academic",
    recipient: "a conference organizer",
    situation:
      "You attended a student research conference last week and joined a workshop on presenting data clearly. The organizer has emailed all attendees asking for feedback on the workshop.",
    instructions: [
      "Describe one part of the workshop that helped you present your own data more clearly.",
      "Suggest one specific change that would improve the workshop for future students.",
      "Thank the organizer for offering the workshop and explain what you will use in your next class presentation.",
    ],
    difficulty: "standard",
    time_limit_seconds: 420,
  },
  {
    type: "email",
    category: "ask to change a schedule",
    setting: "academic",
    recipient: "your teaching assistant",
    situation:
      "You have been assigned to a 9 a.m. chemistry lab on Thursdays, but your job at the campus library requires you to work every Thursday morning. You need to move to another lab section to keep both commitments.",
    instructions: [
      "Explain why the Thursday 9 a.m. lab conflicts with your campus library job.",
      "Request a transfer to the Wednesday 2 p.m. lab section and mention the course code CHEM 204.",
      "Ask whether you need to complete any forms before the add deadline on Friday.",
    ],
    difficulty: "standard",
    time_limit_seconds: 420,
  },
  {
    type: "email",
    category: "follow up on an application",
    setting: "academic",
    recipient: "your study-abroad advisor",
    situation:
      "You submitted an application for the Madrid study-abroad scholarship on March 3 and have not received a reply. The program orientation is in six weeks, and you need to know whether to pay your deposit.",
    instructions: [
      "Explain that you applied for the Madrid scholarship on March 3 and have not heard back.",
      "Ask when the selection committee expects to announce its decision.",
      "Request confirmation that your application file is complete.",
    ],
    difficulty: "hard",
    time_limit_seconds: 420,
  },
  {
    type: "email",
    category: "complain politely about a service",
    setting: "academic",
    recipient: "the dormitory manager",
    situation:
      "The two laundry machines on the third floor of your dormitory have been out of order for almost two weeks. Several residents have had to take their laundry to a laundromat two blocks away, and you have paid for three trips this month.",
    instructions: [
      "Describe how long the laundry machines have been broken and how this has affected residents.",
      "Request that a technician repair the machines or that the dormitory provide temporary access to another floor.",
      "Suggest a way to keep residents informed about the repair schedule.",
    ],
    difficulty: "hard",
    time_limit_seconds: 420,
  },
  {
    type: "email",
    category: "propose a solution to a group problem",
    setting: "social",
    recipient: "your landlord",
    situation:
      "The shared recycling bins behind your apartment building overflow within two days because the pickup company only collects once every two weeks. You and your roommates want to propose a practical fix before the city issues a warning.",
    instructions: [
      "Explain why the current two-week recycling pickup schedule is not working.",
      "Propose that the landlord request weekly pickup and add one more recycling bin.",
      "Suggest a simple duty schedule for the four tenants until the new arrangement starts.",
    ],
    difficulty: "hard",
    time_limit_seconds: 420,
  },
];

export const DISCUSSION_PROMPT_BANK: { topic: DiscussionTopic; prompt: DiscussionPrompt }[] = [
  {
    topic: "education",
    prompt: {
      type: "discussion",
      course: "Introduction to Educational Psychology",
      professor_post:
        "Some universities now record lectures and post them online. Do recorded lectures improve learning more than live classes? Explain your view.",
      student_posts: [
        {
          name: "Hana",
          post: "Recorded lectures help students like me who work part-time jobs and cannot always attend class at the scheduled hour. They also let us pause and rewatch difficult explanations, which I think improves understanding.",
        },
        {
          name: "Devon",
          post: "I think live classes are more valuable because students stay focused when they know an instructor can call on them. Recorded lectures are too easy to skip or watch while doing something else.",
        },
      ],
      difficulty: "standard",
      time_limit_seconds: 600,
      min_words: 100,
    },
  },
  {
    topic: "technology",
    prompt: {
      type: "discussion",
      course: "Introduction to Communication Technology",
      professor_post:
        "Many schools now allow students to use AI writing assistants for homework if they credit them. Do you think AI assistants should be allowed for school assignments? Why or why not?",
      student_posts: [
        {
          name: "Mina",
          post: "I support allowing AI assistants because they can help students brainstorm ideas and check grammar, much like a tutor would. Students still have to decide whether the ideas are useful and whether the facts are right.",
        },
        {
          name: "Lucas",
          post: "I disagree because students may stop practicing the writing skills they need later. Allowing AI too early makes it harder for teachers to know what a student can actually do alone.",
        },
      ],
      difficulty: "standard",
      time_limit_seconds: 600,
      min_words: 100,
    },
  },
  {
    topic: "environment",
    prompt: {
      type: "discussion",
      course: "Introduction to Environmental Policy",
      professor_post:
        "Some grocery chains have started charging a small fee for single-use plastic bags. Is a bag fee an effective way to reduce plastic waste, or are there better approaches? Explain your view.",
      student_posts: [
        {
          name: "Aisha",
          post: "A small fee works because people change their habits when they have to pay. In my hometown, shoppers quickly started bringing reusable bags after stores began charging for plastic ones.",
        },
        {
          name: "Peter",
          post: "I think the fee mostly annoys shoppers and does little to help the environment. A better approach is to require stores to offer paper or reusable alternatives at a low price.",
        },
      ],
      difficulty: "hard",
      time_limit_seconds: 600,
      min_words: 100,
    },
  },
  {
    topic: "economics",
    prompt: {
      type: "discussion",
      course: "Principles of Microeconomics",
      professor_post:
        "Some economists argue that cities should pay for free public Wi-Fi in downtown areas. Do you think free public Wi-Fi is a wise use of public money? Why or why not?",
      student_posts: [
        {
          name: "Noor",
          post: "Free public Wi-Fi helps small businesses and students who cannot afford mobile data. In my city, the public library's free Wi-Fi is always crowded, which shows there is real demand.",
        },
        {
          name: "Samuel",
          post: "I think the money would be better spent on other services such as parks and road repairs. Most people already have mobile data plans, and the city would still have to pay for maintenance and security.",
        },
      ],
      difficulty: "standard",
      time_limit_seconds: 600,
      min_words: 100,
    },
  },
  {
    topic: "health",
    prompt: {
      type: "discussion",
      course: "Introduction to Public Health",
      professor_post:
        "Some countries are considering taxes on sugary drinks to reduce health problems. Do such taxes change people's behavior in a meaningful way, or do they mainly burden shoppers? Explain your view.",
      student_posts: [
        {
          name: "Rosa",
          post: "Taxes on sugary drinks can improve health because price changes shape daily habits. One country saw purchases of sugary drinks fall after it introduced a tax, and the money funded clean water projects.",
        },
        {
          name: "Ben",
          post: "I am skeptical because these taxes hit lower-income families the hardest and may push them toward other cheap snacks. Better labels or free drinking fountains might reduce sugar consumption without raising costs.",
        },
      ],
      difficulty: "hard",
      time_limit_seconds: 600,
      min_words: 100,
    },
  },
  {
    topic: "public policy",
    prompt: {
      type: "discussion",
      course: "Introduction to Public Policy",
      professor_post:
        "Some cities allow residents to vote online in local elections. Would online voting strengthen local democracy? Why or why not?",
      student_posts: [
        {
          name: "Valerie",
          post: "Online voting would help turnout among working adults and people with disabilities who cannot easily get to a polling station. More people participating is good for local democracy.",
        },
        {
          name: "Ken",
          post: "I worry about security and fairness because not every neighborhood has reliable internet. An online system could also fail on election day, and some voters might not be counted.",
        },
      ],
      difficulty: "standard",
      time_limit_seconds: 600,
      min_words: 100,
    },
  },
  {
    topic: "media",
    prompt: {
      type: "discussion",
      course: "Media and Society",
      professor_post:
        "Many people now get their news mainly from social media instead of newspapers or television. Does this trend make people better informed? Why or why not?",
      student_posts: [
        {
          name: "Tara",
          post: "Social media lets people see news from many sources quickly, including voices that traditional outlets ignore. It can make people better informed if they follow reliable accounts.",
        },
        {
          name: "Omar",
          post: "I think short social media posts make people less informed because they usually read only headlines. Newspapers and TV report stories more carefully and check facts before publishing.",
        },
      ],
      difficulty: "standard",
      time_limit_seconds: 600,
      min_words: 100,
    },
  },
  {
    topic: "work",
    prompt: {
      type: "discussion",
      course: "Organizational Behavior",
      professor_post:
        "Some companies have replaced annual performance ratings with frequent informal check-ins between managers and employees. Which approach do you think is better for employees? Explain your view.",
      student_posts: [
        {
          name: "Grace",
          post: "Frequent check-ins are better because employees receive feedback while they can still change their work. Annual ratings often feel like a surprise and do little to help people improve.",
        },
        {
          name: "Julian",
          post: "Annual ratings are fairer because they use the same standards for everyone, while informal check-ins depend on how much a manager happens to notice. Regular feedback can also turn into extra meetings that take time from actual work.",
        },
      ],
      difficulty: "hard",
      time_limit_seconds: 600,
      min_words: 100,
    },
  },
  {
    topic: "science",
    prompt: {
      type: "discussion",
      course: "Introduction to Research Methods",
      professor_post:
        "Should governments require scientists to share the data from publicly funded research? Why or why not?",
      student_posts: [
        {
          name: "Zoe",
          post: "Sharing data is important because taxpayers pay for the research, and other scientists can check the results. In my class, students found an error in a study only because the authors posted their data.",
        },
        {
          name: "Miguel",
          post: "Requiring all data to be shared could be unfair to researchers who spent years collecting it. Some data also includes private medical records that should stay protected, so sharing needs careful rules.",
        },
      ],
      difficulty: "hard",
      time_limit_seconds: 600,
      min_words: 100,
    },
  },
  {
    topic: "history",
    prompt: {
      type: "discussion",
      course: "History of Modern Cities",
      professor_post:
        "When old buildings in a city center are unsafe, should the city preserve them for their historical value or replace them with newer buildings? Explain your view.",
      student_posts: [
        {
          name: "Ivy",
          post: "Cities should preserve old buildings when possible because they tell the story of the neighborhood. My city restored an old train station, and it is now the most visited place downtown.",
        },
        {
          name: "Henry",
          post: "Safety should come first, so unsafe buildings should be replaced quickly. New buildings can include some historical details, but people need affordable housing and modern services now.",
        },
      ],
      difficulty: "standard",
      time_limit_seconds: 600,
      min_words: 100,
    },
  },
  {
    topic: "culture",
    prompt: {
      type: "discussion",
      course: "Museums and Communities",
      professor_post:
        "Some museums offer free admission on one day each month, while others charge a small fee every day. Which policy better serves a city's residents? Explain your view.",
      student_posts: [
        {
          name: "Leah",
          post: "Free admission days make museums accessible to families who would otherwise not go. The crowds show that people want to visit but cannot pay the full price.",
        },
        {
          name: "Andre",
          post: "A small fee every day keeps museums open and less crowded, which benefits everyone. Free days usually attract huge crowds, so visitors cannot actually see the exhibits comfortably.",
        },
      ],
      difficulty: "hard",
      time_limit_seconds: 600,
      min_words: 100,
    },
  },
  {
    topic: "transport",
    prompt: {
      type: "discussion",
      course: "Introduction to Urban Transportation",
      professor_post:
        "Several cities are considering banning private cars from their historic centers to reduce pollution. Is a car-free city center worth the inconvenience to drivers? Explain your view.",
      student_posts: [
        {
          name: "Elif",
          post: "A car-free center is worth it because the air becomes cleaner and streets become safer for children and older adults. In my city, shops also gained customers after a nearby street was closed to cars.",
        },
        {
          name: "Daniel",
          post: "I think a ban is unfair to people who must drive for work or health reasons. A better step is to limit delivery hours and add park-and-ride lots before banning all cars.",
        },
      ],
      difficulty: "hard",
      time_limit_seconds: 600,
      min_words: 100,
    },
  },
];

export interface BuiltinPickRequest {
  task_type: TaskType;
  category?: string;
  topic?: string;
  difficulty?: Difficulty;
  seed: number;
}

/**
 * Picks a built-in prompt that (1) matches the requested task and, when
 * possible, the requested category/topic and difficulty, and (2) does not
 * overlap the recent prompt history. Deterministic for a given seed.
 */
export function pickBuiltinPrompt(
  request: BuiltinPickRequest,
  recent: PromptSummary[] = [],
  fingerprints: PromptFingerprint[] = [],
): Prompt | null {
  const isEmail = request.task_type === "email";
  const entries: { prompt: Prompt; tag: string; difficulty: Difficulty }[] = isEmail
    ? EMAIL_PROMPT_BANK.map((prompt) => ({ prompt, tag: prompt.category, difficulty: prompt.difficulty }))
    : DISCUSSION_PROMPT_BANK.map((entry) => ({
        prompt: entry.prompt,
        tag: entry.topic,
        difficulty: entry.prompt.difficulty,
      }));
  if (entries.length === 0) return null;

  const wantedTag = isEmail ? request.category : request.topic;
  const difficultyPool = entries.filter(
    (e) => !request.difficulty || e.difficulty === request.difficulty,
  );
  const base = difficultyPool.length > 0 ? difficultyPool : entries;

  // Preferred tag first, then the remaining entries; rotate by seed so "New prompt" varies.
  const ordered = [
    ...base.filter((e) => e.tag === wantedTag),
    ...base.filter((e) => e.tag !== wantedTag),
  ];
  const offset = Math.abs(Math.trunc(request.seed)) % ordered.length;
  const rotated = [...ordered.slice(offset), ...ordered.slice(0, offset)];

  const recentFingerprints = new Set(fingerprints.map((f) => f.fingerprint));
  const fresh = rotated.find((e) => !hasSignificantOverlap(e.prompt, recent, fingerprints));
  if (fresh) return fresh.prompt;

  const notExact = rotated.find((e) => !recentFingerprints.has(fingerprintPrompt(e.prompt)));
  if (notExact) return notExact.prompt;

  return rotated[0]?.prompt ?? null;
}
