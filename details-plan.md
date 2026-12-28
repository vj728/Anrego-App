# Angrezzo — Expo Tech Stack & MVP Architecture


> **Tagline:** Speak a little English every day  
> **Audience:** Hindi-speaking beginners who can read a few English words but get stuck when speaking.


---


## 1. Core App Flow (Day 1 Example: `"This is"`)


One small topic per day: **Understand → Arrange → Say it → Answer**.


| Step | Questions | What the Learner Does | Feedback |
| :--- | :---: | :--- | :--- |
| **1. Understand** | 1 mini-lesson | Simple explanation with Hindi help, pictures, and English audio (slow + normal speed). | Tap to replay audio, swipe cards. |
| **2. Arrange** | 5 | Tap word tiles to put them in order. A label shows **Positive / Negative / Question**. | Right/wrong animation + spoken sentence. |
| **3. Say it** | 10 | See a picture and say the English sentence aloud. | Word-by-word highlight (`right` / `close` / `order` / `wrong` / `missing`). |
| **4. Answer** | 10 | See a picture, hear a question (*"Is this a cat?"*), and answer aloud (*"No, this is not a cat."*). Hint available. | App confirms answer, then follows up (*"This is a dog."*). |


---


## 2. Recommended Expo Tech Stack


### Core Framework & UI
| Layer | Technology | What It Does |
| :--- | :--- | :--- |
| **App Framework** | **Expo (SDK 52+, Development Build)** + **TypeScript** | Cross-platform iOS & Android app framework. *(Use a **Development Build**, not Expo Go, because native speech libraries require custom native modules.)* |
| **Navigation** | **Expo Router** | File-based screen routing: `/` (Today), `/lesson/[id]/understand`, `/arrange`, `/say`, `/answer`, `/done`. |
| **Styling** | **NativeWind** (Tailwind CSS) or **React Native StyleSheet** | Fast styling for clean, large-tap-target, beginner-friendly UI. |
| **Fonts** | **`expo-font`** (`Noto Sans Devanagari` + `Inter` or `Outfit`) | Crisp typography for both Hindi (Devanagari) and English text. |
| **Pictures & Animations** | **`react-native-svg`** + **`react-native-reanimated`** + **`expo-haptics`** | Vector illustrations with smooth animations (bounce on right answer, shake on wrong answer) and tactile tap feedback. |


### Speech, Audio & Answer Checking
| Layer | Technology | What It Does |
| :--- | :--- | :--- |
| **Speech Recognition (MVP)** | **`expo-speech-recognition`** | Free, lightweight speech-to-text using Apple Speech (iOS) and Google SpeechRecognizer (Android). Supports `interimResults: true`, `maxAlternatives: 5`, and on-device recognition when available. |
| **Speech Recognition (v2 / Offline)** | **`whisper.rn`** (`whisper.cpp` bindings) | Optional offline AI speech recognition running directly on the phone using Metal (iOS) and Vulkan/SIMD (Android) with quantized Whisper models (`tiny`, `base`, `small`). |
| **Audio Playback** | **`expo-audio`** | Plays pre-recorded natural English & Hindi MP3 clips for lessons, questions, and follow-up answers. |
| **Fallback Text-to-Speech** | **`expo-speech`** | Backup voice output when a pre-recorded MP3 isn't available (`en-IN` / `en-US` and `hi-IN`, supports slow playback via `rate: 0.75`). |
| **Word-by-Word Answer Matcher** | **Custom pure TypeScript module (`src/speech/match.ts`)** | Compares all 5 speech-recognition guesses against the expected sentence word by word. Marks each word as `right`, `close` (1–2 sounds off), `order` (wrong position), `wrong`, or `missing`. Ignores filler words (`um`, `uh`, `eh`), punctuation, casing, and contractions (`isn't` ↔ `is not`). |


> **Important Android/iOS Implementation Notes:**
> - **Android:** Do not run a separate audio recorder at the same time as Android's built-in `SpeechRecognizer` (it causes mic conflicts).
> - **Safety timeouts:** Add a silence timeout (`~20s`) and a post-stop timeout (`~3s`) so the mic UI never gets stuck on *"Listening…"*.
> - **Permissions:** Add `NSMicrophoneUsageDescription` + `NSSpeechRecognitionUsageDescription` (iOS) and `RECORD_AUDIO` (Android) in `app.json`.
> - **iOS audio switching:** Reset/configure the iOS audio session cleanly when switching between playing a question and opening the mic.


### Data, Storage & Content
| Layer | Technology | What It Does |
| :--- | :--- | :--- |
| **Lesson Content** | **Local JSON files** (`assets/packs/*.json`) | Self-contained lesson data bundled inside the app. Adding Day 2, Day 3, etc. requires only a new JSON file plus its audio and images. |
| **Local Progress & State** | **`expo-sqlite`** (or **`react-native-mmkv`**) + **`zustand`** | Stores completed lessons, daily streak, weak words, and review schedule **100% offline** with no login required. |
| **File Cache (Later)** | **`expo-file-system`** | Only needed later if the app downloads extra topic packs or offline Whisper model files. |
| **Backend & Sync (Phase 2 — Optional)** | **Supabase** or **Cloudflare Workers + D1** | Optional accounts and cloud progress sync to add after the core daily speaking flow is validated. |


