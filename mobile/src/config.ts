import Constants from "expo-constants";
import { Platform } from "react-native";

// Set your computer's LAN IP in app.config.ts → extra.apiBaseUrl
// Example: http://192.168.29.45:5000/api
const configured = Constants.expoConfig?.extra?.apiBaseUrl as string | undefined;

function defaultDevUrl(): string {
  if (Platform.OS === "android") return "http://10.0.2.2:5000/api";
  return "http://localhost:5000/api";
}

export const API_BASE_URL = configured || defaultDevUrl();
