import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandLogo } from '../../src/components/BrandLogo';
import { useAuth } from '../../src/context/AuthContext';
import { extractApiError } from '../../src/services/api';
import { useTheme } from '../../src/theme/ThemeContext';

export default function RegisterScreen() {
  const { register } = useAuth();
  const { palette } = useTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async () => {
    setError('');
    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await register({ name: name.trim(), email: email.trim().toLowerCase(), password });
    } catch (err) {
      setError(extractApiError(err, 'Unable to create account'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.logoWrap}>
            <BrandLogo size={46} />
          </View>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.title, { color: palette.text }]}>Create Account</Text>
            <Text style={[styles.subtitle, { color: palette.textMuted }]}>
              Your accounts, transactions, and budgets sync privately across all devices.
            </Text>

            <View style={styles.field}>
              <Text style={[styles.label, { color: palette.textMuted }]}>FULL NAME</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Dhrumil Rana"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: palette.textMuted }]}>EMAIL ADDRESS</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={palette.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: palette.textMuted }]}>PASSWORD</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Min 8 chars with letters & numbers"
                placeholderTextColor={palette.textMuted}
                secureTextEntry
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: palette.textMuted }]}>CONFIRM PASSWORD</Text>
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Repeat password"
                placeholderTextColor={palette.textMuted}
                secureTextEntry
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
              />
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              onPress={handleRegister}
              disabled={submitting}
              style={[styles.primaryBtn, { backgroundColor: palette.primary, opacity: submitting ? 0.6 : 1 }]}
            >
              <Text style={styles.primaryBtnText}>{submitting ? 'Creating...' : 'Create Account'}</Text>
            </Pressable>

            <View style={styles.footerRow}>
              <Text style={{ color: palette.textMuted, fontSize: 13 }}>Already have an account? </Text>
              <Link href="/(auth)/login" asChild>
                <Pressable>
                  <Text style={{ color: palette.primary, fontSize: 13, fontWeight: '700' }}>Sign In</Text>
                </Pressable>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 20 },
  logoWrap: { alignItems: 'center' },
  card: { borderRadius: 20, borderWidth: 1, padding: 20, gap: 12 },
  title: { fontSize: 22, fontWeight: '800' },
  subtitle: { fontSize: 13, lineHeight: 19 },
  field: { gap: 5 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15 },
  errorBox: { backgroundColor: 'rgba(225,29,72,0.12)', borderRadius: 10, padding: 10 },
  errorText: { color: '#E11D48', fontSize: 12, fontWeight: '600' },
  primaryBtn: { borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 6 },
});
