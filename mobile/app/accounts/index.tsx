import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ACCOUNT_TYPES, formatCurrency, paiseToRupees, rupeesToPaise } from '@spendwise/finance-core';
import { useAccountsQuery, useFinanceMutations } from '../../src/hooks/useFinanceData';
import { extractApiError } from '../../src/services/api';
import { useTheme } from '../../src/theme/ThemeContext';
import type { Account, AccountType } from '../../src/types/finance';

export default function AccountsScreen() {
  const { palette } = useTheme();
  const router = useRouter();
  const { data } = useAccountsQuery(false);
  const { createAccount, updateAccount } = useFinanceMutations();

  const accounts = data?.accounts || [];
  const summary = data?.summary || { spendingBalancePaise: 0, investmentBalancePaise: 0, totalNetWorthPaise: 0 };

  const [editing, setEditing] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [balanceRupees, setBalanceRupees] = useState('0');
  const [isInvestment, setIsInvestment] = useState(false);

  const resetForm = () => {
    setEditing(null);
    setName('');
    setType('bank');
    setBalanceRupees('0');
    setIsInvestment(false);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Validation', 'Account name is required.');
      return;
    }
    try {
      const payload = {
        name: name.trim(),
        type,
        isInvestmentAccount: type === 'investment' ? true : isInvestment,
        openingBalancePaise: rupeesToPaise(balanceRupees),
        color: type === 'investment' || isInvestment ? '#4F46E5' : '#059669',
      };
      if (editing) {
        await updateAccount.mutateAsync({ id: editing._id, updates: payload });
      } else {
        await createAccount.mutateAsync(payload);
      }
      resetForm();
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Unable to save account'));
    }
  };

  return (
    <ScrollView style={[styles.screen, { backgroundColor: palette.bg }]} contentContainerStyle={styles.content}>
      <View style={styles.summaryRow}>
        <View style={[styles.sumCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.kicker, { color: palette.textMuted }]}>SPENDING</Text>
          <Text style={[styles.sumAmt, { color: palette.primary }]}>
            {formatCurrency(summary.spendingBalancePaise)}
          </Text>
        </View>
        <View style={[styles.sumCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.kicker, { color: palette.textMuted }]}>INVESTMENTS</Text>
          <Text style={[styles.sumAmt, { color: palette.accent }]}>
            {formatCurrency(summary.investmentBalancePaise)}
          </Text>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.title, { color: palette.text }]}>
          {editing ? `Edit ${editing.name}` : 'Add Account'}
        </Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="e.g. Bank of Baroda, Zerodha Kite, Cash Wallet"
          placeholderTextColor={palette.textMuted}
          style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {ACCOUNT_TYPES.map((t) => (
            <Pressable
              key={t}
              onPress={() => {
                setType(t);
                if (t === 'investment') setIsInvestment(true);
              }}
              style={[
                styles.chip,
                {
                  backgroundColor: type === t ? palette.primarySoft : palette.elevated,
                  borderColor: type === t ? palette.primary : palette.border,
                },
              ]}
            >
              <Text style={{ color: type === t ? palette.primary : palette.text, fontSize: 12, fontWeight: '700' }}>
                {t.replace('_', ' ').toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        <TextInput
          value={balanceRupees}
          onChangeText={setBalanceRupees}
          keyboardType="numeric"
          placeholder="Opening Balance (₹)"
          placeholderTextColor={palette.textMuted}
          style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
        />
        <View style={styles.switchRow}>
          <Text style={{ color: palette.text, fontSize: 13 }}>Separate Investment Account</Text>
          <Switch
            value={type === 'investment' || isInvestment}
            disabled={type === 'investment'}
            onValueChange={setIsInvestment}
            trackColor={{ true: palette.accent }}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable onPress={handleSave} style={[styles.btn, { backgroundColor: palette.primary, flex: 1 }]}>
            <Text style={styles.btnText}>{editing ? 'Save Changes' : 'Create Account'}</Text>
          </Pressable>
          {editing && (
            <Pressable onPress={resetForm} style={[styles.cancelBtn, { borderColor: palette.border }]}>
              <Text style={{ color: palette.text, fontWeight: '700' }}>Cancel</Text>
            </Pressable>
          )}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.title, { color: palette.text }]}>All Accounts ({accounts.length})</Text>
        {accounts.map((acc) => (
          <View key={acc._id} style={[styles.accRow, { borderColor: palette.border }]}>
            <Pressable onPress={() => router.push(`/accounts/${acc._id}`)} style={{ flex: 1 }}>
              <Text style={{ color: palette.text, fontWeight: '700', fontSize: 14 }}>{acc.name}</Text>
              <Text style={{ color: palette.textMuted, fontSize: 11, textTransform: 'capitalize' }}>
                {acc.type.replace('_', ' ')} {acc.isInvestmentAccount ? '· Investment' : ''}
              </Text>
            </Pressable>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text style={{ color: palette.text, fontWeight: '800', fontSize: 14 }}>
                {formatCurrency(acc.currentBalancePaise)}
              </Text>
              <Pressable
                onPress={() => {
                  setEditing(acc);
                  setName(acc.name);
                  setType(acc.type);
                  setBalanceRupees(String(paiseToRupees(acc.openingBalancePaise)));
                  setIsInvestment(Boolean(acc.isInvestmentAccount));
                }}
              >
                <Text style={{ color: palette.primary, fontSize: 11, fontWeight: '700' }}>Edit</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  summaryRow: { flexDirection: 'row', gap: 12 },
  sumCard: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 14, gap: 4 },
  kicker: { fontSize: 10, fontWeight: '700' },
  sumAmt: { fontSize: 18, fontWeight: '800' },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  title: { fontSize: 16, fontWeight: '800' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  chips: { gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  btn: { borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  cancelBtn: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, justifyContent: 'center' },
  accRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 12, gap: 10 },
});
