import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { loadProgress } from '../../storage/progress';

const LESSON_SECTIONS = ['understand', 'arrange', 'say', 'answer'] as const;

interface TopicItem {
  day: number;
  title: string;
  lessonId?: string;
  status: 'active' | 'locked';
}

const TOPICS: TopicItem[] = [
  { day: 1, title: 'This is', lessonId: 'day-01-this-is', status: 'active' },
  { day: 2, title: 'These are', lessonId: 'day-02-these-are', status: 'active' },
  { day: 3, title: 'That is', status: 'locked' },
  { day: 4, title: 'Those are', status: 'locked' },
  { day: 5, title: 'I am / He is / She is', status: 'locked' },
  { day: 6, title: 'I go / He goes', status: 'locked' },
];

function SearchIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx={11} cy={11} r={7} stroke="#6B7280" strokeWidth={2} />
      <Line
        x1={16.5}
        y1={16.5}
        x2={21}
        y2={21}
        stroke="#6B7280"
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function RocketNodeIcon() {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
      <G transform="rotate(45 12 12)">
        <Path
          d="M12 3 C15 6 16 10.5 15.5 16 H8.5 C8 10.5 9 6 12 3 Z"
          fill="#FFFFFF"
        />
        <Path d="M8.5 12.5 L6 16 L8.8 15.2 Z" fill="#FFFFFF" />
        <Path d="M15.5 12.5 L18 16 L15.2 15.2 Z" fill="#FFFFFF" />
        <Path d="M10.4 17.5 L12 21 L13.6 17.5 Z" fill="#C7D2FE" />
        <Circle cx={12} cy={10.5} r={1.8} fill="#4F46E5" />
      </G>
    </Svg>
  );
}

function ActiveCheckCircle() {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28" fill="none">
      <Circle cx={14} cy={14} r={14} fill="#10B981" />
      <Path
        d="M8.5 14.5L12.2 18.2L19.5 10.5"
        stroke="#FFFFFF"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function UncheckedCircle({ inProgress }: { inProgress: boolean }) {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28" fill="none">
      <Circle
        cx={14}
        cy={14}
        r={12.5}
        fill="#FFFFFF"
        stroke={inProgress ? '#6366F1' : '#C7D2FE'}
        strokeWidth={2.2}
      />
    </Svg>
  );
}

function LockIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7.5 10.5 V7.5 C7.5 5 9.5 3 12 3 C14.5 3 16.5 5 16.5 7.5 V10.5"
        stroke="#949BA8"
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <Rect x={5} y={10.2} width={14} height={11} rx={3} fill="#949BA8" />
    </Svg>
  );
}

