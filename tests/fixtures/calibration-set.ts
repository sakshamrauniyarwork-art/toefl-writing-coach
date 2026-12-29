import type { DiscussionPrompt, EmailPrompt } from "@/lib/types";

export const emailPrompt: EmailPrompt = {
  type: "email",
  category: "request an extension",
  setting: "academic",
  recipient: "Professor Lindqvist",
  situation:
    "You have been ill for three days and cannot finish the lab report due on Monday at 5 p.m. You have already completed the data table and the graph.",
  instructions: [
    "Explain why you need an extension.",
    "Request a specific new deadline.",
    "Describe what parts of the report are already finished.",
  ],
  difficulty: "standard",
  time_limit_seconds: 420,
};

export const discussionPrompt: DiscussionPrompt = {
  type: "discussion",
  course: "Introduction to Urban Planning",
  professor_post:
    "Should cities invest more in protected bicycle lanes than in expanding car parking? Why?",
  student_posts: [
    {
      name: "Maya",
      post: "I would prioritize bicycle lanes because they make short trips safer and reduce congestion in dense neighborhoods during rush hours.",
    },
    {
      name: "Owen",
      post: "I think parking expansion matters more because commuters from suburbs have few transit options and rely on reliable car access.",
    },
  ],
  difficulty: "standard",
  time_limit_seconds: 600,
  min_words: 100,
};

export interface CalibrationCase {
  id: string;
  expected: number;
  prompt: EmailPrompt | DiscussionPrompt;
  response: string;
}

/** 8 original calibration responses: 2×2, 2×3, 2×4, 2×5 across both tasks. */
export const CALIBRATION_SET: CalibrationCase[] = [
  {
    id: "email-2",
    expected: 2,
    prompt: emailPrompt,
    response:
      "Dear Professor Lindqvist, I am sick so I can't do lab report on monday. please give me more time. i have do table. i will send it maybe wednesday. thank you",
  },
  {
    id: "discussion-2",
    expected: 2,
    prompt: discussionPrompt,
    response:
      "I think bike lanes are good for city. They make people ride bicycle more and cars less. Parking is also important because people have cars. Cities should do both things. In my city there are many cars and the roads are busy in the morning. I think government should spend money on roads. that is my opinion.",
  },
  {
    id: "email-3",
    expected: 3,
    prompt: emailPrompt,
    response:
      "Dear Professor Lindqvist, I am writing because I was sick for three days and could not finish the lab report. Could I please hand it in on Wednesday at 5 p.m.? I already finished the data table and the graph, but I still need to write the discussion section about what the results mean. I am sorry for the trouble and I hope it is okay. Best, Alex",
  },
  {
    id: "discussion-3",
    expected: 3,
    prompt: discussionPrompt,
    response:
      "I agree with Maya that bike lanes are a good idea because they help people travel safely. Many people in my city ride bikes to school, and I think lanes would reduce accidents near busy intersections. Owen says parking is important too, but he did not explain enough about the suburbs. Cities should also build more parking near train stations so people can leave their cars there. Overall, I think bike lanes are better for the environment and for public health, so cities should spend money on them before building new garages downtown.",
  },
  {
    id: "email-4",
    expected: 4,
    prompt: emailPrompt,
    response:
      "Dear Professor Lindqvist, I am writing to request a two-day extension for the lab report due on Monday at 5 p.m. I was ill for most of this week and needed time to recover before finishing the analysis. Would it be possible to submit it on Wednesday at 5 p.m. instead? I have finished the data table and the graph yesterday, and I only need to write the interpretation of the results. I hope this is okay, and thank you for considering my request. Sincerely, Alex",
  },
  {
    id: "discussion-4",
    expected: 4,
    prompt: discussionPrompt,
    response:
      "I agree with Maya that protected bicycle lanes deserve priority, especially in dense neighborhoods where short trips are common. On my campus, a painted lane on Elm Street still puts cyclists beside delivery trucks, whereas the protected lane on Canal Road has made my commute much less stressful. A second benefit is space efficiency, because a bike lane can move many commuters during rush hour in the room of one car lane. Owen is right that suburban commuters need reliable parking, but expanding parking downtown mainly encourages more driving into the center. A better compromise is park-and-ride lots near rail stations. Overall, protected lanes address safety and congestion more directly.",
  },
  {
    id: "email-5",
    expected: 5,
    prompt: emailPrompt,
    response:
      "Dear Professor Lindqvist, I am writing to ask whether I may submit Monday's lab report two days late, on Wednesday at 5 p.m. I was ill for three days and was unable to complete the final interpretation of the results before the deadline. Would it be possible to receive this extension so that I can check my calculations carefully rather than rush the analysis? To date, I have completed the full data table, the labeled graph of reaction rates, and the brief methods section; only the discussion of the error margins remains. I appreciate your understanding and will send the finished report by Wednesday afternoon if you agree. Sincerely, Alex",
  },
  {
    id: "discussion-5",
    expected: 5,
    prompt: discussionPrompt,
    response:
      "I side with Maya: protected bicycle lanes offer cities a higher return than new parking garages. First, physical barriers change behavior in a way that painted stripes cannot. When my city installed a curb-separated lane on Harbor Avenue, cyclist counts rose noticeably while car traffic through the corridor stayed steady, suggesting that safer infrastructure attracts riders without worsening congestion. Second, parking expansion is self-defeating in dense districts because added spaces induce additional trips and fill again by midmorning. I understand Owen's concern about suburban commuters who lack frequent transit, and he is right that they cannot simply abandon their cars. However, that problem is better solved by park-and-ride hubs at rail stations than by subsidizing downtown parking. Cities should therefore protect street space for the trips that scale.",
  },
];
