import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Reanimated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import {
  FeedbackSpeakerButton,
  SoundBars,
  SpeakerIcon,
} from '../../../components/audio-controls';
import { SoundAlikeTip, WordDiffText } from '../../../components/word-diff-text';
import {
  hydrateSoundAndHaptics,
  playRightSfx,
  playSessionDoneSfx,
  playWrongSfx,
  stopSfx,
} from '../../../speech/feedback';
import { logLessonMicAttempt } from '../../../speech/logs';
import {
  buildWordDiff,
  gradeSpokenAnswer,
  pickClosestExpected,
  shuffleItems,
} from '../../../speech/match';
import {
  abortSpeechRecognition,
  extractTranscripts,
  getMicPermissionState,
  isRecognitionAvailableSafe,
  mapSpeechError,
  POST_STOP_TIMEOUT_MS,
  requestMicPermission,
  SILENCE_TIMEOUT_MS,
  startSpeechRecognition,
  stopSpeechRecognition,
} from '../../../speech/recognizer';
import {
  type SpeechClip,
  speakSequence,
  speakText,
  stopSpeaking,
} from '../../../speech/tts';
import {
  getNextPracticeRoute,
  parsePracticeQueue,
} from '../../../data/day01-review';
import {
  loadProgress,
  markSectionCompleted,
  recordQuestionResult,
  removePracticeMistake,
} from '../../../storage/progress';
import type {
  AnswerPolarity,
  MeaningMatchRule,
  SupportedLocale,
} from '../../../types/pack';

const TREE_IMG = require('../../../../assets/images/lesson/tree.webp');
const CAR_IMG = require('../../../../assets/images/lesson/car.webp');
const MANGO_IMG = require('../../../../assets/images/lesson/mango.webp');
const BUS_IMG = require('../../../../assets/images/lesson/bus.webp');
const BANANA_IMG = require('../../../../assets/images/lesson/banana.webp');
const TABLE_IMG = require('../../../../assets/images/lesson/table.webp');

const AUTO_PROMPT_DELAY_MS = 650;
const AUTO_MIC_GAP_MS = 500;
const FEEDBACK_VOICE_DELAY_MS = 300;

const INTRO_CLIP: SpeechClip = {
  id: 'day-01-s4-intro',
  text: 'अब English में जवाब दीजिए।',
  locale: 'hi-IN',
  rate: 0.92,
};

interface AnswerItem {
  id: string;
  polarity: AnswerPolarity;
  image: number;
  imageLabel: string;
  questionText: string;
  questionClipId: string;
  expected: string;
  accept: string[];
  meaningMatchRules?: MeaningMatchRule[];
  answerClipId: string;
  hintHi: string;
  starterHint: string;
  wordHint: string;
}

function makeYesAccept(noun: string): string[] {
  return ['Yes, it is.', `Yes, this is a ${noun}.`, `Yes, it is a ${noun}.`];
}

function makeNoAccept(askedNoun: string, actualNoun: string): string[] {
  return [
    `No, this is not a ${askedNoun}.`,
    'No, it is not.',
    `No, it is not a ${askedNoun}.`,
    `No, it is not. It is a ${actualNoun}.`,
    `No, it is not. This is a ${actualNoun}.`,
    `No, this is not a ${askedNoun}. This is a ${actualNoun}.`,
    `No, this is not a ${askedNoun}. It is a ${actualNoun}.`,
    `No, this is a ${actualNoun}, not a ${askedNoun}.`,
    `This is a ${actualNoun}, not a ${askedNoun}.`,
    `No, it is a ${actualNoun}, not a ${askedNoun}.`,
  ];
}

function makeUseNotRules(actualNoun: string): MeaningMatchRule[] {
  return [
    {
      patterns: [`No, this is a ${actualNoun}.`, `No, it is a ${actualNoun}.`],
      feedbackCode: 'missing_not',
      messageEn: 'Your meaning is right. Now use not.',
      messageHi: 'आपका मतलब सही है। अब "not" का उपयोग करें।',
    },
  ];
}

const ANSWER_ITEMS: readonly AnswerItem[] = [
  {
    id: 'd1-s4-1',
    polarity: 'yes',
    image: TREE_IMG,
    imageLabel: 'Green leafy tree',
    questionText: 'Is this a tree?',
    questionClipId: 'day-01-s4-q-01',
    expected: 'Yes, this is a tree.',
    accept: makeYesAccept('tree'),
    answerClipId: 'day-01-s4-a-01',
    hintHi: 'हाँ, यह एक पेड़ है।',
    starterHint: 'Yes, this is a ___',
    wordHint: 'पेड़ = tree',
  },
  {
    id: 'd1-s4-2',
    polarity: 'yes',
    image: CAR_IMG,
    imageLabel: 'Red compact car',
    questionText: 'Is this a car?',
    questionClipId: 'day-01-s4-q-02',
    expected: 'Yes, this is a car.',
    accept: makeYesAccept('car'),
    answerClipId: 'day-01-s4-a-02',
    hintHi: 'हाँ, यह एक कार है।',
    starterHint: 'Yes, this is a ___',
    wordHint: 'कार = car',
  },
  {
    id: 'd1-s4-5',
    polarity: 'yes',
    image: MANGO_IMG,
    imageLabel: 'Ripe golden mango',
    questionText: 'Is this a mango?',
    questionClipId: 'day-01-s4-q-05',
    expected: 'Yes, this is a mango.',
    accept: makeYesAccept('mango'),
    answerClipId: 'day-01-s4-a-05',
    hintHi: 'हाँ, यह एक आम है।',
    starterHint: 'Yes, this is a ___',
    wordHint: 'आम = mango',
  },
  {
    id: 'd1-s4-6',
    polarity: 'no',
    image: BUS_IMG,
    imageLabel: 'Yellow city bus',
    questionText: 'Is this a car?',
    questionClipId: 'day-01-s4-q-06',
    expected: 'No, this is not a car. This is a bus.',
    accept: makeNoAccept('car', 'bus'),
    meaningMatchRules: makeUseNotRules('bus'),
    answerClipId: 'day-01-s4-a-06',
    hintHi: 'नहीं, यह कार नहीं है। यह एक बस है।',
    starterHint: 'No, this is not a ___',
    wordHint: 'बस = bus • कार = car',
  },
  {
    id: 'd1-s4-7',
    polarity: 'no',
    image: BANANA_IMG,
    imageLabel: 'Ripe yellow banana',
    questionText: 'Is this a mango?',
    questionClipId: 'day-01-s4-q-07',
    expected: 'No, this is not a mango. This is a banana.',
    accept: makeNoAccept('mango', 'banana'),
    meaningMatchRules: makeUseNotRules('banana'),
    answerClipId: 'day-01-s4-a-07',
    hintHi: 'नहीं, यह आम नहीं है। यह एक केला है।',
    starterHint: 'No, this is not a ___',
    wordHint: 'केला = banana • आम = mango',
  },
  {
    id: 'd1-s4-8',
    polarity: 'no',
    image: TABLE_IMG,
    imageLabel: 'Wooden dining table',
    questionText: 'Is this a bed?',
    questionClipId: 'day-01-s4-q-08',
    expected: 'No, this is not a bed. This is a table.',
    accept: makeNoAccept('bed', 'table'),
    meaningMatchRules: makeUseNotRules('table'),
    answerClipId: 'day-01-s4-a-08',
    hintHi: 'नहीं, यह बिस्तर नहीं है। यह एक मेज़ है।',
    starterHint: 'No, this is not a ___',
    wordHint: 'मेज़ = table • बिस्तर = bed',
  },
];