export default function TopicsScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [lessonProgress, setLessonProgress] = useState<
    Record<string, { stepsDone: number; completed: boolean }>
  >({});

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      void loadProgress().then((progress) => {
        if (!mounted) return;
        const completedSet = new Set(progress.completedSections);
        const map: Record<string, { stepsDone: number; completed: boolean }> = {};
        for (const topic of TOPICS) {
          if (!topic.lessonId) continue;
          const count = LESSON_SECTIONS.filter((step) =>
            completedSet.has(`${topic.lessonId}:${step}`)
          ).length;
          const isDone =
            count === LESSON_SECTIONS.length ||
            Boolean(progress.lessonScores?.[topic.lessonId]);
          map[topic.lessonId] = { stepsDone: count, completed: isDone };
        }
        setLessonProgress(map);
      });
      return () => {
        mounted = false;
      };
    }, [])
  );

  const filteredTopics = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return TOPICS;
    return TOPICS.filter(
      (item) =>
        item.title.toLowerCase().includes(trimmed) ||
        `day ${item.day}`.includes(trimmed)
    );
  }, [query]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#FAF9F6' }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 14,
          paddingBottom: 24,
        }}
      >
        {/* Screen Title */}
        <Text
          style={{
            fontFamily: 'Outfit_700Bold',
            fontSize: 30,
            lineHeight: 36,
            letterSpacing: -0.4,
            color: '#181A1F',
          }}
        >
          Topics
        </Text>

        {/* Search Input */}
        <View
          style={{
            marginTop: 14,
            marginBottom: 20,
            height: 44,
            borderRadius: 12,
            backgroundColor: '#ECEEF2',
            paddingHorizontal: 14,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <SearchIcon />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search topics..."
            placeholderTextColor="#6B7280"
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={{
              flex: 1,
              fontFamily: 'Inter_500Medium',
              fontSize: 15.5,
              color: '#181A1F',
              paddingVertical: 0,
            }}
          />
          {query.length > 0 ? (
            <TouchableOpacity
              onPress={() => setQuery('')}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              style={{
                paddingHorizontal: 4,
                paddingVertical: 4,
              }}
            >
              <Text
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 15,
                  color: '#6B7280',
                }}
              >
                ×
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Vertical Timeline + Cards */}
        {filteredTopics.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 40 }}>
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 15,
                color: '#5C626E',
              }}
            >
              No topics match &ldquo;{query.trim()}&rdquo;
            </Text>
          </View>
        ) : (
          <View>
            {filteredTopics.map((topic, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === filteredTopics.length - 1;
              const isActive = topic.status === 'active';
              const showLineAbove = !isFirst;
              const showLineBelow = !isLast;

              return (
                <View
                  key={topic.day}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'stretch',
                  }}
                >
                  {/* Left Timeline Rail */}
                  <View
                    style={{
                      width: 38,
                      alignItems: 'center',
                      justifyContent: 'center',
                      paddingBottom: isLast ? 0 : 14,
                    }}
                  >
                    {/* Upper dashed segment */}
                    {showLineAbove ? (
                      <View
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          top: 0,
                          bottom: '50%',
                          left: 18,
                          width: 2,
                          overflow: 'hidden',
                        }}
                      >
                        <Svg width={2} height={120}>
                          <Line
                            x1={1}
                            y1={0}
                            x2={1}
                            y2={120}
                            stroke="#D1D5DB"
                            strokeWidth={2}
                            strokeDasharray="5 5"
                          />
                        </Svg>
                      </View>
                    ) : null}

                    {/* Lower dashed segment */}
                    {showLineBelow ? (
                      <View
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          top: '44%',
                          bottom: 0,
                          left: 18,
                          width: 2,
                          overflow: 'hidden',
                        }}
                      >
                        <Svg width={2} height={140}>
                          <Line
                            x1={1}
                            y1={0}
                            x2={1}
                            y2={140}
                            stroke="#D1D5DB"
                            strokeWidth={2}
                            strokeDasharray="5 5"
                          />
                        </Svg>
                      </View>
                    ) : null}

                    {/* Timeline Node */}
                    {isActive ? (
                      <View
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 19,
                          backgroundColor: '#E8E6FD',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <View
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 13,
                            backgroundColor: '#4F46E5',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <RocketNodeIcon />
                        </View>
                      </View>
                    ) : (
                      <View
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 13,
                          backgroundColor: '#FFFFFF',
                          borderWidth: 1.5,
                          borderColor: '#C9CFD9',
                        }}
                      />
                    )}
                  </View>

                  {/* Right Topic Card */}
                  <View style={{ flex: 1, marginLeft: 12, marginBottom: isLast ? 0 : 14 }}>
                    {isActive && topic.lessonId ? (
                      (() => {
                        const targetLessonId = topic.lessonId;
                        const stats = lessonProgress[targetLessonId] ?? {
                          stepsDone: 0,
                          completed: false,
                        };
                        const isCompleted = stats.completed;
                        const isInProgress = !isCompleted && stats.stepsDone > 0;
                        const isDay2AllBuiltDone =
                          targetLessonId === 'day-02-these-are' &&
                          !isCompleted &&
                          stats.stepsDone >= 2;
                        const statusLine = isCompleted
                          ? 'Completed'
                          : isDay2AllBuiltDone
                            ? 'Steps 1–2 done • More steps soon'
                            : isInProgress
                              ? `In Progress • ${stats.stepsDone}/4 steps`
                              : 'Not started';
                        const actionLabel = isCompleted
                          ? 'Done • Review'
                          : isDay2AllBuiltDone
                            ? 'Review'
                            : isInProgress
                              ? 'Continue'
                              : 'Active • Start';
                        return (
                          <TouchableOpacity
                            onPress={() => router.push(`/lesson/${targetLessonId}/understand` as never)}
                            activeOpacity={0.9}
                            accessibilityRole="button"
                            accessibilityLabel={`Day ${topic.day}: ${topic.title}. ${statusLine}. ${actionLabel}`}
                            style={{
                              borderRadius: 16,
                              backgroundColor: '#F4F3FE',
                              borderWidth: 2,
                              borderColor: '#4F46E5',
                              paddingHorizontal: 16,
                              paddingVertical: 14,
                              flexDirection: 'row',
                              alignItems: 'stretch',
                              justifyContent: 'space-between',
                            }}
                          >
                            <View style={{ flex: 1, paddingRight: 10 }}>
                              <Text
                                style={{
                                  fontFamily: 'Inter_500Medium',
                                  fontSize: 13.5,
                                  lineHeight: 18,
                                  color: '#5C626E',
                                }}
                              >
                                Day {topic.day}
                              </Text>
                              <Text
                                style={{
                                  marginTop: 2,
                                  fontFamily: 'Outfit_700Bold',
                                  fontSize: 20,
                                  lineHeight: 26,
                                  color: '#181A1F',
                                }}
                              >
                                {topic.title}
                              </Text>
                              <Text
                                style={{
                                  marginTop: 10,
                                  fontFamily: 'Inter_500Medium',
                                  fontSize: 13,
                                  lineHeight: 18,
                                  color: isCompleted ? '#047857' : '#5C626E',
                                }}
                              >
                                {statusLine}
                              </Text>
                            </View>

                            <View
                              style={{
                                alignItems: 'center',
                                justifyContent: 'flex-end',
                                gap: 6,
                                paddingBottom: 10,
                              }}
                            >
                              {isCompleted ? (
                                <ActiveCheckCircle />
                              ) : (
                                <UncheckedCircle inProgress={isInProgress} />
                              )}
                              <Text
                                style={{
                                  fontFamily: 'Inter_600SemiBold',
                                  fontSize: 13.5,
                                  lineHeight: 18,
                                  color: isCompleted ? '#10B981' : '#4F46E5',
                                }}
                              >
                                {actionLabel}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })()
                    ) : (
                      <View
                        accessibilityState={{ disabled: true }}
                        accessibilityLabel={`Day ${topic.day}: ${topic.title}. Locked`}
                        style={{
                          borderRadius: 16,
                          backgroundColor: '#FFFFFF',
                          borderWidth: 1.2,
                          borderColor: '#E5E7EB',
                          paddingHorizontal: 16,
                          paddingVertical: 16,
                          minHeight: 82,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <View style={{ flex: 1, paddingRight: 12 }}>
                          <Text
                            style={{
                              fontFamily: 'Inter_500Medium',
                              fontSize: 13.5,
                              lineHeight: 18,
                              color: '#5C626E',
                            }}
                          >
                            Day {topic.day}
                          </Text>
                          <Text
                            style={{
                              marginTop: 2,
                              fontFamily: 'Outfit_700Bold',
                              fontSize: 19,
                              lineHeight: 25,
                              color: '#181A1F',
                            }}
                          >
                            {topic.title}
                          </Text>
                        </View>
                        <LockIcon />
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
