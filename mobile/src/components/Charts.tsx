import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { formatCurrency } from '@spendwise/finance-core';
import { useTheme } from '../theme/ThemeContext';

const CHART_PALETTE = ['#059669', '#4F46E5', '#F97316', '#0EA5E9', '#EC4899', '#8B5CF6', '#EAB308', '#14B8A6'];

export function IncomeExpenseBarChart({
  data,
}: {
  data: Array<{ label: string; incomePaise: number; expensePaise: number }>;
}) {
  const { palette } = useTheme();
  if (!data.length) {
    return <Text style={{ color: palette.textMuted, fontSize: 13 }}>No monthly data yet.</Text>;
  }

  const maxVal = Math.max(100, ...data.flatMap((d) => [d.incomePaise, d.expensePaise]));
  const width = 320;
  const height = 150;
  const barGroupWidth = width / data.length;

  return (
    <View>
      <Svg width="100%" height={height + 24} viewBox={`0 0 ${width} ${height + 24}`}>
        <Line x1="0" y1={height} x2={width} y2={height} stroke={palette.border} strokeWidth="1" />
        {data.map((item, idx) => {
          const xBase = idx * barGroupWidth + barGroupWidth * 0.2;
          const barW = Math.max(8, barGroupWidth * 0.25);
          const incH = Math.max(2, (item.incomePaise / maxVal) * (height - 16));
          const expH = Math.max(2, (item.expensePaise / maxVal) * (height - 16));
          return (
            <G key={item.label}>
              <Rect
                x={xBase}
                y={height - incH}
                width={barW}
                height={incH}
                rx={3}
                fill={palette.income}
              />
              <Rect
                x={xBase + barW + 4}
                y={height - expH}
                width={barW}
                height={expH}
                rx={3}
                fill={palette.expense}
              />
              <SvgText
                x={xBase + barW}
                y={height + 16}
                fontSize="10"
                fill={palette.textMuted}
                textAnchor="middle"
              >
                {item.label}
              </SvgText>
            </G>
          );
        })}
      </Svg>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: palette.income }]} />
          <Text style={[styles.legendLabel, { color: palette.textMuted }]}>Income</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: palette.expense }]} />
          <Text style={[styles.legendLabel, { color: palette.textMuted }]}>Expenses</Text>
        </View>
      </View>
    </View>
  );
}

export function CategoryDonutChart({
  data,
  currency = 'INR',
}: {
  data: Array<{ category: string; totalPaise: number }>;
  currency?: string;
}) {
  const { palette } = useTheme();
  const total = data.reduce((s, d) => s + d.totalPaise, 0);

  if (total <= 0) {
    return <Text style={{ color: palette.textMuted, fontSize: 13 }}>No expense records for this period.</Text>;
  }

  const size = 136;
  const radius = 48;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <View style={styles.donutWrap}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
          {data.slice(0, 6).map((slice, idx) => {
            const pct = slice.totalPaise / total;
            const dash = pct * circumference;
            const el = (
              <Circle
                key={slice.category}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke={CHART_PALETTE[idx % CHART_PALETTE.length]}
                strokeWidth={strokeWidth}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={-offset}
                fill="transparent"
              />
            );
            offset += dash;
            return el;
          })}
        </G>
      </Svg>
      <View style={styles.donutLegend}>
        {data.slice(0, 6).map((slice, idx) => (
          <View key={slice.category} style={styles.donutItem}>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length] }]} />
              <Text numberOfLines={1} style={[styles.catName, { color: palette.text }]}>
                {slice.category}
              </Text>
            </View>
            <Text style={[styles.catAmt, { color: palette.textMuted }]}>
              {formatCurrency(slice.totalPaise, { currency })}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legendRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 6,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  donutWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  donutLegend: {
    flex: 1,
    gap: 6,
  },
  donutItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  catName: {
    fontSize: 12,
    fontWeight: '600',
    maxWidth: 95,
  },
  catAmt: {
    fontSize: 12,
    fontWeight: '700',
  },
});
