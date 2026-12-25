import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSync } from '../context/SyncContext';
import { useTheme } from '../theme/ThemeContext';

export function SyncStatusPill() {
  const { syncStatus, pendingCount, syncNow } = useSync();
  const { palette } = useTheme();

  let bg = palette.primarySoft;
  let fg = palette.primary;
  let icon: keyof typeof Ionicons.glyphMap = 'checkmark-circle';
  let label = 'Synced';

  if (syncStatus === 'offline') {
    bg = palette.elevated;
    fg = palette.textMuted;
    icon = 'cloud-offline-outline';
    label = pendingCount > 0 ? `Offline (${pendingCount})` : 'Offline';
  } else if (syncStatus === 'failed') {
    bg = 'rgba(225, 29, 72, 0.14)';
    fg = palette.expense;
    icon = 'alert-circle';
    label = `Retry (${pendingCount})`;
  } else if (syncStatus === 'syncing') {
    bg = 'rgba(217, 119, 6, 0.15)';
    fg = palette.warning;
    icon = 'sync';
    label = 'Syncing';
  } else if (syncStatus === 'pending') {
    bg = 'rgba(217, 119, 6, 0.15)';
    fg = palette.warning;
    icon = 'time-outline';
    label = `Pending (${pendingCount})`;
  }

  return (
    <Pressable onPress={() => syncNow()} style={[styles.pill, { backgroundColor: bg, borderColor: palette.border }]}>
      <Ionicons name={icon} size={13} color={fg} />
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
  },
});
