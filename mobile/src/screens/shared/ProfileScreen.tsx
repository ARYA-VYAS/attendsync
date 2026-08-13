import React, { useCallback, useState } from "react";
import { ScrollView, Alert, View, Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Button from "../../components/Button";
import { getMe, logout } from "../../services/auth";
import type { StudentProfile, TeacherProfile } from "../../types";

function profileFields(profile: StudentProfile | TeacherProfile, role: string): Array<[string, string]> {
  if (role === "student") {
    const p = profile as StudentProfile;
    return [
      ["Roll Number", p.roll_number],
      ["Enrollment", p.enrollment_number],
      ["Class", p.class_name],
      ["Division", p.division],
      ["Branch", p.branch],
      ["Semester", p.semester],
      ["Email", p.college_email],
      ["Phone", p.phone_number],
    ];
  }
  const p = profile as TeacherProfile;
  return [
    ["Faculty ID", p.faculty_id],
    ["Phone", p.phone_number],
  ];
}

export default function ProfileScreen({ onLogout }: { onLogout: () => void }) {
  const [name, setName] = useState("");
  const [fields, setFields] = useState<Array<[string, string]>>([]);

  useFocusEffect(useCallback(() => {
    getMe()
      .then(me => {
        setName(me.name);
        if (me.profile) setFields(profileFields(me.profile, me.role));
      })
      .catch(() => Alert.alert("Error", "Could not load profile."));
  }, []));

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          await logout();
          onLogout();
        },
      },
    ]);
  };

  return (
    <ScrollView className="flex-1 bg-background px-5 py-6">
      <Text className="text-lg font-bold text-text mb-4">PROFILE</Text>
      <Text className="text-xl text-text">{name}</Text>
      {fields.map(([label, val]) => (
        <View key={label} className="mt-3">
          <Text className="text-xs text-muted uppercase">{label}</Text>
          <Text className="text-base text-text">{val}</Text>
        </View>
      ))}
      <View className="mt-10">
        <Button title="Logout" variant="danger" onPress={handleLogout} />
      </View>
    </ScrollView>
  );
}
