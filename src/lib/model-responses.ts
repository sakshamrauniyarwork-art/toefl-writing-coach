import type { DiscussionPrompt, EmailPrompt, Prompt } from "./types";

/**
 * Score-5 model responses for the built-in prompt bank, plus template
 * fallbacks for prompts that did not come from the bank (e.g. an AI-generated
 * prompt when the AI grader is unreachable).
 *
 * Every response here is original to this app. Written for the built-in
 * offline mode so "Model response" in feedback is always useful and always
 * 100–150 words for bank prompts.
 */

export function modelResponseKey(prompt: Prompt): string {
  return prompt.type === "email"
    ? `email|${prompt.category}|${prompt.recipient}`
    : `discussion|${prompt.course}`;
}

export const AUTHORED_MODEL_RESPONSES: Record<string, string> = {
  // ------------------------------------------------------------------ EMAIL
  "email|request information|library staff": `Dear Library Staff,

I am writing to confirm my visit to the special collections room this Saturday. To finish my paper on the history of labor in our area, I need to consult the 1912 textile workers' letters and the photographs from the Merrimack Mill collection.

Could you tell me whether the archive is open this Saturday afternoon, and if so, during which hours? The online calendar lists two different closing times, so I want to be sure before I travel across town.

Finally, would you please share the full name and work email address of a staff member, so I can write to that person and confirm my Saturday reservation? Thank you for your help.

Sincerely, Alex`,

  "email|request an extension|Professor Lindqvist": `Dear Professor Lindqvist,

I am writing to ask for a short extension on the lab report. A bad flu has kept me in bed since the weekend, and I have not been able to concentrate long enough to finish the analysis.

Could I hand in the report at 5 p.m. this Wednesday instead? That would give me two extra days to recover and check my work carefully.

So far, the data table and the graph are complete. Only the written discussion of the results still needs to be drafted, and I expect to finish it by the new deadline.

I apologize for the inconvenience and appreciate your understanding.

Sincerely, Alex`,

  "email|report a problem|the campus bookstore": `Dear Campus Bookstore,

I am writing about the chemistry textbook I bought from your online store. It reached me yesterday, but the binding is damaged: the back cover is split, and a whole run of pages in the middle is absent. My first homework that requires the book is due on Friday, so I cannot use it as it is.

Could you send me a replacement or refund the full purchase price? I would need either one before the assignment deadline.

One practical way to pick up the defective copy would be for a staff member to stop by the library help desk on Thursday afternoon and ask for me. I will bring the book there.

Thank you for your help.

Sincerely, Alex`,

  "email|apologize for a mistake|your group project partner": `Hi Samira,

I am so sorry that I uploaded our group draft to the course website before you had added the citations. I should have checked with you first, and I feel awful that the professor can now see an incomplete version.

The file you sent me was missing all six citations from the sources on renewable energy, as well as the reference list and the final paragraph. I have already added the references and corrected the last section.

Can we meet tonight at 8 p.m. to review the revised draft together and reupload it before the professor checks it tomorrow morning? Again, I apologize for the mistake.

Best, Alex`,

  "email|decline an invitation|the club president": `Dear Club President,

Thank you very much for inviting me to speak at next month's photography exhibition. I am honored that you thought of me.

Unfortunately, I must decline, because my family and I will be out of the country from May 12 through May 20 and will miss the event.

May I recommend my friend Lena Ortiz, who is a talented portrait photographer and an experienced speaker? She has presented at two student showcases and would give a wonderful talk about visual storytelling.

I hope the exhibition is a great success, and I am happy to help in another way if needed.

Best regards, Alex`,

  "email|recommend someone|your employer": `Dear Mr. Saunders,

I am pleased to recommend Priya Nair for the new client project. Priya joined us eight months ago, yet she has already become one of the most reliable members of our team. Her two greatest strengths are her careful attention to detail and her ability to explain technical results to clients who are not specialists.

Last month, a client was upset because our software report did not match their sales figures. Priya stayed late, found a small error in the data entry, corrected it, and walked the client through the revised report the next morning. The client later thanked her personally.

I would be glad to answer any questions about her work. She would be an excellent choice for this role.

Sincerely, Alex`,

  "email|invite someone|a classmate": `Hi Jonah,

I am organizing a farewell dinner for our visiting students next Friday, and I hope you can join us. It will be at the International House on campus, starting at 6:30 in the evening.

You would really enjoy meeting our exchange students because several of them share your interest in photography. They have been swapping travel stories and pictures from their home countries, and I know you would find those conversations fascinating.

Could you let me know by Wednesday whether you can make it? I have to give the restaurant a final headcount that evening, so a quick reply would help.

Best, Alex`,

  "email|give feedback|a conference organizer": `Dear Conference Organizer,

Thank you for inviting attendees to share feedback on last week's student research conference. I especially appreciated the workshop on presenting data clearly. The session on choosing the right chart type helped me see how to present my own results in a way the audience can grasp immediately.

One change I would suggest is adding a short practice segment to the workshop. Each student could sketch one slide from their own project and receive feedback from a partner.

I will definitely use the idea of one clear message per slide in my next class presentation. Thank you for offering such a practical session.

Sincerely, Alex`,

  "email|ask to change a schedule|your teaching assistant": `Dear Teaching Assistant,

I am writing to ask about switching into another lab section for my chemistry course. I have been assigned to the 9 a.m. lab on Thursdays, but I work at the campus library every Thursday morning from 8 a.m. to noon, so I cannot attend without missing work.

Would it be possible to move into the Wednesday 2 p.m. section for CHEM 204? That time fits my schedule and does not conflict with any of my other classes.

Could you also tell me whether any paperwork is required before the Friday add deadline? Thank you for your help.

Sincerely, Alex`,

  "email|follow up on an application|your study-abroad advisor": `Dear Study-Abroad Advisor,

I am writing to follow up on my scholarship application. I applied for the Madrid study-abroad scholarship on 3 March and have not heard anything since. Because orientation for the program begins in six weeks, I must decide soon whether to pay my deposit, so I would be grateful for an update.

Could you tell me when the selection committee plans to announce its decision? If the timetable has changed, I would appreciate learning the new date.

Finally, would you please confirm that my application file is complete and that nothing is missing from it?

Thank you for your time.

Sincerely, Alex`,

  "email|complain politely about a service|the dormitory manager": `Dear Dormitory Manager,

I am writing about the broken laundry machines on our floor. They have not worked properly for nearly two weeks, and no one knows how long the repair will take. Residents are frustrated. Some students now walk two blocks to a laundromat, and I have already spent money on several trips there this month.

Could you send a repair technician as soon as possible? Until the machines are fixed, could you also provide temporary access to laundry facilities on another floor?

One simple way to keep residents informed would be to post a notice by the machines or email us whenever a technician is scheduled, so everyone knows when the repair will happen.

Thank you for your attention.

Sincerely, Alex`,

  "email|propose a solution to a group problem|your landlord": `Dear Mr. Alvarez,

I am writing about the recycling bins behind our building. They fill up in about two days because the collection company empties them just once a fortnight. Now cardboard and bottles are spilling into the parking area, and we worry that the city may send a warning.

As our landlord, could you ask the company to come every week and add one more bin? That would give us enough room for all the recyclables.

Until then, a simple duty roster would help: the four of us could take turns checking the bins each week. When the new arrangement starts, a rotation would make sure someone always flattens boxes and clears any overflow.

Thank you for considering this plan.

Sincerely, Alex`,

  // ------------------------------------------------------------- DISCUSSION
  "discussion|Introduction to Educational Psychology": `I believe recorded lectures are a valuable supplement rather than a replacement for live classes. My main reason is flexibility. Students like Hana, who work part-time jobs, can watch a difficult explanation again before an exam, which genuinely helps their understanding. For example, my roommate missed a statistics lecture because of a hospital appointment and still kept up by rewatching the recording at her own pace. However, I share Devon's concern that recordings can be ignored or watched carelessly. The solution is to keep live classes interactive while posting recordings for review. In short, recorded lectures improve learning best when instructors combine them thoughtfully with live sessions.`,

  "discussion|Introduction to Communication Technology": `I agree with Mina that AI writing assistants should be allowed when students credit them. These tools can help students overcome the fear of a blank page by suggesting a structure, and they can point out grammar mistakes that teachers do not have time to explain individually. For instance, my cousin used an assistant to organize her biology essay and then rewrote every sentence in her own words, which taught her a great deal. Still, Lucas raises a fair point: students might rely on the tool instead of practicing. That is why schools should teach students how to use AI honestly rather than banning it. AI assists learning when teachers set clear rules about credit and revision.`,

  "discussion|Introduction to Environmental Policy": `I think a small fee on plastic bags is an effective approach, as Aisha suggests, but it works best when stores also offer cheap alternatives. Fees nudge shoppers to change their daily habits because the cost is visible. In my hometown, a similar charge led my family to keep reusable bags in the car, and within a few months we rarely paid it. At the same time, Peter is right that a fee alone annoys some shoppers without changing much. That is why I would pair the charge with affordable paper or cloth bags placed right by the checkout. Overall, a fee is not a complete solution, but it is a useful first step when stores offer practical alternatives.`,

  "discussion|Principles of Microeconomics": `I believe free public Wi-Fi downtown is a wise use of public money, mainly because it supports people who cannot afford mobile data. As Noor points out, students and small business owners rely on the internet, and the crowded library shows that the demand is real. Last summer I worked at a downtown cafe where two employees used the city's free connection to process customer orders and handle deliveries. I understand Samuel's concern about cost. We should fund the network from the city's economic development budget, since free Wi-Fi helps shops attract customers and can be maintained with a modest advertising partnership. Public Wi-Fi therefore benefits the whole downtown.`,

  "discussion|Introduction to Public Health": `I support a tax on sugary drinks because it can meaningfully improve public health, as Rosa describes. Price changes shape everyday choices: when drinks cost more, families may choose water or milk instead, and the tax revenue can fund physical education or free water stations. In my city, a similar tax paid for fruit and vegetable vouchers at schools, and parents noticed that their children drank fewer sodas. I understand Ben's worry that such taxes burden lower-income families. That concern is important, and the tax should be paired with free drinking water and affordable healthy options so that the poor do not bear the cost alone. Overall, a carefully designed tax is worthwhile.`,

  "discussion|Introduction to Public Policy": `I agree with Valerie that online voting would strengthen local democracy, especially for working adults and voters with disabilities. My aunt uses a wheelchair and sometimes cannot reach her polling place when the weather is bad, so an online option would allow her to vote independently. Valerie is right that broader participation makes local decisions more legitimate. However, Ken's worries about security are serious. A reliable system would need paper backups, secure logins, and free internet access at libraries so that no neighborhood is excluded. With those safeguards, online voting is a fair improvement. Local elections would become more inclusive and accessible.`,

  "discussion|Media and Society": `In my view, social media can make people better informed, but only when they follow reliable sources carefully. As Tara says, platforms let readers see many perspectives quickly, including voices that newspapers ignore. For example, during a flooding emergency in my area, residents posted eyewitness videos and updates hours before the local news arrived, because officials had not yet confirmed what was happening. At the same time, Omar is right that short posts encourage people to skim headlines without checking facts. The key is teaching readers to verify information and read beyond the first sentence. Used thoughtfully, social media expands access to news rather than damaging understanding.`,

  "discussion|Organizational Behavior": `I think frequent informal check-ins are better for employees than annual performance ratings, as Grace suggests. Regular conversations give workers a chance to improve while a project is still underway instead of waiting months for a rating they can do nothing about. My sister works at a small design firm where weekly fifteen-minute check-ins replaced yearly reviews, and she says she now receives specific advice about her client emails rather than a vague number. Julian makes a valid point about fairness, however. To keep check-ins fair, managers should use simple written notes and common criteria so that every employee is judged consistently. With those safeguards, regular feedback clearly outweighs the drawbacks.`,

  "discussion|Introduction to Research Methods": `Governments should require scientists who receive public funding to share their data, because open data is how science corrects itself. As Zoe explains, taxpayers finance the research, and other teams can check the findings. In my statistics course, students discovered a calculation error in a published study only after the authors released their dataset. I understand Miguel's concern about fairness to researchers who spent years collecting information, and about sensitive records. Those problems can be solved with sensible rules: give scientists time to publish first, remove personal details before sharing, and explain how private medical data will be protected. With careful safeguards, sharing publicly funded data improves the quality and trustworthiness of research.`,

  "discussion|History of Modern Cities": `I agree with Ivy that historic buildings deserve protection, even when they need repairs. Old structures give a neighborhood an identity that new construction cannot copy, because they tie residents to the history of the place they call home. For example, my hometown saved a crumbling railway station and turned it into a lively market hall; today it draws more visitors than any other spot in the center, and nearby shops have grown. However, Henry is right that safety must come first. If a building is truly dangerous, residents should move out while engineers repair it. Local governments can also offer tax breaks to owners who restore facades instead of demolishing them. Preservation and safety can work together.`,

  "discussion|Museums and Communities": `I support free admission for one day each month, as Leah does, because museums belong to the public. A free day invites families and students who cannot easily pay an entrance fee, and it introduces them to art they might enjoy. Last month, my cousin took her three children to the science museum on a free day and came home excited about a space exhibition. Andre is right that free days can become crowded and that museums need money to operate. That is why I would combine free days with voluntary donations and timed entry slots to keep visitors comfortable. A small grant from the city could replace the missing revenue, keeping museums welcoming and financially stable.`,

  "discussion|Introduction to Urban Transportation": `I agree with Elif that banning private cars from historic centers is worth the inconvenience, because cleaner air and safer streets improve daily life for everyone who lives and shops downtown. In my city, one street near the old market was closed to private cars, and cafes quickly placed tables on the pavement while customer numbers rose. Daniel raises a fair concern about people who must drive for work or health reasons. Those needs can be met with exemptions for delivery vehicles, accessible transport for people with disabilities, and parking garages at the edge of the center. With those changes, a car-free center would bring more benefits than costs.`,
};

