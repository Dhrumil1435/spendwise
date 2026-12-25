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

export default function LoginScreen() {
  const { login } = useAuth();
  const { palette } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    setSubmitting(true);
    try {
      await login({ email: email.trim().toLowerCase(), password });
    } catch (err) {
      setError(extractApiError(err, 'Unable to sign in'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.logoWrap}>
            <BrandLogo size={50} />
          </View>

          <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Text style={[styles.title, { color: palette.text }]}>Welcome back</Text>
            <Text style={[styles.subtitle, { color: palette.textMuted }]}>
              Sign in to access your SpendWise accounts across mobile and web.
            </Text>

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
              <View style={styles.labelRow}>
                <Text style={[styles.label, { color: palette.textMuted }]}>PASSWORD</Text>
                <Link href="/(auth)/forgot-password" asChild>
                  <Pressable>
                    <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '600' }}>Forgot password?</Text>
                  </Pressable>
                </Link>
              </View>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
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
              onPress={handleLogin}
              disabled={submitting}
              style={[styles.primaryBtn, { backgroundColor: palette.primary, opacity: submitting ? 0.6 : 1 }]}
            >
              <Text style={styles.primaryBtnText}>{submitting ? 'Signing in...' : 'Sign In'}</Text>
            </Pressable>

            <View style={styles.footerRow}>
              <Text style={{ color: palette.textMuted, fontSize: 13 }}>New to SpendWise? </Text>
              <Link href="/(auth)/register" asChild>
                <Pressable>
                  <Text style={{ color: palette.primary, fontSize: 13, fontWeight: '700' }}>Create Account</Text>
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
  container: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 24 },
  logoWrap: { alignItems: 'center' },
  card: { borderRadius: 20, borderWidth: 1, padding: 20, gap: 14 },
  title: { fontSize: 22, fontWeight: '800' },
  subtitle: { fontSize: 13, lineHeight: 19 },
  field: { gap: 6 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  errorBox: { backgroundColor: 'rgba(225,29,72,0.12)', borderRadius: 10, padding: 10 },
  errorText: { color: '#E11D48', fontSize: 12, fontWeight: '600' },
  primaryBtn: { borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 6 },
});
