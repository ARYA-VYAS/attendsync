import React, { useCallback, useState } from "react";
import { Text, ScrollView, RefreshControl } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import SessionCard from "../../components/SessionCard";
import EmptyState from "../../components/EmptyState";
import Loading from "../../components/Loading";
import { api } from "../../services/api";
import { getMe } from "../../services/auth";
import type { Session, StudentProfile, RootStackParamList } from "../../types";

export default function StudentHomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const me = await getMe();
      setProfile(me.profile as StudentProfile);
      const data = await api.get<{ sessions: Session[] }>("/sessions/active");
      setSessions(data.sessions.filter(s => s.status === "active" && s.remaining_seconds > 0));
    } catch { /* ignore */ } finally { setLoading(false); setRefreshing(false); }
  };

  useFocusEffect(useCallback(() => { load(); }, []));
  if (loading) return <Loading />;

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="px-5 py-6" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
      <Text className="text-2xl font-bold text-text">AttendSync</Text>
      <Text className="text-lg text-text mt-2">Hello, {profile?.full_name || "Student"}</Text>
      <Text className="text-secondary mt-1">Roll Number: {profile?.roll_number}</Text>
      <Text className="text-secondary">{profile?.class_name} • Division {profile?.division}</Text>
      <Text className="text-lg font-bold text-text mt-8 mb-3">ATTENDANCE</Text>
      <Text className="text-secondary text-sm mb-4">Currently Open Sessions</Text>
      {sessions.length === 0 ? <EmptyState title="No open sessions" message="Scan or refresh to find active sessions." /> : sessions.map(s => (
        <SessionCard key={s.session_uuid} session={s} onEnter={() => navigation.navigate("SessionDetails", { sessionUuid: s.session_uuid })} />
      ))}
    </ScrollView>
  );
}
