/**
 * Original offline Listening content for the 2026 TOEFL iBT practice exam.
 *
 * All utterances, conversations, announcements, academic talks, and questions
 * were written from scratch for this app. No ETS audio, scripts, or items are
 * used. Audio is rendered in the browser with SpeechSynthesis (TTS); scripts
 * are shown for accessibility and for post-section review.
 */

export interface ListeningLine {
  speaker: string;
  text: string;
}

export interface ListeningMcq {
  id: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
  skill: string;
}

export interface ChooseResponseItem {
  id: string;
  context: string;
  /** The spoken prompt (played once in exam mode). */
  prompt: string;
  options: [string, string, string];
  answer: number;
  explanation: string;
}

export interface ConversationSet {
  id: string;
  title: string;
  setting: string;
  lines: ListeningLine[];
  questions: ListeningMcq[];
  difficulty: "standard" | "hard";
}

export interface AnnouncementSet {
  id: string;
  title: string;
  setting: string;
  transcript: string;
  questions: ListeningMcq[];
  difficulty: "standard" | "hard";
}

export interface AcademicTalkSet {
  id: string;
  title: string;
  discipline: string;
  transcript: string;
  questions: ListeningMcq[];
  difficulty: "standard" | "hard";
}

export const CHOOSE_RESPONSE_BANK: ChooseResponseItem[] = [
  {
    id: "cr-01",
    context: "On campus",
    prompt: "Excuse me, do you know where the chemistry building is?",
    options: [
      "Yes, I studied chemistry last year.",
      "It's the brick building behind the library.",
      "No, I don't have a class with him.",
    ],
    answer: 1,
    explanation: "The speaker is asking for a location, so the useful response gives directions/building location.",
  },
  {
    id: "cr-02",
    context: "In the library",
    prompt: "The printer on the second floor is out of paper again.",
    options: [
      "I'll let the front desk know.",
      "Yes, I printed it twice.",
      "No, the second floor is closed.",
    ],
    answer: 0,
    explanation: "The statement reports a problem; offering to tell the staff is a logical response.",
  },
  {
    id: "cr-03",
    context: "In a classroom",
    prompt: "Would you mind if I opened the window?",
    options: [
      "Not at all, it's quite warm in here.",
      "Yes, I opened it already.",
      "No, I forgot my window.",
    ],
    answer: 0,
    explanation: "\"Would you mind...?\" is a polite request; \"Not at all\" grants permission and gives a reason.",
  },
  {
    id: "cr-04",
    context: "At a study group",
    prompt: "I'm sorry I'm late; the bus didn't come.",
    options: [
      "That's all right, we just started.",
      "Yes, the bus is late too.",
      "No, I don't take the bus.",
    ],
    answer: 0,
    explanation: "The speaker apologizes; accepting the apology is the appropriate response.",
  },
  {
    id: "cr-05",
    context: "At the library help desk",
    prompt: "How long have you been working at the library?",
    options: ["Since September.", "About two hours.", "In the reading room."],
    answer: 0,
    explanation: "\"How long\" asks about a duration starting in the past; \"Since September\" answers it correctly.",
  },
  {
    id: "cr-06",
    context: "Between classmates",
    prompt: "Could you remind me to return your notes tomorrow?",
    options: [
      "Sure, I'll send you a message in the morning.",
      "Yes, I returned them yesterday.",
      "No, I don't need any notes.",
    ],
    answer: 0,
    explanation: "The speaker asks for a reminder; agreeing and saying how is the best response.",
  },
  {
    id: "cr-07",
    context: "At a café",
    prompt: "This coffee is much better than the café downstairs.",
    options: [
      "I know—the new machine makes a big difference.",
      "Actually, I paid for it downstairs.",
      "No, the café closes at five.",
    ],
    answer: 0,
    explanation: "The speaker offers an opinion about the coffee; agreeing and explaining why keeps the conversation going.",
  },
  {
    id: "cr-08",
    context: "In a hallway",
    prompt: "Are you going to the lecture on Friday evening?",
    options: [
      "I'd like to, but I have to work.",
      "Yes, I gave the lecture.",
      "No, Friday is in the evening.",
    ],
    answer: 0,
    explanation: "The question invites a yes/no answer about attendance; accepting with a reason fits.",
  },
  {
    id: "cr-09",
    context: "At breakfast",
    prompt: "You look tired. Did you stay up late studying?",
    options: [
      "Yes, I was reviewing for the biology exam.",
      "No, I don't look tired.",
      "Yes, I studied biology last year.",
    ],
    answer: 0,
    explanation: "The speaker asks for a reason; confirming and naming the exam answers the question.",
  },
  {
    id: "cr-10",
    context: "In a lab",
    prompt: "I'm not sure I understand the second step. Could you explain it again?",
    options: [
      "Of course—let me go through it more slowly.",
      "No, the second step is easy.",
      "Yes, I understood it too.",
    ],
    answer: 0,
    explanation: "The speaker asks for an explanation; agreeing to repeat it slowly is helpful and polite.",
  },
  {
    id: "cr-11",
    context: "Outside the student center",
    prompt: "Have you seen the sign about the parking lot closing next week?",
    options: [
      "No, I didn't know about that.",
      "Yes, I parked there last week.",
      "No, I don't have a sign.",
    ],
    answer: 0,
    explanation: "The question asks whether the listener has seen the sign; admitting you did not know is a natural reply.",
  },
  {
    id: "cr-12",
    context: "Before a field trip",
    prompt: "Do we need to bring our own lab coats to the field trip?",
    options: [
      "No, the department will provide them.",
      "Yes, we brought our own trip.",
      "No, the lab is closed today.",
    ],
    answer: 0,
    explanation: "The question asks about a requirement; saying the department provides coats answers it directly.",
  },
  {
    id: "cr-13",
    context: "At the entrance to a seminar room",
    prompt: "The seminar starts at nine, not ten.",
    options: [
      "Oh, I had the wrong time—thanks for telling me.",
      "Yes, the seminar was very long.",
      "No, I didn't start the seminar.",
    ],
    answer: 0,
    explanation: "The speaker is correcting the time; acknowledging the correction is the best response.",
  },
  {
    id: "cr-14",
    context: "In the auditorium",
    prompt: "Could you help me move these chairs to the auditorium?",
    options: [
      "Sure, I'm finished with this task.",
      "No, the auditorium is new.",
      "Yes, the chairs are comfortable.",
    ],
    answer: 0,
    explanation: "The speaker asks for help; accepting and saying you are free is appropriate.",
  },
  {
    id: "cr-15",
    context: "At the campus card office",
    prompt: "I can't find my student ID. What should I do?",
    options: [
      "You can get a replacement at the campus card office.",
      "Yes, I found it in my bag.",
      "No, I don't have an ID.",
    ],
    answer: 0,
    explanation: "The speaker asks for advice; telling them where to get a replacement answers the question.",
  },
];

