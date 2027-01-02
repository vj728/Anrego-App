import { Text, TouchableOpacity, View } from 'react-native';

import { SoundBars, SpeakerIcon } from './audio-controls';
import type { DiffToken } from '../speech/match';

interface WordDiffTextProps {
  tokens: DiffToken[];
  variant: 'heard' | 'expected';
  fontSize?: number;
  lineHeight?: number;
}

/**
 * Renders a sentence while highlighting ONLY the mismatched/missing words.
 */
export function WordDiffText({
  tokens,
  variant,
  fontSize = 15,
  lineHeight = 22,
}: WordDiffTextProps) {
  return (
    <Text style={{ fontSize, lineHeight, color: '#181A1F' }}>
      {tokens.map((token, idx) => {
        const isWrong = token.status === 'wrong';
        const suffix = idx < tokens.length - 1 ? ' ' : '';
        if (isWrong) {
          return (
            <Text key={idx}>
              <Text
                style={{
                  fontFamily: 'Outfit_700Bold',
                  color: variant === 'heard' ? '#B91C1C' : '#047857',
                  backgroundColor: variant === 'heard' ? '#FEE2E2' : '#D1FAE5',
                  textDecorationLine: 'underline',
                }}
              >
                {token.text}
              </Text>
              {suffix}
            </Text>
          );
        }
        return (
          <Text
            key={idx}
            style={{
              fontFamily: variant === 'heard' ? 'Inter_500Medium' : 'Outfit_700Bold',
              color: variant === 'heard' ? '#374151' : '#181A1F',
            }}
          >
            {token.text}
            {suffix}
          </Text>
        );
      })}
    </Text>
  );
}

interface SoundAlikeTipProps {
  word: string;
  playing: boolean;
  onPlay: () => void;
}

/**
 * Compact amber pronunciation tip shown inside the green Correct card
 * when a single object word matched via the verified sound-alike list.
 */
export function SoundAlikeTip({ word, playing, onPlay }: SoundAlikeTipProps) {
  return (
    <View
      style={{
        marginTop: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        borderRadius: 12,
        backgroundColor: '#FFFBEB',
        borderWidth: 1,
        borderColor: '#FCD34D',
        paddingHorizontal: 12,
        paddingVertical: 8,
      }}
    >
      <Text
        style={{
          flex: 1,
          fontFamily: 'Inter_500Medium',
          fontSize: 13.5,
          lineHeight: 19,
          color: '#92400E',
        }}
      >
        Practise this word:{' '}
        <Text style={{ fontFamily: 'Outfit_700Bold', color: '#78350F' }}>{word}</Text>
      </Text>

      <TouchableOpacity
        onPress={onPlay}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={`Play word: ${word}`}
        style={{
          width: 32,
          height: 32,
          borderRadius: 16,
          backgroundColor: playing ? '#FDE68A' : '#FEF3C7',
          borderWidth: 1,
          borderColor: '#F59E0B',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {playing ? (
          <SoundBars color="#92400E" height={12} barWidth={2} gap={2} />
        ) : (
          <SpeakerIcon color="#92400E" size={16} />
        )}
      </TouchableOpacity>
    </View>
  );
}
