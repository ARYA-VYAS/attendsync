import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, Alert } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Button from "../../components/Button";
import SessionCard from "../../components/SessionCard";
import EmptyState from "../../components/EmptyState";
import { api } from "../../services/api";
import { startScan, stopScan, formatRemaining } from "../../services/ble";
import type { Session, RootStackParamList } from "../../types";

const SCAN_DURATION = 300;

export default function AttendanceScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanRemaining, setScanRemaining] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionMapRef = useRef<Map<string, Session>>(new Map());

  const loadActive = async () => {
    try {
      const data = await api.get<{ sessions: Session[] }>("/sessions/active");
      const active = data.sessions.filter(s => s.status === "active" && s.remaining_seconds > 0);
      setSessions(prev => { const map = new Map(prev.map(s => [s.session_uuid, s])); active.forEach(s => map.set(s.session_uuid, s)); return Array.from(map.values()); });
    } catch { /* ignore */ }
  };

  useFocusEffect(useCallback(() => { loadActive(); return () => { stopScan(); setScanning(false); }; }, []));

  useEffect(() => {
    if (!scanning) return;
    timerRef.current = setInterval(() => setScanRemaining(p => { if (p <= 1) { stopScan(); setScanning(false); return 0; } return p - 1; }), 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [scanning]);

  const handleScan = async () => {
    try {
      sessionMapRef.current.clear();
      setScanRemaining(SCAN_DURATION);
      setScanning(true);
      await startScan(s => { sessionMapRef.current.set(s.session_uuid, s); setSessions(Array.from(sessionMapRef.current.values())); });
    } catch (e) { setScanning(false); Alert.alert("Scan Failed", e instanceof Error ? e.message : "Could not start scan"); }
  };

  return (
    <ScrollView className="flex-1 bg-background px-5 py-6">
      <Text className="text-lg font-bold text-text mb-4">ATTENDANCE</Text>
      {!scanning ? <Button title="FIND OPEN SESSIONS" onPress={handleScan} /> : (
        <View>
          <Button title={`Searching... ${formatRemaining(scanRemaining)}`} onPress={() => { stopScan(); setScanning(false); }} variant="secondary" />
          <Text className="text-muted text-xs text-center mt-2">Looking up active classroom sessions</Text>
        </View>
      )}
      <View className="mt-6">
        {sessions.length === 0 ? (
          <EmptyState
            title={scanning ? "Searching..." : "No sessions found"}
            message={scanning ? "Checking the server for open attendance sessions." : "Ask your teacher to start a session, then tap Find Open Sessions."}
          />
        ) : sessions.map(s => (
          <SessionCard key={s.session_uuid} session={s} onEnter={() => navigation.navigate("SessionDetails", { sessionUuid: s.session_uuid })} />
        ))}
      </View>
    </ScrollView>
  );
}
