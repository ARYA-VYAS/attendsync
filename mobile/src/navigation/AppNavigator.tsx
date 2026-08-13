import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Text } from "react-native";

import LoginScreen from "../screens/auth/LoginScreen";
import StudentRegisterScreen from "../screens/auth/StudentRegisterScreen";
import TeacherRegisterScreen from "../screens/auth/TeacherRegisterScreen";
import StudentHomeScreen from "../screens/student/StudentHomeScreen";
import AttendanceScreen from "../screens/student/AttendanceScreen";
import AttendanceHistoryScreen from "../screens/student/AttendanceHistoryScreen";
import SessionDetailsScreen from "../screens/student/SessionDetailsScreen";
import TeacherHomeScreen from "../screens/teacher/TeacherHomeScreen";
import TeacherSessionsScreen from "../screens/teacher/TeacherSessionsScreen";
import CreateSessionScreen from "../screens/teacher/CreateSessionScreen";
import TeacherSessionScreen from "../screens/teacher/TeacherSessionScreen";
import StudentDetailsScreen from "../screens/teacher/StudentDetailsScreen";
import ProfileScreen from "../screens/shared/ProfileScreen";
import type { RootStackParamList, StudentTabParamList, TeacherTabParamList } from "../types";

const Stack = createNativeStackNavigator<RootStackParamList>();
const StudentTab = createBottomTabNavigator<StudentTabParamList>();
const TeacherTab = createBottomTabNavigator<TeacherTabParamList>();

function TabLabel({ label, focused }: { label: string; focused: boolean }) {
  return (
    <Text style={{ fontSize: 11, color: focused ? "#2563EB" : "#94A3B8", fontWeight: focused ? "600" : "400" }}>
      {label}
    </Text>
  );
}

function StudentTabs({ onLogout }: { onLogout: () => void }) {
  return (
    <StudentTab.Navigator screenOptions={{ headerStyle: { backgroundColor: "#F8FAFC" }, tabBarActiveTintColor: "#2563EB" }}>
      <StudentTab.Screen name="StudentHome" component={StudentHomeScreen} options={{ title: "Home", tabBarLabel: ({ focused }) => <TabLabel label="Home" focused={focused} /> }} />
      <StudentTab.Screen name="AttendanceScreen" component={AttendanceScreen} options={{ title: "Attendance", tabBarLabel: ({ focused }) => <TabLabel label="Attendance" focused={focused} /> }} />
      <StudentTab.Screen name="AttendanceHistory" component={AttendanceHistoryScreen} options={{ title: "History", tabBarLabel: ({ focused }) => <TabLabel label="History" focused={focused} /> }} />
      <StudentTab.Screen name="Profile" options={{ title: "Profile", tabBarLabel: ({ focused }) => <TabLabel label="Profile" focused={focused} /> }}>
        {() => <ProfileScreen onLogout={onLogout} />}
      </StudentTab.Screen>
    </StudentTab.Navigator>
  );
}

function TeacherTabs({ onLogout }: { onLogout: () => void }) {
  return (
    <TeacherTab.Navigator screenOptions={{ headerStyle: { backgroundColor: "#F8FAFC" }, tabBarActiveTintColor: "#2563EB" }}>
      <TeacherTab.Screen name="TeacherHome" component={TeacherHomeScreen} options={{ title: "Home", tabBarLabel: ({ focused }) => <TabLabel label="Home" focused={focused} /> }} />
      <TeacherTab.Screen name="Sessions" component={TeacherSessionsScreen} options={{ title: "Sessions", tabBarLabel: ({ focused }) => <TabLabel label="Sessions" focused={focused} /> }} />
      <TeacherTab.Screen name="Profile" options={{ title: "Profile", tabBarLabel: ({ focused }) => <TabLabel label="Profile" focused={focused} /> }}>
        {() => <ProfileScreen onLogout={onLogout} />}
      </TeacherTab.Screen>
    </TeacherTab.Navigator>
  );
}

export default function AppNavigator({
  isAuthenticated,
  userRole,
  onLogin,
  onLogout,
}: {
  isAuthenticated: boolean;
  userRole: "student" | "teacher" | null;
  onLogin: () => void;
  onLogout: () => void;
}) {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: "#F8FAFC" } }}>
        {!isAuthenticated ? (
          <>
            <Stack.Screen name="Login" options={{ headerShown: false }}>
              {props => <LoginScreen {...props} onLogin={onLogin} />}
            </Stack.Screen>
            <Stack.Screen name="StudentRegister" options={{ title: "Student Registration" }}>
              {props => <StudentRegisterScreen {...props} onLogin={onLogin} />}
            </Stack.Screen>
            <Stack.Screen name="TeacherRegister" options={{ title: "Teacher Registration" }}>
              {props => <TeacherRegisterScreen {...props} onLogin={onLogin} />}
            </Stack.Screen>
          </>
        ) : userRole === "student" ? (
          <>
            <Stack.Screen name="StudentTabs" options={{ headerShown: false }}>
              {() => <StudentTabs onLogout={onLogout} />}
            </Stack.Screen>
            <Stack.Screen name="SessionDetails" component={SessionDetailsScreen} options={{ title: "Session" }} />
          </>
        ) : (
          <>
            <Stack.Screen name="TeacherTabs" options={{ headerShown: false }}>
              {() => <TeacherTabs onLogout={onLogout} />}
            </Stack.Screen>
            <Stack.Screen name="CreateSession" component={CreateSessionScreen} options={{ title: "Create Session" }} />
            <Stack.Screen name="TeacherSession" component={TeacherSessionScreen} options={{ title: "Active Session" }} />
            <Stack.Screen name="StudentDetails" component={StudentDetailsScreen} options={{ title: "Student Details" }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
