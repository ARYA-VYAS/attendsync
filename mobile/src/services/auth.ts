import { api } from "./api";
import { setToken, clearToken, getDeviceId } from "./storage";
import type { AuthUser, StudentProfile, TeacherProfile } from "../types";

export interface LoginResponse {
  token: string;
  user: { id: string; role: string; name: string };
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const data = await api.post<LoginResponse>("/auth/login", { email, password }, false);
  await setToken(data.token);
  return data;
}

export async function logout(): Promise<void> {
  try { await api.post("/auth/logout"); } catch { /* ignore */ }
  await clearToken();
}

export async function getMe(): Promise<AuthUser> {
  return api.get<AuthUser>("/auth/me");
}

export async function registerStudent(data: Record<string, string>): Promise<LoginResponse> {
  const deviceId = await getDeviceId();
  const result = await api.post<LoginResponse>("/auth/student/register", { ...data, device_id: deviceId }, false);
  await setToken(result.token);
  return result;
}

export async function registerTeacher(data: Record<string, string>): Promise<LoginResponse> {
  const result = await api.post<LoginResponse>("/auth/teacher/register", data, false);
  await setToken(result.token);
  return result;
}

export async function getStudentProfile(): Promise<StudentProfile> {
  return api.get<StudentProfile>("/student/profile");
}

export async function updateStudentProfile(data: Partial<StudentProfile>): Promise<StudentProfile> {
  return api.put<StudentProfile>("/student/profile", data);
}

export async function getTeacherProfile(): Promise<TeacherProfile> {
  const me = await getMe();
  return me.profile as TeacherProfile;
}
