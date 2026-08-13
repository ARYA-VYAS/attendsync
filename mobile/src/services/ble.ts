import { Platform, PermissionsAndroid } from "react-native";
import { BLE_SERVICE_UUID } from "../types";
import { api } from "./api";
import type { Session } from "../types";

type BleManagerLike = {
  state: () => Promise<string>;
  startDeviceScan: (
    uuids: string[] | null,
    options: { allowDuplicates: boolean },
    listener: (error: Error | null, device: { manufacturerData?: string | null; localName?: string | null; name?: string | null } | null) => void,
  ) => void;
  stopDeviceScan: () => void;
  destroy?: () => void;
};

let manager: BleManagerLike | null = null;
let bleAvailable: boolean | null = null;

function getBleManager(): BleManagerLike | null {
  if (bleAvailable === false) return null;
  if (manager) return manager;

  try {
    // Native BLE module is NOT available in Expo Go.
    // Only works in a custom native/dev build.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const blePlx = require("react-native-ble-plx");
    if (!blePlx?.BleManager) {
      bleAvailable = false;
      return null;
    }
    manager = new blePlx.BleManager();
    bleAvailable = true;
    return manager;
  } catch {
    bleAvailable = false;
    manager = null;
    return null;
  }
}

export function isBleSupported(): boolean {
  return getBleManager() !== null;
}

export async function requestBlePermissions(): Promise<boolean> {
  if (Platform.OS === "android") {
    const apiLevel = Platform.Version;
    if (typeof apiLevel === "number" && apiLevel >= 31) {
      const results = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      ]);
      return Object.values(results).every(r => r === PermissionsAndroid.RESULTS.GRANTED);
    }
    const loc = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    return loc === PermissionsAndroid.RESULTS.GRANTED;
  }
  return true;
}

export async function checkBluetoothState(): Promise<{ ok: boolean; message?: string }> {
  const ble = getBleManager();
  if (!ble) {
    return {
      ok: false,
      message: "Bluetooth scanning is not available in Expo Go. Showing open sessions from the server instead.",
    };
  }

  try {
    const state = await ble.state();
    if (state === "PoweredOff") {
      return { ok: false, message: "Bluetooth is turned off. Enable Bluetooth and try again." };
    }
    if (state === "Unsupported") {
      return { ok: false, message: "Bluetooth LE is not supported on this device." };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "Bluetooth unavailable. Showing open sessions from the server instead.",
    };
  }
}

export type ScanCallback = (session: Session) => void;

let pollingTimer: ReturnType<typeof setInterval> | null = null;
const discoveredTokens = new Set<string>();

/**
 * Discover sessions.
 * - If BLE native module exists: scan nearby advertisements.
 * - Otherwise (Expo Go): poll GET /api/sessions/active from Flask.
 */
export async function startScan(onSessionFound: ScanCallback): Promise<void> {
  discoveredTokens.clear();
  stopScan();

  const btState = await checkBluetoothState();
  const ble = getBleManager();

  // Expo Go / no native BLE → use server active sessions
  if (!ble || !btState.ok) {
    const loadActive = async () => {
      try {
        const data = await api.get<{ sessions: Session[] }>("/sessions/active");
        data.sessions
          .filter(s => s.status === "active" && s.remaining_seconds > 0)
          .forEach(onSessionFound);
      } catch {
        // ignore network errors while polling
      }
    };
    await loadActive();
    pollingTimer = setInterval(loadActive, 3000);
    return;
  }

  if (!(await requestBlePermissions())) {
    throw new Error("Bluetooth permission is required.");
  }

  ble.startDeviceScan([BLE_SERVICE_UUID], { allowDuplicates: false }, async (error, device) => {
    if (error || !device) return;
    const token = extractBleToken(device);
    if (!token || discoveredTokens.has(token)) return;
    discoveredTokens.add(token);
    try {
      onSessionFound(await api.get<Session>(`/sessions/by-ble/${token}`));
    } catch {
      // expired or invalid
    }
  });
}

function extractBleToken(device: {
  manufacturerData?: string | null;
  localName?: string | null;
  name?: string | null;
}): string | null {
  if (device.localName?.startsWith("AS:")) return device.localName.slice(3);
  if (device.name?.startsWith("AS:")) return device.name.slice(3);
  return null;
}

export function stopScan(): void {
  try {
    getBleManager()?.stopDeviceScan();
  } catch {
    // ignore
  }
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
  }
}

let advertising = false;

export async function startAdvertising(_bleIdentifier: string): Promise<void> {
  advertising = false;
}

export async function stopAdvertising(): Promise<void> {
  advertising = false;
}

export function formatRemaining(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}