type RoundPhase = 'idle' | 'listening' | 'correct' | 'wrong_retry' | 'wrong_final';
type WrongKind = 'mismatch' | 'missing_a' | 'missing_not';
type PlaybackMode = 'prompt' | 'answer_normal' | 'answer_slow' | 'word_tip' | null;

function BackArrowIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M19 12H5M11 6L5 12L11 18"
        stroke="#5C626E"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function NextArrowIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 12H19M13 6L19 12L13 18"
        stroke="#FFFFFF"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CheckIcon({ color = '#047857' }: { color?: string }) {
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 13L9.5 17.5L19 7"
        stroke={color}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CrossIcon({ color = '#B91C1C' }: { color?: string }) {
  return (
    <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 6L18 18M18 6L6 18"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function MicIcon({ color = '#FFFFFF', size = 34 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3C10.34 3 9 4.34 9 6V12C9 13.66 10.34 15 12 15C13.66 15 15 13.66 15 12V6C15 4.34 13.66 3 12 3Z"
        fill={color}
      />
      <Path
        d="M6 11.5C6 14.81 8.69 17.5 12 17.5C15.31 17.5 18 14.81 18 11.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M12 17.5V21M9 21H15"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function SideWaveArcs({ side }: { side: 'left' | 'right' }) {
  const paths =
    side === 'left'
      ? [
          'M28 18C23 24 23 36 28 42',
          'M20 12C12 22 12 38 20 48',
          'M12 6C2 20 2 40 12 54',
        ]
      : [
          'M8 18C13 24 13 36 8 42',
          'M16 12C24 22 24 38 16 48',
          'M24 6C34 20 34 40 24 54',
        ];
  return (
    <Svg width={36} height={60} viewBox="0 0 36 60" fill="none">
      {paths.map((d, i) => (
        <Path
          key={i}
          d={d}
          stroke={i === 0 ? '#6366F1' : i === 1 ? '#818CF8' : '#A5B4FC'}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      ))}
    </Svg>
  );
}

export default function AnswerScreen() {
  const router = useRouter();
  const { id, practice, queue } = useLocalSearchParams<{
    id?: string;
    practice?: string;
    queue?: string;
  }>();
  const lessonId = typeof id === 'string' && id.length > 0 ? id : 'day-01-this-is';
  const isPractice = practice === '1';
  const [practiceQueue] = useState<string[]>(() =>
    isPractice ? parsePracticeQueue(queue) : []
  );

  // Shuffle the 10 questions once per normal session; preserve queue order in practice mode.
  const [items] = useState<AnswerItem[]>(() => {
    if (!isPractice) return shuffleItems([...ANSWER_ITEMS]);
    const filtered = practiceQueue
      .map((qid) => ANSWER_ITEMS.find((item) => item.id === qid))
      .filter((item): item is AnswerItem => Boolean(item));
    return filtered.length > 0 ? filtered : shuffleItems([...ANSWER_ITEMS]);
  });
  const totalQuestions = items.length;

  const [locale, setLocale] = useState<SupportedLocale>('en-IN');
  const [questionIndex, setQuestionIndex] = useState(0);
  const [attempt, setAttempt] = useState<1 | 2>(1);
  const [phase, setPhase] = useState<RoundPhase>('idle');
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>(null);
  const [showHint, setShowHint] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [heardText, setHeardText] = useState('');
  const [wrongKind, setWrongKind] = useState<WrongKind>('mismatch');
  const [soundAlikeWord, setSoundAlikeWord] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ en: string; hi: string } | null>(null);
  const [consecutiveNonSpeech, setConsecutiveNonSpeech] = useState(0);

  const firstAttemptCorrectRef = useRef<boolean | null>(null);
  const autoPromptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoMicTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedbackVoiceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const postStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gotFinalRef = useRef(false);
  const listeningRef = useRef(false);
  const isFocusedRef = useRef(true);
  const questionIndexRef = useRef(0);
  const attemptRef = useRef<1 | 2>(1);
  const phaseRef = useRef<RoundPhase>('idle');
  const localeRef = useRef<SupportedLocale>('en-IN');
  const promptSessionRef = useRef(0);

  questionIndexRef.current = questionIndex;
  attemptRef.current = attempt;
  phaseRef.current = phase;
  localeRef.current = locale;

  // Reanimated shared values
  const waveOpacity = useSharedValue(0);
  const micScale = useSharedValue(1);
  const shakeX = useSharedValue(0);
  const sheetY = useSharedValue(28);
  const sheetOpacity = useSharedValue(0);

  const listenWavesStyle = useAnimatedStyle(() => ({
    opacity: waveOpacity.value,
    transform: [{ scale: 0.94 + waveOpacity.value * 0.08 }],
  }));

  const micPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: micScale.value }],
  }));

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetY.value }, { translateX: shakeX.value }],
    opacity: sheetOpacity.value,
  }));

  const currentItem = items[questionIndex];
  const isPromptPlaying = playbackMode === 'prompt';
  const isListening = phase === 'listening';
  const isWrong = phase === 'wrong_retry' || phase === 'wrong_final';
  const progressFraction = (questionIndex + 1) / totalQuestions;

  useEffect(() => {
    if (isListening) {
      waveOpacity.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 480, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.35, { duration: 480, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
      micScale.value = withRepeat(
        withSequence(
          withTiming(1.06, { duration: 480, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.98, { duration: 480, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
    } else {
      waveOpacity.value = withTiming(0, { duration: 150 });
      micScale.value = withTiming(1, { duration: 150 });
    }
  }, [isListening, micScale, waveOpacity]);

  const clearSpeechTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (postStopTimerRef.current) {
      clearTimeout(postStopTimerRef.current);
      postStopTimerRef.current = null;
    }
  }, []);

  const clearAudioTimers = useCallback(() => {
    if (autoPromptTimerRef.current) {
      clearTimeout(autoPromptTimerRef.current);
      autoPromptTimerRef.current = null;
    }
    if (autoMicTimerRef.current) {
      clearTimeout(autoMicTimerRef.current);
      autoMicTimerRef.current = null;
    }
    if (feedbackVoiceTimerRef.current) {
      clearTimeout(feedbackVoiceTimerRef.current);
      feedbackVoiceTimerRef.current = null;
    }
  }, []);

  const stopAllMedia = useCallback(() => {
    promptSessionRef.current += 1;
    clearAudioTimers();
    clearSpeechTimers();
    if (listeningRef.current) {
      listeningRef.current = false;
      abortSpeechRecognition();
    }
    stopSpeaking();
    stopSfx();
    setPlaybackMode(null);
  }, [clearAudioTimers, clearSpeechTimers]);

  const openSheet = useCallback(
    (withShake = false) => {
      sheetY.value = 28;
      sheetOpacity.value = 0;
      sheetY.value = withSpring(0, { damping: 20, stiffness: 200 });
      sheetOpacity.value = withTiming(1, { duration: 180 });
      if (withShake) {
        shakeX.value = withSequence(
          withTiming(-8, { duration: 55 }),
          withTiming(8, { duration: 60 }),
          withTiming(-5, { duration: 55 }),
          withTiming(5, { duration: 55 }),
          withTiming(0, { duration: 50 })
        );
      } else {
        shakeX.value = 0;
      }
    },
    [shakeX, sheetOpacity, sheetY]
  );

  const hideSheet = useCallback(() => {
    sheetY.value = 28;
    sheetOpacity.value = 0;
    shakeX.value = 0;
  }, [shakeX, sheetOpacity, sheetY]);

  const registerNonSpeech = useCallback((en: string, hi: string) => {
    // Silence or no internet is NEVER red and does NOT count as a wrong attempt.
    listeningRef.current = false;
    setInterimText('');
    setNotice({ en, hi });
    setPhase('idle');
    setConsecutiveNonSpeech((prev) => prev + 1);
  }, []);

  const startMicSession = useCallback(async () => {
    if (listeningRef.current || !isFocusedRef.current) return;

    clearAudioTimers();
    stopSpeaking();
    setPlaybackMode(null);
    setNotice(null);
    setInterimText('');

    if (!isRecognitionAvailableSafe()) {
      registerNonSpeech(
        'Speech recognition is unavailable on this device.',
        'इस फ़ोन में वॉइस पहचान उपलब्ध नहीं है।'
      );
      return;
    }

    try {
      let perm = await getMicPermissionState();
      if (!perm.granted) {
        perm = await requestMicPermission();
      }
      if (!isFocusedRef.current || phaseRef.current !== 'idle') return;
      if (!perm.granted) {
        registerNonSpeech(
          'Microphone permission is needed to listen.',
          'सुनने के लिए माइक की अनुमति चाहिए।'
        );
        return;
      }

      gotFinalRef.current = false;
      listeningRef.current = true;
      setPhase('listening');

      clearSpeechTimers();
      silenceTimerRef.current = setTimeout(() => {
        if (listeningRef.current && !gotFinalRef.current) {
          stopSpeechRecognition();
          postStopTimerRef.current = setTimeout(() => {
            if (listeningRef.current && !gotFinalRef.current) {
              registerNonSpeech(
                'No speech heard. Speak again.',
                'आवाज़ सुनाई नहीं दी। फिर से बोलें।'
              );
            }
          }, POST_STOP_TIMEOUT_MS);
        }
      }, SILENCE_TIMEOUT_MS);

      startSpeechRecognition(localeRef.current);
    } catch {
      registerNonSpeech(
        'Could not start mic. Speak again.',
        'माइक शुरू नहीं हुआ। फिर से कोशिश करें।'
      );
    }
  }, [clearAudioTimers, clearSpeechTimers, registerNonSpeech]);

  const playPromptForItem = useCallback(
    (item: AnswerItem, includeIntro: boolean, autoStartMic: boolean) => {
      if (listeningRef.current) return;
      clearAudioTimers();
      const mySession = ++promptSessionRef.current;
      setPlaybackMode('prompt');

      const questionClip: SpeechClip = {
        id: item.questionClipId,
        text: item.questionText,
        locale: 'en-IN',
      };

      const onFinished = () => {
        if (promptSessionRef.current !== mySession) return;
        setPlaybackMode((prev) => (prev === 'prompt' ? null : prev));
        if (autoStartMic && isFocusedRef.current && phaseRef.current === 'idle') {
          autoMicTimerRef.current = setTimeout(() => {
            autoMicTimerRef.current = null;
            if (
              promptSessionRef.current === mySession &&
              isFocusedRef.current &&
              phaseRef.current === 'idle' &&
              !listeningRef.current
            ) {
              void startMicSession();
            }
          }, AUTO_MIC_GAP_MS);
        }
      };

      if (includeIntro) {
        speakSequence([INTRO_CLIP, questionClip], { onComplete: onFinished });
      } else {
        speakText(
          questionClip.text,
          questionClip.locale,
          false,
          onFinished,
          questionClip.id
        );
      }
    },
    [clearAudioTimers, startMicSession]
  );

  const playAnswerAudio = useCallback(
    (item: AnswerItem, slow = false) => {
      promptSessionRef.current += 1;
      clearAudioTimers();
      setPlaybackMode(slow ? 'answer_slow' : 'answer_normal');
      speakText(
        item.expected,
        'en-IN',
        slow,
        () => {
          setPlaybackMode((prev) =>
            prev === 'answer_normal' || prev === 'answer_slow' ? null : prev
          );
        },
        item.answerClipId
      );
    },
    [clearAudioTimers]
  );

  const handleToggleWordTip = useCallback(
    (word: string) => {
      if (playbackMode === 'word_tip') {
        promptSessionRef.current += 1;
        clearAudioTimers();
        stopSpeaking();
        setPlaybackMode(null);
        return;
      }
      promptSessionRef.current += 1;
      clearAudioTimers();
      setPlaybackMode('word_tip');
      speakText(
        word,
        'en-IN',
        false,
        () => {
          setPlaybackMode((prev) => (prev === 'word_tip' ? null : prev));
        },
        undefined,
        0.9
      );
    },
    [clearAudioTimers, playbackMode]
  );

  const handleGradedResult = useCallback(
    (topTranscript: string, alternatives: string[]) => {
      const item = items[questionIndexRef.current];
      const currentAttempt = attemptRef.current;

      listeningRef.current = false;
      clearSpeechTimers();
      setInterimText('');
      setNotice(null);
      setConsecutiveNonSpeech(0);

      const result = gradeSpokenAnswer(
        topTranscript,
        item.accept,
        item.meaningMatchRules
      );
      const isCorrect = result.grade === 'green';

      void logLessonMicAttempt({
        lessonId,
        questionId: item.id,
        section: 'answer',
        attemptNumber: currentAttempt,
        locale: localeRef.current,
        expectedPrimary: item.expected,
        acceptedAnswers: item.accept,
        topTranscript,
        alternatives,
        result,
      });

      setHeardText(topTranscript);
      setSoundAlikeWord(
        result.feedbackCode === 'sound_alike' ? result.soundAlikeWord ?? null : null
      );
      if (result.grade === 'special_missing_not' || result.feedbackCode === 'missing_not') {
        setWrongKind('missing_not');
      } else if (!isCorrect && result.feedbackCode === 'missing_a') {
        setWrongKind('missing_a');
      } else {
        setWrongKind('mismatch');
      }

      if (isPractice) {
        // Practice only: never change the saved first-attempt score.
        if (isCorrect) {
          void removePracticeMistake(item.id);
        }
      } else if (currentAttempt === 1) {
        // Score counts the first attempt only.
        firstAttemptCorrectRef.current = isCorrect;
        void recordQuestionResult(item.id, isCorrect, 1, false);
      } else {
        void recordQuestionResult(
          item.id,
          firstAttemptCorrectRef.current ?? false,
          2,
          false
        );
      }

      if (isCorrect) {
        setPhase('correct');
        playRightSfx();
        openSheet(false);
        feedbackVoiceTimerRef.current = setTimeout(() => {
          feedbackVoiceTimerRef.current = null;
          if (isFocusedRef.current) {
            playAnswerAudio(item, false);
          }
        }, FEEDBACK_VOICE_DELAY_MS);
        return;
      }

      setPhase(currentAttempt === 1 ? 'wrong_retry' : 'wrong_final');
      playWrongSfx();
      openSheet(true);
      feedbackVoiceTimerRef.current = setTimeout(() => {
        feedbackVoiceTimerRef.current = null;
        if (isFocusedRef.current) {
          playAnswerAudio(item, false);
        }
      }, FEEDBACK_VOICE_DELAY_MS);
    },
    [clearSpeechTimers, isPractice, items, lessonId, openSheet, playAnswerAudio]
  );

  // Speech recognition events
  useSpeechRecognitionEvent('result', (event) => {
    if (!listeningRef.current) return;
    const { topTranscript, alternatives } = extractTranscripts(event.results);
    if (!event.isFinal) {
      if (topTranscript) setInterimText(topTranscript);
      return;
    }

    gotFinalRef.current = true;
    clearSpeechTimers();
    if (!topTranscript) {
      registerNonSpeech(
        'No speech heard. Speak again.',
        'आवाज़ सुनाई नहीं दी। फिर से बोलें।'
      );
      return;
    }
    handleGradedResult(topTranscript, alternatives);
  });

  useSpeechRecognitionEvent('error', (event) => {
    if (!listeningRef.current) return;
    gotFinalRef.current = true;
    clearSpeechTimers();
    const mapped = mapSpeechError(event.error);
    registerNonSpeech(mapped.messageEn, mapped.messageHi);
  });

  useSpeechRecognitionEvent('end', () => {
    clearSpeechTimers();
    if (listeningRef.current && !gotFinalRef.current) {
      registerNonSpeech(
        'No speech heard. Speak again.',
        'आवाज़ सुनाई नहीं दी। फिर से बोलें।'
      );
    }
  });

  // Load locale & sound preferences
  useEffect(() => {
    let mounted = true;
    void hydrateSoundAndHaptics();
    void loadProgress().then((progress) => {
      if (mounted && progress.preferredLocale) {
        setLocale(progress.preferredLocale);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Cancel listening & audio if app leaves foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && listeningRef.current) {
        clearSpeechTimers();
        abortSpeechRecognition();
        registerNonSpeech(
          'Listening stopped. Tap the mic to speak again.',
          'सुनना रुक गया। फिर से बोलने के लिए माइक दबाएँ।'
        );
      }
    });
    return () => {
      sub.remove();
    };
  }, [clearSpeechTimers, registerNonSpeech]);

  // Stop everything when leaving the screen
  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      void hydrateSoundAndHaptics();
      return () => {
        isFocusedRef.current = false;
        stopAllMedia();
      };
    }, [stopAllMedia])
  );

  useEffect(() => {
    return () => {
      isFocusedRef.current = false;
      stopAllMedia();
    };
  }, [stopAllMedia]);

  // Auto-play prompt when each question loads and auto-start mic after audio ends:
  // Q1 plays Hindi intro + English question; Q2–Q10 play English question only.
  useEffect(() => {
    clearAudioTimers();
    const item = items[questionIndex];
    autoPromptTimerRef.current = setTimeout(() => {
      autoPromptTimerRef.current = null;
      if (!isFocusedRef.current || listeningRef.current) return;
      playPromptForItem(item, !isPractice && questionIndex === 0, true);
    }, AUTO_PROMPT_DELAY_MS);

    return () => {
      clearAudioTimers();
    };
  }, [clearAudioTimers, isPractice, items, playPromptForItem, questionIndex]);

  const handleTogglePromptSpeaker = () => {
    if (isListening) return;
    if (playbackMode === 'prompt') {
      promptSessionRef.current += 1;
      clearAudioTimers();
      stopSpeaking();
      setPlaybackMode(null);
      return;
    }
    playPromptForItem(currentItem, false, false);
  };

  const handleToggleAnswerSpeaker = (slow = false) => {
    const target: PlaybackMode = slow ? 'answer_slow' : 'answer_normal';
    if (playbackMode === target) {
      promptSessionRef.current += 1;
      clearAudioTimers();
      stopSpeaking();
      setPlaybackMode(null);
      return;
    }
    playAnswerAudio(currentItem, slow);
  };

  const handleStopMic = () => {
    if (!listeningRef.current) return;
    stopSpeechRecognition();
    if (postStopTimerRef.current) clearTimeout(postStopTimerRef.current);
    postStopTimerRef.current = setTimeout(() => {
      if (listeningRef.current && !gotFinalRef.current) {
        registerNonSpeech(
          'No speech heard. Speak again.',
          'आवाज़ सुनाई नहीं दी। फिर से बोलें।'
        );
      }
    }, POST_STOP_TIMEOUT_MS);
  };

  const handleRetry = () => {
    stopAllMedia();
    hideSheet();
    setHeardText('');
    setWrongKind('mismatch');
    setSoundAlikeWord(null);
    setInterimText('');
    setNotice(null);
    setAttempt(2);
    setPhase('idle');
  };

  const advanceQuestion = async (skipped: boolean) => {
    stopAllMedia();
    hideSheet();

    if (skipped && !isPractice) {
      await recordQuestionResult(currentItem.id, false, attempt, true);
    }

    if (questionIndex + 1 < totalQuestions) {
      setQuestionIndex((prev) => prev + 1);
      setAttempt(1);
      firstAttemptCorrectRef.current = null;
      setShowHint(false);
      setHeardText('');
      setWrongKind('mismatch');
      setSoundAlikeWord(null);
      setInterimText('');
      setNotice(null);
      if (skipped) {
        setConsecutiveNonSpeech(0);
      }
      setPhase('idle');
      return;
    }

    if (isPractice) {
      playSessionDoneSfx();
      const nextRoute = getNextPracticeRoute(lessonId, 'answer', practiceQueue);
      router.replace((nextRoute ?? `/lesson/${lessonId}/done`) as never);
      return;
    }

    await markSectionCompleted(`${lessonId}:answer`);
    router.replace(`/lesson/${lessonId}/done?celebrate=1` as never);
  };

  const handleBack = () => {
    stopAllMedia();
    router.back();
  };

  const isFeedbackOpen = phase === 'correct' || isWrong;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#FAF9F6' }}>
      {/* Top row: back arrow, thin progress bar, 1/10 to 10/10 */}
      <View style={{ paddingHorizontal: 18, paddingTop: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <TouchableOpacity
            onPress={handleBack}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={{
              width: 34,
              height: 34,
              alignItems: 'flex-start',
              justifyContent: 'center',
            }}
          >
            <BackArrowIcon />
          </TouchableOpacity>

          <View
            style={{
              flex: 1,
              height: 7,
              borderRadius: 999,
              backgroundColor: '#E6E7EB',
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: `${Math.round(progressFraction * 100)}%`,
                height: '100%',
                borderRadius: 999,
                backgroundColor: '#4F46E5',
              }}
            />
          </View>

          <Text
            style={{
              minWidth: 38,
              textAlign: 'right',
              fontFamily: 'Inter_600SemiBold',
              fontSize: 14,
              lineHeight: 18,
              color: '#5C626E',
            }}
          >
            {questionIndex + 1}/{totalQuestions}
          </Text>
        </View>

        <Text
          style={{
            marginTop: 5,
            textAlign: 'center',
            fontFamily: 'Inter_500Medium',
            fontSize: 13.5,
            lineHeight: 18,
            color: '#6B7280',
          }}
        >
          {isPractice ? 'Practice • Review mistakes' : 'Step 4 of 4 • Answer'}
        </Text>
      </View>

      {/* Center lesson body */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 22,
          paddingTop: 12,
          paddingBottom: 16,
          alignItems: 'center',
          justifyContent: 'center',
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Cartoon illustration */}
        <View style={{ alignItems: 'center', marginBottom: 20 }}>
          <Image
            source={currentItem.image}
            style={{ width: 192, height: 192 }}
            contentFit="contain"
            cachePolicy="memory-disk"
            priority="high"
            transition={0}
            accessibilityLabel={currentItem.imageLabel}
          />
        </View>

        {/* White rounded question card matching step-4-com.png */}
        <View
          style={{
            width: '100%',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#E5E7EB',
            paddingHorizontal: 18,
            paddingVertical: 14,
            marginBottom: isFeedbackOpen ? 12 : 24,
            shadowColor: '#181A1F',
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.04,
            shadowRadius: 10,
            elevation: 2,
          }}
        >
          <Text
            style={{
              flex: 1,
              fontFamily: 'Outfit_700Bold',
              fontSize: 21,
              lineHeight: 27,
              color: '#181A1F',
            }}
          >
            {currentItem.questionText}
          </Text>

          <TouchableOpacity
            onPress={handleTogglePromptSpeaker}
            disabled={isListening}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel={`Replay question: ${currentItem.questionText}`}
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              backgroundColor: isPromptPlaying ? '#EEF2FF' : '#EEF0F4',
              borderWidth: isPromptPlaying ? 1 : 0,
              borderColor: '#C7D2FE',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isPromptPlaying ? (
              <SoundBars color="#4F46E5" height={14} barWidth={2.5} gap={2.5} />
            ) : (
              <SpeakerIcon color={isListening ? '#9CA3AF' : '#6B7280'} size={18} />
            )}
          </TouchableOpacity>
        </View>

        {/* Friendly non-speech notice (silence / no internet — NEVER red!) */}
        {notice && phase === 'idle' ? (
          <View
            style={{
              width: '100%',
              marginBottom: 14,
              borderRadius: 14,
              backgroundColor: '#FFFBEB',
              borderWidth: 1,
              borderColor: '#FDE68A',
              paddingHorizontal: 14,
              paddingVertical: 10,
              alignItems: 'center',
            }}
          >
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                fontSize: 14,
                lineHeight: 19,
                color: '#92400E',
                textAlign: 'center',
              }}
            >
              {notice.en}
            </Text>
            <Text
              style={{
                marginTop: 2,
                fontFamily: 'NotoSansDevanagari_500Medium',
                fontSize: 13,
                lineHeight: 18,
                color: '#B45309',
                textAlign: 'center',
              }}
            >
              {notice.hi}
            </Text>
          </View>
        ) : null}

        {/* Mic control (Screens A & B: Start & Listening) */}
        {phase === 'idle' || phase === 'listening' ? (
          <View style={{ alignItems: 'center', marginTop: 2 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Reanimated.View pointerEvents="none" style={listenWavesStyle}>
                <SideWaveArcs side="left" />
              </Reanimated.View>

              <Reanimated.View
                style={[
                  {
                    width: 112,
                    height: 112,
                    borderRadius: 56,
                    borderWidth: 2,
                    borderColor: isListening
                      ? '#818CF8'
                      : isPromptPlaying
                        ? '#E5E7EB'
                        : '#C7D2FE',
                    backgroundColor: isListening
                      ? '#EEF2FF'
                      : isPromptPlaying
                        ? '#F3F4F6'
                        : '#F5F3FF',
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  micPulseStyle,
                ]}
              >
                <TouchableOpacity
                  onPress={() => {
                    if (isListening) {
                      handleStopMic();
                    } else {
                      void startMicSession();
                    }
                  }}
                  disabled={isPromptPlaying}
                  activeOpacity={0.86}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isPromptPlaying
                      ? 'Wait for audio to finish'
                      : isListening
                        ? 'Listening. Tap to stop'
                        : 'Tap to speak'
                  }
                  accessibilityState={{ disabled: isPromptPlaying }}
                  style={{
                    width: 84,
                    height: 84,
                    borderRadius: 42,
                    backgroundColor: isPromptPlaying ? '#A5B4FC' : '#4F46E5',
                    alignItems: 'center',
                    justifyContent: 'center',
                    shadowColor: '#4F46E5',
                    shadowOffset: { width: 0, height: 8 },
                    shadowOpacity: isPromptPlaying ? 0 : 0.28,
                    shadowRadius: 14,
                    elevation: isPromptPlaying ? 0 : 6,
                  }}
                >
                  <MicIcon color="#FFFFFF" size={34} />
                </TouchableOpacity>
              </Reanimated.View>

              <Reanimated.View pointerEvents="none" style={listenWavesStyle}>
                <SideWaveArcs side="right" />
              </Reanimated.View>
            </View>

            <Text
              style={{
                marginTop: 10,
                fontFamily: 'Inter_500Medium',
                fontSize: 15,
                lineHeight: 20,
                color: isPromptPlaying ? '#9CA3AF' : '#4B5563',
              }}
            >
              {isPromptPlaying
                ? 'Listen first…'
                : isListening
                  ? 'Listening...'
                  : 'Tap to speak'}
            </Text>

            {isListening && interimText ? (
              <Text
                style={{
                  marginTop: 6,
                  fontFamily: 'Inter_500Medium',
                  fontSize: 14,
                  lineHeight: 20,
                  color: '#4F46E5',
                  textAlign: 'center',
                }}
              >
                &ldquo;{interimText}&rdquo;
              </Text>
            ) : null}

            {/* Hint + Skip (Skip appears after 2 silence/no-internet errors in a row) */}
            {phase === 'idle' ? (
              <View style={{ alignItems: 'center', marginTop: 14 }}>
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                  <TouchableOpacity
                    onPress={() => setShowHint((prev) => !prev)}
                    activeOpacity={0.82}
                    accessibilityRole="button"
                    accessibilityLabel={showHint ? 'Hide hint' : 'Show hint'}
                    style={{
                      paddingHorizontal: 18,
                      paddingVertical: 8,
                      borderRadius: 10,
                      backgroundColor: showHint ? '#EEF2FF' : '#FFFFFF',
                      borderWidth: 1,
                      borderColor: showHint ? '#C7D2FE' : '#D1D5DB',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'Inter_600SemiBold',
                        fontSize: 14,
                        lineHeight: 18,
                        color: showHint ? '#3730A3' : '#4B5563',
                        includeFontPadding: false,
                      }}
                    >
                      {showHint ? 'Hide hint' : 'Hint'}
                    </Text>
                  </TouchableOpacity>

                  {consecutiveNonSpeech >= 2 ? (
                    <TouchableOpacity
                      onPress={() => void advanceQuestion(true)}
                      activeOpacity={0.82}
                      accessibilityRole="button"
                      accessibilityLabel="Skip question"
                      style={{
                        paddingHorizontal: 18,
                        paddingVertical: 8,
                        borderRadius: 10,
                        backgroundColor: '#FFFFFF',
                        borderWidth: 1,
                        borderColor: '#D1D5DB',
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: 'Inter_600SemiBold',
                          fontSize: 14,
                          lineHeight: 18,
                          color: '#5C626E',
                          includeFontPadding: false,
                        }}
                      >
                        Skip
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {showHint ? (
                  <View
                    style={{
                      marginTop: 12,
                      width: '100%',
                      minWidth: 260,
                      borderRadius: 14,
                      backgroundColor: '#FFFFFF',
                      borderWidth: 1,
                      borderColor: '#E5E7EB',
                      paddingHorizontal: 16,
                      paddingVertical: 12,
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'NotoSansDevanagari_500Medium',
                        fontSize: 15,
                        lineHeight: 22,
                        color: '#181A1F',
                        textAlign: 'center',
                      }}
                    >
                      {currentItem.hintHi}
                    </Text>
                    <Text
                      style={{
                        fontFamily: 'Outfit_700Bold',
                        fontSize: 16,
                        lineHeight: 22,
                        color: '#4F46E5',
                      }}
                    >
                      {currentItem.starterHint}
                    </Text>
                    <Text
                      style={{
                        fontFamily: 'NotoSansDevanagari_500Medium',
                        fontSize: 14,
                        lineHeight: 20,
                        color: '#5C626E',
                      }}
                    >
                      {currentItem.wordHint}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      {/* Bottom Stop button while listening (Screen B) */}
      {isListening ? (
        <SafeAreaView
          edges={['bottom']}
          style={{ paddingHorizontal: 22, paddingTop: 6, paddingBottom: 18 }}
        >
          <TouchableOpacity
            onPress={handleStopMic}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Stop listening"
            style={{
              width: '100%',
              alignSelf: 'stretch',
              height: 54,
              borderRadius: 16,
              backgroundColor: '#4F46E5',
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#4F46E5',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.26,
              shadowRadius: 14,
              elevation: 6,
            }}
          >
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                color: '#FFFFFF',
                fontSize: 18,
                lineHeight: 22,
                includeFontPadding: false,
              }}
            >
              Stop
            </Text>
          </TouchableOpacity>
        </SafeAreaView>
      ) : null}

      {/* Screen C: Soft-emerald Correct card + Next → */}
      {phase === 'correct' ? (
        <SafeAreaView
          edges={['bottom']}
          style={{ paddingHorizontal: 22, paddingTop: 6, paddingBottom: 18 }}
        >
          <Reanimated.View
            style={[
              {
                backgroundColor: '#ECFDF5',
                borderRadius: 16,
                borderWidth: 1.5,
                borderColor: '#6EE7B7',
                paddingHorizontal: 16,
                paddingVertical: 14,
                marginBottom: 14,
              },
              sheetAnimatedStyle,
            ]}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  <CheckIcon color="#047857" />
                  <Text
                    style={{
                      fontFamily: 'Outfit_700Bold',
                      fontSize: 19,
                      lineHeight: 24,
                      color: '#047857',
                    }}
                  >
                    Correct!
                  </Text>
                </View>

                <Text
                  style={{
                    marginTop: 5,
                    fontFamily: 'Inter_500Medium',
                    fontSize: 15,
                    lineHeight: 21,
                    color: '#181A1F',
                  }}
                >
                  {currentItem.expected}
                </Text>
              </View>

              <View style={{ alignItems: 'flex-end', gap: 7 }}>
                <FeedbackSpeakerButton
                  active={playbackMode === 'answer_normal'}
                  onPress={() => handleToggleAnswerSpeaker(false)}
                  tone="success"
                  accessibilityLabel={`Replay: ${currentItem.expected}`}
                />
                <TouchableOpacity
                  onPress={() => handleToggleAnswerSpeaker(true)}
                  activeOpacity={0.82}
                  accessibilityRole="button"
                  accessibilityLabel="Play slowly at 0.75x"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    paddingHorizontal: 9,
                    height: 26,
                    borderRadius: 999,
                    backgroundColor:
                      playbackMode === 'answer_slow' ? '#6EE7B7' : '#D1FAE5',
                  }}
                >
                  {playbackMode === 'answer_slow' ? (
                    <SoundBars color="#047857" height={11} barWidth={2} gap={2} />
                  ) : null}
                  <Text
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 12,
                      lineHeight: 16,
                      color: '#047857',
                      includeFontPadding: false,
                    }}
                  >
                    Slow 0.75x
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {soundAlikeWord ? (
              <SoundAlikeTip
                word={soundAlikeWord}
                playing={playbackMode === 'word_tip'}
                onPlay={() => handleToggleWordTip(soundAlikeWord)}
              />
            ) : null}
          </Reanimated.View>

          <TouchableOpacity
            onPress={() => void advanceQuestion(false)}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Next"
            style={{
              width: '100%',
              alignSelf: 'stretch',
              height: 54,
              borderRadius: 16,
              backgroundColor: '#4F46E5',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              shadowColor: '#4F46E5',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.25,
              shadowRadius: 14,
              elevation: 6,
            }}
          >
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                color: '#FFFFFF',
                fontSize: 17.5,
                lineHeight: 22,
                includeFontPadding: false,
              }}
            >
              Next
            </Text>
            <NextArrowIcon />
          </TouchableOpacity>
        </SafeAreaView>
      ) : null}

      {/* Screens D & E: Wrong / Missing 'a' / Use not card + Try again / Next */}
      {isWrong ? (
        <SafeAreaView
          edges={['bottom']}
          style={{ paddingHorizontal: 22, paddingTop: 6, paddingBottom: 18 }}
        >
          <Reanimated.View
            style={[
              {
                backgroundColor: wrongKind === 'missing_a' ? '#FFFBEB' : '#FEF2F2',
                borderRadius: 16,
                borderWidth: 1.5,
                borderColor: wrongKind === 'missing_a' ? '#FCD34D' : '#FCA5A5',
                paddingHorizontal: 16,
                paddingVertical: 14,
                marginBottom: 14,
              },
              sheetAnimatedStyle,
            ]}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flex: 1 }}>
                {wrongKind === 'missing_not' ? (
                  <>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 7 }}>
                      <View style={{ marginTop: 3 }}>
                        <CrossIcon color="#B91C1C" />
                      </View>
                      <Text
                        style={{
                          flex: 1,
                          fontFamily: 'Outfit_700Bold',
                          fontSize: 18.5,
                          lineHeight: 24,
                          color: '#B91C1C',
                        }}
                      >
                        Your meaning is right. Now use not.
                      </Text>
                    </View>

                    <Text
                      style={{
                        marginTop: 5,
                        fontFamily: 'Inter_500Medium',
                        fontSize: 14.5,
                        lineHeight: 21,
                        color: '#5C626E',
                      }}
                    >
                      You said: {heardText}
                    </Text>
                  </>
                ) : wrongKind === 'missing_a' ? (
                  <>
                    <Text
                      style={{
                        fontFamily: 'Outfit_700Bold',
                        fontSize: 19,
                        lineHeight: 24,
                        color: '#B45309',
                      }}
                    >
                      Almost! Add &lsquo;a&rsquo;.
                    </Text>

                    <Text
                      style={{
                        marginTop: 5,
                        fontFamily: 'Inter_500Medium',
                        fontSize: 14.5,
                        lineHeight: 20,
                        color: '#5C626E',
                      }}
                    >
                      You said: {heardText}
                    </Text>

                    <Text
                      style={{
                        marginTop: 3,
                        fontFamily: 'Inter_500Medium',
                        fontSize: 15,
                        lineHeight: 22,
                        color: '#181A1F',
                      }}
                    >
                      Correct:{' '}
                      {currentItem.expected.split(/(\ba\b)/i).map((part, idx) =>
                        part.toLowerCase() === 'a' ? (
                          <Text
                            key={idx}
                            style={{
                              fontFamily: 'Outfit_700Bold',
                              color: '#92400E',
                              backgroundColor: '#FDE68A',
                              textDecorationLine: 'underline',
                            }}
                          >
                            {part}
                          </Text>
                        ) : (
                          <Text key={idx} style={{ fontFamily: 'Outfit_700Bold' }}>
                            {part}
                          </Text>
                        )
                      )}
                    </Text>
                  </>
                ) : (() => {
                  const closestExpected = pickClosestExpected(
                    heardText,
                    currentItem.accept,
                    currentItem.expected
                  );
                  const diff = buildWordDiff(heardText, closestExpected);
                  return (
                    <>
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 7 }}>
                        <View style={{ marginTop: 3 }}>
                          <CrossIcon color="#B91C1C" />
                        </View>
                        <Text
                          style={{
                            flex: 1,
                            fontFamily: 'Inter_600SemiBold',
                            fontSize: 16,
                            lineHeight: 23,
                            color: '#5C626E',
                          }}
                        >
                          You said:{' '}
                          <WordDiffText
                            tokens={diff.heardTokens}
                            variant="heard"
                            fontSize={16.5}
                            lineHeight={23}
                          />
                        </Text>
                      </View>

                      <Text
                        style={{
                          marginTop: 5,
                          fontFamily: 'Inter_500Medium',
                          fontSize: 15,
                          lineHeight: 22,
                          color: '#5C626E',
                        }}
                      >
                        Correct:{' '}
                        <WordDiffText
                          tokens={diff.expectedTokens}
                          variant="expected"
                          fontSize={15}
                          lineHeight={22}
                        />
                      </Text>
                    </>
                  );
                })()}
              </View>

              <FeedbackSpeakerButton
                active={playbackMode === 'answer_normal'}
                onPress={() => handleToggleAnswerSpeaker(false)}
                tone={wrongKind === 'missing_a' ? 'warning' : 'danger'}
                accessibilityLabel={`Play correct answer: ${currentItem.expected}`}
              />
            </View>
          </Reanimated.View>

          {phase === 'wrong_retry' ? (
            <TouchableOpacity
              onPress={handleRetry}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Try again"
              style={{
                width: '100%',
                alignSelf: 'stretch',
                height: 54,
                borderRadius: 16,
                backgroundColor: '#4F46E5',
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: '#4F46E5',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.25,
                shadowRadius: 14,
                elevation: 6,
              }}
            >
              <Text
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  color: '#FFFFFF',
                  fontSize: 17.5,
                  lineHeight: 22,
                  includeFontPadding: false,
                }}
              >
                Try again
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => void advanceQuestion(false)}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Next"
              style={{
                width: '100%',
                alignSelf: 'stretch',
                height: 54,
                borderRadius: 16,
                backgroundColor: '#4F46E5',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                shadowColor: '#4F46E5',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.25,
                shadowRadius: 14,
                elevation: 6,
              }}
            >
              <Text
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  color: '#FFFFFF',
                  fontSize: 17.5,
                  lineHeight: 22,
                  includeFontPadding: false,
                }}
              >
                Next
              </Text>
              <NextArrowIcon />
            </TouchableOpacity>
          )}
        </SafeAreaView>
      ) : null}
    </SafeAreaView>
  );
}
