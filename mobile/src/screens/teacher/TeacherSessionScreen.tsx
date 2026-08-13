import React, { useEffect, useRef, useState } from "react";
import { View, Text, FlatList, Alert } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Button from "../../components/Button";
import AttendanceRow from "../../components/AttendanceRow";
import Loading from "../../components/Loading";
import EmptyState from "../../components/EmptyState";
import { api } from "../../services/api";
import { stopAdvertising, formatRemaining } from "../../services/ble";
import { downloadAndSharePdf } from "../../services/pdf";
import type { Session, AttendanceRecord, RootStackParamList } from "../../types";

export default function TeacherSessionScreen() {
  const { sessionUuid } = useRoute<RouteProp<RootStackParamList, "TeacherSession">>().params;
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [session, setSession] = useState<Session | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const poll = async () => {
    try {
      const data = await api.get<{ session: Session; records: AttendanceRecord[] }>(`/sessions/${sessionUuid}/attendance`);
      setSession(data.session);
      setRecords(data.records);
      setError("");
      if (data.session.status !== "active" || data.session.remaining_seconds <= 0) {
        if (pollRef.current) clearInterval(pollRef.current);
        stopAdvertising();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load session");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    poll();
    pollRef.current = setInterval(poll, 2500);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      stopAdvertising();
    };
  }, [sessionUuid]);

  const handleClose = async () => {
    try {
      await api.post(`/sessions/${sessionUuid}/close`);
      stopAdvertising();
      await poll();
    } catch (e) {
      Alert.alert("Failed", e instanceof Error ? e.message : "Could not close session");
    }
  };

  if (loading) return <Loading />;
  if (error || !session) {
    return (
      <View className="flex-1 bg-background px-6 py-8 justify-center">
        <EmptyState title="Session unavailable" message={error || "Could not load session."} />
        <Button title="Go Back" variant="outline" onPress={() => navigation.goBack()} style={{ marginTop: 24 }} />
      </View>
    );
  }

  const isActive = session.status === "active" && session.remaining_seconds > 0;

  return (
    <View className="flex-1 bg-background">
      <View className="px-5 pt-6 pb-4 border-b border-border">
        <Text className="text-2xl font-bold text-text">{session.subject_name}</Text>
        <Text className="text-secondary mt-1">Teacher: {session.teacher_name}</Text>
        <Text className="text-lg font-semibold text-text mt-3">{isActive ? "ACTIVE" : "SESSION CLOSED"}</Text>
        {isActive && <Text className="text-primary font-medium">{formatRemaining(session.remaining_seconds)} remaining</Text>}
        <Text className="text-lg font-bold text-text mt-2">Present: {records.length}</Text>
        {isActive ? (
          <View className="mt-4"><Button title="END SESSION" variant="danger" onPress={handleClose} /></View>
        ) : (
          <View className="mt-4">
            <Button
              title="EXPORT ATTENDANCE PDF"
              loading={exporting}
              onPress={async () => {
                setExporting(true);
                try {
                  await downloadAndSharePdf(sessionUuid, session.subject_name);
                } catch (e) {
                  Alert.alert("Export Failed", e instanceof Error ? e.message : "Failed");
                } finally {
                  setExporting(false);
                }
              }}
            />
          </View>
        )}
      </View>
      <FlatList
        data={records}
        keyExtractor={item => `${item.student_uuid}-${item.marked_at}`}
        contentContainerClassName="px-5"
        renderItem={({ item }) => (
          <AttendanceRow
            record={item}
            onPress={!isActive ? () => navigation.navigate("StudentDetails", { sessionUuid, studentUuid: item.student_uuid }) : undefined}
          />
        )}
        ListEmptyComponent={<Text className="text-muted text-center py-8">Waiting for students...</Text>}
      />
    </View>
  );
}
