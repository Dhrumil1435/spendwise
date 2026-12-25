import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { resolveApiBaseUrl } from '../config/env';

const TOKEN_KEY = 'spendwise_auth_token';
const USER_KEY = 'spendwise_cached_user';

let inMemoryToken: string | null = null;

export async function getStoredToken(): Promise<string | null> {
  if (inMemoryToken) return inMemoryToken;
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    inMemoryToken = token;
    return token;
  } catch {
    return null;
  }
}

export async function setStoredToken(token: string | null): Promise<void> {
  inMemoryToken = token;
  try {
    if (token) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
  } catch {
    // Fallback if SecureStore unavailable in headless test environments
  }
}

export async function getStoredUserJson(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(USER_KEY);
  } catch {
    return null;
  }
}

export async function setStoredUserJson(raw: string | null): Promise<void> {
  try {
    if (raw) {
      await SecureStore.setItemAsync(USER_KEY, raw);
    } else {
      await SecureStore.deleteItemAsync(USER_KEY);
    }
  } catch {
    // Ignore in headless environments
  }
}

export const api = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(async (config) => {
  const token = await getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractApiError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const axiosErr = err as {
    response?: { data?: { error?: { message?: string; details?: Array<{ message: string }> } } };
    message?: string;
  };
  const data = axiosErr?.response?.data;
  if (data?.error?.details?.length) {
    return data.error.details.map((d) => d.message).join('. ');
  }
  return data?.error?.message || axiosErr?.message || fallback;
}
