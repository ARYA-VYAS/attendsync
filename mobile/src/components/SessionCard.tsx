import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import type { Session } from "../types";
import { formatRemaining } from "../services/ble";

interface SessionCardProps { session: Session; onEnter?: () => void; showEnter?: boolean; }

export default function SessionCard({ session, onEnter, showEnter = true }: SessionCardProps) {
  const isActive = session.status === "active" && session.remaining_seconds > 0;
  return (
    <View className="bg-surface border border-border rounded-xl p-4 mb-3">
      <Text className="text-lg font-bold text-text">{session.subject_name}</Text>
      <Text className="text-secondary text-sm mt-1">{session.teacher_name}</Text>
      <Text className="text-secondary text-sm">{session.class_name} • Division {session.division}</Text>
      {isActive ? <Text className="text-primary font-medium text-sm mt-2">{formatRemaining(session.remaining_seconds)} remaining</Text> : <Text className="text-muted text-sm mt-2">Session closed</Text>}
      {session.already_marked && <Text className="text-success font-medium text-sm mt-1">✓ Already marked</Text>}
      {showEnter && isActive && !session.already_marked && onEnter && (
        <TouchableOpacity onPress={onEnter} className="bg-primary rounded-lg py-2.5 mt-3 items-center">
          <Text className="text-white font-semibold">ENTER SESSION</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
