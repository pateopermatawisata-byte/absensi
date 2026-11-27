import { supabase } from '../lib/supabase';
import type { UserRole } from '../config/constants';
import type { EmployeeProfile } from '../types/attendance';

export async function listEmployees(): Promise<EmployeeProfile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*, departments(name)')
    .order('full_name');

  if (error) throw new Error(`Gagal memuat daftar pekerja: ${error.message}`);
  if (!data) return [];

  return data.map((row) => ({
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
}

export async function setEmployeeRemoteAllowed(
  userId: string,
  isRemoteAllowed: boolean
): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ is_remote_allowed: isRemoteAllowed, updated_at: new Date().toISOString() })
    .eq('id', userId);
  if (error) throw new Error(error.message);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  await supabase.from('audit_logs').insert({
    actor_id: user?.id ?? null,
    action: 'TOGGLE_REMOTE_ACCESS',
    target_user_id: userId,
    metadata: { is_remote_allowed: isRemoteAllowed },
  });
}

export async function createEmployeeViaApi(payload: {
  email: string;
  fullName: string;
  employeeCode?: string;
  position: string;
  departmentId?: string | null;
  officeId?: string | null;
  role: UserRole;
  isRemoteAllowed: boolean;
}) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const res = await fetch('/api/admin/create-employee', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session?.access_token ?? ''}`,
    },
    body: JSON.stringify(payload),
  });

  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? 'Gagal mendaftarkan karyawan.');
  return json.data;
}