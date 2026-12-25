import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatCurrency } from '@spendwise/finance-core';
import { useAuth } from '../../src/context/AuthContext';
import { useSync } from '../../src/context/SyncContext';
import {
  useAccountsQuery,
  useCategoriesQuery,
  useFinanceMutations,
  useTransactionsQuery,
} from '../../src/hooks/useFinanceData';
import { useTheme } from '../../src/theme/ThemeContext';
import type { Transaction } from '../../src/types/finance';

export default function TransactionsScreen() {
  const { user } = useAuth();
  const { syncNow } = useSync();
  const { palette } = useTheme();
  const router = useRouter();
  const currency = user?.currency || 'INR';

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [accountFilter, setAccountFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [sortOrder, setSortOrder] = useState<'date_desc' | 'amount_desc'>('date_desc');
  const [refreshing, setRefreshing] = useState(false);

  const { data: accountsData } = useAccountsQuery(true);
  const { data: categories = [] } = useCategoriesQuery(true);
  const { data: transactions = [], refetch } = useTransactionsQuery({
    search,
    type: typeFilter,
    accountId: accountFilter,
    categoryName: categoryFilter,
    paymentMethod: paymentFilter,
  });
  const { deleteTransaction } = useFinanceMutations();

  const sortedTransactions = useMemo(() => {
    const copy = [...transactions];
    if (sortOrder === 'amount_desc') {
      copy.sort((a, b) => b.amountPaise - a.amountPaise);
    } else {
      copy.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }
    return copy;
  }, [transactions, sortOrder]);

  const onRefresh = async () => {
    setRefreshing(true);
    await syncNow();
    await refetch();
    setRefreshing(false);
  };

  const confirmDelete = (tx: Transaction) => {
    Alert.alert(
      'Delete Transaction',
      'Remove this transaction and reverse its balance impact?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteTransaction.mutate(tx),
        },
      ]
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.bg }]}>
      <View style={[styles.filterBox, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
        <View style={styles.searchRow}>
          <View style={[styles.searchInputWrap, { backgroundColor: palette.bg, borderColor: palette.border }]}>
            <Ionicons name="search" size={16} color={palette.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search merchant, notes, category..."
              placeholderTextColor={palette.textMuted}
              style={[styles.searchInput, { color: palette.text }]}
            />
          </View>
          <Pressable
            onPress={() => router.push('/transaction-form')}
            style={[styles.addBtn, { backgroundColor: palette.primary }]}
          >
            <Ionicons name="add" size={20} color="#FFF" />
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {(['', 'expense', 'income', 'transfer'] as const).map((t) => (
            <Pressable
              key={t || 'all'}
              onPress={() => setTypeFilter(t)}
              style={[
                styles.chip,
                {
                  backgroundColor: typeFilter === t ? palette.primarySoft : palette.elevated,
                  borderColor: typeFilter === t ? palette.primary : 'transparent',
                },
              ]}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: typeFilter === t ? palette.primary : palette.textMuted }}>
                {t ? t.toUpperCase() : 'ALL TYPES'}
              </Text>
            </Pressable>
          ))}
          <Pressable
            onPress={() => setSortOrder((s) => (s === 'date_desc' ? 'amount_desc' : 'date_desc'))}
            style={[styles.chip, { backgroundColor: palette.elevated, borderColor: 'transparent' }]}
          >
            <Text style={{ fontSize: 11, fontWeight: '700', color: palette.text }}>
              Sort: {sortOrder === 'date_desc' ? 'Newest' : 'Highest ₹'}
            </Text>
          </Pressable>
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          <Pressable
            onPress={() => setAccountFilter('')}
            style={[styles.chip, { backgroundColor: !accountFilter ? palette.accentSoft : palette.elevated, borderColor: 'transparent' }]}
          >
            <Text style={{ fontSize: 11, fontWeight: '600', color: !accountFilter ? palette.accent : palette.textMuted }}>
              All Accounts
            </Text>
          </Pressable>
          {(accountsData?.accounts || []).map((acc) => (
            <Pressable
              key={acc._id}
              onPress={() => setAccountFilter(accountFilter === acc._id ? '' : acc._id)}
              style={[
                styles.chip,
                {
                  backgroundColor: accountFilter === acc._id ? palette.accentSoft : palette.elevated,
                  borderColor: 'transparent',
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '600',
                  color: accountFilter === acc._id ? palette.accent : palette.textMuted,
                }}
              >
                {acc.name}
              </Text>
            </Pressable>
          ))}
          {categories.slice(0, 8).map((c) => (
            <Pressable
              key={c._id}
              onPress={() => setCategoryFilter(categoryFilter === c.name ? '' : c.name)}
              style={[
                styles.chip,
                {
                  backgroundColor: categoryFilter === c.name ? palette.primarySoft : palette.elevated,
                  borderColor: 'transparent',
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '600',
                  color: categoryFilter === c.name ? palette.primary : palette.textMuted,
                }}
              >
                {c.name}
              </Text>
            </Pressable>
          ))}
          {(['upi', 'cash', 'debit_card', 'credit_card'] as const).map((pm) => (
            <Pressable
              key={pm}
              onPress={() => setPaymentFilter(paymentFilter === pm ? '' : pm)}
              style={[
                styles.chip,
                {
                  backgroundColor: paymentFilter === pm ? palette.accentSoft : palette.elevated,
                  borderColor: 'transparent',
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '600',
                  color: paymentFilter === pm ? palette.accent : palette.textMuted,
                }}
              >
                {pm.replace('_', ' ').toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={sortedTransactions}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.primary} />}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={{ color: palette.textMuted, fontSize: 14 }}>No matching transactions.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const color =
            item.type === 'income' ? palette.income : item.type === 'transfer' ? palette.transfer : palette.expense;
          const accName = typeof item.accountId === 'object' ? item.accountId.name : 'Account';
          const dstName =
            item.destinationAccountId && typeof item.destinationAccountId === 'object'
              ? item.destinationAccountId.name
              : '';
          return (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/transaction-form',
                  params: { editTxJson: JSON.stringify(item) },
                })
              }
              style={[styles.txCard, { backgroundColor: palette.surface, borderColor: palette.border }]}
            >
              <View style={styles.txTop}>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={[styles.txTitle, { color: palette.text }]}>
                    {item.description || item.merchant || item.categoryName || item.type}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                    {item.type === 'transfer' ? 'Transfer' : item.categoryName || 'Other'} · {accName}
                    {dstName ? ` → ${dstName}` : ''}
                  </Text>
                </View>
                <Text style={[styles.txAmount, { color }]}>
                  {item.type === 'income' ? '+' : item.type === 'expense' ? '-' : ''}
                  {formatCurrency(item.amountPaise, { currency })}
                </Text>
              </View>
              <View style={[styles.txBottom, { borderTopColor: palette.border }]}>
                <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                  {new Date(item.date).toLocaleDateString('en-IN')} · {item.paymentMethod.replace('_', ' ')}
                  {item.pendingSync ? ' · Pending sync' : ''}
                </Text>
                <Pressable onPress={() => confirmDelete(item)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={16} color={palette.expense} />
                </Pressable>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  filterBox: { padding: 12, gap: 10, borderBottomWidth: 1 },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontSize: 14 },
  addBtn: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  chipsRow: { gap: 8, paddingVertical: 2 },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  listContent: { padding: 14, gap: 10, paddingBottom: 32 },
  emptyWrap: { padding: 40, alignItems: 'center' },
  txCard: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 8 },
  txTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  txTitle: { fontSize: 14, fontWeight: '700' },
  txAmount: { fontSize: 15, fontWeight: '800' },
  txBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 8,
  },
});
