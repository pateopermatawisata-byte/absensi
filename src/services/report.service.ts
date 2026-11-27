import { DEFAULT_SUMMARY_SELECTION, type SummaryColumnKey } from '../config/constants';
import { supabase } from '../lib/supabase';
import type { DailyAttendanceRecord, EmployeeProfile } from '../types/attendance';

export async function fetchReportSourceData(params: {
  startDate: string;
  endDate: string;
  departmentId?: string;
  employeeId?: string;
}): Promise<{
  employees: EmployeeProfile[];
  logs: DailyAttendanceRecord[];
}> {
  let empQuery = supabase
    .from('profiles')
    .select('*, departments(name)')
    .eq('is_active', true)
    .order('full_name');

  if (params.departmentId) {
    empQuery = empQuery.eq('department_id', params.departmentId);
  }
  if (params.employeeId) {
    empQuery = empQuery.eq('id', params.employeeId);
  }

  const { data: empRows, error: empErr } = await empQuery;
  if (empErr || !empRows) return { employees: [], logs: [] };

  const employees: EmployeeProfile[] = empRows.map((row) => ({
    id: row.id,
    employee_code: row.employee_code,
    full_name: row.full_name,
    email: row.email,
    position: row.position,
    department_id: row.department_id,
    department_name: row.departments?.name ?? null,
    office_id: row.office_id,
    role: row.role,
    is_remote_allowed: row.is_remote_allowed,
    is_active: row.is_active,
    webauthn_registered: row.webauthn_registered,
  }));

  const userIds = employees.map((e) => e.id);
  if (userIds.length === 0) return { employees: [], logs: [] };

  const { data: logs, error: logErr } = await supabase
    .from('attendance_logs')
    .select('*')
    .in('user_id', userIds)
    .gte('work_date', params.startDate)
    .lte('work_date', params.endDate);

  if (logErr || !logs) return { employees, logs: [] };
  return { employees, logs };
}

export async function loadSummaryPreferences(
  ownerId: string
): Promise<Record<SummaryColumnKey, boolean>> {
  const { data } = await supabase
    .from('report_summary_preferences')
    .select('*')
    .eq('owner_id', ownerId)
    .maybeSingle();

  if (!data) return { ...DEFAULT_SUMMARY_SELECTION };

  return {
    hadir: Boolean(data.show_hadir),
    terlambat: Boolean(data.show_terlambat),
    remote: Boolean(data.show_remote),
    alpha: Boolean(data.show_alpha),
    total_jam: Boolean(data.show_total_jam),
  };
}

export async function saveSummaryPreferences(
  ownerId: string,
  selection: Record<SummaryColumnKey, boolean>
): Promise<void> {
  const { error } = await supabase.from('report_summary_preferences').upsert(
    {
      owner_id: ownerId,
      show_hadir: selection.hadir,
      show_terlambat: selection.terlambat,
      show_remote: selection.remote,
      show_alpha: selection.alpha,
      show_total_jam: selection.total_jam,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'owner_id' }
  );

  if (error) throw new Error(error.message);
}