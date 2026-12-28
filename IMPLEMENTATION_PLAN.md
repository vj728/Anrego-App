# Angrezzo — Implementation Plan (M1 Mic Test & M2 Day 1)

Angrezzo is an Android-first Expo mobile app (package `com.angrezzo.app`) that helps Hindi-speaking beginners speak a little English every day, starting with Day 1 (`"This is"` + consonant-start `"a ___"` nouns). Execution is split into two gated milestones: **M1** builds the standalone Android mic-test harness with blind observer labeling and JSONL log export to validate speech accuracy on real beginners first, and **M2** delivers the complete Day 1 learning experience once M1 clears the go/no-go bar.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> All product, speech-checking, privacy, and milestone decisions from our planning interview are locked below. Review and approve to begin Milestone 1 execution (renaming `Anrego` → `Angrezzo` with `com.angrezzo.app` and building M1 only). **M2 work stays gated behind both your real-world M1 beginner test results AND your supplied visual design.**

- **Confirmed Design Ownership Gate (Strict):** Do **not** invent, design, or code any screen's visual look on our own. **M2 is completely blocked on visual design** until you supply it—if any screen, state, or element isn't covered by your design, we will stop and ask you first before writing UI code.
- **Confirmed M1 Exception:** Build **M1 as one plain, unstyled test screen** (basic system controls, default React Native styling, minimal layout spacing only) so real beginner mic testing does not wait for visual design.
- **Confirmed App Identity & Platform:** Rename the nested Expo workspace from `Anrego` to **`Angrezzo`**, permanently lock Android package ID **`com.angrezzo.app`**, keep Expo SDK `~58.1.5` / React Native `0.88.2` / React `19.3.0` default minimum Android version, and use the system Hindi (Devanagari) font. Keep the root Vite workspace untouched and exclude `Angrezzo` from root TypeScript checking.
- **Confirmed Two-Milestone Gate:**
  - **M1 (Execute Now — One Plain Unstyled Screen):** Inline Hindi consent notice + checkbox → Mic & internet check → Participant ID & `en-IN` / `en-US` toggle → Day 1 speaking prompts (emojis + `expo-speech` TTS + Start/Stop + Skip after 2 silences/errors) → Blind observer labeling (`"Said correctly"` / `"Said wrong"` + category + optional note) **before** grade reveal → Grade/transcript/5 alternatives reveal → On-device JSONL logging (zero raw audio) → Plain Go/No-Go summary + Export & Clear buttons.
  - **M2 (Wait for M1 Pass + User Design):** Welcome → Mic & internet check → Understand → Arrange (5) → Say it (10) → Answer (10) → Summary & `"Retry mistakes"` round → Replay any section freely. Bundled audio clips with TTS fallback, supplied visual design/illustrations, and tester/log tools hidden behind a long-press.
- **Confirmed M1 Go / No-Go Criteria (10 beginners × 20 prompts on ≥ 2 budget Android phones):**
  - 10 prompts spoken correctly + 10 intentionally wrong per participant (**at least 4 of the 10 wrong prompts must specifically drop `"a"`**, e.g. `"This is cat"`).
  - **Overall Pass:** False greens ≤ 10% AND false reds ≤ 15%.
  - **Hard Dropped-`"a"` Blocker:** If **more than 10%** of dropped-`"a"` wrong attempts receive green, M1 is **NO-GO** regardless of overall average.
