import React, { useCallback, useEffect, useState } from "react";
import { View, Text, Alert } from "react-native";
import { RouteProp, useRoute, useFocusEffect, useNavigation } from "@react-navigation/native";
import Button from "../../components/Button";
import Loading from "../../components/Loading";
import EmptyState from "../../components/EmptyState";
import { api } from "../../services/api";
import { getDeviceId } from "../../services/storage";
import { formatRemaining } from "../../services/ble";
import type { Session, RootStackParamList } from "../../types";

export default function SessionDetailsScreen() {
  const { sessionUuid } = useRoute<RouteProp<RootStackParamList, "SessionDetails">>().params;
  const navigation = useNavigation();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [marking, setMarking] = useState(false);
  const [marked, setMarked] = useState(false);
  const [markedAt, setMarkedAt] = useState("");

  const loadSession = async () => {
    setError("");
    try {
      const data = await api.get<Session>(`/sessions/${sessionUuid}`);
      setSession(data);
      if (data.already_marked) setMarked(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load session");
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { setLoading(true); loadSession(); }, [sessionUuid]));

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const data = await api.get<Session>(`/sessions/${sessionUuid}`);
        setSession(data);
      } catch {
        // ignore transient poll errors
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [sessionUuid]);

  const handleMark = async () => {
    setMarking(true);
    try {
      const result = await api.post<{ marked_at: string; subject_name: string }>("/attendance/mark", {
        session_uuid: sessionUuid,
        device_id: await getDeviceId(),
      });
      setMarked(true);
      setMarkedAt(result.marked_at);
      Alert.alert("✓ Attendance Marked", `Your attendance for ${result.subject_name} has been recorded.`);
    } catch (e) {
      Alert.alert("Failed", e instanceof Error ? e.message : "Could not mark attendance");
    } finally {
      setMarking(false);
    }
  };

  if (loading) return <Loading />;
  if (error || !session) {
    return (
      <View className="flex-1 bg-background px-6 py-8 justify-center">
        <EmptyState title="Session unavailable" message={error || "Session not found."} />
        <Button title="Go Back" variant="outline" onPress={() => navigation.goBack()} style={{ marginTop: 24 }} />
      </View>
    );
  }

  const isActive = session.status === "active" && session.remaining_seconds > 0;

  if (marked) {
    const date = markedAt ? new Date(markedAt) : new Date();
    return (
      <View className="flex-1 bg-background px-6 py-8 items-center justify-center">
        <Text className="text-4xl text-success mb-4">✓</Text>
        <Text className="text-xl font-bold text-text">Attendance Marked</Text>
        <Text className="text-lg text-text mt-4">{session.subject_name}</Text>
        <Text className="text-secondary mt-2">{date.toLocaleDateString()} {date.toLocaleTimeString()}</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background px-6 py-8">
      <Text className="text-2xl font-bold text-text">{session.subject_name}</Text>
      <Text className="text-secondary mt-4">Teacher: {session.teacher_name}</Text>
      <Text className="text-secondary">Class: {session.class_name} • Division: {session.division}</Text>
      <Text className="text-lg font-semibold text-text mt-6">Session: {isActive ? "ACTIVE" : "CLOSED"}</Text>
      {isActive && <Text className="text-primary font-medium">{formatRemaining(session.remaining_seconds)} remaining</Text>}
      {isActive && !session.already_marked && (
        <View className="mt-10"><Button title="MARK ATTENDANCE" onPress={handleMark} loading={marking} /></View>
      )}
      {session.already_marked && <Text className="text-success font-semibold text-lg mt-10">ALREADY MARKED</Text>}
    </View>
  );
}
