import type { SummaryColumnKey, UserRole } from '../config/constants';

export interface CompanyInfo {
  id: string;
  company_name: string;
  address: string | null;
  logo_url: string | null;
  default_timezone: string;
}

export interface OfficeLocation {
  id: string;
  company_id: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  radius_meters: number;
  max_gps_accuracy_meters: number;
  work_start_time: string;
  work_end_time: string;
  late_grace_minutes: number;
}

export interface DepartmentItem {
  id: string;
  name: string;
}

export interface EmployeeProfile {
  id: string;
  employee_code: string | null;
  full_name: string;
  email: string;
  position: string;
  department_id: string | null;
  department_name: string | null;
  office_id: string | null;
  role: UserRole;
  is_remote_allowed: boolean;
  is_active: boolean;
  webauthn_registered: boolean;
}

export interface DailyAttendanceRecord {
  id: string;
  user_id: string;
  work_date: string;
  clock_in_at: string | null;
  clock_out_at: string | null;
  in_distance_m: number | null;
  out_distance_m: number | null;
  is_remote_in: boolean;
  is_remote_out: boolean;
  is_late: boolean;
  verification_method: string;
}

export interface ReportDayCell {
  inTime: string;
  outTime: string;
  isRemote: boolean;
  isLate: boolean;
}

export interface EmployeeReportRow {
  employee: EmployeeProfile;
  days: Record<string, ReportDayCell>;
  summary: Record<SummaryColumnKey, number | string>;
}