- **Confirmed Normalization Order & Apostrophe Handling:** Expand contractions **`"isn't"` → `"is not"`**, **`"it's"` → `"it is"`**, and **`"that's"` → `"that is"`** **before** stripping punctuation, matching both ASCII straight apostrophe (`'`) and curly apostrophe (`’`). Strip `"um"` and `"uh"` fillers; require every remaining word (including `"a"`) in exact order.
- **Confirmed Answer Acceptance Lists:**
  - Negative dog example (`"Is this a cat?"`): `"No, this is not a cat."`, `"No, it is not."`, `"No, it is not a cat."`, `"No, it is not. It is a dog."`, `"No, it is not. This is a dog."`, `"No, this is not a cat. This is a dog."` Saying `"No, this is a dog."` (or `"No, it is a dog."`) grades **red** with `"Your meaning is right. Now use not."` (same single retry). Hint: Hindi cue + `"No, this is not a ___."` Follow-up: `"This is a dog."`
  - Positive cat example (`"Is this a cat?"`): `"Yes, it is."`, `"Yes, this is a cat."`, `"Yes, it is a cat."`
- **Confirmed Day 1 Question Mix (25 Total, consonant-start `"a ___"` nouns only):**
  - **Arrange (5):** 2 positive, 1 negative, 2 question (exact shuffled words, no distractors).
  - **Say it (10):** 4 positive, 3 negative, 3 question.
  - **Answer (10):** 5 yes, 5 no, randomized order per session.
- **Confirmed Stuck-Learner & Privacy Rules:**
  - After **2 consecutive silences or errors** on the same prompt, reveal a **Skip** button; log the skip event, never mark it red, and do not consume a retry.
  - Keep raw audio recording/persistence explicitly disabled (`recordingOptions: { persist: false }`). Zero analytics or crash SDKs in v1.
- **Confirmed Delivery Profiles:** **EAS Build** with a `development` profile for coding/debugging and a standalone `preview` APK so testers run M1 without a computer.

---

## 1. Overview & Core Concept

- **What It Does:** Teaches Hindi-speaking beginners one small English speaking pattern per day (`"This is"` on Day 1) by moving from comprehension → sentence building → spoken production → spoken Q&A, with strict local checking that enforces complete sentences (including articles like `"a"` and negatives like `"not"`).
- **Target Audience / Persona:** Adult and teen Hindi-speaking beginners in India using everyday/budget Android phones who can read simple English words but freeze when speaking. In M1, sessions are facilitated by a human observer sitting beside the learner.
- **Key Value:** Proves with real beginner speech data—before investing in audio/art production—whether Android speech recognition reliably catches missing `"a"` and missing `"not"` without unfairly penalizing genuine beginner pronunciation.

---

## 2. User Experience & Visual Design

### Key User Flows

```text
M1 MIC TEST HARNESS (One Plain, Unstyled Screen — Build First)
┌────────────────────────────────────────────────────────────────────────────┐
│ 1. Hindi Voice Consent (top block until accepted)                          │
│    • Notice: speech provider may process voice; no audio saved by Angrezzo │
│    • Checkbox: adult OR parent permission for under-18s                    │
├────────────────────────────────────────────────────────────────────────────┤
│ 2. Mic & Internet Check + Session Controls                                 │
│    • Permission check ("Open Settings" if permanently denied)              │
│    • Participant ID input (e.g. P01) · Locale toggle: [en-IN] [en-US]      │
├────────────────────────────────────────────────────────────────────────────┤
│ 3. Active Prompt (20-prompt queue: 10 Say it + 10 Answer)                  │
│    • Plain emoji, sentence type, English + Hindi text, Hint, Play TTS      │
│    • [Start] / [Stop] (auto-stop on silence) · [Skip] after 2 errors       │
│    • Silence / offline -> plain status notice (never red, no retry used)   │
├────────────────────────────────────────────────────────────────────────────┤
│ 4. Blind Observer Label (shown BEFORE green/red reveal)                    │
│    • [Said correctly]  [Said wrong]                                        │
│    • If wrong: [Dropped "a"] [Missing "not"] [Other wrong]                 │
│    • Optional note input · [Submit & Reveal]                               │
├────────────────────────────────────────────────────────────────────────────┤
│ 5. Grade Reveal + Controls (only after label submitted)                    │
│    • Plain text/label verdict (Green / Red / "use not" message)            │
│    • Top transcript + all 5 alternatives + [Retry] (once) or [Next]        │
├────────────────────────────────────────────────────────────────────────────┤
│ 6. Go / No-Go Stats & Log Actions                                          │
│    • False Green % (<=10%) · False Red % (<=15%) · Dropped-"a" FG % (<=10%)│
│    • en-IN vs en-US counts · [Export JSONL] (Share Sheet) · [Clear Logs]   │
└────────────────────────────────────────────────────────────────────────────┘

M2 FULL DAY 1 EXPERIENCE (BLOCKED until M1 passes + user supplies design)
Welcome ─▶ Mic & Internet Check ─▶ Understand ─▶ Arrange (5) ─▶ Say it (10)
  ─▶ Answer (10) ─▶ Summary (First-attempt score + Mistake list + Retry mistakes)
  ─▶ Replay any section freely  (Long-press version number opens hidden Tester Tools)
```