function capitalize(value: string): string {
  return value.length > 0 ? value[0]!.toUpperCase() + value.slice(1) : value;
}

function lowerFirst(value: string): string {
  return value.length > 0 ? value[0]!.toLowerCase() + value.slice(1) : value;
}

function stripTrailingPunctuation(value: string): string {
  return value.trim().replace(/[.!?]+$/, "");
}

function firstSentence(text: string): string {
  const match = /^[\s\S]*?[.!?](?=\s|$)/.exec(text.trim());
  const result = (match ? match[0] : text).trim();
  return result.endsWith(".") ? result : `${stripTrailingPunctuation(result)}.`;
}

function genericEmailResponse(prompt: EmailPrompt): string {
  const recipient =
    prompt.recipient === "your employer"
      ? "Mr. Saunders"
      : prompt.recipient === "your landlord"
        ? "Mr. Alvarez"
        : prompt.recipient === "a classmate"
          ? "Jonah"
          : prompt.recipient === "your group project partner"
            ? "Samira"
            : prompt.recipient;
  const intro = `I am writing about the following situation: ${firstSentence(prompt.situation)}`;
  const bodies = prompt.instructions.map((instruction) => {
    const match = /^(Explain|Describe|Ask|Request|Suggest|Propose|Apologize|Recommend|Invite|Decline|Thank|Offer)\b([\s\S]*)$/i.exec(
      instruction.trim(),
    );
    const verb = (match?.[1] ?? "").toLowerCase();
    const rest = lowerFirst(stripTrailingPunctuation(match?.[2] ?? instruction));
    switch (verb) {
      case "explain":
      case "describe":
        return `I would like to explain this clearly: ${rest}.`;
      case "ask":
      case "request":
        return `Could you please help me with this request: ${rest}?`;
      case "suggest":
      case "propose":
        return `I would like to suggest the following: ${rest}.`;
      case "apologize":
        return `I sincerely apologize for this: ${rest}.`;
      case "recommend":
        return `I would like to recommend the following: ${rest}.`;
      case "invite":
        return `I would like to invite you: ${rest}.`;
      case "decline":
        return `I am sorry that I must decline: ${rest}.`;
      case "thank":
        return `Thank you very much for this: ${rest}.`;
      case "offer":
        return `I would be glad to help: ${rest}.`;
      default:
        return `I also want to mention this point: ${rest}.`;
    }
  });
  const closing =
    "Please let me know if you need any additional information from me. I appreciate your time and consideration, and I look forward to your reply. Thank you very much for your help.";
  return `Dear ${capitalize(recipient)},\n\n${intro} ${bodies.join(" ")}\n\n${closing}\n\nSincerely,\nAlex`;
}

function genericDiscussionResponse(prompt: DiscussionPrompt): string {
  const [first, second] = prompt.student_posts;
  const a = first?.name ?? "My first classmate";
  const b = second?.name ?? "another classmate";
  return `I believe the question our professor raised is worth careful thought. In my view, the better option is the one that helps the largest number of people over time. ${a} makes a fair point, and I partly agree with that classmate's reasoning. However, I would add that practical results matter more than good intentions. ${b} also raises a reasonable concern, yet I think it overlooks an important benefit. For example, a well-designed policy can solve the problem step by step while still protecting the people who might be affected. Overall, I believe a balanced but clear position is the most useful contribution to our discussion.`;
}

/** Returns the authored bank response when available, otherwise a template. */
export function getModelResponse(prompt: Prompt): string {
  const authored = AUTHORED_MODEL_RESPONSES[modelResponseKey(prompt)];
  if (authored) return authored;
  return prompt.type === "email"
    ? genericEmailResponse(prompt)
    : genericDiscussionResponse(prompt);
}
