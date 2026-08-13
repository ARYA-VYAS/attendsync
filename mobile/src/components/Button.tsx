import React from "react";
import { TouchableOpacity, Text, ActivityIndicator, ViewStyle } from "react-native";

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger" | "outline";
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}

export default function Button({ title, onPress, variant = "primary", loading = false, disabled = false, style }: ButtonProps) {
  const bg = variant === "primary" ? "bg-primary" : variant === "secondary" ? "bg-secondary" : variant === "danger" ? "bg-danger" : "bg-transparent border border-primary";
  const text = variant === "outline" ? "text-primary" : "text-white";
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled || loading} className={`${bg} rounded-lg py-3.5 px-6 items-center ${disabled || loading ? "opacity-50" : ""}`} style={style} activeOpacity={0.7}>
      {loading ? <ActivityIndicator color={variant === "outline" ? "#2563EB" : "#fff"} /> : <Text className={`${text} font-semibold text-base`}>{title}</Text>}
    </TouchableOpacity>
  );
}
