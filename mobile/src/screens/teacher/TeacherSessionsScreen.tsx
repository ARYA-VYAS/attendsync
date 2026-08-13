import React, { useCallback, useState } from "react";
import { FlatList, View, Text, RefreshControl, TouchableOpacity } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import EmptyState from "../../components/EmptyState";
import Loading from "../../components/Loading";
import { api } from "../../services/api";
import { formatRemaining } from "../../services/ble";
import type { Session, RootStackParamList } from "../../types";

export default function TeacherSessionsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try { const data = await api.get<{ items: Session[] }>("/sessions/teacher?page=1&per_page=20"); setSessions(data.items); }
    catch { /* ignore */ } finally { setLoading(false); setRefreshing(false); }
  };

  useFocusEffect(useCallback(() => { load(); }, []));
  if (loading) return <Loading />;

  return (
    <View className="flex-1 bg-background">
      <Text className="text-lg font-bold text-text px-5 pt-6 pb-3">SESSIONS</Text>
      <FlatList data={sessions} keyExtractor={item => item.session_uuid} contentContainerClassName="px-5 pb-6"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        ListEmptyComponent={<EmptyState title="No sessions yet" />}
        renderItem={({ item }) => {
          const isActive = item.status === "active" && item.remaining_seconds > 0;
          return (
            <TouchableOpacity className="bg-surface border border-border rounded-xl p-4 mb-3" onPress={() => navigation.navigate("TeacherSession", { sessionUuid: item.session_uuid, bleIdentifier: item.ble_identifier || "" })}>
              <Text className="text-lg font-bold text-text">{item.subject_name}</Text>
              <Text className="text-secondary text-sm mt-1">{item.class_name} • {item.division}</Text>
              <Text className="text-sm mt-2">{isActive ? <Text className="text-primary">{formatRemaining(item.remaining_seconds)} remaining</Text> : <Text className="text-muted">{item.status.toUpperCase()}</Text>}</Text>
              <Text className="text-secondary text-sm mt-1">Present: {item.present_count ?? 0}</Text>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}
