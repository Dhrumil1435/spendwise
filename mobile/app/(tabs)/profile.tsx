import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useSync } from '../../src/context/SyncContext';
import { useTheme } from '../../src/theme/ThemeContext';
import { extractApiError } from '../../src/services/api';
import type { CurrencyCode, ThemePreference } from '../../src/types/finance';

export default function ProfileScreen() {
  const { user, updateProfile, logout } = useAuth();
  const { syncStatus, pendingCount, lastSyncAt, conflicts, syncNow, resolveConflict } = useSync();
  const { palette, preference, setPreference } = useTheme();
  const router = useRouter();

  const [name, setName] = useState(user?.name || '');
  const [currency, setCurrency] = useState<CurrencyCode>(user?.currency || 'INR');
  const [budgetAlerts, setBudgetAlerts] = useState(user?.notificationPreferences?.budgetAlerts ?? true);
  const [syncAlerts, setSyncAlerts] = useState(user?.notificationPreferences?.syncStatusAlerts ?? true);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        currency,
        themePreference: preference,
        notificationPreferences: {
          budgetAlerts,
          syncStatusAlerts: syncAlerts,
          recurringReminders: user?.notificationPreferences?.recurringReminders ?? true,
        },
      });
      Alert.alert('Saved', 'Profile and preferences updated.');
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleThemeChange = async (next: ThemePreference) => {
    setPreference(next);
    try {
      await updateProfile({ themePreference: next });
    } catch {
      // Persisted locally even if offline
    }
  };

  return (
    <ScrollView style={[styles.screen, { backgroundColor: palette.bg }]} contentContainerStyle={styles.content}>
      {/* User Summary */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.title, { color: palette.text }]}>{user?.name}</Text>
        <Text style={{ color: palette.textMuted, fontSize: 13 }}>{user?.email}</Text>

        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.textMuted }]}>FULL NAME</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.textMuted }]}>CURRENCY</Text>
          <View style={styles.rowGap}>
            {(['INR', 'USD', 'EUR', 'GBP'] as CurrencyCode[]).map((c) => (
              <Pressable
                key={c}
                onPress={() => setCurrency(c)}
                style={[
                  styles.pillBtn,
                  {
                    backgroundColor: currency === c ? palette.primarySoft : palette.elevated,
                    borderColor: currency === c ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text style={{ color: currency === c ? palette.primary : palette.text, fontWeight: '700', fontSize: 12 }}>
                  {c}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: palette.textMuted }]}>THEME</Text>
          <View style={styles.rowGap}>
            {(['light', 'dark', 'system'] as ThemePreference[]).map((t) => (
              <Pressable
                key={t}
                onPress={() => handleThemeChange(t)}
                style={[
                  styles.pillBtn,
                  {
                    backgroundColor: preference === t ? palette.primarySoft : palette.elevated,
                    borderColor: preference === t ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: preference === t ? palette.primary : palette.text,
                    fontWeight: '700',
                    fontSize: 12,
                    textTransform: 'capitalize',
                  }}
                >
                  {t}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.switchRow}>
          <Text style={{ color: palette.text, fontSize: 13 }}>Budget alerts (75%, 90%, 100%)</Text>
          <Switch value={budgetAlerts} onValueChange={setBudgetAlerts} trackColor={{ true: palette.primary }} />
        </View>
        <View style={styles.switchRow}>
          <Text style={{ color: palette.text, fontSize: 13 }}>Sync status notifications</Text>
          <Switch value={syncAlerts} onValueChange={setSyncAlerts} trackColor={{ true: palette.primary }} />
        </View>

        <Pressable onPress={handleSave} disabled={saving} style={[styles.btn, { backgroundColor: palette.primary }]}>
          <Text style={styles.btnText}>{saving ? 'Saving...' : 'Save Preferences'}</Text>
        </Pressable>
      </View>

      {/* Accounts & Cloud Sync */}
      <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Text style={[styles.title, { color: palette.text }]}>Sync & Accounts</Text>
        <Text style={{ color: palette.textMuted, fontSize: 12 }}>
          Status: {syncStatus.toUpperCase()} {pendingCount > 0 ? `(${pendingCount} queued)` : ''}
        </Text>
        <Text style={{ color: palette.textMuted, fontSize: 12 }}>
          Last synced: {lastSyncAt ? new Date(lastSyncAt).toLocaleString('en-IN') : 'Not yet synced'}
        </Text>

        {conflicts.map((c) => (
          <View key={String(c.queueId)} style={[styles.conflictCard, { borderColor: palette.warning }]}>
            <Text style={{ color: palette.warning, fontWeight: '700', fontSize: 12 }}>{c.message}</Text>
            <View style={styles.rowGap}>
              <Pressable
                onPress={() => resolveConflict(c, 'keep_server')}
                style={[styles.pillBtn, { backgroundColor: palette.elevated, borderColor: palette.border }]}
              >
                <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }}>Keep Cloud</Text>
              </Pressable>
              <Pressable
                onPress={() => resolveConflict(c, 'force_client')}
                style={[styles.pillBtn, { backgroundColor: palette.primarySoft, borderColor: palette.primary }]}
              >
                <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '700' }}>Use My Edit</Text>
              </Pressable>
            </View>
          </View>
        ))}

        <Pressable onPress={() => syncNow()} style={[styles.btn, { backgroundColor: palette.accent }]}>
          <Text style={styles.btnText}>Sync Now</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/accounts')}
          style={[styles.outlineBtn, { borderColor: palette.border }]}
        >
          <Text style={{ color: palette.text, fontWeight: '700', fontSize: 14 }}>Manage Accounts</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={() => logout()}
        style={[styles.outlineBtn, { borderColor: palette.expense }]}
      >
        <Text style={{ color: palette.expense, fontWeight: '700', fontSize: 14 }}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  title: { fontSize: 17, fontWeight: '800' },
  field: { gap: 6 },
  label: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  rowGap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pillBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  btn: { borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  btnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  outlineBtn: { borderRadius: 12, borderWidth: 1, paddingVertical: 13, alignItems: 'center' },
  conflictCard: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 8 },
});
