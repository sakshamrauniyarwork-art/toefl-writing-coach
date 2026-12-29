# TOEFL Writing Coach

A practice app for the **2026 TOEFL iBT**: a full four-section practice exam — **Reading → Listening → Writing → Speaking** (120 questions in about 90 minutes) — plus focused **Writing** practice for **Write an Email** and **Write for an Academic Discussion**. Every writing task is timed like the real exam and graded on the 0–5 scale with specific, actionable feedback.

**Works with or without an API key.** With `LLM_API_KEY` + models configured, Writing prompts are generated fresh by the LLM and Email/Discussion responses are graded by `GRADING_MODEL`. With no key (the default), the app runs fully offline: prompts come from an original built-in bank and a deterministic **built-in practice rater** grades responses on the server (`POST /api/grade` → `source: "builtin"`). The **full exam, Reading, Listening, Speaking, all 2026 question banks, and scoring work offline with no key at all**. See [Built-in practice rater](#built-in-practice-rater-grading-without-an-api-key) and [Full practice exam](#full-practice-exam-exam).

Everything in the exam is **original practice material** written for this app — no ETS test questions, passages, audio, or prompts are copied. Official ETS pages are cited only as the blueprint source. Scores are practice estimates, not official ETS scores.

---

## Setup (under 10 steps)

1. Install Node.js 20+ (Node 26 works).
2. `npm install`
3. `npm run dev` and open `http://localhost:3000` — **this already works offline** with the built-in prompt bank, the full practice exam, and the built-in practice rater. Open **Exam** (`/exam`) to start a timed full exam or a single-section run. Complete steps 4–7 only if you want live AI prompts and AI grading for Email/Academic Discussion.
4. `cp .env.example .env.local` (Windows PowerShell: `Copy-Item .env.example .env.local`)
5. Open `.env.local` and set `LLM_API_KEY` to your server-side API key.
6. Set `QUESTION_MODEL` (fast/cheap, e.g. `gpt-4o-mini`) and `GRADING_MODEL` (strongest available, e.g. `gpt-4o`).
7. Optionally set `LLM_BASE_URL` for any OpenAI-compatible provider (OpenRouter, Groq, Together, vLLM, Azure-compatible gateway). Restart `npm run dev` and confirm `GET /api/config` shows `"prompt_ai": true`, `"grading_ai": true`, `"grading_engine": "ai"`.
8. Run `npm test` for unit tests; run `npm run test:calibration` with `.env.local` loaded to check **AI** grading calibration against the 8-response set (skipped automatically without credentials).

> **The API key is server-only.** It is read exclusively in `src/lib/llm.ts` from `process.env.LLM_API_KEY` inside route handlers. Never use a `NEXT_PUBLIC_` prefix for it.

### Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `LLM_API_KEY` | `.env.local`, server only | Secret for the LLM provider |
| `LLM_BASE_URL` | `.env.local`, server only | OpenAI-compatible base URL (default `https://api.openai.com/v1`) |
| `QUESTION_MODEL` | `.env.local`, server only | Fast, cheap model used **only** by `/api/generate-prompt` |
| `GRADING_MODEL` | `.env.local`, server only | Strongest model used **only** by `/api/grade` |

All four variables are optional. When they are absent the app stays fully functional: prompts come from the built-in bank and grading runs on the built-in practice rater. AI prompt generation needs `LLM_API_KEY` + `QUESTION_MODEL`; AI grading needs `LLM_API_KEY` + `GRADING_MODEL`. `GET /api/config` reports which engines are active (no secrets are returned). The exam's Reading, Listening, and Speaking sections and its Build a Sentence items never call an LLM; only the exam's Email and Academic Discussion answers are sent to `POST /api/grade` (blank answers are scored locally as 0 and never hit the network).

For local calibration runs, export the same variables in your shell before `npm run test:calibration` (Next.js does not auto-load `.env.local` into Vitest). On Windows PowerShell:

```powershell
Get-Content .env.local | Where-Object { $_ -match '=' -and $_ -notmatch '^#' } | ForEach-Object {
  $k, $v = $_ -split '=', 2
  [Environment]::SetEnvironmentVariable($k.Trim(), $v.Trim(), 'Process')
}
npm run test:calibration
```

---

## Desktop shortcut (Windows)

`scripts/launch-toefl-coach.ps1` powers a **TOEFL Writing Coach** shortcut on the desktop (`public/toefl-coach.ico` is its icon). Double-clicking it:

1. Opens `http://localhost:3001` in the default browser if the server is already running.
2. Otherwise starts the production server (`npm run start -- -p 3001`, falling back to `npm run dev` if no build exists) in a **minimized console window** titled *"TOEFL Writing Coach server - close this window to stop"*, waits until port 3001 is listening, then opens the browser.

Closing that minimized window stops the server. Keep it open while you practice. After editing the app and rebuilding (`npm run build`), the shortcut serves the new build; if the production server is already running, close its minimized window first and launch the shortcut again.

To recreate the shortcut (e.g. after moving the project folder), run in PowerShell:

```powershell
$project = (Get-Location).Path
$desktop = [Environment]::GetFolderPath('Desktop')
$shell = New-Object -ComObject WScript.Shell
$sc = $shell.CreateShortcut((Join-Path $desktop 'TOEFL Writing Coach.lnk'))
$sc.TargetPath = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$sc.Arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + (Join-Path $project 'scripts\launch-toefl-coach.ps1') + '"'
$sc.WorkingDirectory = $project
$sc.IconLocation = (Join-Path $project 'public\toefl-coach.ico') + ',0'
$sc.Description = 'Open TOEFL Writing Coach (starts the local server if needed)'
$sc.WindowStyle = 7
$sc.Save()
```

The launcher needs Node.js at `C:\Program Files\nodejs\npm.cmd` (the default installer location). If Node lives elsewhere, edit `$Npm` at the top of `scripts/launch-toefl-coach.ps1`.

---

## Deploy (Vercel)

1. Push the repo to GitHub and import it in Vercel.
2. Set `LLM_API_KEY`, `QUESTION_MODEL`, `GRADING_MODEL`, and optionally `LLM_BASE_URL` as Vercel Environment Variables (no `NEXT_PUBLIC_` prefix).
3. Deploy. Next.js App Router route handlers run on the Node.js runtime by default here (`export const runtime = "nodejs"`).

**Production note on rate limiting and caching:** both are in-memory per server instance (`src/lib/rate-limit.ts` and `src/lib/grade-cache.ts`), so a serverless deployment treats each cold start as fresh. For durable limits, replace `checkRateLimit` with `@upstash/ratelimit` + Vercel KV (`limit: 10, window: "1 m"`, keyed by `getClientIp(request)`). For a shared 24-hour grading cache, replace the `Map` in `grade-cache.ts` with Vercel KV `SET key value EX 86400 NX` using the same `gradeCacheKey`.

---

## Architecture

| Layer | Files |
| --- | --- |
| Shared types | `src/lib/types.ts` |
| Zod request + LLM schemas | `src/lib/schemas.ts` |
| Rubric, categories, constants | `src/lib/constants.ts` |
| Storage interface + localStorage | `src/lib/storage.ts`, `src/hooks/useCoach.tsx` |
| Prompt generation + dedupe | `src/lib/prompts.ts`, `src/lib/dedupe.ts`, `src/lib/words.ts` |
| Built-in fallback prompt bank (offline/demo) | `src/lib/fallback-prompts.ts` |
| Official ETS references, rubric & task frames | `src/lib/toefl-resources.ts` |
| Exam blueprint, timings, counts, bands | `src/lib/exam-blueprint.ts`, `src/lib/exam-types.ts` |
| Exam question banks (original, offline) | `src/lib/reading-bank.ts`, `src/lib/listening-bank.ts`, `src/lib/build-sentence-bank.ts`, `src/lib/speaking-bank.ts` |
| Exam form builder + scoring | `src/lib/exam-form.ts`, `src/lib/exam-scoring.ts`, `src/lib/speaking-rater.ts`, `src/lib/blank-feedback.ts` |
| Exam session persistence + writing part timers | `src/lib/exam-session.ts`, `src/lib/seeded.ts` |
| Exam UI | `src/components/exam/ExamRunner.tsx`, `ReadingSection.tsx`, `ListeningSection.tsx`, `WritingSection.tsx`, `SpeakingSection.tsx`, `shared.tsx` |
| Exam pages | `src/app/exam/page.tsx`, `src/app/exam/run/page.tsx`, `src/app/exam/result/[id]/page.tsx` |
| Writing grade client (blank handling, 1 retry) | `src/lib/grade-client.ts` |
| Audio hooks (browser speech synthesis / capture) | `src/hooks/useNarration.ts`, `src/hooks/useRecorder.ts` |
| Config status route | `src/app/api/config/route.ts` (`GET`, no secrets; reports `prompt_ai`, `grading_ai`, `grading_engine`) |
| Grading prompt, AI grader + hard caps | `src/lib/grading.ts` |
| Built-in practice rater (offline grading) | `src/lib/builtin-grader.ts` |
| Rule-based grammar checks + vocabulary upgrades | `src/lib/language-check.ts` |
| Model responses for all 24 bank prompts | `src/lib/model-responses.ts` |
| LLM transport (30s timeout, 1 retry) | `src/lib/llm.ts` |
| Rate limit + 24h cache | `src/lib/rate-limit.ts`, `src/lib/grade-cache.ts` |
| API routes | `src/app/api/generate-prompt/route.ts`, `src/app/api/grade/route.ts` |

### Missing API key / offline fallback (troubleshooting)

- **Symptom (old builds):** red "AI grading is not configured… Server is missing `LLM_API_KEY`, `GRADING_MODEL`" banners on `/write`, and submit failing with `503`.
- **Cause:** `.env.local` is missing (or `LLM_API_KEY` / `GRADING_MODEL` is unset). The app previously required an LLM for every grade.
- **What happens now:** grading never fails because of a missing key. `POST /api/grade` uses the AI grader only when the key is configured; otherwise it grades with the built-in practice rater (or falls back to it if the AI call/validation fails), returning `200` with `"source": "builtin"`, a `notice`, and `feedback.grader: "builtin"`. The workspace shows a blue info alert ("Built-in practice rater is active…") instead of an error, and the feedback report is labelled **Built-in practice rater**.
- **Prompt generation offline:** when the server has no LLM config (or the provider is unreachable), `POST /api/generate-prompt` returns a schema-valid original prompt from the built-in bank in `src/lib/fallback-prompts.ts` (12 email scenarios covering all 12 categories + 12 discussion scenarios across topics), with `"source": "builtin"` and a notice shown on the Prompt screen.
- **To enable AI generation and grading:** create `.env.local` with `LLM_API_KEY`, `QUESTION_MODEL`, and `GRADING_MODEL`, then **restart** `npm run dev` (Next.js reads env vars at startup). Confirm with `GET /api/config` → `{"prompt_ai":true,"grading_ai":true,"grading_engine":"ai"}`.
- **AI grader fails mid-request:** if the configured LLM returns invalid JSON twice, times out, or errors, `/api/grade` silently falls back to the built-in rater for that response (`"source": "builtin"` + notice). The server logs only `[grade] llm_grading_failed_fallback` — never student text.
- Common provider errors are mapped to actionable messages: rejected key (401/403), provider rate limit (429), timeout (504), and transient provider failure (502). These appear on `/api/generate-prompt`; on `/api/grade` they trigger the built-in fallback instead.

### Built-in practice rater (grading without an API key)

`src/lib/builtin-grader.ts` exports `gradeWithBuiltin(request): Feedback`. It is a deterministic, server-side heuristic rater that runs with no network and no API key, so `POST /api/grade` works offline. **It is a practice estimate, not an official ETS score, and not a substitute for a human rater.**

What it does:

- **Same output contract as the AI grader.** Same 0–5 scale, same criteria names and order (email: Task completion, Social conventions, Organization, Language use; discussion: Position and support, Engagement with peers, Elaboration, Language use), same nine-section feedback report, validated by `feedbackSchema`. Every grade is then passed through `enforceCaps` so the hard caps apply identically: missing email instruction ≤ 3; discussion with no peer engagement ≤ 3; discussion under 100 words ≤ 3; >25% prompt copying ≤ 2; off-topic 0–1; non-English or off-topic responses get 0.
- **Feedback quality rules are preserved.** Every quote in `evidence`, `corrections`, and `vocabulary_upgrades` is a literal substring of the student's text (never invented). At most 8 corrections, at most 6 vocabulary upgrades, exactly 3 priority fixes, and a 100–150 word model response (authored per bank prompt in `src/lib/model-responses.ts`).
- **Email scoring.** Strips the greeting and sign-off, then checks each instruction for keyword/concept coverage plus a "why" cue and a leading-verb speech-act cue (full / partial / missing); length and concrete details feed Task completion. Social conventions, organisation (purpose early, linking markers, paragraphing, sentence variety), and Language use (rule-based grammar/punctuation checks from `src/lib/language-check.ts`, vocabulary range, sentence variety) are scored from separate feature groups.
- **Discussion scoring.** Position and support (stance strength, reason markers, examples, concession), Engagement with peers (both classmates named, engagement verbs, concession/rebuttal), Elaboration (length, example phrases/places, causal markers, sentence length, vague-word penalty), and Language use from the same rule-based checker.
- **Calibration.** `tests/fixtures/calibration-set.ts` holds 8 original responses (two each at 2, 3, 4, 5 across both tasks). The built-in rater scores all 8 within ±1 (currently exact). All 24 authored bank model responses are 100–150 words, copy < 20% of their prompt, and grade as 4.
- **Cache keys are engine-aware.** `gradeCacheKey(prompt, response, engine)` hashes `engine` (`"ai"` or `"builtin"`), so enabling or disabling AI grading never serves a stale grade from the other engine.

**Limits you should know:** the built-in rater is a heuristic estimator. It matches surface features (length, keywords, connectives, peer names, rule-based errors) rather than truly understanding meaning. It can be fooled by padding, may miss unusual but valid structure or paraphrased instructions, and cannot judge subtle relevance or humour the way a language model or human can. Treat its scores as a directional practice guide. Configure `GRADING_MODEL` when you want AI feedback; the UI always labels which engine produced a grade.

| Scenario | Engine used | Response |
| --- | --- | --- |
| No `LLM_API_KEY` or no `GRADING_MODEL` | Built-in | `200`, `source: "builtin"`, `notice` explains AI grading is not configured |
| Both configured, LLM succeeds & validates | AI (`GRADING_MODEL`) | `200`, `source: "ai"`, `feedback.grader: "ai"` |
| Both configured, LLM fails / invalid JSON twice / times out | Built-in | `200`, `source: "builtin"`, `notice` explains the fallback |

### Reliability and cost controls

- Every request body and every LLM JSON output is validated with Zod. A failed LLM output triggers **one retry with the validation error appended**, then a friendly error.
- 30-second timeout on LLM calls with one retry on transport/5xx failure.
- `/api/grade` rejects responses over **1,200 words** before grading, rate-limits to **10 requests/minute per IP**, and caches identical gradings for **24 hours** keyed on SHA-256 of `engine + task + prompt + response` (AI and built-in grades never collide).
- Student text is never logged on the server.
- Deterministic score caps are enforced in `enforceCaps` for **both** graders (missing email instruction ≤ 3; discussion with no peer engagement ≤ 3; discussion under 100 words ≤ 3; >25% prompt-word copying ≤ 2; off-topic 0–1). The built-in rater also applies them directly, so its output is identical whether graded via `gradeWithBuiltin` or through the route.
- `/api/grade` falls back to the built-in rater when the configured AI grader fails, so a provider outage never blocks practice.

### Anti-repetition

localStorage stores the last **200 prompt fingerprints** and **30 prompt summaries**. Each generation sends a random seed, a randomly selected category + recipient (email) or topic (discussion), and the 30 recent summaries with an explicit "Do not reuse these topics, scenarios, or recipients" instruction. A keyword-overlap check (>40%) regenerates once.

## Full practice exam (`/exam`)

The **Exam** tab runs a complete 2026 TOEFL iBT practice test, or a single-section run from the same form.

| Order | Section | Time | Items in a full practice form | Task types |
| --- | --- | --- | --- | --- |
| 1 | Reading | 30 min | 50 | Complete the Words (30 blanks, 6 original passages), Read in Daily Life (10 questions, 4 sets), Read an Academic Passage (10 questions, 2 passages) |
| 2 | Listening | 29 min | 47 | Listen and Choose a Response (15), Listen to a Conversation (10, 2 conversations × 5), Listen to an Announcement (6, 3 × 2), Listen to an Academic Talk (16, 4 × 4) |
| 3 | Writing | 23 min | 12 | Build a Sentence (10 × 1 pt, auto-scored), Write an Email (1 × 0–5), Write for an Academic Discussion (1 × 0–5) |
| 4 | Speaking | 8 min | 11 | Listen and Repeat (7 items × 0–5), Take an Interview (1 set of 4 questions × 0–5) |

- **Official blueprint.** Section order, item totals (50 / 47 / 12 / 11 = 120), timings (30 / 29 / 23 / 8 min ≈ 90 min), and task ranges follow the 2026 ETS test specifications (see [Official TOEFL resources](#official-toefl-resources-what-the-prompts-rubric-and-exam-blueprint-are-based-on)). Where ETS publishes an official range, the practice form uses the exact official total for that section.
- **One fresh randomized form per attempt.** `buildExamForm(seed)` in `src/lib/exam-form.ts` deterministically draws from the original offline banks; the same seed always rebuilds the same form, so a page refresh resumes exactly the same questions. The saved attempt (`ActiveExamSession`) also persists every answer, the current section, section start time, and writing part timing under `toefl-coach:exam-active:v1` in localStorage.
- **Official-style flow.** `/exam` shows the blueprint, scoring explanation, band table, sources, an active-attempt resume banner, and past results. `/exam/run` shows directions for each section, then starts the section timer on **Begin section**. Submitting a section moves forward only; there are no breaks and no going back. A refresh resumes the attempt, and the section clock keeps running while away. Timed mode auto-submits Reading, Listening, and Writing when a section's time runs out. Untimed mode turns off countdowns, auto-submit, and the writing per-part deadlines.
- **Writing timing extras.** In timed mode the Writing section tracks the suggested per-task budget (Build a Sentence 6 min, Email 7 min, Discussion 10 min of the 23-min section) and moves forward when a part's budget runs out; discussion time never forces an auto-advance. Submitting the section grades Email and Discussion in parallel (blank answers → local 0 feedback via `blankResponseFeedback`), adds both to writing history, and retries once on a transient `/api/grade` failure while keeping the answer saved.
- **Listening audio.** Played once, with questions hidden until narration ends; replay is not offered for an item once it has played. Audio uses the browser's Web Speech API (no recorded ETS voices or real test audio). If speech synthesis is unsupported or fails, a transcript fallback is shown so the section remains usable offline.
- **Speaking.** Listen and Repeat and Take an Interview follow prompt → short preparation → timed response → review. Responses are captured with the browser microphone when available (speech recognition fills an editable transcript) or can be typed. No audio is stored or uploaded. Speaking is **scored only from the transcript and response timing** by `src/lib/speaking-rater.ts` — pronunciation, accent, and true fluency are not assessed. Skipped or empty items are marked **unscored** and excluded from both the earned and maximum points rather than counted as zero.

### How the exam is scored

- **Reading and Listening:** 1 point per correct answer (50 and 47 possible in a full form). Complete the Words accepts just the missing letters (case-insensitive), the whole word, or prefix + letters; Build a Sentence requires the exact token order, ignoring case and extra spaces.
- **Writing:** Build a Sentence (10 × 1 pt) + Email (0–5) + Discussion (0–5) = 20 points. Email and Discussion use the built-in practice rater, or the AI grader when `GRADING_MODEL` is configured, with the same rubric, caps, and improvement feedback as the writing workspace.
- **Speaking:** each scored item is 0–5, so a fully answered section is out of 55.
- **Section band (1–6, half bands):** each section's percentage is mapped through `PRACTICE_BAND_TABLE` in `src/lib/exam-blueprint.ts` (for example ≥93% → 6.0, ≥86% → 5.5, ≥78% → 5.0, ≥62% → 4.0, ≥30% → 2.0, below 22% → 1.0).
- **Overall band:** the average of the four section bands, rounded to the nearest half band (halves round up). A full exam report also shows an approximate **0–120 comparable score** interpolated from the overall band (band 1 ≈ 0, band 4 ≈ 72, band 5 ≈ 95, band 6 ≈ 120) for students used to the older scale during the transition period. Single-section practice reports show that section's band only.
- **Not official:** bands, cutoffs, and the 0–120 number are **this app's practice estimates, not official ETS scores or conversions**. Reports carry the disclaimer "Practice estimate, not an official ETS score." and never claim otherwise.

Results are saved in localStorage (`exam_results`, last 50 kept) and viewable at `/exam/result/[id]`, with per-section breakdowns, item-by-item review (your answer, correct answer, explanation, skill), full feedback reports for the Email and Academic Discussion, and per-item Speaking feedback. A run is only recorded once it is finalized (all four sections submitted for a full exam, or the chosen section submitted for section practice). The result page is a client page that reads the result from local storage.

**Honest limits:** question content and audio are original, browser-synthesized practice material; accents depend on voices installed on the device; speaking is graded from a transcript; and the band/comparable mappings are directional approximations. See `/exam` for the same notes plus the ETS blueprint source links.

---

### Official TOEFL resources (what the prompts, rubric, and exam blueprint are based on)

| ETS resource | URL | How this app uses it |
| --- | --- | --- |
| Test Content (2026 four-section format) | <https://www.ets.org/toefl/test-takers/ibt/about/content.html> | Section order, item counts, task types, and timing blueprint for the practice exam (Reading 50 items/30 min, Listening 47 items/29 min, Writing 12 items/23 min, Speaking 11 items/8 min). Structure only — no ETS questions or content. |
| TOEFL iBT Test Specifications 2026 (PDF) | <https://www.ets.org/content/dam/ets-org/pdfs/toefl/toefl-ibt-test-specifications-2026.pdf> | Official item ranges per task type, the 1–6 half-band score reporting scale, and the four-section structure. Used to describe the blueprint; no ETS test items are reproduced and the app's bands/cutoffs/0–120 comparable are clearly labelled practice estimates. |
| TOEFL iBT Test Writing Section | <https://www.ets.org/toefl/test-takers/ibt/about/content/writing.html> | Task purpose and format for **Write an Email** (academic or social situation: request, give information, propose a solution; clear, on-topic, basic conventions) and **Write for an Academic Discussion** (online discussion; state and support an opinion, respond to others' viewpoints, academic tone). Also the rule that topics need no specialized background knowledge. |
| TOEFL iBT Writing Rubrics | <https://www.ets.org/pdfs/toefl/toefl-ibt-writing-rubrics.pdf> | Verbatim 0–5 descriptors of the official **Writing for an Academic Discussion Rubric**, embedded in `SCORING_GUIDE` via `OFFICIAL_ACADEMIC_DISCUSSION_RUBRIC` in `src/lib/toefl-resources.ts`. |
| TOEFL iBT Writing Rubrics (enhanced) | <https://www.ets.org/pdfs/toefl/toefl-ibt-writing-rubrics-enhanced.pdf> | Accessible cross-check of the same Academic Discussion rubric wording. |
| TOEFL iBT Writing Practice Questions | <https://www.ets.org/pdfs/toefl/toefl-ibt-writing-practice-sets.pdf> | Reference for official-style task directions and response tips (10 minutes, at least 100 words, add your own perspective, disagree respectfully). Used as a **format reference only**; none of its items or sample responses are reproduced. |

- The prompt generator system prompt (`src/lib/prompts.ts`) embeds a paraphrased format reference (`TOEFL_PROMPT_FORMAT_REFERENCE`) plus a strict originality rule: invent every scenario, course, name, and question; never copy or closely paraphrase any ETS item or test-prep source.
- The Prompt screen renders official-style directions (`TOEFL_TASK_FRAMES` in `src/lib/toefl-resources.ts`): *"Write an email to {recipient}. In your email, do the following:"* and *"Your professor is teaching a class on {course}. Write a post responding to the professor's question. In your response, you should: express and support your opinion; make a contribution to the discussion. An effective response will contain at least 100 words. You will have 10 minutes to write it."*
- The Practice app labels every prompt as an original practice prompt, not an ETS item, and the feedback disclaimer reads "Practice estimate, not an official ETS score."
- **Write an Email rubric:** ETS does not publish a separate public email rubric in the Writing rubrics PDF. `SCORING_GUIDE` therefore pairs the official Academic Discussion rubric with email practice descriptors adapted from the official task description to the same 0–5 scale (criteria: Task completion, Social conventions, Organization, Language use). If you obtain exact official email descriptors, paste them into `SCORING_GUIDE` and re-run `npm run test:calibration`.
- Writing resources were accessed 2026-12-25; the two exam-blueprint resources above were accessed 2026-12-26. The links and usage notes are also shown on the **Settings** screen, and the exam-blueprint sources appear on `/exam` and every exam report.
- **Original exam banks:** all Reading passages and Complete-the-Words blanks, Listening scripts and questions, Build a Sentence token sets, and Speaking Listen-and-Repeat sentences and interview sets were written for this app (`src/lib/reading-bank.ts`, `listening-bank.ts`, `build-sentence-bank.ts`, `speaking-bank.ts`). `tests/exam-bank.test.ts` and `tests/exam-scoring.test.ts` check bank sizes, form counts, determinism, and scoring.

`SCORING_GUIDE` in `src/lib/constants.ts` is the single source of truth injected into the **AI** grader prompt (`buildGraderMessages` in `src/lib/grading.ts`). Any rubric edit must be followed by `npm run test:calibration`. The built-in practice rater does not read `SCORING_GUIDE`; its criteria names, holistic mapping, and caps live in `src/lib/builtin-grader.ts` and `enforceCaps`, and its calibration is checked offline by `tests/builtin-grader.test.ts`.

---

## Customizing content

### Add a new email category

1. Add the phrase to `EMAIL_CATEGORIES` in `src/lib/types.ts` (e.g. `"request a room change"`).
2. Nothing else is required: the Zod schema, client seed picker, and generator prompt all derive from that constant.
3. Add a sample to `tests/dedupe.test.ts` if you want dedicated coverage.

### Add a new academic discussion topic

1. Add the phrase to `DISCUSSION_TOPICS` in `src/lib/types.ts` (e.g. `"architecture"`).
2. The Zod schema, client seed picker, and generator prompt automatically include it.

### Add a new email recipient

Add the phrase to `RECIPIENTS` in `src/lib/constants.ts`.

### Recalibrate the grader

**AI grader:** edit `SCORING_GUIDE` or `buildGraderMessages` in `src/lib/grading.ts`, then **always re-run**:

```powershell
npm run test:calibration
```

The 8 original calibration responses in `tests/fixtures/calibration-set.ts` (two each at 2, 3, 4, 5, split across both tasks) are shared by both graders. `npm run test:calibration` asserts every **live AI** grade is within ±1 of the expected score (skipped when `LLM_API_KEY` / `GRADING_MODEL` are absent), and that the **built-in** rater is within ±1 offline.

**Built-in rater:** edit the feature weights in `src/lib/builtin-grader.ts`, then run `npm test`. `tests/builtin-grader.test.ts` checks the 8 calibration cases (±1), all 24 bank model responses (100–150 words, < 20% prompt copying, score ≥ 4), the hard caps on live examples, exact-substring quotes, the 3/8/6 feedback limits, and the holistic mapping.

---

## Tests

```powershell
npm run lint        # TypeScript strict check
npm test            # 15 files: word count, timer, dedupe (incl. 50-prompt run), schemas, retry, fallback bank, official TOEFL resources, 100-word check, calibration structure, built-in practice rater, exam blueprint/banks/form, exam types, exam rubric, exam scoring, speaking rater, exam session/persistence + writing timers, grade client
npm run test:calibration  # built-in ±1 (offline) + live AI ±1 calibration against GRADING_MODEL (skipped without env vars)
```

Exam-specific test files: `tests/exam-bank.test.ts` (blueprint totals/order, official ranges, bank sizes, deterministic form building), `tests/exam-scoring.test.ts` (Complete the Words/Build a Sentence, Reading/Listening/Writing/Speaking scoring, `finalizeExamResult`), `tests/speaking-rater.test.ts` (repeat/interview scoring, caps, improvement feedback), `tests/exam-session.test.ts` (active-session normalization/persistence, writing part timing and budget overrun), and `tests/grade-client.test.ts` (blank local scoring, retries, error messages).

## Assumptions

1. OpenAI-compatible `/chat/completions` API via `LLM_API_KEY`, `LLM_BASE_URL`, `QUESTION_MODEL`, `GRADING_MODEL`.
2. Scoring uses the official ETS Academic Discussion rubric descriptors (from the ETS Writing rubrics PDF) plus email practice descriptors adapted from the official Writing section task description, with deterministic hard caps; official ETS email rubric descriptors were not available in the public PDF, so replace the email section of `SCORING_GUIDE` if ETS publishes them.
3. "Mixed session (5 prompts)" is a guided 5-prompt email/discussion sequence with a progress indicator.
4. localStorage holds attempts, drafts, settings, fingerprints, summaries, and the active prompt; clearing browser data removes them.
5. Rate limiting and grading cache are in-memory per server instance (best-effort on serverless); Redis/KV swap is documented above.
6. `time_used_seconds` is actual elapsed time; `submitted_over_time` is informational and never affects the score.
7. Weakest criterion is computed from per-criterion averages across all attempts.
8. Timer warnings at 60s, 30s, 10s, and time-up are announced via `aria-live`.
9. Screen flow is client-side with the active prompt and draft persisted in localStorage so refresh resumes work.
10. Cost controls include JSON-mode low-temperature grading, a 24-hour grade cache, and pre-LLM word-limit rejection.
11. Originality combines LLM instructions, seeded category/recipient/topic selection, fingerprint matching, and a 40% keyword-overlap regeneration guard.
12. With no LLM credentials, the built-in practice rater (`src/lib/builtin-grader.ts`) grades offline. It is a deterministic heuristic estimator that shares the AI grader's output schema, criteria names, caps, and calibration set, but it is not a substitute for AI/human grading; the UI always labels which engine produced a grade.
13. Exam scores are practice estimates: section bands use the app's own 1–6 cutoff table, the overall band is the average of section bands rounded to the nearest half band, and the 0–120 comparable score is an interpolation for the transition period — none is an ETS score or official conversion.
14. Exam audio is generated by the browser's speech synthesis and speech capture/recognition depends on browser support; no audio is recorded, stored, or uploaded. Speaking is scored from the transcript and timing only, and skipped/empty speaking items are excluded from the maximum instead of counted as zero.
15. Exam forms, answers, and results live in localStorage, with one active attempt at a time; clearing browser data removes them. Full exam runs are saved only after all four sections are submitted.
