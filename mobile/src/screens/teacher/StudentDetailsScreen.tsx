import React, { useEffect, useState } from "react";
import { View, Text, ScrollView } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import Loading from "../../components/Loading";
import EmptyState from "../../components/EmptyState";
import Button from "../../components/Button";
import { api } from "../../services/api";
import type { StudentDetails, RootStackParamList } from "../../types";

export default function StudentDetailsScreen() {
  const { sessionUuid, studentUuid } = useRoute<RouteProp<RootStackParamList, "StudentDetails">>().params;
  const navigation = useNavigation();
  const [details, setDetails] = useState<StudentDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<StudentDetails>(`/sessions/${sessionUuid}/student/${studentUuid}`)
      .then(setDetails)
      .catch(e => setError(e instanceof Error ? e.message : "Could not load student"))
      .finally(() => setLoading(false));
  }, [sessionUuid, studentUuid]);

  if (loading) return <Loading />;
  if (error || !details) {
    return (
      <View className="flex-1 bg-background px-6 py-8 justify-center">
        <EmptyState title="Student unavailable" message={error || "Student not found."} />
        <Button title="Go Back" variant="outline" onPress={() => navigation.goBack()} style={{ marginTop: 24 }} />
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-background px-6 py-8">
      <Text className="text-lg font-bold text-text mb-6">STUDENT DETAILS</Text>
      <Text className="text-xs text-muted uppercase">Roll Number</Text>
      <Text className="text-3xl font-bold text-text mt-1 mb-5">{details.roll_number}</Text>
      {[["Name", details.name], ["Enrollment Number", details.enrollment_number], ["Phone", details.phone_number], ["Class", details.class_name], ["Division", details.division], ["Marked At", new Date(details.marked_at).toLocaleTimeString()]].map(([l, v]) => (
        <View key={l} className="mb-4"><Text className="text-xs text-muted uppercase">{l}</Text><Text className="text-base text-text mt-1">{v}</Text></View>
      ))}
    </ScrollView>
  );
}
