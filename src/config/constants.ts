export type UserRole = 'employee' | 'admin_manager' | 'admin_user';

export type SummaryColumnKey =
  | 'hadir'
  | 'terlambat'
  | 'remote'
  | 'alpha'
  | 'total_jam';

export interface SummaryColumnDefinition {
  key: SummaryColumnKey;
  label: string;
}

export const SUMMARY_COLUMNS: readonly SummaryColumnDefinition[] = [
  { key: 'hadir', label: 'Hadir' },
  { key: 'terlambat', label: 'Terlambat' },
  { key: 'remote', label: 'Remote' },
  { key: 'alpha', label: 'Alpha' },
  { key: 'total_jam', label: 'Total Jam' },
] as const;

export const DEFAULT_SUMMARY_SELECTION: Record<SummaryColumnKey, boolean> = {
  hadir: true,
  terlambat: true,
  remote: true,
  alpha: true,
  total_jam: true,
};

export const DEFAULT_MAP_CENTER = {
  lat: -8.65,
  lng: 115.2167,
  radiusMeters: 100,
};

export const ROLE_PERMISSIONS = {
  canManageCompanyAndEmployees: (role: UserRole) => role === 'admin_user',
  canViewAndPrintReports: (role: UserRole) =>
    role === 'admin_user' || role === 'admin_manager',
  canClockAttendance: (role: UserRole) =>
    role === 'employee' || role === 'admin_user' || role === 'admin_manager',
} as const;