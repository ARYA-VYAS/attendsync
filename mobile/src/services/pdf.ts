import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { api } from "./api";

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export async function downloadAndSharePdf(sessionUuid: string, subjectName: string): Promise<void> {
  const buffer = await api.downloadPdf(`/sessions/${sessionUuid}/pdf`);
  const base64 = arrayBufferToBase64(buffer);
  const fileName = `attendance_${subjectName.replace(/\s+/g, "_")}.pdf`;
  const path = `${FileSystem.cacheDirectory}${fileName}`;
  await FileSystem.writeAsStringAsync(path, base64, { encoding: FileSystem.EncodingType.Base64 });
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing is not available on this device.");
  await Sharing.shareAsync(path, { mimeType: "application/pdf", dialogTitle: "Export Attendance PDF" });
}
