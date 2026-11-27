import { supabase } from '../lib/supabase';
import type { EmployeeProfile } from '../types/attendance';

export async function getCurrentEmployeeProfile(): Promise<EmployeeProfile | null> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError) throw new Error(authError.message);
  if (!user) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*, departments(name)')
    .eq('id', user.id)
    .maybeSingle();

  if (error) throw new Error(`Gagal memuat profil pekerja: ${error.message}`);
  if (!data) return null;

  return {
    id: data.id,
    employee_code: data.employee_code,
    full_name: data.full_name,
    email: data.email,
    position: data.position,
    department_id: data.department_id,
    department_name: data.departments?.name ?? null,
    office_id: data.office_id,
    role: data.role,
    is_remote_allowed: data.is_remote_allowed,
    is_active: data.is_active,
    webauthn_registered: data.webauthn_registered,
  };
}