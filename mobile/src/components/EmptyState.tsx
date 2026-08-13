import React from "react";
import { View, Text } from "react-native";

export default function EmptyState({ title, message }: { title: string; message?: string }) {
  return (
    <View className="py-12 items-center">
      <Text className="text-lg font-medium text-secondary">{title}</Text>
      {message ? <Text className="text-sm text-muted mt-2 text-center px-8">{message}</Text> : null}
    </View>
  );
}
