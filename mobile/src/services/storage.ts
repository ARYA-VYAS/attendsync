import "react-native-get-random-values";
import * as SecureStore from "expo-secure-store";
import { v4 as uuidv4 } from "uuid";

const TOKEN_KEY = "attendsync_token";
const DEVICE_KEY = "attendsync_device_id";

export async function getToken(): Promise<string | null> {
  try { return await SecureStore.getItemAsync(TOKEN_KEY); } catch { return null; }
}

export async function setToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function getDeviceId(): Promise<string> {
  try {
    const existing = await SecureStore.getItemAsync(DEVICE_KEY);
    if (existing) return existing;
  } catch { /* generate new */ }
  const id = `dev_${uuidv4().replace(/-/g, "")}`;
  await SecureStore.setItemAsync(DEVICE_KEY, id);
  return id;
}

export async function clearDeviceId(): Promise<void> {
  await SecureStore.deleteItemAsync(DEVICE_KEY);
}
