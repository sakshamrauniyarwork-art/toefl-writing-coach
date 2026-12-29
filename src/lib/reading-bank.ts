/**
 * Original offline Reading content for the 2026 TOEFL iBT practice exam.
 *
 * Every passage and question below was written from scratch for this app.
 * None of it is copied or adapted from an ETS test item or a commercial
 * test-preparation source. Task formats follow the official 2026 blueprint
 * (Complete the Words, Read in Daily Life, Read an Academic Passage).
 */

export interface CompleteWordsBlank {
  /** Unique within its passage, e.g. "b1". */
  id: string;
  /** Letters printed before the gap; the student types the missing letters or the whole word. */
  prefix: string;
  /** Full correct word (lowercase). */
  answer: string;
}

export interface CompleteWordsPassage {
  id: string;
  title: string;
  /** Passage text with {{blankId}} markers. */
  text: string;
  blanks: CompleteWordsBlank[];
  difficulty: "standard" | "hard";
}

export interface ReadingMcq {
  id: string;
  prompt: string;
  options: string[];
  /** Index into options. */
  answer: number;
  explanation: string;
  skill: string;
}

export interface DailyLifeSet {
  id: string;
  format: "email" | "notice" | "text message" | "flyer" | "schedule";
  title: string;
  text: string;
  /** 2–3 questions, matching the official 2-item and 3-item sets. */
  questions: ReadingMcq[];
  difficulty: "standard" | "hard";
}

export interface AcademicPassage {
  id: string;
  title: string;
  discipline: string;
  text: string;
  questions: ReadingMcq[];
  difficulty: "standard" | "hard";
}

