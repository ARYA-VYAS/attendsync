import React, { useCallback, useState } from "react";
import { Text, ScrollView, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Button from "../../components/Button";
import Loading from "../../components/Loading";
import { getMe } from "../../services/auth";
import type { TeacherProfile, RootStackParamList } from "../../types";

export default function TeacherHomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => {
    getMe()
      .then(me => {
        if (me.role === "teacher" && me.profile) setProfile(me.profile as TeacherProfile);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []));

  if (loading) return <Loading />;

  return (
    <ScrollView className="flex-1 bg-background px-5 py-6">
      <Text className="text-2xl font-bold text-text">AttendSync</Text>
      <Text className="text-lg text-text mt-2">Hello, {profile?.full_name || "Teacher"}</Text>
      <Text className="text-secondary mt-1">Faculty ID: {profile?.faculty_id || "—"}</Text>
      <View className="mt-10">
        <Button title="CREATE ATTENDANCE SESSION" onPress={() => navigation.navigate("CreateSession")} />
      </View>
    </ScrollView>
  );
}
