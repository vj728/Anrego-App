import * as Device from 'expo-device';
import { useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Button,
  Linking,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import day01Json from '../../assets/packs/day-01-this-is.json';
import {
  appendSpeechLog,
  clearSpeechLogs,
  exportGoNoGoSummary,
  exportSpeechLogsJsonl,
  readAllSpeechLogs,
} from '../speech/logs';
import { buildM1PromptQueue, gradeSpokenAnswer } from '../speech/match';
import { computeGoNoGoReport } from '../speech/metrics';
import {
  POST_STOP_TIMEOUT_MS,
  SILENCE_TIMEOUT_MS,
  abortSpeechRecognition,
  extractTranscripts,
  getMicPermissionState,
  isRecognitionAvailableSafe,
  mapSpeechError,
  requestMicPermission,
  startSpeechRecognition,
  stopSpeechRecognition,
} from '../speech/recognizer';
import { speakText, stopSpeaking } from '../speech/tts';
import {
  loadProgress,
  recordQuestionResult,
  updateConsent,
  updatePreferredLocale,
} from '../storage/progress';
import type {
  AnswerQuestion,
  LessonPack,
  MatchResult,
  ObserverLabel,
  SayItQuestion,
  SpeechAttemptLog,
  SpokenQuestion,
  SupportedLocale,
  WrongReason,
} from '../types/pack';

const DAY_01 = day01Json as LessonPack;

interface PendingBlindAttempt {
  topTranscript: string;
  alternatives: string[];
  match: MatchResult;
  attemptNumber: number;
  capturedAt: string;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isAnswerQuestion(q: SpokenQuestion): q is AnswerQuestion {
  return q.section === 'answer';
}

function getDeviceInfo() {
  return {
    deviceManufacturer: Device.manufacturer ?? 'unknown',
    deviceModel: Device.modelName ?? 'unknown',
    androidVersion: Platform.OS === 'android' ? String(Platform.Version) : `${Platform.OS}-${Platform.Version}`,
  };
}

export default function M1MicTestScreen() {
  const [hydrated, setHydrated] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  const [permissionStatus, setPermissionStatus] = useState<'unknown' | 'granted' | 'denied' | 'blocked'>('unknown');
  const [recognitionAvailable, setRecognitionAvailable] = useState<boolean>(true);
  const [deviceStatusMessage, setDeviceStatusMessage] = useState<string>('');

  const [participantId, setParticipantId] = useState('P01');
  const [sessionId, setSessionId] = useState(() => makeId('sess'));
  const [locale, setLocale] = useState<SupportedLocale>('en-IN');

  const [queue, setQueue] = useState<SpokenQuestion[]>(() =>
    buildM1PromptQueue(DAY_01.sayIt, DAY_01.answer)
  );
  const [index, setIndex] = useState(0);
  const [attemptNumber, setAttemptNumber] = useState(1);
  const [firstAttemptCorrect, setFirstAttemptCorrect] = useState<boolean | null>(null);
  const [consecutiveNonSpeech, setConsecutiveNonSpeech] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [sessionDone, setSessionDone] = useState(false);

  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [nonSpeechNotice, setNonSpeechNotice] = useState('');

  const [pendingBlind, setPendingBlind] = useState<PendingBlindAttempt | null>(null);
  const [observerLabel, setObserverLabel] = useState<ObserverLabel | null>(null);
  const [wrongReason, setWrongReason] = useState<WrongReason | null>(null);
  const [observerNote, setObserverNote] = useState('');

  const [revealed, setRevealed] = useState<{
    attempt: PendingBlindAttempt;
    observerLabel: ObserverLabel;
    wrongReason: WrongReason | null;
    observerNote: string;
  } | null>(null);

  const [logs, setLogs] = useState<SpeechAttemptLog[]>([]);
  const [exportNotice, setExportNotice] = useState('');

  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const postStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gotFinalRef = useRef(false);
  const listeningRef = useRef(false);

  const currentQuestion: SpokenQuestion | undefined = queue[index];
  const report = useMemo(() => computeGoNoGoReport(logs), [logs]);

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (postStopTimerRef.current) {
      clearTimeout(postStopTimerRef.current);
      postStopTimerRef.current = null;
    }
  }, []);

  const refreshLogs = useCallback(async () => {
    const all = await readAllSpeechLogs();
    setLogs(all);
  }, []);

  const writeNonGradedEvent = useCallback(
    async (
      eventType: 'silence' | 'error' | 'skipped',
      errorCode: string | null,
      note = ''
    ) => {
      if (!currentQuestion) return;
      const dev = getDeviceInfo();
      const row: SpeechAttemptLog = {
        id: makeId('log'),
        timestamp: new Date().toISOString(),
        participantId: participantId.trim() || 'P00',
        sessionId,
        lessonId: DAY_01.id,
        questionId: currentQuestion.id,
        section: currentQuestion.section,
        attemptNumber,
        locale,
        ...dev,
        eventType,
        expectedPrimary: currentQuestion.expected,
        acceptedAnswers: currentQuestion.accept,
        topTranscript: '',
        alternatives: [],
        normalizedTop: '',
        appGrade: 'none',
        feedbackCode: eventType,
        sttErrorCode: errorCode,
        observerLabel: null,
        wrongReason: null,
        observerNote: note,
        labeledAt: null,
        revealedAt: null,
      };
      await appendSpeechLog(row);
      await refreshLogs();
    },
    [attemptNumber, currentQuestion, locale, participantId, refreshLogs, sessionId]
  );

  const checkDeviceAndPermission = useCallback(async (promptUser: boolean) => {
    const avail = isRecognitionAvailableSafe();
    setRecognitionAvailable(avail);

    const perm = promptUser ? await requestMicPermission() : await getMicPermissionState();
    if (perm.granted) {
      setPermissionStatus('granted');
      setDeviceStatusMessage(
        avail
          ? 'Mic ready. Recognition available. Internet check happens live when speaking.'
          : 'Mic granted, but speech recognition service is unavailable on this device.'
      );
    } else if (!perm.canAskAgain) {
      setPermissionStatus('blocked');
      setDeviceStatusMessage('Mic permission permanently denied. Open Settings to allow it.');
    } else {
      setPermissionStatus('denied');
      setDeviceStatusMessage('Mic permission not granted yet.');
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const progress = await loadProgress();
      if (!mounted) return;
      setConsentAccepted(Boolean(progress.consentAcceptedAt));
      setLocale(progress.preferredLocale);
      await refreshLogs();
      await checkDeviceAndPermission(false);
      setHydrated(true);
    })();
    return () => {
      mounted = false;
      clearTimers();
      abortSpeechRecognition();
      stopSpeaking();
    };
  }, [checkDeviceAndPermission, clearTimers, refreshLogs]);

  // Cleanly cancel active recognition if app goes to background or screen locks.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && listeningRef.current) {
        clearTimers();
        abortSpeechRecognition();
        listeningRef.current = false;
        setListening(false);
        setInterimText('');
        setNonSpeechNotice('Listening cancelled (app left foreground). Speak again. · सुनना रुक गया। फिर से बोलें।');
        setConsecutiveNonSpeech((c) => c + 1);
        void writeNonGradedEvent('silence', 'backgrounded', 'App left foreground while listening');
      }
    });
    return () => sub.remove();
  }, [clearTimers, writeNonGradedEvent]);

  const handleSilenceOrError = useCallback(
    async (kind: 'silence' | 'error', errorCode: string, message: string) => {
      clearTimers();
      listeningRef.current = false;
      setListening(false);
      setInterimText('');
      setNonSpeechNotice(message);
      setConsecutiveNonSpeech((c) => c + 1);
      await writeNonGradedEvent(kind, errorCode);
    },
    [clearTimers, writeNonGradedEvent]
  );

  useSpeechRecognitionEvent('start', () => {
    gotFinalRef.current = false;
    listeningRef.current = true;
    setListening(true);
    setInterimText('');
    setNonSpeechNotice('');
  });

  useSpeechRecognitionEvent('end', () => {
    clearTimers();
    const wasListening = listeningRef.current;
    listeningRef.current = false;
    setListening(false);
    if (wasListening && !gotFinalRef.current) {
      setConsecutiveNonSpeech((c) => c + 1);
      setNonSpeechNotice('No speech heard. Speak again. · आवाज़ सुनाई नहीं दी। फिर से बोलें।');
      void writeNonGradedEvent('silence', 'ended-no-final');
    }
  });

  useSpeechRecognitionEvent('result', (event) => {
    const { topTranscript, alternatives } = extractTranscripts(event.results);
    if (!event.isFinal) {
      setInterimText(topTranscript);
      return;
    }

    gotFinalRef.current = true;
    clearTimers();
    listeningRef.current = false;
    setListening(false);
    setInterimText('');

    if (!topTranscript || !currentQuestion) {
      setConsecutiveNonSpeech((c) => c + 1);
      setNonSpeechNotice('No speech heard. Speak again. · आवाज़ सुनाई नहीं दी। फिर से बोलें।');
      void writeNonGradedEvent('silence', 'empty-final');
      return;
    }

    const match = gradeSpokenAnswer(
      topTranscript,
      currentQuestion.accept,
      currentQuestion.meaningMatchRules
    );

    // Grade is intentionally held hidden until observer submits blind ground-truth label.
    setPendingBlind({
      topTranscript,
      alternatives,
      match,
      attemptNumber,
      capturedAt: new Date().toISOString(),
    });
    setObserverLabel(null);
    setWrongReason(null);
    setObserverNote('');
    setRevealed(null);
    setNonSpeechNotice('');
    setConsecutiveNonSpeech(0);
  });

  useSpeechRecognitionEvent('error', (event) => {
    if (event.error === 'aborted') {
      return;
    }
    const friendly = mapSpeechError(event.error);
    const kind: 'silence' | 'error' = friendly.kind === 'silence' ? 'silence' : 'error';
    void handleSilenceOrError(
      kind,
      friendly.errorCode,
      `${friendly.messageEn} · ${friendly.messageHi}`
    );
  });

  const handleAcceptConsent = async () => {
    if (!consentChecked) return;
    await updateConsent(true);
    setConsentAccepted(true);
  };

  const handleLocaleChange = async (nextLocale: SupportedLocale) => {
    setLocale(nextLocale);
    await updatePreferredLocale(nextLocale);
  };

  const handleStartMic = async () => {
    if (listeningRef.current || pendingBlind || !currentQuestion) return;

    if (permissionStatus !== 'granted') {
      const perm = await requestMicPermission();
      if (!perm.granted) {
        if (!perm.canAskAgain) {
          setPermissionStatus('blocked');
          setDeviceStatusMessage('Mic permission permanently denied. Open Settings to allow it.');
        } else {
          setPermissionStatus('denied');
          setDeviceStatusMessage('Mic permission is required to speak.');
        }
        return;
      }
      setPermissionStatus('granted');
    }

    stopSpeaking();
    setNonSpeechNotice('');
    setInterimText('');
    gotFinalRef.current = false;

    try {
      startSpeechRecognition(locale);
      listeningRef.current = true;
      setListening(true);
      clearTimers();
      silenceTimerRef.current = setTimeout(() => {
        if (listeningRef.current && !gotFinalRef.current) {
          stopSpeechRecognition();
          void handleSilenceOrError(
            'silence',
            'timeout-20s',
            'No speech heard (timeout). Speak again. · आवाज़ सुनाई नहीं दी। फिर से बोलें।'
          );
        }
      }, SILENCE_TIMEOUT_MS);
    } catch {
      void handleSilenceOrError(
        'error',
        'start-failed',
        'Could not start mic. Speak again. · माइक शुरू नहीं हुआ। फिर से बोलें।'
      );
    }
  };

  const handleStopMic = () => {
    if (!listeningRef.current) return;
    stopSpeechRecognition();
    if (postStopTimerRef.current) clearTimeout(postStopTimerRef.current);
    postStopTimerRef.current = setTimeout(() => {
      if (listeningRef.current && !gotFinalRef.current) {
        abortSpeechRecognition();
        void handleSilenceOrError(
          'silence',
          'post-stop-timeout',
          'No final result. Speak again. · जवाब नहीं मिला। फिर से बोलें।'
        );
      }
    }, POST_STOP_TIMEOUT_MS);
  };

  const handleSubmitObserverLabel = async () => {
    if (!pendingBlind || !observerLabel || !currentQuestion) return;
    if (observerLabel === 'wrong' && !wrongReason) return;

    const labeledAt = new Date().toISOString();
    const revealedAt = new Date().toISOString();
    const dev = getDeviceInfo();

    const row: SpeechAttemptLog = {
      id: makeId('log'),
      timestamp: pendingBlind.capturedAt,
      participantId: participantId.trim() || 'P00',
      sessionId,
      lessonId: DAY_01.id,
      questionId: currentQuestion.id,
      section: currentQuestion.section,
      attemptNumber: pendingBlind.attemptNumber,
      locale,
      ...dev,
      eventType: 'graded',
      expectedPrimary: currentQuestion.expected,
      acceptedAnswers: currentQuestion.accept,
      topTranscript: pendingBlind.topTranscript,
      alternatives: pendingBlind.alternatives,
      normalizedTop: pendingBlind.match.normalizedTop,
      appGrade: pendingBlind.match.grade,
      feedbackCode: pendingBlind.match.feedbackCode,
      sttErrorCode: null,
      observerLabel,
      wrongReason: observerLabel === 'wrong' ? wrongReason : null,
      observerNote: observerNote.trim(),
      labeledAt,
      revealedAt,
    };

    await appendSpeechLog(row);
    await refreshLogs();

    const isGreen = pendingBlind.match.grade === 'green';
    const nextFirstAttemptCorrect =
      pendingBlind.attemptNumber === 1 ? isGreen : (firstAttemptCorrect ?? false);
    if (pendingBlind.attemptNumber === 1) {
      setFirstAttemptCorrect(isGreen);
    }

    const questionDoneNow = isGreen || pendingBlind.attemptNumber >= 2;
    if (questionDoneNow) {
      await recordQuestionResult(
        currentQuestion.id,
        nextFirstAttemptCorrect,
        pendingBlind.attemptNumber,
        false
      );
      if (isAnswerQuestion(currentQuestion) && currentQuestion.followUpEn) {
        speakText(currentQuestion.followUpEn, locale, false);
      }
    }

    setRevealed({
      attempt: pendingBlind,
      observerLabel,
      wrongReason: observerLabel === 'wrong' ? wrongReason : null,
      observerNote: observerNote.trim(),
    });
    setPendingBlind(null);
  };

  const handleRetrySameQuestion = () => {
    setRevealed(null);
    setPendingBlind(null);
    setObserverLabel(null);
    setWrongReason(null);
    setObserverNote('');
    setNonSpeechNotice('');
    setConsecutiveNonSpeech(0);
    setAttemptNumber(2);
  };

  const advanceToNextQuestion = () => {
    stopSpeaking();
    clearTimers();
    setRevealed(null);
    setPendingBlind(null);
    setObserverLabel(null);
    setWrongReason(null);
    setObserverNote('');
    setNonSpeechNotice('');
    setInterimText('');
    setConsecutiveNonSpeech(0);
    setAttemptNumber(1);
    setFirstAttemptCorrect(null);
    setShowHint(false);

    if (index + 1 >= queue.length) {
      setSessionDone(true);
    } else {
      setIndex((i) => i + 1);
    }
  };

  const handleSkipQuestion = async () => {
    if (!currentQuestion) return;
    await writeNonGradedEvent('skipped', 'stuck-after-2', 'Skipped after 2 silences/errors');
    await recordQuestionResult(currentQuestion.id, false, attemptNumber, true);
    advanceToNextQuestion();
  };

  const handleStartNewSession = () => {
    stopSpeaking();
    clearTimers();
    abortSpeechRecognition();
    setQueue(buildM1PromptQueue(DAY_01.sayIt, DAY_01.answer));
    setSessionId(makeId('sess'));
    setIndex(0);
    setAttemptNumber(1);
    setFirstAttemptCorrect(null);
    setConsecutiveNonSpeech(0);
    setShowHint(false);
    setSessionDone(false);
    setPendingBlind(null);
    setRevealed(null);
    setNonSpeechNotice('');
    setInterimText('');
  };

  const handleExportJsonl = async () => {
    const res = await exportSpeechLogsJsonl();
    setExportNotice(res.message);
  };

  const handleExportSummary = async () => {
    const res = await exportGoNoGoSummary();
    setExportNotice(res.message);
  };

  const handleClearLogs = () => {
    Alert.alert(
      'Clear all speech logs?',
      'This deletes all saved JSONL test records from this phone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              await clearSpeechLogs();
              await refreshLogs();
              setExportNotice('Logs cleared.');
            })();
          },
        },
      ]
    );
  };

  if (!hydrated) {
    return (
      <SafeAreaView style={{ flex: 1, padding: 16 }}>
        <Text>Loading Angrezzo M1…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 12, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View>
          <Text className="text-red-500">hello vijay</Text>
          <Text>Angrezzo M1 — Plain Mic Test Harness (Day 1: This is)</Text>
          <Text>Package: com.angrezzo.app · Raw audio saved: OFF (persist: false)</Text>
        </View>

        {/* 1. HINDI CONSENT NOTICE */}
        {!consentAccepted ? (
          <View style={{ borderWidth: 1, padding: 10, gap: 8 }}>
            <Text>आवाज़ परीक्षण की सहमति (Voice Test Consent)</Text>
            <Text>
              जब आप बोलते हैं, तो आपके फ़ोन की स्पीच सेवा (Google Speech Recognition) आपकी आवाज़ को
              प्रोसेस कर सकती है। Angrezzo ऐप आपकी कोई भी ऑडियो रिकॉर्डिंग सेव नहीं करता — केवल
              लिखा हुआ टेक्स्ट (transcript) और बेसिक डिवाइस जानकारी सेव होती है।
            </Text>
            <Text>यदि आपकी उम्र 18 वर्ष से कम है, तो माता-पिता की अनुमति आवश्यक है।</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Switch value={consentChecked} onValueChange={setConsentChecked} />
              <Text style={{ flex: 1 }}>
                मैं सहमत हूँ (मैं 18+ हूँ या मेरे पास माता-पिता की अनुमति है)
              </Text>
            </View>
            <Button
              title="Continue / जारी रखें"
              disabled={!consentChecked}
              onPress={() => void handleAcceptConsent()}
            />
          </View>
        ) : null}

        {/* 2. MIC & INTERNET CHECK + SESSION CONTROLS */}
        <View style={{ borderWidth: 1, padding: 10, gap: 8 }}>
          <Text>Mic & Setup</Text>
          <Text>Permission: {permissionStatus} · Recognizer available: {String(recognitionAvailable)}</Text>
          {deviceStatusMessage ? <Text>{deviceStatusMessage}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button title="Check Mic" onPress={() => void checkDeviceAndPermission(true)} />
            {permissionStatus === 'blocked' ? (
              <Button title="Open Settings" onPress={() => void Linking.openSettings()} />
            ) : null}
          </View>

          <Text>Participant ID (e.g. P01):</Text>
          <TextInput
            value={participantId}
            onChangeText={setParticipantId}
            placeholder="P01"
            style={{ borderWidth: 1, padding: 6 }}
          />

          <Text>Locale: {locale}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              title={locale === 'en-IN' ? '[en-IN]' : 'en-IN'}
              onPress={() => void handleLocaleChange('en-IN')}
            />
            <Button
              title={locale === 'en-US' ? '[en-US]' : 'en-US'}
              onPress={() => void handleLocaleChange('en-US')}
            />
            <Button title="New 20-Prompt Session" onPress={handleStartNewSession} />
          </View>
        </View>

        {/* 3. ACTIVE PROMPT (only when consent accepted) */}
        {consentAccepted && !sessionDone && currentQuestion ? (
          <View style={{ borderWidth: 1, padding: 10, gap: 8 }}>
            <Text>
              Prompt {index + 1} / {queue.length} · Section: {currentQuestion.section} · Type:{' '}
              {isAnswerQuestion(currentQuestion)
                ? currentQuestion.polarity
                : (currentQuestion as SayItQuestion).sentenceType}{' '}
              · Attempt: {attemptNumber}/2
            </Text>

            <Text style={{ fontSize: 40 }}>{currentQuestion.emoji}</Text>

            {isAnswerQuestion(currentQuestion) ? (
              <>
                <Text>Question: {currentQuestion.questionText}</Text>
                <Text>{currentQuestion.questionHi}</Text>
                <Text>Target (for observer): {currentQuestion.expected}</Text>
              </>
            ) : (
              <>
                <Text>{currentQuestion.promptEn}</Text>
                <Text>{currentQuestion.promptHi}</Text>
                <Text>Target (for observer): {currentQuestion.expected}</Text>
              </>
            )}

            {currentQuestion.m1DroppedAExample ? (
              <Text>Dropped-&quot;a&quot; test example: &quot;{currentQuestion.m1DroppedAExample}&quot;</Text>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Button
                title="Play TTS (1.0x)"
                onPress={() =>
                  speakText(
                    isAnswerQuestion(currentQuestion)
                      ? currentQuestion.questionText
                      : currentQuestion.expected,
                    locale,
                    false
                  )
                }
              />
              <Button
                title="Play Slow (0.75x)"
                onPress={() =>
                  speakText(
                    isAnswerQuestion(currentQuestion)
                      ? currentQuestion.questionText
                      : currentQuestion.expected,
                    locale,
                    true
                  )
                }
              />
              <Button
                title={showHint ? 'Hide Hint' : 'Show Hint'}
                onPress={() => setShowHint((v) => !v)}
              />
            </View>

            {showHint ? (
              <View style={{ borderWidth: 1, padding: 6 }}>
                <Text>Hint (Hindi): {currentQuestion.hintHi}</Text>
                <Text>Hint (Template): {currentQuestion.hintEnTemplate}</Text>
              </View>
            ) : null}

            {/* Mic buttons (disabled while observer must label or after reveal) */}
            {!pendingBlind && !revealed ? (
              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {!listening ? (
                    <Button title="Start Mic" onPress={() => void handleStartMic()} />
                  ) : (
                    <Button title="Stop Mic" onPress={handleStopMic} />
                  )}
                </View>
                {listening ? <Text>Listening… (tap Stop when finished)</Text> : null}
                {interimText ? <Text>Hearing (interim): {interimText}</Text> : null}
                {nonSpeechNotice ? <Text>{nonSpeechNotice}</Text> : null}
                <Text>Consecutive silences/errors on this prompt: {consecutiveNonSpeech}</Text>
                {consecutiveNonSpeech >= 2 ? (
                  <Button title="Skip (logged, not marked red)" onPress={() => void handleSkipQuestion()} />
                ) : null}
              </View>
            ) : null}

            {/* 4. BLIND OBSERVER LABELING (grade is hidden!) */}
            {pendingBlind ? (
              <View style={{ borderWidth: 1, padding: 8, gap: 8 }}>
                <Text>BLIND OBSERVER LABEL (Grade &amp; transcript hidden until submitted)</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    title={observerLabel === 'correct' ? '[Said correctly]' : 'Said correctly'}
                    onPress={() => {
                      setObserverLabel('correct');
                      setWrongReason(null);
                    }}
                  />
                  <Button
                    title={observerLabel === 'wrong' ? '[Said wrong]' : 'Said wrong'}
                    onPress={() => setObserverLabel('wrong')}
                  />
                </View>

                {observerLabel === 'wrong' ? (
                  <View style={{ gap: 6 }}>
                    <Text>Why was it wrong? (required)</Text>
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      <Button
                        title={wrongReason === 'dropped_a' ? '[Dropped "a"]' : 'Dropped "a"'}
                        onPress={() => setWrongReason('dropped_a')}
                      />
                      <Button
                        title={wrongReason === 'missing_not' ? '[Missing "not"]' : 'Missing "not"'}
                        onPress={() => setWrongReason('missing_not')}
                      />
                      <Button
                        title={wrongReason === 'other_wrong' ? '[Other wrong]' : 'Other wrong'}
                        onPress={() => setWrongReason('other_wrong')}
                      />
                    </View>
                  </View>
                ) : null}

                <Text>Optional observer note:</Text>
                <TextInput
                  value={observerNote}
                  onChangeText={setObserverNote}
                  placeholder="What did the learner actually say?"
                  style={{ borderWidth: 1, padding: 6 }}
                />

                <Button
                  title="Submit Label & Reveal Grade"
                  disabled={!observerLabel || (observerLabel === 'wrong' && !wrongReason)}
                  onPress={() => void handleSubmitObserverLabel()}
                />
              </View>
            ) : null}

            {/* 5. REVEAL BLOCK (only after observer submitted label) */}
            {revealed ? (
              <View style={{ borderWidth: 1, padding: 8, gap: 6 }}>
                <Text>
                  App Grade:{' '}
                  {revealed.attempt.match.grade === 'green'
                    ? 'GREEN (Correct)'
                    : revealed.attempt.match.grade === 'special_missing_not'
                      ? 'RED — Your meaning is right. Now use not.'
                      : 'RED (Wrong)'}
                </Text>
                <Text>{revealed.attempt.match.messageHi}</Text>
                <Text>
                  Observer Label: {revealed.observerLabel}
                  {revealed.wrongReason ? ` (${revealed.wrongReason})` : ''}
                </Text>
                <Text>Top transcript: &quot;{revealed.attempt.topTranscript}&quot;</Text>
                <Text>Normalized top: &quot;{revealed.attempt.match.normalizedTop}&quot;</Text>
                <Text>All 5 alternatives logged:</Text>
                {revealed.attempt.alternatives.map((alt, i) => (
                  <Text key={`${i}-${alt}`}>
                    {i + 1}. {alt}
                  </Text>
                ))}
                {isAnswerQuestion(currentQuestion) &&
                (revealed.attempt.match.grade === 'green' || revealed.attempt.attemptNumber >= 2) ? (
                  <Text>Follow-up played: &quot;{currentQuestion.followUpEn}&quot;</Text>
                ) : null}

                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  {revealed.attempt.match.grade !== 'green' &&
                  revealed.attempt.attemptNumber === 1 ? (
                    <Button title="Retry Once (Attempt 2)" onPress={handleRetrySameQuestion} />
                  ) : null}
                  <Button
                    title={index + 1 >= queue.length ? 'Finish Session' : 'Next Prompt'}
                    onPress={advanceToNextQuestion}
                  />
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {consentAccepted && sessionDone ? (
          <View style={{ borderWidth: 1, padding: 10, gap: 8 }}>
            <Text>Session complete ({queue.length} prompts finished).</Text>
            <Button title="Start New 20-Prompt Session" onPress={handleStartNewSession} />
          </View>
        ) : null}

        {/* 6. LIVE GO / NO-GO REPORT & LOG CONTROLS */}
        <View style={{ borderWidth: 1, padding: 10, gap: 6 }}>
          <Text>Go / No-Go Report · Verdict: {report.verdict}</Text>
          {report.reasons.map((r) => (
            <Text key={r}>- {r}</Text>
          ))}
          <Text>
            Total events: {report.totalEvents} · Graded: {report.overall.gradedCount} · Silences:{' '}
            {report.silenceCount} · Errors: {report.errorCount} · Skips: {report.skippedCount}
          </Text>
          <Text>
            Overall False Greens: {report.overall.falseGreenCount}/{report.overall.observerWrongCount}{' '}
            ({report.overall.falseGreenPct ?? 'n/a'}%, limit ≤ 10%)
          </Text>
          <Text>
            Overall False Reds: {report.overall.falseRedCount}/{report.overall.observerCorrectCount}{' '}
            ({report.overall.falseRedPct ?? 'n/a'}%, limit ≤ 15%)
          </Text>
          <Text>
            Dropped-&quot;a&quot; False Greens: {report.overall.droppedAFalseGreenCount}/
            {report.overall.droppedAWrongCount} ({report.overall.droppedAFalseGreenPct ?? 'n/a'}%,
            hard blocker ≤ 10%)
          </Text>
          <Text>
            Participants w/ ≥4 dropped-&quot;a&quot;: {report.participantsMeetingMinDroppedA}/
            {report.participantsTotal}
          </Text>
          <Text>
            en-IN: {report.byLocale['en-IN'].gradedCount} graded · FG{' '}
            {report.byLocale['en-IN'].falseGreenPct ?? 'n/a'}% · FR{' '}
            {report.byLocale['en-IN'].falseRedPct ?? 'n/a'}% · Drop-a FG{' '}
            {report.byLocale['en-IN'].droppedAFalseGreenPct ?? 'n/a'}%
          </Text>
          <Text>
            en-US: {report.byLocale['en-US'].gradedCount} graded · FG{' '}
            {report.byLocale['en-US'].falseGreenPct ?? 'n/a'}% · FR{' '}
            {report.byLocale['en-US'].falseRedPct ?? 'n/a'}% · Drop-a FG{' '}
            {report.byLocale['en-US'].droppedAFalseGreenPct ?? 'n/a'}%
          </Text>

          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
            <Button title="Refresh Stats" onPress={() => void refreshLogs()} />
            <Button title="Export JSONL" onPress={() => void handleExportJsonl()} />
            <Button title="Export Summary JSON" onPress={() => void handleExportSummary()} />
            <Button title="Clear Logs" onPress={handleClearLogs} />
          </View>
          {exportNotice ? <Text>{exportNotice}</Text> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
