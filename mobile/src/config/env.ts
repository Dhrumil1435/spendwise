import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Resolves the SpendWise backend API base URL safely across environments:
 * 1. Explicit EXPO_PUBLIC_API_URL (required in production builds, optional override in dev).
 * 2. In __DEV__: extracts Metro host IP so physical Android/iOS devices on LAN reach :5000 automatically.
 * 3. Android emulator fallback: http://10.0.2.2:5000/api
 * 4. iOS simulator / web fallback: http://localhost:5000/api
 */
export function resolveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  if (typeof __DEV__ !== 'undefined' && !__DEV__) {
    throw new Error('EXPO_PUBLIC_API_URL must be set for non-development mobile builds.');
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost;

  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host && host !== '127.0.0.1' && host !== 'localhost') {
      return `http://${host}:5000/api`;
    }
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:5000/api';
  }

  return 'http://localhost:5000/api';
}
