import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatCurrency } from '@spendwise/finance-core';
import { useAuth } from '../../src/context/AuthContext';
import { useSync } from '../../src/context/SyncContext';
import { useDashboardQuery } from '../../src/hooks/useFinanceData';
import { useTheme } from '../../src/theme/ThemeContext';
import { CategoryDonutChart, IncomeExpenseBarChart } from '../../src/components/Charts';
import type { Account, Transaction } from '../../src/types/finance';

export default function HomeDashboardScreen() {
  const { user } = useAuth();
  const { syncNow } = useSync();
  const { palette } = useTheme();
  const router = useRouter();
  const [month] = useState(() => new Date().toISOString().slice(0, 7));

  const { data, isLoading, refetch } = useDashboardQuery(month);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await syncNow();
    await refetch();
    setRefreshing(false);
  };

  const currency = user?.currency || 'INR';
  const summary = data?.summary || {};
  const accounts = (data?.accounts || []) as Account[];
  const recent = (data?.recentTransactions || []) as Transaction[];
  const util = Number(summary.budgetUtilizationPercent || 0);
  const barColor =
    util >= 100 ? palette.expense : util >= 90 ? palette.expense : util >= 75 ? palette.warning : palette.primary;

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: palette.bg }]}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.primary} />}
    >
      {/* Hero Net Balance Card */}
      <View style={[styles.heroCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.kicker, { color: palette.textMuted }]}>TOTAL SPENDING BALANCE</Text>
        <Text style={[styles.heroAmount, { color: palette.text }]}>
          {isLoading && !data ? '—' : formatCurrency(summary.totalAccountBalancePaise || 0, { currency })}
        </Text>
        <Text style={[styles.subText, { color: palette.textMuted }]}>
          + {formatCurrency(summary.investmentBalancePaise || 0, { currency })} in Investments
        </Text>

        {/* Quick Actions */}
        <View style={styles.quickRow}>
          <Pressable
            onPress={() => router.push({ pathname: '/transaction-form', params: { defaultType: 'expense' } })}
            style={[styles.quickBtn, { backgroundColor: palette.primary }]}
          >
            <Ionicons name="remove-circle-outline" size={16} color="#FFF" />
            <Text style={styles.quickBtnPrimaryText}>Expense</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push({ pathname: '/transaction-form', params: { defaultType: 'income' } })}
            style={[styles.quickBtn, { backgroundColor: palette.elevated }]}
          >
            <Ionicons name="add-circle-outline" size={16} color={palette.income} />
            <Text style={[styles.quickBtnText, { color: palette.text }]}>Income</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push({ pathname: '/transaction-form', params: { defaultType: 'transfer' } })}
            style={[styles.quickBtn, { backgroundColor: palette.elevated }]}
          >
            <Ionicons name="swap-horizontal-outline" size={16} color={palette.transfer} />
            <Text style={[styles.quickBtnText, { color: palette.text }]}>Transfer</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/accounts')}
            style={[styles.quickBtn, { backgroundColor: palette.elevated }]}
          >
            <Ionicons name="wallet-outline" size={16} color={palette.primary} />
            <Text style={[styles.quickBtnText, { color: palette.text }]}>Accounts</Text>
          </Pressable>
        </View>
      </View>

      {/* Income / Expense / Budget Grid */}
      <View style={styles.gridRow}>
        <View style={[styles.statCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.kicker, { color: palette.textMuted }]}>MONTHLY INCOME</Text>
          <Text style={[styles.statAmt, { color: palette.income }]}>
            {formatCurrency(summary.monthlyIncomePaise || 0, { currency })}
          </Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.kicker, { color: palette.textMuted }]}>MONTHLY EXPENSES</Text>
          <Text style={[styles.statAmt, { color: palette.expense }]}>
            {formatCurrency(summary.monthlyExpensesPaise || 0, { currency })}
          </Text>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.kicker, { color: palette.textMuted }]}>REMAINING BUDGET ({month})</Text>
          <Text style={{ color: palette.textMuted, fontSize: 12, fontWeight: '700' }}>{util}%</Text>
        </View>
        <Text
          style={[
            styles.statAmt,
            { color: (summary.remainingBudgetPaise || 0) < 0 ? palette.expense : palette.primary },
          ]}
        >
          {formatCurrency(summary.remainingBudgetPaise || 0, { currency })}
        </Text>
        <View style={[styles.progressTrack, { backgroundColor: palette.elevated }]}>
          <View style={[styles.progressFill, { backgroundColor: barColor, width: `${Math.min(100, util)}%` }]} />
        </View>
      </View>

      {/* Charts */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Income vs Expenses (6 Months)</Text>
        <IncomeExpenseBarChart data={data?.charts?.monthlyIncomeVsExpense || []} />
      </View>

      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Category Spending ({month})</Text>
        <CategoryDonutChart data={data?.charts?.categoryExpenses || []} currency={currency} />
      </View>

      {/* Accounts Overview */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Accounts</Text>
          <Pressable onPress={() => router.push('/accounts')}>
            <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }}>Manage All</Text>
          </Pressable>
        </View>
        {accounts.length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>
            No accounts yet. Tap Accounts to add your bank or cash wallet.
          </Text>
        ) : (
          <View style={{ gap: 10 }}>
            {accounts.map((acc) => (
              <Pressable
                key={acc._id}
                onPress={() => router.push(`/accounts/${acc._id}`)}
                style={[styles.listRow, { borderColor: palette.border }]}
              >
                <View style={styles.rowLeft}>
                  <View style={[styles.dotBadge, { backgroundColor: acc.color || palette.primary }]} />
                  <View>
                    <Text style={[styles.itemTitle, { color: palette.text }]}>{acc.name}</Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11, textTransform: 'capitalize' }}>
                      {acc.type.replace('_', ' ')}
                      {acc.isInvestmentAccount ? ' · Investment' : ''}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.itemAmount, { color: palette.text }]}>
                  {formatCurrency(acc.currentBalancePaise, { currency: acc.currency || currency })}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {/* Recent Transactions */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Recent Transactions</Text>
          <Pressable onPress={() => router.push('/(tabs)/transactions')}>
            <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }}>View All</Text>
          </Pressable>
        </View>
        {recent.length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>No transactions recorded yet.</Text>
        ) : (
          <View style={{ gap: 10 }}>
            {recent.map((tx) => {
              const color =
                tx.type === 'income' ? palette.income : tx.type === 'transfer' ? palette.transfer : palette.expense;
              const accName = typeof tx.accountId === 'object' ? tx.accountId.name : 'Account';
              return (
                <View key={tx._id} style={[styles.listRow, { borderColor: palette.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={[styles.itemTitle, { color: palette.text }]}>
                      {tx.description || tx.merchant || tx.categoryName || tx.type}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                      {tx.categoryName || 'Transfer'} · {accName} · {new Date(tx.date).toLocaleDateString('en-IN')}
                      {tx.pendingSync ? ' · Pending sync' : ''}
                    </Text>
                  </View>
                  <Text style={[styles.itemAmount, { color }]}>
                    {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                    {formatCurrency(tx.amountPaise, { currency })}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  heroCard: { borderRadius: 20, borderWidth: 1, padding: 18, gap: 6 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  gridRow: { flexDirection: 'row', gap: 12 },
  statCard: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 14, gap: 6 },
  kicker: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  heroAmount: { fontSize: 28, fontWeight: '800', marginTop: 2 },
  statAmt: { fontSize: 18, fontWeight: '800' },
  subText: { fontSize: 12 },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 12,
  },
  quickBtnPrimaryText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  quickBtnText: { fontSize: 12, fontWeight: '700' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressTrack: { height: 8, borderRadius: 999, overflow: 'hidden', marginTop: 4 },
  progressFill: { height: '100%', borderRadius: 999 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  listRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dotBadge: { width: 12, height: 12, borderRadius: 6 },
  itemTitle: { fontSize: 14, fontWeight: '700' },
  itemAmount: { fontSize: 14, fontWeight: '800' },
});
