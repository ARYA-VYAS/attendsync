import React, { useState } from "react";
import { View, Text, ScrollView, Alert } from "react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Input from "../../components/Input";
import Button from "../../components/Button";
import { login } from "../../services/auth";
import type { RootStackParamList } from "../../types";

export default function LoginScreen({ navigation, onLogin }: { navigation: NativeStackNavigationProp<RootStackParamList, "Login">; onLogin: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) { Alert.alert("Error", "Please enter email and password."); return; }
    setLoading(true);
    try { await login(email.trim(), password); onLogin(); }
    catch (e) { Alert.alert("Login Failed", e instanceof Error ? e.message : "Invalid credentials"); }
    finally { setLoading(false); }
  };

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="px-6 py-12">
      <Text className="text-3xl font-bold text-text text-center mb-2">AttendSync</Text>
      <Text className="text-secondary text-center mb-10">Classroom Attendance</Text>
      <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry />
      <Button title="Sign In" onPress={handleLogin} loading={loading} />
      <View className="mt-8">
        <Button title="Register as Student" variant="outline" onPress={() => navigation.navigate("StudentRegister")} />
        <View className="h-3" />
        <Button title="Register as Teacher" variant="outline" onPress={() => navigation.navigate("TeacherRegister")} />
      </View>
    </ScrollView>
  );
}
