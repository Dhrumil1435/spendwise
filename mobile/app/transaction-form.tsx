import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { formatCurrency, PAYMENT_METHODS, paiseToRupees, rupeesToPaise } from '@spendwise/finance-core';
import { useAccountsQuery, useCategoriesQuery, useFinanceMutations } from '../src/hooks/useFinanceData';
import { extractApiError } from '../src/services/api';
import { useTheme } from '../src/theme/ThemeContext';
import type { PaymentMethod, Transaction, TransactionType } from '../src/types/finance';

export default function TransactionFormScreen() {
  const { defaultType, defaultAccountId, editTxJson } = useLocalSearchParams<{
    defaultType?: string;
    defaultAccountId?: string;
    editTxJson?: string;
  }>();
  const router = useRouter();
  const { palette } = useTheme();

  const editingTx = useMemo<Transaction | null>(() => {
    if (!editTxJson) return null;
    try {
      return JSON.parse(editTxJson) as Transaction;
    } catch {
      return null;
    }
  }, [editTxJson]);

  const { data: accountsData } = useAccountsQuery(false);
  const { data: categories = [] } = useCategoriesQuery(false);
  const { createTransaction, updateTransaction } = useFinanceMutations();

  const accounts = accountsData?.accounts || [];

  const [type, setType] = useState<TransactionType>(
    editingTx?.type || ((defaultType as TransactionType) || 'expense')
  );
  const [amountRupees, setAmountRupees] = useState(
    editingTx ? String(paiseToRupees(editingTx.amountPaise)) : ''
  );
  const [accountId, setAccountId] = useState(
    editingTx
      ? typeof editingTx.accountId === 'object'
        ? editingTx.accountId._id
        : editingTx.accountId
      : defaultAccountId || ''
  );
  const [destinationAccountId, setDestinationAccountId] = useState(
    editingTx?.destinationAccountId
      ? typeof editingTx.destinationAccountId === 'object'
        ? editingTx.destinationAccountId._id
        : editingTx.destinationAccountId
      : ''
  );
  const [categoryName, setCategoryName] = useState(editingTx?.categoryName || 'Food');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editingTx?.paymentMethod || (type === 'transfer' ? 'bank_transfer' : 'upi')
  );
  const [date, setDate] = useState(
    editingTx?.date ? editingTx.date.slice(0, 10) : new Date().toISOString().slice(0, 10)
  );
  const [description, setDescription] = useState(editingTx?.description || '');
  const [merchant, setMerchant] = useState(editingTx?.merchant || '');
  const [notes, setNotes] = useState(editingTx?.notes || '');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!accountId && accounts.length > 0) {
      setAccountId(accounts[0]._id);
    }
    if (!destinationAccountId && accounts.length > 1) {
      const other = accounts.find((a) => a._id !== (accountId || accounts[0]._id));
      if (other) setDestinationAccountId(other._id);
    }
  }, [accounts, accountId, destinationAccountId]);

  const categoryNames = categories.length
    ? categories.map((c) => c.name)
    : ['Food', 'Travel', 'Shopping', 'Education', 'Entertainment', 'Healthcare', 'Recharge', 'Bills', 'Personal', 'Investment', 'Other'];

  const handleSave = async () => {
    const amountPaise = rupeesToPaise(amountRupees);
    if (amountPaise <= 0) {
      Alert.alert('Invalid Amount', 'Please enter an amount greater than ₹0.');
      return;
    }
    if (!accountId) {
      Alert.alert('Account Required', 'Please create or select an account first.');
      return;
    }
    if (type === 'transfer') {
      if (!destinationAccountId || destinationAccountId === accountId) {
        Alert.alert('Invalid Transfer', 'Select a different destination account.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const catObj = categories.find((c) => c.name === categoryName);
      const payload = {
        type,
        amountPaise,
        accountId,
        destinationAccountId: type === 'transfer' ? destinationAccountId : null,
        categoryId: type === 'transfer' ? null : catObj?._id || null,
        categoryName: type === 'transfer' ? 'Transfer' : categoryName,
        paymentMethod,
        date: new Date(`${date}T12:00:00.000Z`).toISOString(),
        description: description.trim(),
        merchant: merchant.trim(),
        notes: notes.trim(),
      };

      if (editingTx) {
        await updateTransaction.mutateAsync({ existing: editingTx, updates: payload });
      } else {
        await createTransaction.mutateAsync(payload);
      }
      router.back();
    } catch (err) {
      Alert.alert('Error', extractApiError(err, 'Failed to save transaction'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: palette.bg }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Type Selector */}
        <View style={[styles.typeBar, { backgroundColor: palette.elevated }]}>
          {(['expense', 'income', 'transfer'] as TransactionType[]).map((t) => (
            <Pressable
              key={t}
              onPress={() => setType(t)}
              style={[styles.typeBtn, { backgroundColor: type === t ? palette.surface : 'transparent' }]}
            >
              <Text
                style={{
                  color: type === t ? palette.text : palette.textMuted,
                  fontWeight: '700',
                  fontSize: 13,
                  textTransform: 'capitalize',
                }}
              >
                {t}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.textMuted }]}>AMOUNT (₹)</Text>
          <TextInput
            value={amountRupees}
            onChangeText={setAmountRupees}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={palette.textMuted}
            style={[styles.amtInput, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface }]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.textMuted }]}>{type === 'transfer' ? 'FROM ACCOUNT' : 'ACCOUNT'}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {accounts.map((acc) => (
              <Pressable
                key={acc._id}
                onPress={() => setAccountId(acc._id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: accountId === acc._id ? palette.primarySoft : palette.surface,
                    borderColor: accountId === acc._id ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text style={{ color: accountId === acc._id ? palette.primary : palette.text, fontWeight: '700', fontSize: 12 }}>
                  {acc.name} ({formatCurrency(acc.currentBalancePaise, { currency: acc.currency })})
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {type === 'transfer' ? (
          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.textMuted }]}>TO ACCOUNT</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {accounts.map((acc) => (
                <Pressable
                  key={acc._id}
                  onPress={() => setDestinationAccountId(acc._id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: destinationAccountId === acc._id ? palette.accentSoft : palette.surface,
                      borderColor: destinationAccountId === acc._id ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: destinationAccountId === acc._id ? palette.accent : palette.text,
                      fontWeight: '700',
                      fontSize: 12,
                    }}
                  >
                    {acc.name} ({formatCurrency(acc.currentBalancePaise, { currency: acc.currency })})
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : (
          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.textMuted }]}>CATEGORY</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {categoryNames.map((name) => (
                <Pressable
                  key={name}
                  onPress={() => setCategoryName(name)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: categoryName === name ? palette.primarySoft : palette.surface,
                      borderColor: categoryName === name ? palette.primary : palette.border,
                    },
                  ]}
                >
                  <Text style={{ color: categoryName === name ? palette.primary : palette.text, fontWeight: '700', fontSize: 12 }}>
                    {name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.textMuted }]}>PAYMENT METHOD</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {PAYMENT_METHODS.map((pm) => (
              <Pressable
                key={pm}
                onPress={() => setPaymentMethod(pm)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: paymentMethod === pm ? palette.accentSoft : palette.surface,
                    borderColor: paymentMethod === pm ? palette.accent : palette.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: paymentMethod === pm ? palette.accent : palette.text,
                    fontWeight: '700',
                    fontSize: 12,
                    textTransform: 'capitalize',
                  }}
                >
                  {pm.replace('_', ' ')}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.textMuted }]}>DATE (YYYY-MM-DD)</Text>
          <TextInput
            value={date}
            onChangeText={setDate}
            style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface }]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.textMuted }]}>DESCRIPTION</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="e.g. Groceries, Freelance payout"
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface }]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.textMuted }]}>MERCHANT / RECEIVER</Text>
          <TextInput
            value={merchant}
            onChangeText={setMerchant}
            placeholder="e.g. Swiggy, BigBasket"
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface }]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.textMuted }]}>NOTES</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Optional notes"
            placeholderTextColor={palette.textMuted}
            style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.surface }]}
          />
        </View>

        <Pressable
          onPress={handleSave}
          disabled={submitting}
          style={[styles.saveBtn, { backgroundColor: palette.primary, opacity: submitting ? 0.6 : 1 }]}
        >
          <Text style={styles.saveBtnText}>
            {submitting ? 'Saving...' : editingTx ? 'Update Transaction' : 'Save Transaction'}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  typeBar: { flexDirection: 'row', borderRadius: 14, padding: 4 },
  typeBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  field: { gap: 6 },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  amtInput: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 14, fontSize: 22, fontWeight: '800' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14 },
  chips: { gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  saveBtn: { borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 6 },
  saveBtnText: { color: '#FFF', fontSize: 15, fontWeight: '800' },
});
