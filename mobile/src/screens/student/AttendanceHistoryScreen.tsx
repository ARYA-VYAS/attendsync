import React, { useCallback, useState } from "react";
import { FlatList, View, Text, RefreshControl } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import EmptyState from "../../components/EmptyState";
import Loading from "../../components/Loading";
import { api } from "../../services/api";
import type { AttendanceHistoryItem } from "../../types";

export default function AttendanceHistoryScreen() {
  const [items, setItems] = useState<AttendanceHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async (pageNum = 1, append = false) => {
    try {
      const data = await api.get<{ items: AttendanceHistoryItem[]; pages: number }>(`/student/attendance-history?page=${pageNum}&per_page=20`);
      setItems(prev => append ? [...prev, ...data.items] : data.items);
      setHasMore(pageNum < data.pages);
      setPage(pageNum);
    } catch { /* ignore */ } finally { setLoading(false); setRefreshing(false); }
  };

  useFocusEffect(useCallback(() => { load(1); }, []));
  if (loading) return <Loading />;

  return (
    <View className="flex-1 bg-background">
      <Text className="text-lg font-bold text-text px-5 pt-6 pb-3">MY ATTENDANCE HISTORY</Text>
      <FlatList data={items} keyExtractor={(item, i) => `${item.subject_name}-${item.marked_at}-${i}`} contentContainerClassName="px-5 pb-6"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(1); }} />}
        ListEmptyComponent={<EmptyState title="No attendance history yet" />}
        onEndReached={() => { if (hasMore) load(page + 1, true); }} onEndReachedThreshold={0.3}
        renderItem={({ item }) => {
          const date = new Date(item.marked_at);
          return (
            <View className="border-b border-border py-4">
              <Text className="text-base font-semibold text-text">{item.subject_name}</Text>
              <Text className="text-success text-sm mt-0.5">{item.status}</Text>
              <Text className="text-secondary text-sm mt-1">{date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</Text>
            </View>
          );
        }}
      />
    </View>
  );
}