### Visual Identity & Theme

> [!WARNING]
> **No visual design is defined here by request.** Do not pick colors, fonts, card styles, radii, animations, or custom screen layouts on our own.

- **M1 (Plain Exception):** One scrollable, unstyled React Native test screen using default system components/buttons, system sans + system Devanagari font, plain text labels, and only enough spacing/padding so controls don't overlap and remain tappable on small Android screens.
- **M2 (Awaiting User Design):** Colors, typography scale, spacing, iconography, illustrations, button styles, motion, and screen-by-screen layout will come strictly from the design you provide. If any screen, state (e.g., offline, permission denied, Hint, `"use not"`, Skip, empty/error), or component is missing from your design, we will ask you before coding it.

---

## 3. Key Product Decisions & Trade-Offs

- **Blind Observer Labeling Before Grade Reveal (M1)**
  - *Chosen Approach:* Compute the app's green/red grade immediately in memory when STT ends, **hold it hidden**, and require the observer to submit what the learner actually said (`correct`, `wrong: dropped_a`, `wrong: missing_not`, `wrong: other_wrong`, optional note) before revealing the app's verdict and writing the JSONL row.
  - *Why:* Prevents confirmation bias—if observers saw green/red first, borderline speech would skew the true false-green and false-red measurements.
  - *Alternatives Considered:* Labeling after seeing the grade (rejected due to bias) or post-hoc audio review (rejected due to privacy rules prohibiting raw audio storage).

- **No `contextualStrings` Passed to Android Speech Recognizer**
  - *Chosen Approach:* Do **not** pass target sentences or `"a"` as `contextualStrings` hints during `expo-speech-recognition` `start()`.
  - *Why:* Hinting expected words artificially boosts language-model probability of `"a"` and could mask dropped-`"a"` errors, defeating the core purpose of M1.
  - *Alternatives Considered:* Passing prompt vocabulary hints (only revisit *after* M1 proves baseline accuracy, if false reds exceed 15%).

- **Disable `addsPunctuation` on Android**
  - *Chosen Approach:* Keep `addsPunctuation: false` (default) and rely on our own deterministic normalizer.
  - *Why:* On Android 13+, enabling `addsPunctuation` can switch the underlying speech service pipeline and trigger unexpected network/timeout errors. Our normalizer strips punctuation anyway.

- **Two-Stage Contraction-First Normalizer**
  - *Chosen Approach:* Lowercase → normalize apostrophes (`’` → `'`) → expand whole-word contractions (`"isn't"` → `"is not"`, `"it's"` → `"it is"`, `"that's"` → `"that is"`) → strip punctuation → collapse whitespace → strip whole-word fillers (`"um"`, `"uh"`) → exact token-sequence comparison against `acceptedAnswers[]`.
  - *Why:* Expanding **before** punctuation removal ensures `"isn't"` never collapses into `"isnt"`. Keeping `"a"` mandatory guarantees `"This is cat"` always fails `"This is a cat"`.
  - *Alternatives Considered:* Fuzzy/edit-distance matching (rejected because it would accidentally pass dropped `"a"`).