export const CONVERSATION_BANK: ConversationSet[] = [
  {
    id: "conv-statistics",
    title: "Adding a Statistics Course",
    setting: "Academic advising office",
    difficulty: "standard",
    lines: [
      { speaker: "Advisor", text: "Hi Daniel, come in. You wanted to talk about your schedule for next semester?" },
      {
        speaker: "Daniel",
        text: "Yes. I'm thinking about adding a statistics course, but I'm worried it will be too much with my part-time job.",
      },
      {
        speaker: "Advisor",
        text: "That's a reasonable concern. The introductory course meets three times a week and has a weekly lab. How many hours do you work?",
      },
      {
        speaker: "Daniel",
        text: "About fifteen hours a week at the campus bookstore, mostly on Tuesdays and Thursdays.",
      },
      {
        speaker: "Advisor",
        text: "Then Tuesday and Thursday might be difficult. There is another section of the same course that meets Monday, Wednesday, and Friday mornings. The lab is on Friday afternoon.",
      },
      { speaker: "Daniel", text: "That could work. Is the Friday lab required every week?" },
      {
        speaker: "Advisor",
        text: "Yes, but it's only fifty minutes. You would still have time for your shift if you started at three.",
      },
      { speaker: "Daniel", text: "I usually start at two. Could I change my shift?" },
      {
        speaker: "Advisor",
        text: "The bookstore manager has been flexible with students before. I'd speak with her this week. Also, keep in mind that the Monday section is nearly full, so you should register soon.",
      },
      { speaker: "Daniel", text: "I will. Could you send me the course number so I don't make a mistake?" },
      {
        speaker: "Advisor",
        text: "Sure. I'll email it to you this afternoon. And Daniel, since you haven't taken a statistics course before, you might want to review some basic algebra before the semester starts.",
      },
      { speaker: "Daniel", text: "Good idea. Thanks for your help." },
    ],
    questions: [
      {
        id: "conv-stat-q1",
        prompt: "What are the speakers mainly discussing?",
        options: [
          "Whether Daniel should change his job at the bookstore",
          "Whether Daniel can fit a statistics course into his schedule",
          "How to apply for a statistics scholarship",
          "Why the Friday lab has been cancelled",
        ],
        answer: 1,
        explanation: "The whole conversation is about whether Daniel can add the statistics course alongside his job and which section would work.",
        skill: "main idea",
      },
      {
        id: "conv-stat-q2",
        prompt: "Why does Daniel hesitate to add the course at first?",
        options: [
          "He has not completed the prerequisite.",
          "The course conflicts with a family trip.",
          "He is worried about managing the workload with his job.",
          "The course is already full.",
        ],
        answer: 2,
        explanation: "Daniel says he is worried it will be too much with his part-time job.",
        skill: "detail",
      },
      {
        id: "conv-stat-q3",
        prompt: "What does the advisor suggest Daniel do about his work schedule?",
        options: [
          "Reduce his hours to ten per week",
          "Ask the bookstore manager to change his shift",
          "Quit his job before the semester begins",
          "Work only on Friday afternoons",
        ],
        answer: 1,
        explanation: "The advisor says the bookstore manager has been flexible and that Daniel should speak with her this week.",
        skill: "detail",
      },
      {
        id: "conv-stat-q4",
        prompt: "What can be inferred about the Monday/Wednesday/Friday section?",
        options: [
          "It has no lab component.",
          "It is less demanding than the other section.",
          "It is close to being full.",
          "It meets in the evening.",
        ],
        answer: 2,
        explanation: "The advisor warns that \"the Monday section is nearly full, so you should register soon.\"",
        skill: "inference",
      },
      {
        id: "conv-stat-q5",
        prompt: "What will the advisor do next?",
        options: [
          "Call the bookstore manager",
          "Send Daniel the course number by email",
          "Register Daniel for the course",
          "Give Daniel a statistics placement test",
        ],
        answer: 1,
        explanation: "The advisor says, \"I'll email it to you this afternoon\" after Daniel asks for the course number.",
        skill: "next action",
      },
    ],
  },
  {
    id: "conv-bicycle",
    title: "A Used Bicycle",
    setting: "Outside a campus bike shop",
    difficulty: "standard",
    lines: [
      {
        speaker: "Maya",
        text: "Chris, look at this used bike. It's only eighty dollars, and the shop says it's in good condition.",
      },
      {
        speaker: "Chris",
        text: "That seems cheap. Did they say anything about the brakes? The last used bike you looked at had a problem with the back wheel.",
      },
      {
        speaker: "Maya",
        text: "They replaced the brakes last week and tuned the gears. The frame has a few scratches, but that doesn't bother me. The only thing is that it has only one gear, so riding up the hill near the library might be hard.",
      },
      {
        speaker: "Chris",
        text: "How far is your new apartment from campus? If you're only riding ten minutes on flat streets, one gear is probably fine.",
      },
      {
        speaker: "Maya",
        text: "It's about fifteen minutes, mostly flat, but there is that steep street by the arts building.",
      },
      {
        speaker: "Chris",
        text: "You could walk the bike up that part at first. Or keep looking for a bike with more gears. The shop owner said she gets new used bikes every few weeks.",
      },
      {
        speaker: "Maya",
        text: "True. But the bus pass is going up next month, and I'd like to stop taking the bus every day. I think this bike is good enough for now.",
      },
      {
        speaker: "Chris",
        text: "Then ask if they'll include a lock. You'll need a good one if you leave it outside the library.",
      },
    ],
    questions: [
      {
        id: "conv-bike-q1",
        prompt: "What are the speakers mainly discussing?",
        options: [
          "Whether Maya should buy a used bicycle",
          "How to repair the brakes on Maya's bicycle",
          "Whether Chris should move to a new apartment",
          "How much a campus bus pass costs",
        ],
        answer: 0,
        explanation: "Maya is considering buying a used bike, and Chris helps her weigh the pros and cons.",
        skill: "main idea",
      },
      {
        id: "conv-bike-q2",
        prompt: "What did the bike shop do to the bicycle?",
        options: [
          "It replaced the frame.",
          "It repaired the brakes and adjusted the gears.",
          "It added a second gear.",
          "It gave Maya a free lock.",
        ],
        answer: 1,
        explanation: "Maya says, \"They replaced the brakes last week and tuned the gears.\"",
        skill: "detail",
      },
      {
        id: "conv-bike-q3",
        prompt: "What concern does Maya have about the bicycle?",
        options: [
          "It is too expensive.",
          "It has only one gear, which may make one hill difficult.",
          "It has a cracked frame.",
          "It is too small for her.",
        ],
        answer: 1,
        explanation: "Maya worries that with only one gear, \"riding up the hill near the library might be hard.\"",
        skill: "detail",
      },
      {
        id: "conv-bike-q4",
        prompt: "Why is Maya more interested in buying a bike now?",
        options: [
          "She wants to race with Chris.",
          "Her apartment is moving farther away.",
          "The cost of her bus pass will increase next month.",
          "The bike shop is closing soon.",
        ],
        answer: 2,
        explanation: "Maya says the bus pass is going up next month and she would like to stop taking the bus every day.",
        skill: "inference",
      },
      {
        id: "conv-bike-q5",
        prompt: "What does Chris suggest Maya do at the shop?",
        options: [
          "Ask whether a lock is included",
          "Ask for a different color",
          "Buy two bicycles",
          "Wait until next year",
        ],
        answer: 0,
        explanation: "Chris says, \"Then ask if they'll include a lock.\"",
        skill: "suggestion",
      },
    ],
  },
  {
    id: "conv-symposium",
    title: "Presenting at a Research Symposium",
    setting: "Professor's office",
    difficulty: "hard",
    lines: [
      {
        speaker: "Professor Chen",
        text: "Come in, Priya. You wanted to talk about the undergraduate research symposium?",
      },
      {
        speaker: "Priya",
        text: "Yes, Professor Chen. I'd like to present my project on water quality in the campus pond, but the application is due on Friday and I'm not sure my results are ready.",
      },
      {
        speaker: "Professor Chen",
        text: "You have collected samples for three months, haven't you? That's a solid data set for a poster.",
      },
      {
        speaker: "Priya",
        text: "The problem is that two of the sampling days had heavy rain, and the nitrate readings were much higher than on other days. I don't know whether to include them.",
      },
      {
        speaker: "Professor Chen",
        text: "You should include them and explain why those days were different. That's actually the most interesting part of the project—it shows how rainfall affects runoff.",
      },
      {
        speaker: "Priya",
        text: "I hadn't thought of it that way. So the poster could focus on the effect of rain on water quality?",
      },
      {
        speaker: "Professor Chen",
        text: "Exactly. And if you're interested, you could also present it at the regional conference in April. The deadline for that one is in January, so you'd have time to analyze the data more carefully.",
      },
      { speaker: "Priya", text: "That would be great. Should I still apply for the campus symposium?" },
      {
        speaker: "Professor Chen",
        text: "Yes, definitely. Presenting there will help you practice. I'll write a short note supporting your application if you send me your abstract by Wednesday.",
      },
      { speaker: "Priya", text: "I'll send it tomorrow. Thank you!" },
    ],
    questions: [
      {
        id: "conv-symp-q1",
        prompt: "What are the speakers mainly discussing?",
        options: [
          "Priya's application to graduate school",
          "Priya's plans to present her water-quality research",
          "How to collect nitrate samples from a pond",
          "Why the campus pond is polluted",
        ],
        answer: 1,
        explanation: "The conversation centers on Priya presenting her water-quality project at the campus symposium and possibly a regional conference.",
        skill: "main idea",
      },
      {
        id: "conv-symp-q2",
        prompt: "Why is Priya uncertain about her results?",
        options: [
          "She lost some of the water samples.",
          "Two sampling days had unusually high nitrate readings after heavy rain.",
          "The pond dried up during the summer.",
          "Her professor told her the data were unusable.",
        ],
        answer: 1,
        explanation: "Priya explains that on two rainy sampling days the nitrate readings were much higher, and she is unsure whether to include them.",
        skill: "detail",
      },
      {
        id: "conv-symp-q3",
        prompt: "How does Professor Chen react to the unusual readings?",
        options: [
          "She thinks Priya should leave them out.",
          "She thinks they are the most interesting part of the project.",
          "She wants Priya to start a new project.",
          "She thinks three months is too short for a poster.",
        ],
        answer: 1,
        explanation: "The professor says the rainy days are \"actually the most interesting part of the project\" because they show how rainfall affects runoff.",
        skill: "attitude",
      },
      {
        id: "conv-symp-q4",
        prompt: "What does Professor Chen offer to do?",
        options: [
          "Analyze the samples in her lab",
          "Write a supporting note if Priya sends her abstract by Wednesday",
          "Pay the symposium registration fee",
          "Present the poster together with Priya",
        ],
        answer: 1,
        explanation: "Professor Chen says she will write a short note supporting the application if Priya sends her abstract by Wednesday.",
        skill: "detail",
      },
      {
        id: "conv-symp-q5",
        prompt: "What will Priya probably do next?",
        options: [
          "Send her abstract to Professor Chen",
          "Register for the regional conference",
          "Delay her project until next semester",
          "Apply for a research grant",
        ],
        answer: 0,
        explanation: "Priya says, \"I'll send it tomorrow,\" referring to the abstract.",
        skill: "next action",
      },
    ],
  },
];