export const COMPLETE_WORDS_BANK: CompleteWordsPassage[] = [
  {
    id: "cw-library-hours",
    title: "Library Extends Evening Hours",
    difficulty: "standard",
    text: "Beginning next Monday, the university library will remain open until midnight on weekdays during the final exam period. The change is a temporary {{b1}} of the library's regular schedule, which usually ends at ten o'clock. Students will be able to {{b2}} a study room for two hours at a time through the library website. Because group work is common before exams, the third floor will also offer six small rooms that can be {{b3}} online. A short {{b4}} at the entrance will ask students how they use the late-night space, and the results will help the library decide whether to keep the longer hours next semester. Library staff members are also preparing a list of {{b5}} databases and citation guides for students who need research help after the reference desk closes.",
    blanks: [
      { id: "b1", prefix: "ext", answer: "extension" },
      { id: "b2", prefix: "res", answer: "reserve" },
      { id: "b3", prefix: "book", answer: "booked" },
      { id: "b4", prefix: "sur", answer: "survey" },
      { id: "b5", prefix: "onl", answer: "online" },
    ],
  },
  {
    id: "cw-bee-dance",
    title: "How Honeybees Share Directions",
    difficulty: "standard",
    text: "When a honeybee finds a rich source of nectar, it returns to the hive and performs a special movement known as the waggle dance. Scientists have long believed that the dance {{b1}} both the direction and the distance of the food to other workers. The angle of the dance relative to the {{b2}} indicates the direction of the food in relation to the sun. The length of the waggle phase gives the {{b3}} from the hive, while the speed of the return movements may also carry information about the quality of the food. Recent studies show that bees can even adjust their dances when they encounter obstacles, {{b4}} that they combine incoming sensory information with their own experience. This {{b5}} suggests that the dance is not a fixed instinct but a flexible form of communication.",
    blanks: [
      { id: "b1", prefix: "comm", answer: "communicates" },
      { id: "b2", prefix: "vert", answer: "vertical" },
      { id: "b3", prefix: "dist", answer: "distance" },
      { id: "b4", prefix: "sugg", answer: "suggesting" },
      { id: "b5", prefix: "evid", answer: "evidence" },
    ],
  },
  {
    id: "cw-plaza",
    title: "A New Pedestrian Plaza",
    difficulty: "standard",
    text: "Last spring, the city closed two blocks of Market Street to cars and turned the area into a pedestrian plaza. Workers removed the old asphalt and planted trees along the sidewalks, and benches were placed in the center for people who want to rest. At first, some shop owners worried that the change would {{b1}} customers, but a survey conducted three months later found that sales had actually risen. The plaza now hosts a weekly farmers' market, and nearby restaurants have added outdoor tables. City planners say the project was {{b2}} designed to be temporary so that residents could test the idea before the city spent more money. If the plaza {{b3}} to attract visitors next year, the city plans to make the arrangement permanent. A final report will also examine whether air quality near the plaza has {{b4}}, and whether people who live {{b5}} use the space regularly.",
    blanks: [
      { id: "b1", prefix: "red", answer: "reduce" },
      { id: "b2", prefix: "init", answer: "initially" },
      { id: "b3", prefix: "cont", answer: "continues" },
      { id: "b4", prefix: "impr", answer: "improved" },
      { id: "b5", prefix: "near", answer: "nearby" },
    ],
  },
  {
    id: "cw-sleep-memory",
    title: "Sleep and Memory",
    difficulty: "standard",
    text: "Most people know that sleep improves mood and energy, but researchers are also learning how it affects memory. During deep sleep, the brain appears to replay patterns of activity that occurred during the day. This process helps {{b1}} new information and connect it with knowledge that is already stored. In one experiment, students learned a list of word pairs in the afternoon and were tested the next morning. Those who slept between the two sessions {{b2}} more pairs correctly than students who stayed awake. The researchers also found that participants who spent more time in deep sleep showed stronger activity in the part of the brain that handles spatial memory. These findings do not mean that a single night of sleep can make up for weeks of poor study habits, but they do {{b3}} that sleep is an active part of learning. Experts advise students to review material before going to bed and to keep a regular sleep {{b4}}. They also warn that pulling an all-nighter before an exam often {{b5}} performance rather than improving it.",
    blanks: [
      { id: "b1", prefix: "con", answer: "consolidate" },
      { id: "b2", prefix: "rec", answer: "recalled" },
      { id: "b3", prefix: "ind", answer: "indicate" },
      { id: "b4", prefix: "sch", answer: "schedule" },
      { id: "b5", prefix: "red", answer: "reduces" },
    ],
  },
  {
    id: "cw-museum",
    title: "Designing a Museum Exhibit",
    difficulty: "hard",
    text: "When a museum creates a new exhibit, curators must decide not only what objects to display but also how visitors will move through the space. In a recent exhibit about ancient trade routes, the galleries were arranged along a {{b1}} path so that visitors could follow the journey of goods from one region to the next. Objects were placed in glass cases at different heights, and {{b2}} text was kept short so that people could read it without crowding the display. The designers also added a large map on the wall and a short video showing how a ship was loaded in ancient times. Near the exit, an {{b3}} station invited guests to answer a question about which trade good they would have chosen. Exit surveys showed that most {{b4}} remembered the map and the video better than the written labels. The museum now plans to use more {{b5}} displays in future exhibits because they seem to help people connect individual objects with the larger story.",
    blanks: [
      { id: "b1", prefix: "circ", answer: "circular" },
      { id: "b2", prefix: "expl", answer: "explanatory" },
      { id: "b3", prefix: "inter", answer: "interactive" },
      { id: "b4", prefix: "vis", answer: "visitors" },
      { id: "b5", prefix: "multi", answer: "multimedia" },
    ],
  },
  {
    id: "cw-soil",
    title: "Cover Crops and Soil Health",
    difficulty: "hard",
    text: "For decades, farmers in many regions have planted cover crops such as clover and rye after the main harvest. Unlike a bare field, a field covered with these plants can absorb heavy rain, which reduces soil {{b1}} and keeps fertilizer from washing into nearby streams. The roots of cover crops loosen the soil and create small channels that help water move deeper into the ground. When the plants are later cut and left on the field, they break down slowly and release {{b2}} for the next crop. Some farmers were initially reluctant to try cover crops because seed and planting cost money and time. However, long-term studies show that healthy soil can {{b3}} water more effectively during dry periods, which may protect yields. Researchers are now testing how different mixtures of plants {{b4}} with local soil types and weather. They hope the results will help farmers choose a mixture that provides the greatest {{b5}} for their particular fields.",
    blanks: [
      { id: "b1", prefix: "ero", answer: "erosion" },
      { id: "b2", prefix: "nutr", answer: "nutrients" },
      { id: "b3", prefix: "ret", answer: "retain" },
      { id: "b4", prefix: "inte", answer: "interact" },
      { id: "b5", prefix: "bene", answer: "benefit" },
    ],
  },
  {
    id: "cw-river-cleanup",
    title: "River Cleanup Volunteers",
    difficulty: "standard",
    text: "On the first Saturday of June, more than a hundred {{b1}} gathered along the banks of the Willow River for the city's annual cleanup. Participants were divided into teams of five, and each team was given gloves, reusable bags, and a map of the area assigned to them. By noon, the groups had {{b2}} more than forty bags of litter, including plastic bottles, food wrappers, and several old tires. A local bakery donated sandwiches and fruit for lunch, and a nearby café provided free water for everyone who brought a reusable bottle. This year, the event was {{b3}} at the community center, which made it easier for older residents and families with young children to join. Organizers say the cleanup is about more than collecting trash; they hope it will remind people to reduce waste throughout the year. A short presentation after lunch explained how storm drains carry litter directly to the river, and volunteers were asked to share the information with neighbors. According to the coordinator, the most {{b4}} result of the day was the number of first-time volunteers. She also noted that the city plans to install more recycling bins along the river so that visitors have a convenient way to {{b5}} of their bottles and cans.",
    blanks: [
      { id: "b1", prefix: "vol", answer: "volunteers" },
      { id: "b2", prefix: "coll", answer: "collected" },
      { id: "b3", prefix: "host", answer: "hosted" },
      { id: "b4", prefix: "encour", answer: "encouraging" },
      { id: "b5", prefix: "disp", answer: "dispose" },
    ],
  },
  {
    id: "cw-roman-concrete",
    title: "Why Roman Concrete Lasted",
    difficulty: "hard",
    text: "Many modern concrete structures begin to crack after a few decades, yet some harbors built by the ancient Romans have survived for more than two thousand years. Scientists have examined samples of Roman {{b1}} and found that it contains small pieces of volcanic rock and bits of limestone. When seawater seeped into the cracks, it reacted with these materials and formed new crystals that filled the gaps. This process helped the concrete {{b2}} its strength even as the surrounding water pushed against it. Modern concrete, by contrast, is often reinforced with steel, which can rust and expand when it is exposed to salt water. The Roman mixture was not strong enough for tall buildings, and it was not designed to set underwater as quickly as modern cement. Still, its remarkable {{b3}} in marine environments has inspired engineers who want to build longer-lasting sea walls and ports. Some researchers are now testing whether adding volcanic ash to modern mixtures can {{b4}} the need for frequent repairs. If the experiments succeed, coastal communities may be able to {{b5}} money on maintenance while reducing waste from demolished structures.",
    blanks: [
      { id: "b1", prefix: "conc", answer: "concrete" },
      { id: "b2", prefix: "main", answer: "maintain" },
      { id: "b3", prefix: "dur", answer: "durability" },
      { id: "b4", prefix: "red", answer: "reduce" },
      { id: "b5", prefix: "sa", answer: "save" },
    ],
  },
];

