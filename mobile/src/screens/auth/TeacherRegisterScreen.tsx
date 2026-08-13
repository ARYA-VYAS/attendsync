import React, { useState } from "react";
import { ScrollView, Alert } from "react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Input from "../../components/Input";
import Button from "../../components/Button";
import { registerTeacher } from "../../services/auth";
import type { RootStackParamList } from "../../types";

export default function TeacherRegisterScreen({ navigation, onLogin }: { navigation: NativeStackNavigationProp<RootStackParamList, "TeacherRegister">; onLogin: () => void }) {
  const [form, setForm] = useState({ full_name: "", faculty_id: "", email: "", phone_number: "", password: "", confirm_password: "" });
  const [loading, setLoading] = useState(false);
  const update = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleRegister = async () => {
    const required = ["full_name", "faculty_id", "email", "phone_number", "password"] as const;
    for (const key of required) {
      if (!form[key].trim()) {
        Alert.alert("Missing field", `Please fill in ${key.replace(/_/g, " ")}.`);
        return;
      }
    }
    if (form.password.length < 8) { Alert.alert("Error", "Password must be at least 8 characters."); return; }
    if (form.password !== form.confirm_password) { Alert.alert("Error", "Passwords do not match."); return; }
    setLoading(true);
    try { const { confirm_password, ...data } = form; await registerTeacher(data); onLogin(); }
    catch (e) { Alert.alert("Registration Failed", e instanceof Error ? e.message : "Could not register"); }
    finally { setLoading(false); }
  };

  return (
    <ScrollView className="flex-1 bg-background px-6 py-6">
      <Input label="Full Name" value={form.full_name} onChangeText={v => update("full_name", v)} />
      <Input label="Faculty / Employee ID" value={form.faculty_id} onChangeText={v => update("faculty_id", v)} />
      <Input label="Email" value={form.email} onChangeText={v => update("email", v)} keyboardType="email-address" autoCapitalize="none" />
      <Input label="Phone Number" value={form.phone_number} onChangeText={v => update("phone_number", v)} keyboardType="phone-pad" />
      <Input label="Password" value={form.password} onChangeText={v => update("password", v)} secureTextEntry />
      <Input label="Confirm Password" value={form.confirm_password} onChangeText={v => update("confirm_password", v)} secureTextEntry />
      <Button title="Register" onPress={handleRegister} loading={loading} />
      <Button title="Back to Login" variant="outline" onPress={() => navigation.goBack()} style={{ marginTop: 12, marginBottom: 40 }} />
    </ScrollView>
  );
}