export const ANNOUNCEMENT_BANK: AnnouncementSet[] = [
  {
    id: "ann-library-roof",
    title: "Library Roof Repairs",
    setting: "Central library announcement",
    difficulty: "standard",
    transcript:
      "Attention, students and staff. The central library's main reading room will be closed from Monday through Wednesday while workers repair a leak in the roof. During those three days, the books on the second floor will not be available, but you can request them through the library website and pick them up at the reserve desk in the basement. The basement study rooms will remain open, and the café on the ground floor will operate normal hours. If you need a quiet place to study, the temporary reading room in the Student Center is open from 8 a.m. to 10 p.m. We apologize for the inconvenience and expect the reading room to reopen on Thursday morning.",
    questions: [
      {
        id: "ann-roof-q1",
        prompt: "Why is the main reading room closing?",
        options: [
          "To install new computers",
          "To repair a roof leak",
          "To move the books to the basement",
          "To prepare for a special event",
        ],
        answer: 1,
        explanation: "The announcement says the room will be closed \"while workers repair a leak in the roof.\"",
        skill: "detail",
      },
      {
        id: "ann-roof-q2",
        prompt: "Where can students find a quiet place to study during the closure?",
        options: [
          "In the basement study rooms only",
          "In the temporary reading room in the Student Center",
          "In the café on the ground floor",
          "At the reserve desk",
        ],
        answer: 1,
        explanation: "The announcement names the temporary reading room in the Student Center as the quiet study option. (The basement study rooms also remain open, but the \"only\" in option A makes it wrong.)",
        skill: "detail",
      },
    ],
  },
  {
    id: "ann-shuttle-race",
    title: "Campus Shuttle During the City Marathon",
    setting: "Campus shuttle notice",
    difficulty: "standard",
    transcript:
      "Good morning. This is a notice about the campus shuttle for this Sunday, October 11. Because of the City Marathon, several downtown streets will be closed between 6 a.m. and noon. The blue shuttle line will not serve the Riverside stop during that time. Instead, it will pick up passengers at the corner of 5th Street and Park Avenue, outside the post office. Shuttles will run every 30 minutes instead of every 15 minutes. Regular service to the Riverside stop will resume at 12:30 p.m. If you are traveling to the airport, please note that the airport bus leaves from the Student Center, not from the downtown station, until 1 p.m.",
    questions: [
      {
        id: "ann-shuttle-q1",
        prompt: "What is the main purpose of the announcement?",
        options: [
          "To announce a change in the campus shuttle schedule on Sunday",
          "To advertise a city marathon",
          "To explain how to buy airport tickets",
          "To report a road accident downtown",
        ],
        answer: 0,
        explanation: "The announcement explains detours and reduced frequency for the blue shuttle line because of the marathon.",
        skill: "purpose",
      },
      {
        id: "ann-shuttle-q2",
        prompt: "Where can passengers catch the blue shuttle during the marathon?",
        options: [
          "At the Riverside stop",
          "At the post office on 5th Street and Park Avenue",
          "At the airport",
          "At the downtown station",
        ],
        answer: 1,
        explanation: "The shuttle will pick up passengers at the corner of 5th Street and Park Avenue, outside the post office.",
        skill: "detail",
      },
    ],
  },
  {
    id: "ann-pool-closure",
    title: "Recreation Center Pool Closure",
    setting: "Hartley Recreation Center message",
    difficulty: "standard",
    transcript:
      "Hello, everyone. This is a message from the Hartley Recreation Center. The indoor pool will be closed for its annual cleaning from December 15 through December 19. The men's and women's locker rooms will remain open for people using the weight room and basketball courts. During the closure, members can use the pool at the Westside branch at no extra charge; just show your Hartley membership card at the front desk. The swimming classes scheduled for that week will be held at the Westside branch at their regular times, but the Saturday morning family swim is canceled. The pool will reopen on December 20 at 6 a.m. Thank you.",
    questions: [
      {
        id: "ann-pool-q1",
        prompt: "What will be closed from December 15 to December 19?",
        options: [
          "The entire Hartley Recreation Center",
          "The indoor pool at Hartley",
          "The Westside branch",
          "The weight room",
        ],
        answer: 1,
        explanation: "Only the indoor pool at Hartley is closed for annual cleaning; the locker rooms and weight room stay open.",
        skill: "detail",
      },
      {
        id: "ann-pool-q2",
        prompt: "What should members do to use the Westside pool?",
        options: [
          "Pay an extra fee",
          "Show their Hartley membership card at the front desk",
          "Sign up for a new class",
          "Call the recreation center the day before",
        ],
        answer: 1,
        explanation: "Members can use the Westside pool at no extra charge by showing their Hartley membership card at the front desk.",
        skill: "detail",
      },
    ],
  },
];

