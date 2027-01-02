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
import { StepBreatherCard } from '../../../components/step-breather-card';
import { SoundAlikeTip, WordDiffText } from '../../../components/word-diff-text';
import {
  hydrateSoundAndHaptics,
  playRightSfx,
  playSessionDoneSfx,
  playWrongSfx,
  stopSfx,
} from '../../../speech/feedback';
import { logLessonMicAttempt } from '../../../speech/logs';
import { buildWordDiff, gradeSpokenAnswer } from '../../../speech/match';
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
import type { SentenceType, SupportedLocale } from '../../../types/pack';

const CAT_IMG = require('../../../../assets/images/lesson/cat.webp');
const BAG_IMG = require('../../../../assets/images/lesson/bag.webp');
const BOX_IMG = require('../../../../assets/images/lesson/box.webp');
const PEN_IMG = require('../../../../assets/images/lesson/pen.webp');
const PHONE_IMG = require('../../../../assets/images/lesson/phone.webp');

const AUTO_PROMPT_DELAY_MS = 650;
const FEEDBACK_VOICE_DELAY_MS = 300;

const INTRO_CLIP: SpeechClip = {
  id: 'day-01-s3-intro',
  text: 'English में बोलिए',
  locale: 'hi-IN',
  rate: 0.92,
};

interface SayItem {
  id: string;
  sentenceType: SentenceType;
  image: number;
  imageLabel: string;
  labelHi: string;
  hindiText: string;
  hindiClipId: string;
  expected: string;
  answerClipId: string;
  starterHint: string;
  wordHint: string;
}

const BADGE_CONFIG: Record<
  SentenceType,
  { tag: string; bg: string; textColor: string }
> = {
  positive: { tag: 'POSITIVE', bg: '#10B981', textColor: '#FFFFFF' },
  negative: { tag: 'NEGATIVE', bg: '#EF4444', textColor: '#FFFFFF' },
  question: { tag: 'QUESTION', bg: '#F59E0B', textColor: '#181A1F' },
};

const SAY_ITEMS: readonly SayItem[] = [
  {
    id: 'd1-say-1',
    sentenceType: 'positive',
    image: CAT_IMG,
    imageLabel: 'Cute grey tabby kitten',
    labelHi: 'हाँ वाला वाक्य',
    hindiText: 'यह एक बिल्ली है।',
    hindiClipId: 'day-01-s3-hi-01',
    expected: 'This is a cat.',
    answerClipId: 'day-01-s3-en-01',
    starterHint: 'This is a ___',
    wordHint: 'बिल्ली = cat',
  },
  {
    id: 'd1-say-2',
    sentenceType: 'positive',
    image: BAG_IMG,
    imageLabel: 'School backpack bag',
    labelHi: 'हाँ वाला वाक्य',
    hindiText: 'यह एक बैग है।',
    hindiClipId: 'day-01-s3-hi-02',
    expected: 'This is a bag.',
    answerClipId: 'day-01-s3-en-02',
    starterHint: 'This is a ___',
    wordHint: 'बैग = bag',
  },
  {
    id: 'd1-say-5',
    sentenceType: 'negative',
    image: BOX_IMG,
    imageLabel: 'Cardboard parcel box',
    labelHi: 'ना वाला वाक्य',
    hindiText: 'यह बैग नहीं है।',
    hindiClipId: 'day-01-s3-hi-05',
    expected: 'This is not a bag.',
    answerClipId: 'day-01-s3-en-05',
    starterHint: 'This is not a ___',
    wordHint: 'बैग = bag',
  },
  {
    id: 'd1-say-6',
    sentenceType: 'negative',
    image: PEN_IMG,
    imageLabel: 'Blue ballpoint pen',
    labelHi: 'ना वाला वाक्य',
    hindiText: 'यह किताब नहीं है।',
    hindiClipId: 'day-01-s3-hi-06',
    expected: 'This is not a book.',
    answerClipId: 'day-01-s3-en-06',
    starterHint: 'This is not a ___',
    wordHint: 'किताब = book',
  },
  {
    id: 'd1-say-8',
    sentenceType: 'question',
    image: PHONE_IMG,
    imageLabel: 'Modern smartphone',
    labelHi: 'सवाल',
    hindiText: 'क्या यह एक फ़ोन है?',
    hindiClipId: 'day-01-s3-hi-08',
    expected: 'Is this a phone?',
    answerClipId: 'day-01-s3-en-08',
    starterHint: 'Is this a ___?',
    wordHint: 'फ़ोन = phone',
  },
  {
    id: 'd1-say-10',
    sentenceType: 'question',
    image: BOX_IMG,
    imageLabel: 'Cardboard parcel box',
    labelHi: 'सवाल',
    hindiText: 'क्या यह एक डिब्बा है?',
    hindiClipId: 'day-01-s3-hi-10',
    expected: 'Is this a box?',
    answerClipId: 'day-01-s3-en-10',
    starterHint: 'Is this a ___?',
    wordHint: 'डिब्बा = box',
  },
];

