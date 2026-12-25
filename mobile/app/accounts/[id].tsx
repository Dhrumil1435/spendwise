import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { formatCurrency } from '@spendwise/finance-core';
import { useAccountsQuery, useTransactionsQuery } from '../../src/hooks/useFinanceData';
import { useTheme } from '../../src/theme/ThemeContext';

export default function AccountHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { palette } = useTheme();

  const { data: accountsData } = useAccountsQuery(true);
  const account = accountsData?.accounts.find((a) => a._id === id);
  const { data: transactions = [] } = useTransactionsQuery({ accountId: id });

  return (
    <ScrollView style={[styles.screen, { backgroundColor: palette.bg }]} contentContainerStyle={styles.content}>
      {account && (
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={{ color: palette.textMuted, fontSize: 11, fontWeight: '700' }}>
            {account.type.replace('_', ' ').toUpperCase()}
          </Text>
          <Text style={{ color: palette.text, fontSize: 22, fontWeight: '800' }}>{account.name}</Text>
          <Text style={{ color: palette.primary, fontSize: 24, fontWeight: '800' }}>
            {formatCurrency(account.currentBalancePaise)}
          </Text>
          <Text style={{ color: palette.textMuted, fontSize: 12 }}>
            Opening balance: {formatCurrency(account.openingBalancePaise)}
          </Text>
          <Pressable
            onPress={() =>
              router.push({ pathname: '/transaction-form', params: { defaultType: 'transfer', defaultAccountId: account._id } })
            }
            style={[styles.btn, { backgroundColor: palette.accent }]}
          >
            <Text style={styles.btnText}>Transfer From This Account</Text>
          </Pressable>
        </View>
      )}

      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={{ color: palette.text, fontSize: 16, fontWeight: '800' }}>
          History ({transactions.length})
        </Text>
        {transactions.length === 0 ? (
          <Text style={{ color: palette.textMuted, fontSize: 13 }}>No transactions on this account yet.</Text>
        ) : (
          transactions.map((tx) => {
            const srcId = typeof tx.accountId === 'object' ? tx.accountId._id : tx.accountId;
            const isCredit = tx.type === 'income' || (tx.type === 'transfer' && srcId !== id);
            return (
              <View key={tx._id} style={[styles.row, { borderColor: palette.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>
                    {tx.description || tx.merchant || tx.categoryName || tx.type}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                    {new Date(tx.date).toLocaleDateString('en-IN')} · {tx.paymentMethod.replace('_', ' ')}
                  </Text>
                </View>
                <Text style={{ color: isCredit ? palette.income : palette.expense, fontWeight: '800', fontSize: 14 }}>
                  {isCredit ? '+' : '-'}
                  {formatCurrency(tx.amountPaise)}
                </Text>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 8 },
  btn: { borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 6 },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 12 },
});
