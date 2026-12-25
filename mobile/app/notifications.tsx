import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useNotificationsQuery } from '../src/hooks/useFinanceData';
import { api } from '../src/services/api';
import { useTheme } from '../src/theme/ThemeContext';

export default function NotificationsScreen() {
  const { palette } = useTheme();
  const queryClient = useQueryClient();
  const { data } = useNotificationsQuery();
  const notifications = data?.notifications || [];

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {
      // Ignore when offline
    }
  };

  return (
    <ScrollView style={[styles.screen, { backgroundColor: palette.bg }]} contentContainerStyle={styles.content}>
      {notifications.some((n) => !n.isRead) && (
        <Pressable onPress={markAllRead} style={[styles.btn, { borderColor: palette.border, backgroundColor: palette.surface }]}>
          <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 13 }}>Mark All Read</Text>
        </Pressable>
      )}
      {notifications.length === 0 ? (
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border, alignItems: 'center', padding: 32 }]}>
          <Text style={{ color: palette.textMuted }}>No notifications yet.</Text>
        </View>
      ) : (
        notifications.map((n) => (
          <View
            key={n._id}
            style={[
              styles.card,
              {
                backgroundColor: palette.surface,
                borderColor: n.isRead ? palette.border : palette.primary,
                opacity: n.isRead ? 0.72 : 1,
              },
            ]}
          >
            <Text style={{ color: palette.text, fontWeight: '800', fontSize: 14 }}>{n.title}</Text>
            <Text style={{ color: palette.textMuted, fontSize: 12 }}>{n.message}</Text>
            <Text style={{ color: palette.textMuted, fontSize: 10 }}>
              {new Date(n.createdAt).toLocaleString('en-IN')}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 10, paddingBottom: 32 },
  btn: { borderRadius: 12, borderWidth: 1, paddingVertical: 10, alignItems: 'center' },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 4 },
});
