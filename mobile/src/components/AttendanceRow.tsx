import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import type { AttendanceRecord } from "../types";

export default function AttendanceRow({ record, onPress }: { record: AttendanceRecord; onPress?: () => void }) {
  const time = new Date(record.marked_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const content = (
    <View className="border-b border-border py-3 px-1">
      <Text className="text-2xl font-bold text-text">{record.roll_number}</Text>
      <Text className="text-base text-text mt-0.5">{record.student_name}</Text>
      <Text className="text-sm text-secondary">Enrollment: {record.enrollment_number}</Text>
      <Text className="text-xs text-muted mt-0.5">{time}</Text>
    </View>
  );
  return onPress ? <TouchableOpacity onPress={onPress} activeOpacity={0.6}>{content}</TouchableOpacity> : content;
}
