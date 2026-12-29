import type { ExamForm } from "@/lib/exam-form";
import type { ActiveExamSession, SectionResult } from "@/lib/exam-types";

/**
 * Props shared by the four exam section renderers. `update` applies an
 * immutable change to the active exam session (persisted by ExamRunner).
 */
export interface ExamSectionProps {
  form: ExamForm;
  session: ActiveExamSession;
  update: (updater: (prev: ActiveExamSession) => ActiveExamSession) => void;
  /** Current epoch ms, refreshed by ExamRunner. */
  now: number;
  /** Epoch ms when the student began this section. */
  startedAt: number;
  /** Whole seconds elapsed in this section. */
  elapsedSeconds: number;
  /** True when the section timer is on and has reached zero. */
  expired: boolean;
  /** True when ExamRunner wants the section handed in automatically (timer expired). */
  autoSubmit: boolean;
  onSubmit: (result: SectionResult) => void;
}