export const DAILY_LIFE_BANK: DailyLifeSet[] = [
  {
    id: "dl-bus-detour",
    format: "email",
    title: "Weekend Bus Detour",
    difficulty: "standard",
    text: "From: Office of Campus Transportation\nTo: All students and staff\nSubject: Route 4 detour this Saturday\n\nRoute 4 buses will not stop at the Main Street station this Saturday, October 17, because of the Riverside Arts Festival. Buses will follow their regular route until 8th Avenue, then turn onto Oak Street and stop temporarily at the Oak Street Library. Service will run every 20 minutes instead of every 10 minutes. The detour begins at 7 a.m. and ends at 8 p.m. Shuttle vans for passengers with limited mobility will leave the Main Street station every 15 minutes. If you have questions, please call the transportation office at 555-0142 before 5 p.m. on Friday.",
    questions: [
      {
        id: "dl-bus-q1",
        prompt: "Why will Route 4 buses detour on Saturday?",
        options: [
          "A bridge on Main Street is being repaired.",
          "An arts festival is taking place.",
          "The Oak Street Library is closed.",
          "Bus drivers are attending a training session.",
        ],
        answer: 1,
        explanation: "The email says the detour is because of the Riverside Arts Festival.",
        skill: "detail",
      },
      {
        id: "dl-bus-q2",
        prompt: "How often will Route 4 buses run during the detour?",
        options: ["Every 10 minutes", "Every 15 minutes", "Every 20 minutes", "Every 30 minutes"],
        answer: 2,
        explanation: "The email states: \"Service will run every 20 minutes instead of every 10 minutes.\"",
        skill: "detail",
      },
      {
        id: "dl-bus-q3",
        prompt: "What can passengers with limited mobility do?",
        options: [
          "Call the library for a ride.",
          "Board a shuttle van at the Main Street station.",
          "Take Route 4 to 8th Avenue.",
          "Wait until Sunday to travel.",
        ],
        answer: 1,
        explanation: "Shuttle vans for passengers with limited mobility leave the Main Street station every 15 minutes.",
        skill: "detail",
      },
    ],
  },
  {
    id: "dl-book-club",
    format: "notice",
    title: "Library Book Club Moves Online",
    difficulty: "standard",
    text: "Notice: October Book Club\n\nThe Northside Public Library's book club will meet online on Thursday, October 22, at 7 p.m. instead of in the community room, because the library's heating system is being repaired. Members will receive a link by email the day before the meeting. We will discuss the novel The Cartographer's Map. Copies are available at the front desk, and the ebook can be borrowed through the library's website. Anyone who has not yet registered can sign up by calling the library at 555-0198 or by emailing bookclub@northsidelibrary.org. New members are welcome, even if they have not finished the book.",
    questions: [
      {
        id: "dl-book-q1",
        prompt: "Why is the book club meeting online?",
        options: [
          "The community room is being painted.",
          "The library's heating system is being repaired.",
          "The author will join by video.",
          "The library closes early on Thursdays.",
        ],
        answer: 1,
        explanation: "The notice says the meeting moved online because the library's heating system is being repaired.",
        skill: "detail",
      },
      {
        id: "dl-book-q2",
        prompt: "What should members do to receive the link to the meeting?",
        options: [
          "Pick it up at the front desk.",
          "Go to the community room on Thursday.",
          "Check their email on Wednesday.",
          "Call the author of the novel.",
        ],
        answer: 2,
        explanation: "Members will receive the link by email the day before the Thursday meeting, which is Wednesday.",
        skill: "inference",
      },
      {
        id: "dl-book-q3",
        prompt: "Which statement is true about new members?",
        options: [
          "They must finish the book before attending.",
          "They must pay a fee to join.",
          "They can attend even if they have not finished the book.",
          "They must reserve a copy at the community room.",
        ],
        answer: 2,
        explanation: "The notice says: \"New members are welcome, even if they have not finished the book.\"",
        skill: "detail",
      },
    ],
  },
  {
    id: "dl-apartment-heating",
    format: "text message",
    title: "Apartment Heating Notice",
    difficulty: "standard",
    text: "Maya: Hi Sam, did you see the note from the building manager? The heat will be turned off on Tuesday from 9 a.m. to 1 p.m. so they can replace a valve.\nSam: I didn't! Thanks for telling me. I work from home that morning. Will the hot water be affected too?\nMaya: The note says hot water will stay on. It also says we should move anything away from the radiators before Monday night.\nSam: Good to know. I'll move my desk away from the radiator tonight.",
    questions: [
      {
        id: "dl-heat-q1",
        prompt: "What will happen on Tuesday morning?",
        options: [
          "The building manager will inspect all apartments.",
          "The heat will be off while a valve is replaced.",
          "Hot water will be shut off for four hours.",
          "Sam will work from the office.",
        ],
        answer: 1,
        explanation: "The heat will be turned off from 9 a.m. to 1 p.m. so a valve can be replaced; hot water stays on.",
        skill: "detail",
      },
      {
        id: "dl-heat-q2",
        prompt: "What does Maya remind Sam to do?",
        options: [
          "Call the building manager.",
          "Turn off the hot water.",
          "Move items away from the radiators.",
          "Work from the office on Tuesday.",
        ],
        answer: 2,
        explanation: "Maya says the note tells residents to move anything away from the radiators before Monday night.",
        skill: "detail",
      },
    ],
  },
  {
    id: "dl-farmers-market",
    format: "flyer",
    title: "Riverside Farmers Market",
    difficulty: "standard",
    text: "RIVERSIDE FARMERS MARKET\nSaturdays, 8 a.m.–1 p.m., through November 21\nRiverside Park (enter at Oak Street)\n\nFresh vegetables, bread, cheese, and locally made jam from more than 30 growers and bakers.\n\nThis Saturday only: chef Maria Santos will give a free cooking demonstration at 10 a.m. using fall vegetables. The first 50 visitors to the information tent will receive a reusable shopping bag. Free bicycle parking is available near the north entrance. Please leave dogs at home; service animals are welcome. Rain or shine.",
    questions: [
      {
        id: "dl-market-q1",
        prompt: "What is special about this Saturday's market?",
        options: [
          "It will open earlier than usual.",
          "A chef will give a cooking demonstration.",
          "Local bakers will sell bread for the first time.",
          "It will be held in the north parking lot.",
        ],
        answer: 1,
        explanation: "The flyer says that this Saturday only, chef Maria Santos will give a free cooking demonstration at 10 a.m.",
        skill: "detail",
      },
      {
        id: "dl-market-q2",
        prompt: "What can visitors get at the information tent?",
        options: [
          "Free samples of cheese.",
          "Tickets for a cooking class.",
          "A reusable shopping bag for the first 50 visitors.",
          "Free bicycle repairs.",
        ],
        answer: 2,
        explanation: "The first 50 visitors to the information tent will receive a reusable shopping bag.",
        skill: "detail",
      },
    ],
  },
];

