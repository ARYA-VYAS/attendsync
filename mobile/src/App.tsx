import React, { useCallback, useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "../global.css";
import AppNavigator from "./navigation/AppNavigator";
import Loading from "./components/Loading";
import { getToken } from "./services/storage";
import { getMe } from "./services/auth";
import { api } from "./services/api";
import type { UserRole } from "./types";

export default function App() {
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<UserRole | null>(null);

  const checkAuth = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) { setIsAuthenticated(false); setUserRole(null); return; }
      const me = await getMe();
      setIsAuthenticated(true);
      setUserRole(me.role);
    } catch { setIsAuthenticated(false); setUserRole(null); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    api.setUnauthorizedHandler(() => { setIsAuthenticated(false); setUserRole(null); });
    checkAuth();
  }, [checkAuth]);

  if (loading) return <Loading message="Starting AttendSync..." />;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AppNavigator isAuthenticated={isAuthenticated} userRole={userRole} onLogin={checkAuth} onLogout={() => { setIsAuthenticated(false); setUserRole(null); }} />
    </SafeAreaProvider>
  );
}
