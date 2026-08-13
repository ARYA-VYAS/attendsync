import React from "react";
import { View, Text, TextInput, TextInputProps } from "react-native";

interface InputProps extends TextInputProps { label: string; error?: string; }

export default function Input({ label, error, ...props }: InputProps) {
  return (
    <View className="mb-4">
      <Text className="text-sm font-medium text-text mb-1.5">{label}</Text>
      <TextInput className="border border-border rounded-lg px-4 py-3 text-base text-text bg-surface" placeholderTextColor="#94A3B8" {...props} />
      {error ? <Text className="text-danger text-xs mt-1">{error}</Text> : null}
    </View>
  );
}