export const ACADEMIC_PASSAGE_BANK: AcademicPassage[] = [
  {
    id: "ap-urban-trees",
    title: "Urban Heat Islands and Street Trees",
    discipline: "Urban environmental science",
    difficulty: "hard",
    text: "On a summer afternoon, a downtown street with little shade can be several degrees warmer than a leafy neighborhood a few miles away. This difference, known as the urban heat island effect, results partly from the materials that cover cities. Asphalt and dark roofs absorb solar radiation and release it slowly as heat, while closely packed buildings reduce the flow of air that would otherwise carry warmth away. The effect raises energy demand for cooling, increases air pollution, and contributes to heat-related illness among residents who cannot easily escape the outdoors.\n\nCity planners have increasingly turned to trees as a relatively inexpensive cooling strategy. A mature street tree shades pavement and building walls, preventing sunlight from being absorbed in the first place. Trees also cool the air through evapotranspiration: water drawn from the soil moves through leaves and evaporates, carrying heat away in much the same way that perspiration cools human skin. A single large tree can therefore lower the surface temperature of an adjacent parking space by more than a plain shade canopy would.\n\nYet planting trees is not simply a matter of putting saplings in pavement. Urban soil is often compacted and low in oxygen, limiting root growth, and trees need regular water during their first years. Some species also release chemicals that can worsen allergies, and roots may damage sidewalks if planting pits are too small. In addition, the cooling benefit depends on canopy cover: small trees that die after a few years provide little relief. Researchers now argue that cities should choose species for local conditions, invest in soil preparation, and plan for long-term maintenance rather than counting how many trees are planted.\n\nThe benefits can extend beyond temperature. Studies in several cities have found that streets with more trees have lower traffic speeds and higher rates of walking, and residents report better mental well-being. Even so, planners caution that trees cannot replace broader climate measures. Their cooling effect is greatest in the afternoon and varies by neighborhood, so tree planting works best as one part of a strategy that also includes light-colored roofs and well-designed public spaces.",
    questions: [
      {
        id: "ap-trees-q1",
        prompt: "What is the main idea of the passage?",
        options: [
          "Street trees are too expensive to be a practical cooling strategy in most cities.",
          "Street trees can reduce urban heat, but they need careful planning and should complement other measures.",
          "Asphalt and dark roofs are the only causes of the urban heat island effect.",
          "Cities should replace sidewalks with large parks to cool their neighborhoods.",
        ],
        answer: 1,
        explanation: "The passage explains how trees cool cities, what makes planting them difficult, and why they work best alongside other measures.",
        skill: "main idea",
      },
      {
        id: "ap-trees-q2",
        prompt: "According to paragraph 2, how do trees cool the air through evapotranspiration?",
        options: [
          "They block wind from reaching hot pavement.",
          "Water from leaves evaporates and carries heat away.",
          "Their roots absorb warm air from the soil.",
          "They release chemicals that reflect sunlight.",
        ],
        answer: 1,
        explanation: "Paragraph 2 says water drawn from the soil moves through leaves and evaporates, carrying heat away.",
        skill: "detail",
      },
      {
        id: "ap-trees-q3",
        prompt: "In paragraph 3, the word \"compacted\" is closest in meaning to",
        options: ["spread out loosely", "pressed tightly together", "enriched with nutrients", "covered with water"],
        answer: 1,
        explanation: "Compacted soil is pressed tightly together, which leaves little room for air and limits root growth.",
        skill: "vocabulary in context",
      },
      {
        id: "ap-trees-q4",
        prompt: "What can be inferred from paragraph 3 about counting newly planted trees?",
        options: [
          "It is the most accurate way to measure a program's long-term cooling effect.",
          "It may overstate the cooling benefit if many young trees do not survive.",
          "It shows that soil preparation is unnecessary for healthy trees.",
          "It matters more than choosing species that suit local conditions.",
        ],
        answer: 1,
        explanation: "The passage notes that canopy cover provides the benefit and that small trees dying after a few years provide little relief, so counting plantings can overstate results.",
        skill: "inference",
      },
      {
        id: "ap-trees-q5",
        prompt: "Why does the author mention light-colored roofs in paragraph 4?",
        options: [
          "To argue that roofs are always more effective than trees.",
          "To give another cooling measure that works together with tree planting.",
          "To explain how dark roof materials create heat islands.",
          "To suggest that cities should stop planting trees.",
        ],
        answer: 1,
        explanation: "The last sentence presents tree planting as one part of a strategy that also includes light-colored roofs and public spaces.",
        skill: "rhetorical purpose",
      },
    ],
  },
  {
    id: "ap-animal-play",
    title: "The Puzzle of Animal Play",
    discipline: "Animal behavior",
    difficulty: "hard",
    text: "Young mammals from dolphins to domestic cats spend hours chasing, wrestling, and pouncing on objects. Because play consumes energy and can attract predators, biologists have long asked why natural selection would preserve such behavior. One early explanation was that play simply releases excess energy, particularly in young animals whose growth provides them with abundant food. Yet observations of wild animals show that play is often most common when food is scarce and energy is limited, which makes that explanation difficult to maintain.\n\nA more influential idea is that play helps young animals practice skills they will need as adults. Lion cubs stalk and pounce on their siblings in ways that resemble hunting, and young ravens manipulate sticks and stones that may later help them handle food. In a classic experiment, researchers raised some kittens with access to moving toys and others without them. As adults, the cats that had played with moving objects were faster at catching prey, but the groups did not differ in general intelligence. This suggests that play may tune specific motor and perceptual systems rather than produce a general advantage.\n\nOther studies point to social benefits. Play fighting allows young animals to test the strength and intentions of peers while using self-handicapping signals—such as an open mouth or a relaxed posture—to show that an action is not serious. In wolves and dogs, animals that cannot signal clearly are more likely to escalate a playful encounter into a real fight. Play may therefore help individuals learn to read social cues and build alliances that matter later in life.\n\nNo single explanation accounts for all play. The benefits probably depend on species, age, and environment, and some play may serve several functions at once. What is clear is that play is too widespread and too structured to be dismissed as random activity. Researchers continue to compare play across species to understand how an apparently wasteful behavior could persist for millions of years.",
    questions: [
      {
        id: "ap-play-q1",
        prompt: "What is the passage mainly about?",
        options: [
          "Evidence that play is a waste of energy for young mammals.",
          "Proposed explanations for why play evolved and why no single explanation fits every species.",
          "How to train domestic cats using moving toys.",
          "The differences between play in lions and play in ravens.",
        ],
        answer: 1,
        explanation: "The passage presents several explanations for play, evidence for and against them, and the conclusion that no single explanation accounts for all play.",
        skill: "main idea",
      },
      {
        id: "ap-play-q2",
        prompt: "What did the kitten experiment described in paragraph 2 show?",
        options: [
          "All the kittens developed better general intelligence.",
          "Kittens raised with moving toys caught prey faster as adults, but the groups did not differ in general intelligence.",
          "Kittens without toys became more socially skilled.",
          "Play fighting helped the kittens form alliances with dogs.",
        ],
        answer: 1,
        explanation: "The cats that had played with moving objects were faster at catching prey, but the two groups did not differ in general intelligence.",
        skill: "detail",
      },
      {
        id: "ap-play-q3",
        prompt: "In paragraph 2, the word \"tune\" is closest in meaning to",
        options: ["adjust or refine", "sing softly", "weaken gradually", "measure carefully"],
        answer: 0,
        explanation: "To \"tune\" a system here means to adjust or refine specific motor and perceptual abilities.",
        skill: "vocabulary in context",
      },
      {
        id: "ap-play-q4",
        prompt: "What can be inferred from paragraph 3 about play fighting?",
        options: [
          "It always develops into a real fight.",
          "Clear signals reduce the risk that a playful encounter becomes aggressive.",
          "Only wolves and dogs use signals during play.",
          "Animals play-fight only with members of other species.",
        ],
        answer: 1,
        explanation: "The passage says animals that cannot signal clearly are more likely to escalate a playful encounter into a real fight, so clear signals reduce that risk.",
        skill: "inference",
      },
      {
        id: "ap-play-q5",
        prompt: "Why does the author mention the idea that play releases excess energy in paragraph 1?",
        options: [
          "To present an early explanation that observations of wild animals later challenge.",
          "To prove that young animals always have abundant food.",
          "To show that play has no costs for young animals.",
          "To argue that play is unique to mammals.",
        ],
        answer: 0,
        explanation: "The author introduces the excess-energy explanation and then explains why observations of wild animals make it hard to maintain.",
        skill: "rhetorical purpose",
      },
    ],
  },
];

/** Convenience lookups used by scoring and review screens. */
export const READING_MCQ_BY_ID: Map<string, ReadingMcq> = new Map(
  [
    ...DAILY_LIFE_BANK.flatMap((set) => set.questions),
    ...ACADEMIC_PASSAGE_BANK.flatMap((p) => p.questions),
  ].map((q) => [q.id, q]),
);

export const COMPLETE_WORDS_PASSAGE_BY_ID: Map<string, CompleteWordsPassage> = new Map(
  COMPLETE_WORDS_BANK.map((p) => [p.id, p]),
);
