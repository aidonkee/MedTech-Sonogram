import Constants from 'expo-constants';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export type * from '../../gateway/src/types';

/** Адрес шлюза: EXPO_PUBLIC_API_URL ('same-origin' — веб-демо со шлюза), иначе expo.extra.apiUrl из app.json, иначе локальный шлюз (10.0.2.2 — хост для Android-эмулятора). */
const url = process.env.EXPO_PUBLIC_API_URL || (Constants.expoConfig?.extra?.apiUrl as string | undefined);
const lan = Constants.expoConfig?.hostUri?.split(':')[0]; // в Expo Go по Wi-Fi: шлюз на том же компьютере, что и Metro
export const API_URL = url === 'same-origin' ? '' : url || (lan && !lan.endsWith('.exp.direct') ? `http://${lan}:8787` : Platform.OS === 'android' ? 'http://10.0.2.2:8787' : 'http://localhost:8787');

/** SecureStore на телефоне, localStorage в веб-демо. */
export const store = {
  get: (k: string) => (Platform.OS === 'web' ? Promise.resolve(localStorage.getItem(k)) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) => (Platform.OS === 'web' ? Promise.resolve(localStorage.setItem(k, v)) : SecureStore.setItemAsync(k, v)),
  del: (k: string) => (Platform.OS === 'web' ? Promise.resolve(localStorage.removeItem(k)) : SecureStore.deleteItemAsync(k)),
};

let token: string | null = null;
let onUnauthorized = () => {};
export const setToken = (t: string | null) => void (token = t);
export const setOnUnauthorized = (fn: () => void) => void (onUnauthorized = fn);

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

type Opts = { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; query?: Record<string, unknown>; idempotencyKey?: string };

export async function api<T>(path: string, { method = 'GET', body, query, idempotencyKey }: Opts = {}): Promise<T> {
  const qs = query && Object.entries(query).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
  const res = await fetch(`${API_URL}${path}${qs ? `?${qs}` : ''}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(idempotencyKey && { 'Idempotency-Key': idempotencyKey }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new ApiError('Нет связи с сервером. Проверьте интернет', 0);
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(typeof data?.error === 'string' ? data.error : 'Проверьте введённые данные', res.status);
  }
  return data as T;
}

export const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