- **Separate `AsyncStorage` Progress vs. `expo-file-system` JSONL Logs**
  - *Chosen Approach:* Small key-value progress/preferences live in `AsyncStorage`; append-only speech test logs live in a local JSONL file exported via `expo-sharing`.
  - *Why:* Zero schema migrations, safe incremental writes after every question, easy sharing over WhatsApp/Drive/email from budget phones, and trivial one-tap deletion.
  - *Alternatives Considered:* SQLite (unnecessary complexity for Day 1), remote analytics backend (out of scope for local-only v1 and raises privacy friction).

- **Milestone Gate + Standalone EAS `preview` APK**
  - *Chosen Approach:* Configure `eas.json` with both `development` (dev-client for coding/debugging) and `preview` (standalone APK bundling JS so testers run independently without a laptop). Build M1 first.
  - *Why:* `expo-speech-recognition` contains native Android code and cannot run in Expo Go; testers need an installable APK that works anywhere on mobile data.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### System & Component Architecture

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                         Angrezzo (Expo SDK 58 · Android)                  │
│                     Package: com.angrezzo.app (NO Expo Go)                │
├───────────────────────────────────────────────────────────────────────────┤
│  SCREENS (Expo Router)                                                    │
│  ┌───────────────────────────────────────┐  ┌──────────────────────────┐  │
│  │ M1: Single Plain Unstyled Test Screen │  │ M2: Day 1 Screens        │  │
│  │ (Consent · Device Check · Prompt ·    │  │ (BLOCKED — waiting for   │  │
│  │ Blind Label · Reveal · Stats/Export)  │  │ user-supplied design)    │  │
│  └───────────────────┬───────────────────┘  └────────────┬─────────────┘  │
│                      └─────────────────┬─────────────────┘                │
├───────────────────────────────────┼──────────────────────────┼────────────┤
│  CORE SERVICES (Pure TS Modules)  │                          │            │
│  ┌──────────────────────┐ ┌───────▼────────────┐ ┌───────────▼─────────┐  │
│  │ Speech Grader        │ │ Speech Recognizer  │ │ Audio Player        │  │
│  │ • Apostrophe norm    │ │ Wrapper            │ │ • Bundled clip (M2) │  │
│  │ • Contraction expand │ │ • en-IN / en-US    │ │ • expo-speech TTS   │  │
│  │ • Strip um/uh & punc │ │ • maxAlternatives=5│ │   fallback          │  │
│  │ • Exact allowlist    │ │ • persist=false    │ │ • Follow-up cue     │  │
│  │ • "use not" rule     │ │ • Error mapping &  │ └─────────────────────┘  │
│  │ • Arrange check      │ │   lifecycle cancel │                          │
│  └──────────────────────┘ └────────────────────┘                          │
├───────────────────────────────────────────────────────────────────────────┤
│  LOCAL DATA & PERSISTENCE (Zero Backend · Zero Audio Saved)               │
│  ┌──────────────────────┐ ┌────────────────────┐ ┌─────────────────────┐  │
│  │ Typed Lesson Packs   │ │ AsyncStorage       │ │ JSONL Speech Log    │  │
│  │ • Day 1 ("This is")  │ │ • Consent flag     │ │ (expo-file-system)  │  │
│  │ • Future-ready for   │ │ • Preferred locale │ │ • Export via        │  │
│  │   Day 2+ topics      │ │ • Per-question     │ │   expo-sharing      │  │
│  │                      │ │   progress/scores  │ │ • Clear w/ confirm  │  │
│  └──────────────────────┘ └────────────────────┘ └─────────────────────┘  │
└───────────────────────────────────────────────────────────────────────────┘
```

### Dependencies to Add (Verified for Expo SDK 58)

- `expo-dev-client@~58.0.23` *(installed)* — required for the EAS `development` build client
- `expo-speech-recognition@^58.0.0` (with Expo Config Plugin registered for microphone permission & Android speech recognition queries)
- `expo-speech` (TTS playback for M1 and missing-clip fallback in M2)
- `expo-file-system` (append-only local JSONL log file)
- `expo-sharing` (Android Share Sheet export of JSONL / summary report)
- `@react-native-async-storage/async-storage` (local progress, consent, and locale state)
- `expo-device` (manufacturer, model, OS version for diagnostic log fields)

### Data Model (Plain Terms)

1. **Lesson Pack (`LessonTopic`)** — One typed file per daily topic (`day01_this_is`), extensible to `That is`, `These are`, `Those are`, `I am / he is`, `I go / he goes`, `do / does`, `verb + ing`:
   - Metadata: `id`, `dayNumber`, `titleEn`, `titleHi`, `introCards[]` (Understand screen items).
   - Questions (`LessonQuestion[]`): `id`, `section` (`arrange | say | answer`), `polarity` (`positive | negative | question` or `yes | no`), `noun` (consonant-start Day 1 nouns only: dog, cat, book, pen, bag, cup, chair, phone, door, box), `emoji` (M1) / `imageKey` (M2), `audioKey` (M2), `promptEn`, `promptHi`, `acceptedAnswers[]`, `meaningMatchRules[]` (e.g. `"No, this is a dog."` → `"Your meaning is right. Now use not."`), `hintHi`, `hintEnTemplate`, `followUpEn`, `followUpAudioKey`, `tokens[]` (for Arrange).
2. **Speech Log Record (`SpeechAttemptLog`, one JSON line per event in JSONL):**
   - Identity: `id`, `timestamp`, `participantId` (e.g., `P01`), `sessionId`, `lessonId`, `questionId`, `section`, `attemptNumber` (`1` or `2`).
   - Config & Device: `locale` (`en-IN` | `en-US`), `deviceManufacturer`, `deviceModel`, `androidVersion`.
   - Recognition & Grading: `eventType` (`graded | silence | error | skipped`), `expectedPrimary`, `acceptedAnswers[]`, `topTranscript`, `alternatives[]` (up to 5 strings), `normalizedTop`, `appGrade` (`green | red | special_missing_not | none`), `feedbackCode`, `sttErrorCode`.
   - Blind Observer Ground Truth: `observerLabel` (`correct | wrong`), `wrongReason` (`dropped_a | missing_not | other_wrong | null`), `observerNote` (optional string), `labeledAt` (timestamp before reveal), `revealedAt` (timestamp after reveal).
3. **Learner Progress (`ProgressState` in `AsyncStorage`):**
   - `consentAcceptedAt`, `parentConsentConfirmed`, `preferredLocale`, `completedSections[]`, `questionResults` (map of `questionId` → `{ firstAttemptCorrect, attemptsUsed, skipped, lastSeenAt }`), `mistakeIds[]`, `lastActiveQuestionId`.

### Interactive Component & State Mapping

| Flow / Component | State Transitions & Edge-Case Recovery |
| :--- | :--- |
| **Hindi Consent Screen** | Displays Hindi notice (speech provider may process voice; Angrezzo stores no audio) + checkbox confirming adult OR parent permission for under-18s. Blocks `"Continue"` until checked; persists acceptance timestamp. |
| **Mic & Internet Check** | Requests mic permission via `ExpoSpeechRecognitionModule.requestPermissionsAsync()`. If permanently denied (`canAskAgain: false`), shows English + Hindi explanation + `"Open Settings"` (`Linking.openSettings()`). Checks recognition availability + quick connectivity indicator; warns without trapping if offline. |
| **Speech Capture Controller** | Tap **Start** → begins `start({ lang, interimResults: true, maxAlternatives: 5, requiresOnDeviceRecognition: false, addsPunctuation: false, recordingOptions: { persist: false } })`. Disables double-tap starts while active. Tap **Stop** calls `stop()`; auto-stops on silence. App background/screen lock (`AppState` change) calls `abort()` cleanly—no mistake, no retry consumed, increments silent/error counter and shows `"Speak again"`. |
| **Error & Stuck-Learner Gate** | `no-speech` / empty transcript → `"Speak again"` (amber). `network` → `"Check internet and try again"` (amber, never red). Other recoverable STT errors (`busy`, `client`, `audio-capture`) → clear retry prompt. Tracks `consecutiveNonSpeechCount` per question; when it reaches **2**, reveals **Skip** button (logs `eventType: 'skipped'`, does not mark red, advances cleanly). |
| **Blind Observer Panel (M1)** | Fires immediately after STT returns a final transcript. Hides green/red and transcript from learner/observer. Observer taps **Said correctly** or **Said wrong** (selecting `Dropped "a"`, `Missing "not"`, or `Other wrong`) + optional note → unlocks **Submit Label & Reveal**. On submit: logs row to JSONL, reveals green/red + top transcript + all 5 alternatives + special `"use not"` message if triggered. |
| **Retry & Follow-Up Logic** | Wrong first attempt → allows **1 immediate retry** (`attemptNumber: 2`, resets non-speech counter). `"use not"` uses the same single retry. After green or final retry (or red in Answer), plays follow-up (`"This is a dog."`) via clip/TTS. First-attempt result alone drives score & `mistakeIds[]`. |
| **Go / No-Go Metrics Engine (M1 Results)** | Reads local JSONL file, groups by `locale` and overall, filters to labeled `eventType: 'graded'` rows, computes: **False Green %** (`observer=wrong & grade=green`), **False Red %** (`observer=correct & grade=red`), **Dropped-`"a"` False Green %** (`wrongReason=dropped_a & grade=green`), and flags **GO** only if `falseGreen <= 10%`, `falseRed <= 15%`, and `droppedAFalseGreen <= 10%` (with per-participant dropped-`"a"` count check `>= 4`). |
| **Export & Clear Controls** | **Export** copies/shares the JSONL file (plus a compact summary JSON containing the computed Go/No-Go metrics) via Android Share Sheet. **Clear** shows a native confirmation dialog before deleting the JSONL file and resetting in-memory counters. |
| **Arrange Builder (M2)** | Renders exact shuffled word tokens (no distractors), lets learner tap to assemble/remove in sequence, normalizes joined output identically to speech, grades first attempt + 1 immediate retry, saves progress immediately after each question. |

### Key Verification Plan (M1 Before Any M2 Build)

1. **Pure Normalizer Unit Tests:** Run automated assertions verifying:
   - `"This is cat"` fails `"This is a cat"`.
   - `"Isn't"` / `"Isn’t"` (ASCII & curly apostrophe) expands to `"is not"` *before* punctuation stripping.
   - `"No, it's not."` and `"No, it’s not."` match `"No, it is not."`
   - `"um this is a dog uh"` matches `"This is a dog."`
   - All 6 negative dog answers pass; `"No, this is a dog."` triggers `special_missing_not` (red).
   - All 3 positive cat answers pass.
   - `"that's"` expands to `"that is"`.
2. **Day 1 Mix Check:** Assert Arrange = `2 pos / 1 neg / 2 q` (5), Say it = `4 pos / 3 neg / 3 q` (10), Answer = `5 yes / 5 no` shuffled (10), all nouns consonant-start.
3. **Go/No-Go Report Math Check:** Assert false-green, false-red, dropped-`"a"` false-green percentages, and `"NO-GO"` override when dropped-`"a"` exceeds 10% even if overall average is ≤ 10%.
4. **Root Workspace Safety:** Verify root Vite applet `compile_applet` + `lint_applet` remain clean with `Angrezzo` excluded from root `tsconfig.json`.
5. **Android Device Testing (User):** Install standalone EAS `preview` APK on ≥ 2 budget Android phones, confirm raw audio is never written to storage, run 10 beginners × 20 prompts, export JSONL, and review Go/No-Go report before starting M2.