export const ACADEMIC_TALK_BANK: AcademicTalkSet[] = [
  {
    id: "talk-testing-effect",
    title: "The Testing Effect in Learning",
    discipline: "Cognitive psychology",
    difficulty: "standard",
    transcript:
      "Today I want to discuss a finding that surprises many of my students: the most effective way to remember information is often not to read it again, but to try to recall it. Psychologists call this the testing effect. In a classic study, two groups of students read a short article. The first group read it a second time, while the second group put the article away and wrote down everything they could remember. A week later, the students who had recalled the material remembered significantly more than those who had reread it, even though the rereading group felt more confident after studying. Why does retrieval help? Each time you pull a memory out of your mind, you have to reconstruct it, and that effort strengthens the pathways that make it easier to find again later. Of course, this does not mean that rereading is useless. It helps when the material is completely new and you are still building basic understanding. But once you understand a concept, practice recalling it—by answering questions from memory or explaining it to a friend—produces stronger learning than reviewing the same page again.",
    questions: [
      {
        id: "talk-testing-q1",
        prompt: "What is the professor mainly explaining?",
        options: [
          "Why rereading is always the best way to study",
          "Why trying to recall information can improve memory more than rereading",
          "How students should choose a research article",
          "Why students feel confident after studying",
        ],
        answer: 1,
        explanation: "The talk explains the testing effect: retrieval practice strengthens memory more than rereading.",
        skill: "main idea",
      },
      {
        id: "talk-testing-q2",
        prompt: "What happened in the study described by the professor?",
        options: [
          "Both groups read the article twice.",
          "The recall group remembered more a week later than the rereading group.",
          "The rereading group remembered more a week later.",
          "Neither group remembered much after a week.",
        ],
        answer: 1,
        explanation: "A week later, the students who had recalled the material remembered significantly more than those who reread it.",
        skill: "detail",
      },
      {
        id: "talk-testing-q3",
        prompt: "Why might students who reread feel more confident but remember less?",
        options: [
          "Rereading feels familiar even when it does not strengthen memory.",
          "Rereading takes more effort than recall.",
          "Students who reread spend less time studying.",
          "The article was too difficult for them.",
        ],
        answer: 0,
        explanation: "The professor notes that the rereading group felt more confident, but they remembered less; familiar rereading does not equal durable memory.",
        skill: "inference",
      },
      {
        id: "talk-testing-q4",
        prompt: "What does the professor suggest students do once they understand a concept?",
        options: [
          "Reread the page several more times",
          "Practice recalling it from memory or explain it to someone",
          "Stop studying until the next class",
          "Read a completely different article",
        ],
        answer: 1,
        explanation: "The professor recommends answering questions from memory or explaining the concept to a friend after basic understanding is built.",
        skill: "advice",
      },
    ],
  },
  {
    id: "talk-cool-roofs",
    title: "Cool Roofs and the Urban Heat Island",
    discipline: "Environmental science",
    difficulty: "hard",
    transcript:
      "Last week we looked at how dark surfaces contribute to the urban heat island effect. Today I want to focus on one practical response: reflective roofs, often called cool roofs. A traditional dark roof may absorb as much as 80 percent of the sunlight that hits it, warming both the roof and the building beneath it. A white or specially coated roof can reflect most of that energy back into the atmosphere. Measurements in several cities show that cool roofs can lower the temperature of a building's top floor by several degrees, which reduces the need for air conditioning in the summer. But we should be careful about a simple conclusion. Reflecting sunlight back into the atmosphere can cool a building while warming the air immediately above it, and in a dense city the overall effect depends on wind and building height. Cool roofs also offer fewer benefits in winter, when some solar heating is useful. And they work best on flat roofs that receive direct sun all day. So cool roofs are a useful tool, but they are not a complete solution. They complement other measures, such as street trees and better building design.",
    questions: [
      {
        id: "talk-roofs-q1",
        prompt: "What is the talk mainly about?",
        options: [
          "The advantages and limitations of reflective roofs",
          "Why cities should abandon air conditioning",
          "How wind patterns affect building height",
          "The history of flat roofs",
        ],
        answer: 0,
        explanation: "The professor reviews how cool roofs work, their benefits, and several caveats; they are useful but not a complete solution.",
        skill: "main idea",
      },
      {
        id: "talk-roofs-q2",
        prompt: "According to the professor, what can a cool roof do?",
        options: [
          "Absorb most of the sunlight that hits it",
          "Reflect most sunlight and lower the top floor's temperature",
          "Increase the need for heating in summer",
          "Eliminate the urban heat island effect completely",
        ],
        answer: 1,
        explanation: "A cool roof reflects most sunlight and can lower the temperature of the top floor by several degrees.",
        skill: "detail",
      },
      {
        id: "talk-roofs-q3",
        prompt: "Why does the professor mention winter?",
        options: [
          "To explain a limitation: solar heating can be useful in winter",
          "To show that cool roofs are unnecessary in summer",
          "To argue that snow damages reflective roofs",
          "To prove that rooftops reflect more light in winter",
        ],
        answer: 0,
        explanation: "The professor notes cool roofs offer fewer benefits in winter because some solar heating is useful.",
        skill: "inference",
      },
      {
        id: "talk-roofs-q4",
        prompt: "What is the professor's view of cool roofs?",
        options: [
          "They are useless.",
          "They are useful but should complement other measures.",
          "They are the only solution cities need.",
          "They are too expensive to be practical.",
        ],
        answer: 1,
        explanation: "The professor concludes that cool roofs are \"a useful tool\" that complement other measures such as street trees and better building design.",
        skill: "attitude",
      },
    ],
  },
  {
    id: "talk-printing-press",
    title: "The Printing Press and Reading Habits",
    discipline: "Early modern history",
    difficulty: "standard",
    transcript:
      "Good afternoon. Last time we discussed the invention of the printing press in the fifteenth century. Today I want to consider a consequence that is easy to overlook: the change in how people read. Before printing, manuscripts were copied by hand and were expensive, so most readers encountered a few texts very slowly and deeply. A scholar might read the same Bible or legal volume for years. After printing, books became cheaper and more plentiful. Within a few generations, printers were producing thousands of copies of pamphlets, almanacs, and guidebooks. This did not mean that everyone suddenly became literate; rates of reading remained low for centuries. But among educated readers, the sheer number of available texts began to change reading practices. People started to read more widely, comparing accounts, skipping sections, and looking for specific facts. Some writers complained that readers were becoming impatient and fragmentary. Others celebrated the fact that new ideas could spread quickly across borders. The point for our course is that a new technology does not simply add more information; it can reshape the habits and expectations of its users.",
    questions: [
      {
        id: "talk-print-q1",
        prompt: "What is the professor mainly discussing?",
        options: [
          "How the printing press changed reading habits among educated readers",
          "Why literacy rose rapidly for everyone",
          "How manuscripts were copied by hand",
          "Why writers opposed the printing press",
        ],
        answer: 0,
        explanation: "The talk focuses on how cheaper, plentiful printed texts changed reading practices among educated readers.",
        skill: "main idea",
      },
      {
        id: "talk-print-q2",
        prompt: "What was true before the printing press?",
        options: [
          "Most readers read many cheap pamphlets.",
          "Manuscripts were copied by hand and were expensive.",
          "Everyone could read the Bible quickly.",
          "Printers produced thousands of almanacs each year.",
        ],
        answer: 1,
        explanation: "Before printing, manuscripts were copied by hand and costly, so readers encountered few texts slowly.",
        skill: "detail",
      },
      {
        id: "talk-print-q3",
        prompt: "What did some people complain about after printing became common?",
        options: [
          "Books were too expensive.",
          "Readers were becoming impatient and read in fragments.",
          "There were too few almanacs.",
          "New ideas spread too slowly across borders.",
        ],
        answer: 1,
        explanation: "Some writers complained that readers were becoming impatient and fragmentary.",
        skill: "detail",
      },
      {
        id: "talk-print-q4",
        prompt: "What broader point does the professor make about new technology?",
        options: [
          "It only adds information without changing behavior.",
          "It can reshape users' habits and expectations.",
          "It always makes people more patient.",
          "It has no effect on education.",
        ],
        answer: 1,
        explanation: "The professor's closing point is that a new technology can reshape the habits and expectations of its users.",
        skill: "inference",
      },
    ],
  },
  {
    id: "talk-bird-navigation",
    title: "How Migratory Birds Find Their Way",
    discipline: "Animal biology",
    difficulty: "hard",
    transcript:
      "Many birds travel thousands of kilometers each year between their breeding grounds and their winter homes, and some do so alone, at night, without following experienced adults. How do they find the right direction? Research shows that migratory birds use several navigation systems at once. The first is a sun compass: during the day, birds can use the position of the sun together with an internal sense of time to maintain a heading. At night, many species use the stars. In one famous experiment, researchers raised young starlings in a planetarium where they could see only the stars. When autumn arrived, the birds oriented themselves in the direction they would normally fly in the wild, even though they had never seen the actual night sky. Later in the season, as they gained experience, the birds began with a fixed direction and then corrected their course using familiar landmarks. Birds may also sense the Earth's magnetic field, which could help on cloudy nights. No single cue works in every situation; instead, migrating birds seem to combine information from the sun, stars, landmarks, and magnetic fields, adjusting when one source is unavailable.",
    questions: [
      {
        id: "talk-birds-q1",
        prompt: "What is the talk mainly about?",
        options: [
          "How young birds learn to fly from adults",
          "How migratory birds use multiple cues to navigate",
          "Why starlings are kept in planetariums",
          "How birds choose their winter homes",
        ],
        answer: 1,
        explanation: "The talk surveys the sun, stars, landmarks, and magnetic cues birds combine during migration.",
        skill: "main idea",
      },
      {
        id: "talk-birds-q2",
        prompt: "What did the planetarium experiment show?",
        options: [
          "Starlings can navigate only if they follow experienced adults.",
          "Starlings raised under artificial stars still oriented in the normal migration direction.",
          "Starlings cannot use landmarks at all.",
          "Starlings fly only during the day.",
        ],
        answer: 1,
        explanation: "In autumn the starlings oriented themselves in the normal migration direction despite never having seen the real night sky.",
        skill: "detail",
      },
      {
        id: "talk-birds-q3",
        prompt: "Why might birds use the Earth's magnetic field?",
        options: [
          "To find food during the day",
          "To help navigate on cloudy nights when stars are hidden",
          "To choose a mate in spring",
          "To stay warm during migration",
        ],
        answer: 1,
        explanation: "The professor says magnetic sensing \"could help on cloudy nights\" when stars are not visible.",
        skill: "detail",
      },
      {
        id: "talk-birds-q4",
        prompt: "What is the professor's main point about the navigation systems?",
        options: [
          "Only the sun compass matters.",
          "Birds use one system at a time and never change.",
          "The systems work together, and birds adjust when a cue is unavailable.",
          "Magnetic sensing is proven to be useless.",
        ],
        answer: 2,
        explanation: "Migrating birds combine multiple cues and adjust when one source is unavailable.",
        skill: "inference",
      },
    ],
  },
];

/** All listening questions in one lookup, used by scoring/review/tests. */
export const LISTENING_QUESTION_BY_ID: Map<string, ListeningMcq> = new Map(
  [
    ...CONVERSATION_BANK.flatMap((s) => s.questions),
    ...ANNOUNCEMENT_BANK.flatMap((s) => s.questions),
    ...ACADEMIC_TALK_BANK.flatMap((s) => s.questions),
  ].map((q) => [q.id, q]),
);
