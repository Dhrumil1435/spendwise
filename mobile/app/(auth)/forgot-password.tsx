import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandLogo } from '../../src/components/BrandLogo';
import { api, extractApiError } from '../../src/services/api';
import { useTheme } from '../../src/theme/ThemeContext';

export default function ForgotPasswordScreen() {
  const { palette } = useTheme();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRequest = async () => {
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: email.trim().toLowerCase() });
      setMessage(res.data.data.message);
      setStep('reset');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async () => {
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const res = await api.post('/auth/reset-password', { token: token.trim(), password: newPassword });
      setMessage(res.data.data.message);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.bg }]}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.logoWrap}>
          <BrandLogo size={46} />
        </View>
        <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.title, { color: palette.text }]}>
            {step === 'request' ? 'Reset Password' : 'Enter Reset Token'}
          </Text>

          {step === 'request' ? (
            <>
              <Text style={{ color: palette.textMuted, fontSize: 13 }}>
                Enter your registered email to receive password reset instructions.
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={palette.textMuted}
                autoCapitalize="none"
                keyboardType="email-address"
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
              />
              <Pressable
                onPress={handleRequest}
                disabled={submitting}
                style={[styles.btn, { backgroundColor: palette.primary }]}
              >
                <Text style={styles.btnText}>{submitting ? 'Sending...' : 'Send Reset Instructions'}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <TextInput
                value={token}
                onChangeText={setToken}
                placeholder="Paste reset token"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
              />
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="New password (min 8 chars)"
                placeholderTextColor={palette.textMuted}
                secureTextEntry
                style={[styles.input, { color: palette.text, borderColor: palette.border, backgroundColor: palette.bg }]}
              />
              <Pressable
                onPress={handleReset}
                disabled={submitting}
                style={[styles.btn, { backgroundColor: palette.primary }]}
              >
                <Text style={styles.btnText}>{submitting ? 'Updating...' : 'Update Password'}</Text>
              </Pressable>
            </>
          )}

          {message ? <Text style={{ color: palette.primary, fontSize: 12, fontWeight: '600' }}>{message}</Text> : null}
          {error ? <Text style={{ color: '#E11D48', fontSize: 12, fontWeight: '600' }}>{error}</Text> : null}

          <Link href="/(auth)/login" asChild>
            <Pressable style={{ alignItems: 'center', marginTop: 8 }}>
              <Text style={{ color: palette.primary, fontWeight: '700', fontSize: 13 }}>Back to Sign In</Text>
            </Pressable>
          </Link>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 20 },
  logoWrap: { alignItems: 'center' },
  card: { borderRadius: 20, borderWidth: 1, padding: 20, gap: 12 },
  title: { fontSize: 20, fontWeight: '800' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  btn: { borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
