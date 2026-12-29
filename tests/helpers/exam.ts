import { ctwKey, type ExamForm } from "@/lib/exam-form";

/** All Complete-the-Words answer keys for a built form. */
export function completeWordsKeySet(form: ExamForm): string[] {
  return form.reading.complete_words.flatMap((passage) =>
    passage.blanks.map((blank) => ctwKey(passage.id, blank.id)),
  );
}

/** A perfect Reading answer sheet for a built form (full word typed in mixed case). */
export function perfectReadingAnswers(form: ExamForm): Record<string, string> {
  const answers: Record<string, string> = {};
  for (const passage of form.reading.complete_words) {
    for (const blank of passage.blanks) {
      const answer = blank.answer;
      answers[ctwKey(passage.id, blank.id)] =
        answer.charAt(0).toUpperCase() + answer.slice(1).toUpperCase();
    }
  }
  for (const set of form.reading.daily_life) {
    for (const q of set.questions) answers[q.id] = String(q.answer);
  }
  for (const passage of form.reading.academic) {
    for (const q of passage.questions) answers[q.id] = String(q.answer);
  }
  return answers;
}

/** A perfect Listening answer sheet for a built form. */
export function perfectListeningAnswers(form: ExamForm): Record<string, number> {
  const answers: Record<string, number> = {};
  for (const item of form.listening.choose_response) answers[item.id] = item.answer;
  for (const set of [
    ...form.listening.conversations,
    ...form.listening.announcements,
    ...form.listening.talks,
  ]) {
    for (const q of set.questions) answers[q.id] = q.answer;
  }
  return answers;
}
