export type UserRole = "student" | "teacher";

export interface User {
  id: string;
  role: UserRole;
  name: string;
  email?: string;
}

export interface StudentProfile {
  full_name: string;
  enrollment_number: string;
  roll_number: string;
  class_name: string;
  division: string;
  branch: string;
  semester: string;
  academic_year: string;
  personal_email: string;
  college_email: string;
  phone_number: string;
  home_location: string;
}

export interface TeacherProfile {
  full_name: string;
  faculty_id: string;
  phone_number: string;
}

export interface AuthUser extends User {
  profile?: StudentProfile | TeacherProfile;
}

export interface Session {
  session_uuid: string;
  subject_name: string;
  teacher_name: string;
  class_name: string;
  division: string;
  branch: string;
  semester: string;
  started_at: string;
  expires_at: string;
  status: "active" | "closed" | "expired";
  remaining_seconds: number;
  already_marked?: boolean;
  ble_identifier?: string;
  present_count?: number;
}

export interface AttendanceRecord {
  roll_number: string;
  enrollment_number: string;
  student_name: string;
  class_name: string;
  division: string;
  marked_at: string;
  student_uuid: string;
}

export interface AttendanceHistoryItem {
  subject_name: string;
  status: string;
  marked_at: string;
  teacher_name: string;
  class_name: string;
  division: string;
}

export interface StudentDetails {
  roll_number: string;
  name: string;
  enrollment_number: string;
  phone_number: string;
  class_name: string;
  division: string;
  branch: string;
  marked_at: string;
}

export interface ApiError {
  error: { code: string; message: string };
}

export type RootStackParamList = {
  Login: undefined;
  StudentRegister: undefined;
  TeacherRegister: undefined;
  StudentTabs: undefined;
  TeacherTabs: undefined;
  SessionDetails: { sessionUuid: string };
  CreateSession: undefined;
  TeacherSession: { sessionUuid: string; bleIdentifier: string };
  StudentDetails: { sessionUuid: string; studentUuid: string };
};

export type StudentTabParamList = {
  StudentHome: undefined;
  AttendanceScreen: undefined;
  AttendanceHistory: undefined;
  Profile: undefined;
};

export type TeacherTabParamList = {
  TeacherHome: undefined;
  Sessions: undefined;
  Profile: undefined;
};

export const BLE_SERVICE_UUID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";
