import { ExpoConfig, ConfigContext } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "AttendSync",
  slug: "attendsync",
  version: "1.0.0",
  orientation: "portrait",
  scheme: "attendsync",
  userInterfaceStyle: "light",
  newArchEnabled: true,
  ios: {
    supportsTablet: false,
    bundleIdentifier: "com.attendsync.app",
    infoPlist: {
      NSBluetoothAlwaysUsageDescription:
        "AttendSync uses Bluetooth to discover and broadcast classroom attendance sessions.",
      NSLocationWhenInUseUsageDescription:
        "Location permission is required for Bluetooth scanning on some devices.",
    },
  },
  android: {
    package: "com.attendsync.app",
    permissions: [
      "android.permission.BLUETOOTH",
      "android.permission.BLUETOOTH_ADMIN",
      "android.permission.BLUETOOTH_SCAN",
      "android.permission.BLUETOOTH_CONNECT",
      "android.permission.BLUETOOTH_ADVERTISE",
      "android.permission.ACCESS_FINE_LOCATION",
      "android.permission.INTERNET",
    ],
  },
  plugins: [
    "expo-secure-store",
    [
      "react-native-ble-plx",
      {
        isBackgroundEnabled: false,
        modes: ["central", "peripheral"],
        bluetoothAlwaysPermission:
          "Allow AttendSync to use Bluetooth for classroom attendance sessions.",
      },
    ],
  ],
  extra: {
    apiBaseUrl: "http://192.168.29.45:5000/api",
  },
});