### Asset Production Tools (Outside the App)
- **Voice Recordings:** Pre-generate clear English (`en-IN` or neutral `en-US`) and Hindi (`hi-IN`) MP3 clips using **ElevenLabs**, **Azure AI Speech**, or **Google Cloud Text-to-Speech**, and bundle them in `assets/audio/`.
- **Illustrations:** Clean SVG images (dog, cat, book, cup, ball, etc.) stored in `assets/images/` and reused across all 4 lesson steps.


---


## 3. Sample Lesson Pack Schema


Each daily topic is one JSON file (`assets/packs/day-01-this-is.json`):


```json
{
  "id": "day-01-this-is",
  "day": 1,
  "title": "This is",
  "subtitleHindi": "पास की एक चीज़ के लिए",
  "understand": [
    {
      "pattern": "This is a ___.",
      "hindi": "यह एक ___ है।",
      "example": "This is a dog.",
      "image": "dog.svg",
      "audio": "this-is-a-dog.mp3"
    }
  ],
  "arrange": [
    {
      "type": "positive",
      "words": ["This", "is", "a", "cat"],
      "answer": "This is a cat.",
      "hindiHint": "यह एक बिल्ली है।"
    }
  ],
  "sayIt": [
    {
      "image": "dog.svg",
      "expected": "This is a dog.",
      "accept": ["This is a dog", "It is a dog"],
      "hindiHint": "यह एक कुत्ता है।"
    }
  ],
  "answer": [
    {
      "image": "dog.svg",
      "questionText": "Is this a cat?",
      "questionAudio": "is-this-a-cat.mp3",
      "expected": "No, this is not a cat.",
      "accept": ["No this is not a cat", "No it is not a cat", "No, this isn't a cat"],
      "followUpText": "This is a dog.",
      "followUpAudio": "this-is-a-dog.mp3",
      "hindiHint": "नहीं, यह बिल्ली नहीं है।"
    }
  ]
}
```


---


## 4. Suggested Project Structure


```text
angrezzo/
├── app/                         # Expo Router screens
│   ├── index.tsx                # Today's topic + streak
│   └── lesson/[id]/
│       ├── understand.tsx       # Step 1: Learn with Hindi + audio
│       ├── arrange.tsx          # Step 2: 5 word-order questions
│       ├── say.tsx              # Step 3: 10 speaking questions
│       ├── answer.tsx           # Step 4: 10 Q&A speaking questions
│       └── done.tsx             # Summary & weak words
├── assets/
│   ├── packs/                   # day-01-this-is.json, day-02-that-is.json...
│   ├── audio/                   # Pre-recorded MP3 clips
│   └── images/                  # Reusable SVGs
└── src/
    ├── speech/
    │   ├── recognizer.ts        # Wrapper for expo-speech-recognition (+ optional whisper.rn)
    │   └── match.ts             # Pure TypeScript word-by-word answer matcher
    ├── store/
    │   └── progress.ts          # Zustand + expo-sqlite / MMKV
    └── types/
        └── pack.ts              # Lesson pack TypeScript types
```


---


## 5. Our First Job (MVP Build Checklist)


1. **Scaffold the Expo Development Build** with TypeScript, Expo Router, NativeWind, `expo-font` (`Noto Sans Devanagari`), `expo-audio`, `expo-speech-recognition`, `react-native-svg`, `react-native-reanimated`, and `expo-haptics`.
2. **Build `src/speech/match.ts`** to grade spoken answers word by word (ignoring fillers, punctuation, casing, and common contractions like `"is not"` ↔ `"isn't"`).
3. **Create `day-01-this-is.json`** with ~8–10 everyday nouns (dog, cat, book, cup, ball, apple, chair, bag, phone, pen), their SVG images, and recorded MP3 audio clips.
4. **Build the 4 lesson screens end-to-end** (`Understand` → `Arrange` [5] → `Say it` [10] → `Answer` [10]) with local offline progress and no login required.
5. **Test on a real Android phone first** to tune mic timing, Indian-English recognition accuracy, and feedback clarity.


---


## 6. Later Topics Roadmap


Once Day 1 works smoothly, each new day is one JSON pack + audio + SVGs:


1. **Day 1:** `This is` *(one thing, near you)*
2. **Day 2:** `That is` *(one thing, far from you)*
3. **Day 3:** `These are` *(many things, near you)*
4. **Day 4:** `Those are` *(many things, far from you)*
5. **Day 5–6:** `I am / He is / She is`
6. **Day 7–8:** `I go / He goes` *(present simple)*
7. **Day 9–10:** `do / does` *(questions & negatives)*
8. **Day 11+:** `verb + ing` *(actions happening now)*