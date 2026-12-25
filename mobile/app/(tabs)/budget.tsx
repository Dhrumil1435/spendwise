import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { formatCurrency, paiseToRupees, rupeesToPaise } from '@spendwise/finance-core';
import { useAuth } from '../../src/context/AuthContext';
import { useSync } from '../../src/context/SyncContext';
import { useBudgetQuery, useCategoriesQuery, useFinanceMutations } from '../../src/hooks/useFinanceData';
import { useTheme } from '../../src/theme/ThemeContext';

export default function BudgetScreen() {
  const { user } = useAuth();
  const { isOnline } = useSync();
  const { palette } = useTheme();
  const currency = user?.currency || 'INR';

  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const { data: budgetSummary } = useBudgetQuery(month);
  const { data: categories = [] } = useCategoriesQuery(false);
  const { saveBudget, createCategory } = useFinanceMutations();

  const [limitRupees, setLimitRupees] = useState('2000');
  const [rolloverEnabled, setRolloverEnabled] = useState(false);
  const [categoryCaps, setCategoryCaps] = useState<Record<string, string>>({});

  const [newCatName, setNewCatName] = useState('');
  const [newCatSubs, setNewCatSubs] = useState('');

  useEffect(() => {
    if (!budgetSummary) return;
    setLimitRupees(String(paiseToRupees(budgetSummary.totalLimitPaise)));
    setRolloverEnabled(Boolean(budgetSummary.rolloverEnabled));
    const map: Record<string, string> = {};
    for (const cl of budgetSummary.categoryBreakdown || []) {
      map[cl.categoryName] = String(paiseToRupees(cl.limitPaise));
    }
    setCategoryCaps(map);
  }, [budgetSummary]);

  const handleSaveBudget = async () => {
    if (!isOnline) {
      Alert.alert('Offline', 'Editing monthly budget limits requires internet connectivity.');
      return;
    }
    const categoryLimits = Object.entries(categoryCaps)
      .filter(([, val]) => Number(val) > 0)
      .map(([categoryName, val]) => ({
        categoryName,
        limitPaise: rupeesToPaise(val),
      }));

    await saveBudget.mutateAsync({
      month,
      totalLimitPaise: rupeesToPaise(limitRupees),
      rolloverEnabled,
      categoryLimits,
    });
    Alert.alert('Saved', `Budget updated for ${month}.`);
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim()) return;
    const subcategories = newCatSubs
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await createCategory.mutateAsync({
      name: newCatName.trim(),
      type: 'expense',
      color: '#4F46E5',
      subcategories,
    });
    setNewCatName('');
    setNewCatSubs('');
  };

  const util = budgetSummary?.utilizationPercent ?? 0;
  const barColor =
    util >= 100 ? palette.expense : util >= 90 ? palette.expense : util >= 75 ? palette.warning : palette.primary;

  return (
    <ScrollView style={[styles.screen, { backgroundColor: palette.bg }]} contentContainerStyle={styles.content}>
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { color: palette.text }]}>Monthly Budget</Text>
          <TextInput
            value={month}
            onChangeText={setMonth}
            placeholder="YYYY-MM"
            style={[styles.monthInput, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
          />
        </View>

        {budgetSummary && (
          <>
            <View style={styles.rowBetween}>
              <Text style={[styles.bigAmt, { color: palette.text }]}>
                {formatCurrency(budgetSummary.spentPaise, { currency })}
              </Text>
              <Text style={{ color: palette.textMuted, fontSize: 13 }}>
                of {formatCurrency(budgetSummary.effectiveLimitPaise, { currency })} ({util}%)
              </Text>
            </View>
            <View style={[styles.track, { backgroundColor: palette.elevated }]}>
              <View style={[styles.fill, { backgroundColor: barColor, width: `${Math.min(100, util)}%` }]} />
            </View>
            <Text
              style={{
                color: budgetSummary.remainingPaise < 0 ? palette.expense : palette.primary,
                fontSize: 13,
                fontWeight: '700',
              }}
            >
              Remaining: {formatCurrency(budgetSummary.remainingPaise, { currency })}
            </Text>
            {util >= 75 && (
              <View style={[styles.alertBox, { backgroundColor: 'rgba(217, 119, 6, 0.14)' }]}>
                <Text style={{ color: util >= 100 ? palette.expense : palette.warning, fontSize: 12, fontWeight: '700' }}>
                  {util >= 100
                    ? 'Budget alert: 100%+ of monthly budget spent!'
                    : util >= 90
                    ? 'Budget alert: 90% of monthly budget used.'
                    : 'Budget alert: 75% of monthly budget used.'}
                </Text>
              </View>
            )}
          </>
        )}

        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.textMuted }]}>BUDGET LIMIT (₹)</Text>
          <TextInput
            value={limitRupees}
            onChangeText={setLimitRupees}
            keyboardType="numeric"
            style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
          />
        </View>

        <View style={styles.rowBetween}>
          <Text style={{ color: palette.text, fontSize: 13, fontWeight: '600' }}>Unused budget rollover</Text>
          <Switch value={rolloverEnabled} onValueChange={setRolloverEnabled} trackColor={{ true: palette.primary }} />
        </View>

        <Pressable onPress={handleSaveBudget} style={[styles.btn, { backgroundColor: palette.primary }]}>
          <Text style={styles.btnText}>Save Budget</Text>
        </Pressable>
      </View>

      {/* Categories & Caps */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.title, { color: palette.text }]}>Categories & Spending</Text>
        <View style={{ gap: 8 }}>
          {categories.map((cat) => {
            const spent = budgetSummary?.byCategory?.[cat.name] || 0;
            return (
              <View key={cat._id} style={[styles.catRow, { borderColor: palette.border }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <View style={[styles.dot, { backgroundColor: cat.color || palette.primary }]} />
                  <View>
                    <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13 }}>{cat.name}</Text>
                    <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                      Spent: {formatCurrency(spent, { currency })}
                    </Text>
                  </View>
                </View>
                <TextInput
                  placeholder="Cap ₹"
                  placeholderTextColor={palette.textMuted}
                  keyboardType="numeric"
                  value={categoryCaps[cat.name] || ''}
                  onChangeText={(val) => setCategoryCaps((prev) => ({ ...prev, [cat.name]: val }))}
                  style={[styles.capInput, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
                />
              </View>
            );
          })}
        </View>
      </View>

      {/* Add Custom Category */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.title, { color: palette.text }]}>Add Custom Category</Text>
        <TextInput
          value={newCatName}
          onChangeText={setNewCatName}
          placeholder="Category name (e.g. Subscriptions)"
          placeholderTextColor={palette.textMuted}
          style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
        />
        <TextInput
          value={newCatSubs}
          onChangeText={setNewCatSubs}
          placeholder="Subcategories (comma-separated)"
          placeholderTextColor={palette.textMuted}
          style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
        />
        <Pressable onPress={handleAddCategory} style={[styles.btn, { backgroundColor: palette.accent }]}>
          <Text style={styles.btnText}>Create Category</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '800' },
  monthInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, fontSize: 13, width: 96, textAlign: 'center' },
  bigAmt: { fontSize: 22, fontWeight: '800' },
  track: { height: 10, borderRadius: 999, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999 },
  alertBox: { borderRadius: 10, padding: 10 },
  field: { gap: 5 },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  btn: { borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  btnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 10,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  capInput: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, width: 82, fontSize: 12, textAlign: 'right' },
});
