import React, { useState } from "react";
import { ScrollView, Alert } from "react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Input from "../../components/Input";
import Button from "../../components/Button";
import { registerStudent } from "../../services/auth";
import type { RootStackParamList } from "../../types";

export default function StudentRegisterScreen({ navigation, onLogin }: { navigation: NativeStackNavigationProp<RootStackParamList, "StudentRegister">; onLogin: () => void }) {
  const [form, setForm] = useState({ full_name: "", enrollment_number: "", roll_number: "", class_name: "", division: "", branch: "", semester: "", academic_year: "", personal_email: "", college_email: "", phone_number: "", home_location: "", password: "", confirm_password: "" });
  const [loading, setLoading] = useState(false);
  const update = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleRegister = async () => {
    const required = ["full_name", "enrollment_number", "roll_number", "class_name", "division", "branch", "semester", "academic_year", "college_email", "phone_number", "password"] as const;
    for (const key of required) {
      if (!form[key].trim()) {
        Alert.alert("Missing field", `Please fill in ${key.replace(/_/g, " ")}.`);
        return;
      }
    }
    if (form.password.length < 8) { Alert.alert("Error", "Password must be at least 8 characters."); return; }
    if (form.password !== form.confirm_password) { Alert.alert("Error", "Passwords do not match."); return; }
    setLoading(true);
    try { const { confirm_password, ...data } = form; await registerStudent(data); onLogin(); }
    catch (e) { Alert.alert("Registration Failed", e instanceof Error ? e.message : "Could not register"); }
    finally { setLoading(false); }
  };

  return (
    <ScrollView className="flex-1 bg-background px-6 py-6">
      {(["full_name", "enrollment_number", "roll_number", "class_name", "division", "branch", "semester", "academic_year"] as const).map(k => (
        <Input key={k} label={k.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())} value={form[k]} onChangeText={v => update(k, v)} />
      ))}
      <Input label="Personal Email" value={form.personal_email} onChangeText={v => update("personal_email", v)} keyboardType="email-address" autoCapitalize="none" />
      <Input label="College Email" value={form.college_email} onChangeText={v => update("college_email", v)} keyboardType="email-address" autoCapitalize="none" />
      <Input label="Phone Number" value={form.phone_number} onChangeText={v => update("phone_number", v)} keyboardType="phone-pad" />
      <Input label="Home Location" value={form.home_location} onChangeText={v => update("home_location", v)} />
      <Input label="Password" value={form.password} onChangeText={v => update("password", v)} secureTextEntry />
      <Input label="Confirm Password" value={form.confirm_password} onChangeText={v => update("confirm_password", v)} secureTextEntry />
      <Button title="Register" onPress={handleRegister} loading={loading} />
      <Button title="Back to Login" variant="outline" onPress={() => navigation.goBack()} style={{ marginTop: 12, marginBottom: 40 }} />
    </ScrollView>
  );
}
