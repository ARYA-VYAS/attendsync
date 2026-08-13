import React from "react";
import { View, ActivityIndicator, Text } from "react-native";

export default function Loading({ message = "Loading..." }: { message?: string }) {
  return (
    <View className="flex-1 justify-center items-center bg-background">
      <ActivityIndicator size="large" color="#2563EB" />
      <Text className="text-secondary mt-3">{message}</Text>
    </View>
  );
}