type RoundPhase = 'idle' | 'listening' | 'correct' | 'wrong_retry' | 'wrong_final';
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

export default function SayScreen() {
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
  const [items] = useState<SayItem[]>(() => {
    if (!isPractice) return [...SAY_ITEMS];
    const filtered = practiceQueue
      .map((qid) => SAY_ITEMS.find((item) => item.id === qid))
      .filter((item): item is SayItem => Boolean(item));
    return filtered.length > 0 ? filtered : [...SAY_ITEMS];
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
  const [isMissingA, setIsMissingA] = useState(false);
  const [soundAlikeWord, setSoundAlikeWord] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ en: string; hi: string } | null>(null);
  const [consecutiveNonSpeech, setConsecutiveNonSpeech] = useState(0);
  const [showBreather, setShowBreather] = useState(false);

  const firstAttemptCorrectRef = useRef<boolean | null>(null);
  const autoPromptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedbackVoiceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const postStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gotFinalRef = useRef(false);
  const listeningRef = useRef(false);
  const isFocusedRef = useRef(true);
  const questionIndexRef = useRef(0);
  const attemptRef = useRef<1 | 2>(1);
  const localeRef = useRef<SupportedLocale>('en-IN');

  questionIndexRef.current = questionIndex;
  attemptRef.current = attempt;
  localeRef.current = locale;

  // Reanimated shared values
  const promptPulse = useSharedValue(0);
  const waveOpacity = useSharedValue(0);
  const micScale = useSharedValue(1);
  const shakeX = useSharedValue(0);
  const sheetY = useSharedValue(140);
  const sheetOpacity = useSharedValue(0);

  const promptRingStyle = useAnimatedStyle(() => ({
    opacity: (1 - promptPulse.value) * 0.42,
    transform: [{ scale: 1 + promptPulse.value * 0.4 }],
  }));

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
  const badge = BADGE_CONFIG[currentItem.sentenceType];
  const isPromptPlaying = playbackMode === 'prompt';
  const isListening = phase === 'listening';
  const isWrong = phase === 'wrong_retry' || phase === 'wrong_final';
  const progressFraction = (questionIndex + 1) / totalQuestions;

  useEffect(() => {
    if (isPromptPlaying) {
      promptPulse.value = 0;
      promptPulse.value = withRepeat(
        withTiming(1, { duration: 920, easing: Easing.out(Easing.ease) }),
        -1,
        false
      );
    } else {
      promptPulse.value = 0;
    }
  }, [isPromptPlaying, promptPulse]);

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
    if (feedbackVoiceTimerRef.current) {
      clearTimeout(feedbackVoiceTimerRef.current);
      feedbackVoiceTimerRef.current = null;
    }
  }, []);

  const stopAllMedia = useCallback(() => {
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
      sheetY.value = 120;
      sheetOpacity.value = 0;
      sheetY.value = withSpring(0, { damping: 20, stiffness: 185 });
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
    sheetY.value = 120;
    sheetOpacity.value = 0;
    shakeX.value = 0;
  }, [shakeX, sheetOpacity, sheetY]);

  const playPromptForItem = useCallback(
    (item: SayItem, includeIntro: boolean) => {
      if (listeningRef.current) return;
      clearAudioTimers();
      setPlaybackMode('prompt');

      const hiClip: SpeechClip = {
        id: item.hindiClipId,
        text: item.hindiText,
        locale: 'hi-IN',
        rate: 0.92,
      };

      if (includeIntro) {
        speakSequence([INTRO_CLIP, hiClip], {
          onComplete: () => {
            setPlaybackMode((prev) => (prev === 'prompt' ? null : prev));
          },
        });
      } else {
        speakText(
          hiClip.text,
          hiClip.locale,
          false,
          () => {
            setPlaybackMode((prev) => (prev === 'prompt' ? null : prev));
          },
          hiClip.id,
          hiClip.rate
        );
      }
    },
    [clearAudioTimers]
  );

  const playAnswerAudio = useCallback(
    (item: SayItem, slow = false) => {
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
        clearAudioTimers();
        stopSpeaking();
        setPlaybackMode(null);
        return;
      }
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

  const registerNonSpeech = useCallback((en: string, hi: string) => {
    // Silence or no internet is NEVER red and does NOT count as a wrong attempt.
    listeningRef.current = false;
    setInterimText('');
    setNotice({ en, hi });
    setPhase('idle');
    setConsecutiveNonSpeech((prev) => prev + 1);
  }, []);

  const handleGradedResult = useCallback(
    (topTranscript: string, alternatives: string[]) => {
      const item = items[questionIndexRef.current];
      const currentAttempt = attemptRef.current;

      listeningRef.current = false;
      clearSpeechTimers();
      setInterimText('');
      setNotice(null);
      setConsecutiveNonSpeech(0);

      const result = gradeSpokenAnswer(topTranscript, [item.expected]);
      const isCorrect = result.grade === 'green';

      void logLessonMicAttempt({
        lessonId,
        questionId: item.id,
        section: 'say',
        attemptNumber: currentAttempt,
        locale: localeRef.current,
        expectedPrimary: item.expected,
        acceptedAnswers: [item.expected],
        topTranscript,
        alternatives,
        result,
      });

      setHeardText(topTranscript);
      setIsMissingA(!isCorrect && result.feedbackCode === 'missing_a');
      setSoundAlikeWord(
        result.feedbackCode === 'sound_alike' ? result.soundAlikeWord ?? null : null
      );

      if (isPractice) {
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

  // Auto-play prompt when each question loads: Q1 plays intro + Hindi; Q2–Q10 play Hindi only.
  useEffect(() => {
    clearAudioTimers();
    const item = items[questionIndex];
    autoPromptTimerRef.current = setTimeout(() => {
      autoPromptTimerRef.current = null;
      if (!isFocusedRef.current || listeningRef.current) return;
      playPromptForItem(item, !isPractice && questionIndex === 0);
    }, AUTO_PROMPT_DELAY_MS);

    return () => {
      clearAudioTimers();
    };
  }, [clearAudioTimers, isPractice, items, playPromptForItem, questionIndex]);

  const handleTogglePromptSpeaker = () => {
    if (isListening) return;
    if (playbackMode === 'prompt') {
      clearAudioTimers();
      stopSpeaking();
      setPlaybackMode(null);
      return;
    }
    playPromptForItem(currentItem, false);
  };

  const handleToggleAnswerSpeaker = (slow = false) => {
    const target: PlaybackMode = slow ? 'answer_slow' : 'answer_normal';
    if (playbackMode === target) {
      clearAudioTimers();
      stopSpeaking();
      setPlaybackMode(null);
      return;
    }
    playAnswerAudio(currentItem, slow);
  };

  const handleStartMic = async () => {
    if (isPromptPlaying || isListening) return;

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

      startSpeechRecognition(locale);
    } catch {
      registerNonSpeech(
        'Could not start mic. Speak again.',
        'माइक शुरू नहीं हुआ। फिर से कोशिश करें।'
      );
    }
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
    setIsMissingA(false);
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
      setIsMissingA(false);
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
      const nextRoute = getNextPracticeRoute(lessonId, 'say', practiceQueue);
      router.replace((nextRoute ?? `/lesson/${lessonId}/done`) as never);
      return;
    }

    await markSectionCompleted(`${lessonId}:say`);
    setShowBreather(true);
  };

  const handleBack = () => {
    stopAllMedia();
    router.back();
  };

  if (showBreather) {
    return (
      <StepBreatherCard
        completedStep={3}
        onContinue={() => {
          router.push(`/lesson/${lessonId}/answer`);
        }}
      />
    );
  }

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
          {isPractice
            ? 'Practice • Review mistakes'
            : 'Step 3 of 4 • Hindi to English'}
        </Text>
      </View>

      {/* Center lesson body */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 22,
          paddingTop: 14,
          paddingBottom: 18,
          alignItems: 'center',
          justifyContent: 'center',
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Color-coded sentence-type badge */}
        <View
          style={{
            backgroundColor: badge.bg,
            borderRadius: 999,
            paddingHorizontal: 16,
            paddingVertical: 6,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Text
            style={{
              fontFamily: 'Inter_700Bold',
              fontSize: 12,
              letterSpacing: 0.6,
              lineHeight: 16,
              color: badge.textColor,
              includeFontPadding: false,
            }}
          >
            {badge.tag}
          </Text>
          <Text
            style={{
              fontFamily: 'NotoSansDevanagari_500Medium',
              fontSize: 13,
              lineHeight: 18,
              color: badge.textColor,
              includeFontPadding: false,
            }}
          >
            • {currentItem.labelHi}
          </Text>
        </View>

        {/* Cartoon illustration */}
        <View style={{ alignItems: 'center', marginTop: 18, marginBottom: 16 }}>
          <Image
            source={currentItem.image}
            style={{ width: 170, height: 170 }}
            contentFit="contain"
            cachePolicy="memory-disk"
            priority="high"
            transition={0}
            accessibilityLabel={currentItem.imageLabel}
          />
        </View>

        {/* Circular speaker button ("सुनिए") */}
        <View style={{ alignItems: 'center', marginBottom: 18 }}>
          <View
            style={{
              width: 68,
              height: 68,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isPromptPlaying ? (
              <Reanimated.View
                pointerEvents="none"
                style={[
                  {
                    position: 'absolute',
                    width: 52,
                    height: 52,
                    borderRadius: 26,
                    backgroundColor: '#6366F1',
                  },
                  promptRingStyle,
                ]}
              />
            ) : null}

            <TouchableOpacity
              onPress={handleTogglePromptSpeaker}
              disabled={isListening}
              activeOpacity={0.84}
              accessibilityRole="button"
              accessibilityLabel={`Listen to Hindi sentence: ${currentItem.hindiText}`}
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                backgroundColor: isListening
                  ? '#A5B4FC'
                  : isPromptPlaying
                    ? '#4338CA'
                    : '#4F46E5',
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: '#4F46E5',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: isListening ? 0 : 0.22,
                shadowRadius: 10,
                elevation: isListening ? 0 : 4,
              }}
            >
              {isPromptPlaying ? (
                <SoundBars color="#FFFFFF" height={18} barWidth={3.5} gap={3} />
              ) : (
                <SpeakerIcon color="#FFFFFF" size={24} />
              )}
            </TouchableOpacity>
          </View>
          <Text
            style={{
              marginTop: 2,
              fontFamily: 'NotoSansDevanagari_500Medium',
              fontSize: 14,
              lineHeight: 20,
              color: '#5C626E',
            }}
          >
            सुनिए
          </Text>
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

        {/* Mic control (Start & Listening states) */}
        {phase === 'idle' || phase === 'listening' ? (
          <View style={{ alignItems: 'center', marginTop: 4 }}>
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
                      void handleStartMic();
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
                        fontSize: 15.5,
                        lineHeight: 22,
                        color: '#181A1F',
                        textAlign: 'center',
                      }}
                    >
                      {currentItem.hindiText}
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

      {/* Bottom Stop button while listening */}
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

      {/* Soft-emerald slide-up Correct sheet */}
      {phase === 'correct' ? (
        <Reanimated.View
          style={[
            {
              backgroundColor: '#ECFDF5',
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              borderTopWidth: 1.5,
              borderColor: '#6EE7B7',
              paddingHorizontal: 22,
              paddingTop: 18,
              shadowColor: '#047857',
              shadowOffset: { width: 0, height: -4 },
              shadowOpacity: 0.08,
              shadowRadius: 12,
              elevation: 8,
            },
            sheetAnimatedStyle,
          ]}
        >
          <SafeAreaView edges={['bottom']} style={{ paddingBottom: 18 }}>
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
                      fontSize: 21,
                      lineHeight: 26,
                      color: '#047857',
                    }}
                  >
                    Correct!
                  </Text>
                </View>

                <Text
                  style={{
                    marginTop: 6,
                    fontFamily: 'Outfit_700Bold',
                    fontSize: 18,
                    lineHeight: 24,
                    color: '#181A1F',
                  }}
                >
                  {currentItem.expected}
                </Text>
              </View>

              <View style={{ alignItems: 'flex-end', gap: 8 }}>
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
                    paddingHorizontal: 10,
                    height: 28,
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

            <TouchableOpacity
              onPress={() => void advanceQuestion(false)}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Next"
              style={{
                marginTop: 16,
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
        </Reanimated.View>
      ) : null}

      {/* Soft-coral (or warm amber for missing "a") slide-up Wrong sheet */}
      {isWrong ? (
        <Reanimated.View
          style={[
            {
              backgroundColor: isMissingA ? '#FFFBEB' : '#FEF2F2',
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              borderTopWidth: 1.5,
              borderColor: isMissingA ? '#FCD34D' : '#FCA5A5',
              paddingHorizontal: 22,
              paddingTop: 18,
              shadowColor: isMissingA ? '#B45309' : '#B91C1C',
              shadowOffset: { width: 0, height: -4 },
              shadowOpacity: 0.08,
              shadowRadius: 12,
              elevation: 8,
            },
            sheetAnimatedStyle,
          ]}
        >
          <SafeAreaView edges={['bottom']} style={{ paddingBottom: 18 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <View style={{ flex: 1 }}>
                {isMissingA ? (
                  <>
                    <Text
                      style={{
                        fontFamily: 'Outfit_700Bold',
                        fontSize: 20,
                        lineHeight: 25,
                        color: '#B45309',
                      }}
                    >
                      Almost! Add &lsquo;a&rsquo;.
                    </Text>

                    <Text
                      style={{
                        marginTop: 5,
                        fontFamily: 'Inter_500Medium',
                        fontSize: 15,
                        lineHeight: 21,
                        color: '#5C626E',
                      }}
                    >
                      You said: {heardText}
                    </Text>

                    <Text
                      style={{
                        marginTop: 3,
                        fontFamily: 'Inter_500Medium',
                        fontSize: 15.5,
                        lineHeight: 23,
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
                  const diff = buildWordDiff(heardText, currentItem.expected);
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
                            fontSize={17}
                            lineHeight={23}
                          />
                        </Text>
                      </View>

                      <Text
                        style={{
                          marginTop: 6,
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
                tone={isMissingA ? 'warning' : 'danger'}
                accessibilityLabel={`Play correct sentence: ${currentItem.expected}`}
              />
            </View>

            {phase === 'wrong_retry' ? (
              <TouchableOpacity
                onPress={handleRetry}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel="Try again"
                style={{
                  marginTop: 16,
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
                  marginTop: 16,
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
        </Reanimated.View>
      ) : null}
    </SafeAreaView>
  );
}
