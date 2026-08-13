import React, { useState } from "react";
import { ScrollView, Alert } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Input from "../../components/Input";
import Button from "../../components/Button";
import { api } from "../../services/api";
import { getMe } from "../../services/auth";
import { startAdvertising } from "../../services/ble";
import type { Session, RootStackParamList } from "../../types";

export default function CreateSessionScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [form, setForm] = useState({ subject_name: "", teacher_name: "", class_name: "", division: "", branch: "", semester: "" });
  const [loading, setLoading] = useState(false);
  const update = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  React.useEffect(() => { getMe().then(me => setForm(f => ({ ...f, teacher_name: me.name }))).catch(() => {}); }, []);

  const handleStart = async () => {
    if (Object.values(form).some(v => !v.trim())) { Alert.alert("Error", "Please fill all fields."); return; }
    setLoading(true);
    try {
      const session = await api.post<Session>("/sessions", form);
      await startAdvertising(session.ble_identifier || "");
      navigation.replace("TeacherSession", { sessionUuid: session.session_uuid, bleIdentifier: session.ble_identifier || "" });
    } catch (e) { Alert.alert("Failed", e instanceof Error ? e.message : "Could not create session"); }
    finally { setLoading(false); }
  };

  return (
    <ScrollView className="flex-1 bg-background px-5 py-6">
      <Input label="Subject" value={form.subject_name} onChangeText={v => update("subject_name", v)} />
      <Input label="Teacher Name" value={form.teacher_name} onChangeText={v => update("teacher_name", v)} />
      <Input label="Class" value={form.class_name} onChangeText={v => update("class_name", v)} />
      <Input label="Division" value={form.division} onChangeText={v => update("division", v)} />
      <Input label="Branch" value={form.branch} onChangeText={v => update("branch", v)} />
      <Input label="Semester" value={form.semester} onChangeText={v => update("semester", v)} />
      <Button title="START SESSION" onPress={handleStart} loading={loading} />
    </ScrollView>
  );
}
