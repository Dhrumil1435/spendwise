import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

interface BrandLogoProps {
  variant?: 'full' | 'icon';
  size?: number;
  showTagline?: boolean;
}

export function BrandLogo({ variant = 'full', size = 40, showTagline = true }: BrandLogoProps) {
  const { palette } = useTheme();

  return (
    <View style={styles.row}>
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Defs>
          <LinearGradient id="swMobileGrad" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <Stop offset="0%" stopColor="#059669" />
            <Stop offset="55%" stopColor="#0D9488" />
            <Stop offset="100%" stopColor="#4F46E5" />
          </LinearGradient>
        </Defs>
        <Rect x="4" y="4" width="56" height="56" rx="16" fill="url(#swMobileGrad)" />
        <Rect
          x="4.75"
          y="4.75"
          width="54.5"
          height="54.5"
          rx="15.25"
          stroke="#FFFFFF"
          strokeOpacity="0.18"
          strokeWidth="1.5"
        />
        <Path
          d="M18 27.5C18 21.701 22.701 17 28.5 17H43.5L37.2 23.3H28.5C26.18 23.3 24.3 25.18 24.3 27.5C24.3 29.82 26.18 31.7 28.5 31.7H35.5C41.299 31.7 46 36.401 46 42.2C46 47.999 41.299 52.7 35.5 52.7H20.5L26.8 46.4H35.5C37.82 46.4 39.7 44.52 39.7 42.2C39.7 39.88 37.82 38 35.5 38H28.5C22.701 38 18 33.299 18 27.5Z"
          fill="#FFFFFF"
        />
        <Circle cx="44" cy="19" r="3" fill="#34D399" stroke="#064E3B" strokeWidth="1.2" />
      </Svg>

      {variant === 'full' && (
        <View style={styles.textWrap}>
          <Text style={[styles.wordmark, { color: palette.text }]}>
            Spend<Text style={{ color: palette.primary }}>Wise</Text>
          </Text>
          {showTagline && (
            <Text style={[styles.tagline, { color: palette.textMuted }]}>TRACK SMART. SPEND WISE.</Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textWrap: {
    justifyContent: 'center',
  },
  wordmark: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  tagline: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginTop: 1,
  },
});
