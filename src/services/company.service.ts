import { supabase } from '../lib/supabase';
import type { CompanyInfo, DepartmentItem, OfficeLocation } from '../types/attendance';

export async function getCompanyAndOffice(): Promise<{
  company: CompanyInfo | null;
  office: OfficeLocation | null;
  departments: DepartmentItem[];
}> {
  const [{ data: company }, { data: office }, { data: departments }] = await Promise.all([
    supabase.from('company_settings').select('*').limit(1).maybeSingle(),
    supabase.from('offices').select('*').limit(1).maybeSingle(),
    supabase.from('departments').select('id, name').order('name'),
  ]);

  return {
    company: company ?? null,
    office: office ?? null,
    departments: departments ?? [],
  };
}

export async function getOfficeLocation(officeId?: string): Promise<OfficeLocation | null> {
  const result = officeId
    ? await supabase.from('offices').select('*').eq('id', officeId).maybeSingle()
    : await supabase.from('offices').select('*').limit(1).maybeSingle();

  if (result.error) {
    throw new Error(`Gagal memuat lokasi kantor: ${result.error.message}`);
  }
  return result.data;
}

export async function uploadCompanyLogo(file: File): Promise<string> {
  const ext = file.name.split('.').pop() || 'png';
  const path = `logos/company-logo.${ext}`;
  const { error } = await supabase.storage
    .from('company-assets')
    .upload(path, file, { upsert: true });

  if (error) throw new Error(error.message);
  const { data } = supabase.storage.from('company-assets').getPublicUrl(path);
  return `${data.publicUrl}?t=${Date.now()}`;
}

export async function saveCompanyAndOffice(params: {
  companyId?: string;
  companyName: string;
  address: string;
  logoUrl: string | null;
  timezone: string;
  officeId?: string;
  officeName: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  maxAccuracyMeters: number;
  workStartTime: string;
  workEndTime: string;
  lateGraceMinutes: number;
}) {
  let companyId = params.companyId;
  if (companyId) {
    const { error } = await supabase
      .from('company_settings')
      .update({
        company_name: params.companyName,
        address: params.address,
        logo_url: params.logoUrl,
        default_timezone: params.timezone,
        updated_at: new Date().toISOString(),
      })
      .eq('id', companyId);
    if (error) throw new Error(error.message);
  } else {
    const { data, error } = await supabase
      .from('company_settings')
      .insert({
        company_name: params.companyName,
        address: params.address,
        logo_url: params.logoUrl,
        default_timezone: params.timezone,
      })
      .select('id')
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Gagal menyimpan perusahaan.');
    companyId = data.id;
  }

  if (params.officeId) {
    const { error } = await supabase
      .from('offices')
      .update({
        name: params.officeName,
        address: params.address,
        latitude: params.latitude,
        longitude: params.longitude,
        radius_meters: params.radiusMeters,
        max_gps_accuracy_meters: params.maxAccuracyMeters,
        work_start_time: params.workStartTime,
        work_end_time: params.workEndTime,
        late_grace_minutes: params.lateGraceMinutes,
      })
      .eq('id', params.officeId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from('offices').insert({
      company_id: companyId,
      name: params.officeName,
      address: params.address,
      latitude: params.latitude,
      longitude: params.longitude,
      radius_meters: params.radiusMeters,
      max_gps_accuracy_meters: params.maxAccuracyMeters,
      work_start_time: params.workStartTime,
      work_end_time: params.workEndTime,
      late_grace_minutes: params.lateGraceMinutes,
    });
    if (error) throw new Error(error.message);
  }
}