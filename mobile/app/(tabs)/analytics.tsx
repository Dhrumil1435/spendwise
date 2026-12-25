import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { formatCurrency } from '@spendwise/finance-core';
import { useAuth } from '../../src/context/AuthContext';
import { useMonthlyReportQuery, useYearlyReportQuery } from '../../src/hooks/useFinanceData';
import { useTheme } from '../../src/theme/ThemeContext';
import { CategoryDonutChart, IncomeExpenseBarChart } from '../../src/components/Charts';

export default function AnalyticsScreen() {
  const { user } = useAuth();
  const { palette } = useTheme();
  const currency = user?.currency || 'INR';

  const [tab, setTab] = useState<'monthly' | 'yearly'>('monthly');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [yearText, setYearText] = useState(() => String(new Date().getUTCFullYear()));
  const year = Number(yearText) || new Date().getUTCFullYear();

  const { data: monthly } = useMonthlyReportQuery(month);
  const { data: yearly } = useYearlyReportQuery(year);

  return (
    <ScrollView style={[styles.screen, { backgroundColor: palette.bg }]} contentContainerStyle={styles.content}>
      <View style={[styles.tabBar, { backgroundColor: palette.elevated }]}>
        {(['monthly', 'yearly'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={[
              styles.tabBtn,
              { backgroundColor: tab === t ? palette.surface : 'transparent' },
            ]}
          >
            <Text style={{ color: tab === t ? palette.text : palette.textMuted, fontWeight: '700', fontSize: 13 }}>
              {t === 'monthly' ? 'Monthly Report' : 'Yearly Report'}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.periodRow, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700' }}>
          {tab === 'monthly' ? 'SELECT MONTH (YYYY-MM)' : 'SELECT YEAR'}
        </Text>
        <TextInput
          value={tab === 'monthly' ? month : yearText}
          onChangeText={tab === 'monthly' ? setMonth : setYearText}
          keyboardType={tab === 'yearly' ? 'numeric' : 'default'}
          style={[styles.periodInput, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
        />
      </View>

      {tab === 'monthly' && monthly ? (
        <>
          <View style={styles.summaryRow}>
            <View style={[styles.miniCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[styles.kicker, { color: palette.textMuted }]}>INCOME</Text>
              <Text style={[styles.miniAmt, { color: palette.income }]}>
                {formatCurrency(monthly.totalIncomePaise || 0, { currency })}
              </Text>
            </View>
            <View style={[styles.miniCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[styles.kicker, { color: palette.textMuted }]}>EXPENSES</Text>
              <Text style={[styles.miniAmt, { color: palette.expense }]}>
                {formatCurrency(monthly.totalExpensesPaise || 0, { currency })}
              </Text>
            </View>
            <View style={[styles.miniCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[styles.kicker, { color: palette.textMuted }]}>SAVINGS</Text>
              <Text style={[styles.miniAmt, { color: palette.text }]}>
                {formatCurrency(monthly.savingsPaise || 0, { currency })}
              </Text>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Category Spending</Text>
            <CategoryDonutChart data={monthly.categorySpending || []} currency={currency} />
          </View>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Account-Wise Expenses</Text>
            {(monthly.accountExpenses || []).length === 0 ? (
              <Text style={{ color: palette.textMuted, fontSize: 13 }}>No expenses recorded.</Text>
            ) : (
              monthly.accountExpenses.map((a: { accountId: string; accountName: string; totalPaise: number }) => (
                <View key={String(a.accountId)} style={styles.listLine}>
                  <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13 }}>{a.accountName}</Text>
                  <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                    {formatCurrency(a.totalPaise, { currency })}
                  </Text>
                </View>
              ))
            )}
          </View>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Payment Methods</Text>
            {(monthly.paymentMethodBreakdown || []).length === 0 ? (
              <Text style={{ color: palette.textMuted, fontSize: 13 }}>No expenses recorded.</Text>
            ) : (
              monthly.paymentMethodBreakdown.map((p: { method: string; totalPaise: number }) => (
                <View key={p.method} style={styles.listLine}>
                  <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13, textTransform: 'capitalize' }}>
                    {p.method.replace('_', ' ')}
                  </Text>
                  <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                    {formatCurrency(p.totalPaise, { currency })}
                  </Text>
                </View>
              ))
            )}
          </View>
        </>
      ) : null}

      {tab === 'yearly' && yearly ? (
        <>
          <View style={styles.summaryRow}>
            <View style={[styles.miniCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[styles.kicker, { color: palette.textMuted }]}>ANNUAL IN</Text>
              <Text style={[styles.miniAmt, { color: palette.income }]}>
                {formatCurrency(yearly.annualIncomePaise || 0, { currency })}
              </Text>
            </View>
            <View style={[styles.miniCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[styles.kicker, { color: palette.textMuted }]}>ANNUAL OUT</Text>
              <Text style={[styles.miniAmt, { color: palette.expense }]}>
                {formatCurrency(yearly.annualExpensesPaise || 0, { currency })}
              </Text>
            </View>
            <View style={[styles.miniCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <Text style={[styles.kicker, { color: palette.textMuted }]}>SAVINGS</Text>
              <Text style={[styles.miniAmt, { color: palette.text }]}>
                {formatCurrency(yearly.annualSavingsPaise || 0, { currency })}
              </Text>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Month-by-Month ({yearly.year})</Text>
            <IncomeExpenseBarChart data={yearly.monthlyComparison || []} />
            {yearly.highestSpendingMonth && (
              <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                Highest Spend: {yearly.highestSpendingMonth.label} (
                {formatCurrency(yearly.highestSpendingMonth.expensePaise, { currency })})
              </Text>
            )}
            {yearly.lowestSpendingMonth && (
              <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                Lowest Spend: {yearly.lowestSpendingMonth.label} (
                {formatCurrency(yearly.lowestSpendingMonth.expensePaise, { currency })})
              </Text>
            )}
          </View>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Annual Categories</Text>
            {(yearly.categoryAnnualSpending || []).map((c: { category: string; totalPaise: number }) => (
              <View key={c.category} style={styles.listLine}>
                <Text style={{ color: palette.text, fontWeight: '600', fontSize: 13 }}>{c.category}</Text>
                <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                  {formatCurrency(c.totalPaise, { currency })}
                </Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  tabBar: { flexDirection: 'row', borderRadius: 14, padding: 4 },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  periodRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  periodInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, width: 100, textAlign: 'center', fontSize: 13 },
  summaryRow: { flexDirection: 'row', gap: 10 },
  miniCard: { flex: 1, borderRadius: 14, borderWidth: 1, padding: 12, gap: 4 },
  kicker: { fontSize: 10, fontWeight: '700' },
  miniAmt: { fontSize: 14, fontWeight: '800' },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  listLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
});
