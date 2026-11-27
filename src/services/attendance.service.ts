import { supabase } from '../lib/supabase';
import type {
  DailyAttendanceRecord,
  EmployeeProfile,
  OfficeLocation,
} from '../types/attendance';
import { evaluateGpsPolicy } from '../utils/geo.util';
import { verifyDeviceBiometric } from './biometric.service';

export function getCurrentPositionAsync(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('GPS tidak didukung di browser ini.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15_000,
      maximumAge: 0,
    });
  });
}

export async function submitClockAttendance(params: {
  actionType: 'clock_in' | 'clock_out';
  profile: EmployeeProfile;
  office: OfficeLocation;
}): Promise<DailyAttendanceRecord> {
  const bio = await verifyDeviceBiometric();
  if (!bio.verified) {
    throw new Error(bio.error ?? 'Verifikasi Face ID / biometrik gagal.');
  }

  const pos = await getCurrentPositionAsync();
  const { latitude, longitude, accuracy } = pos.coords;

  const gpsCheck = evaluateGpsPolicy({
    userLat: latitude,
    userLng: longitude,
    accuracyMeters: accuracy,
    officeLat: params.office.latitude,
    officeLng: params.office.longitude,
    radiusMeters: params.office.radius_meters,
    maxAccuracyMeters: params.office.max_gps_accuracy_meters,
    isRemoteAllowed: params.profile.is_remote_allowed,
  });

  if (!gpsCheck.allowed) {
    throw new Error(gpsCheck.reason ?? 'Lokasi tidak memenuhi syarat absensi.');
  }

  const { data, error } = await supabase.rpc('record_attendance_event', {
    p_action_type: params.actionType,
    p_office_id: params.office.id,
    p_lat: latitude,
    p_lng: longitude,
    p_accuracy_m: accuracy,
    p_distance_m: gpsCheck.distanceMeters,
    p_is_remote: gpsCheck.isRemoteUsage,
    p_credential_id: bio.credentialId ?? null,
  });

  if (error) throw new Error(error.message);
  return data;
}

export async function getMyAttendanceHistory(userId: string): Promise<DailyAttendanceRecord[]> {
  const { data, error } = await supabase
    .from('attendance_logs')
    .select('*')
    .eq('user_id', userId)
    .order('work_date', { ascending: false })
    .limit(60);

  if (error || !data) return [];
  return data;
}