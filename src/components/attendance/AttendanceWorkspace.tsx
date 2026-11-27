import React, { useEffect, useState } from 'react';
import type { EmployeeProfile, OfficeLocation } from '../../types/attendance';
import { getCurrentEmployeeProfile } from '../../services/auth.service';
import { getOfficeLocation } from '../../services/company.service';
import {
  getCurrentPositionAsync,
  submitClockAttendance,
} from '../../services/attendance.service';
import { evaluateGpsPolicy, type GpsEvaluationResult } from '../../utils/geo.util';
import { EnrollBiometricCard } from './EnrollBiometricCard';

export const AttendanceWorkspace: React.FC = () => {
  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [office, setOffice] = useState<OfficeLocation | null>(null);
  const [gpsStatus, setGpsStatus] = useState<GpsEvaluationResult | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [loadingContext, setLoadingContext] = useState(true);
  const [contextError, setContextError] = useState<string | null>(null);

  const loadContext = async () => {
    setLoadingContext(true);
    setContextError(null);
    try {
      const p = await getCurrentEmployeeProfile();
      const o = p ? await getOfficeLocation(p.office_id ?? undefined) : null;
      setProfile(p);
      setOffice(o);
      if (p && o) {
        await refreshGps(p, o);
      }
    } catch (err) {
      setContextError(err instanceof Error ? err.message : 'Gagal memuat data absensi.');
    } finally {
      setLoadingContext(false);
    }
  };

  const refreshGps = async (p: EmployeeProfile, o: OfficeLocation) => {
    setGpsError(null);
    try {
      const pos = await getCurrentPositionAsync();
      const evalRes = evaluateGpsPolicy({
        userLat: pos.coords.latitude,
        userLng: pos.coords.longitude,
        accuracyMeters: pos.coords.accuracy,
        officeLat: o.latitude,
        officeLng: o.longitude,
        radiusMeters: o.radius_meters,
        maxAccuracyMeters: o.max_gps_accuracy_meters,
        isRemoteAllowed: p.is_remote_allowed,
      });
      setGpsStatus(evalRes);
    } catch (err) {
      setGpsError(err instanceof Error ? err.message : 'Gagal membaca GPS.');
    }
  };

  useEffect(() => {
    loadContext();
  }, []);

  const handleClock = async (actionType: 'clock_in' | 'clock_out') => {
    if (!profile || !office) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      await submitClockAttendance({ actionType, profile, office });
      setFeedback({
        ok: true,
        text:
          actionType === 'clock_in'
            ? 'Clock-In berhasil tercatat.'
            : 'Clock-Out berhasil tercatat.',
      });
      await refreshGps(profile, office);
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Gagal memproses absensi.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingContext) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 text-xs text-neutral-500">
        Memuat data profil & lokasi kantor...
      </div>
    );
  }

  if (contextError) {
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-xs text-red-800">
        {contextError}
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 text-xs text-neutral-700">
        Profil pekerja untuk akun ini tidak ditemukan. Silakan login dengan akun pekerja yang sudah
        didaftarkan, atau hubungi admin.
      </div>
    );
  }

  if (!office) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 text-xs text-neutral-700">
        Lokasi kantor untuk profil ini belum tersedia. Admin perlu mengatur lokasi di{' '}
        <a className="font-semibold underline" href="/admin/perusahaan">
          Perusahaan & GPS
        </a>
        .
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="rounded-2xl border border-neutral-200 bg-white p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-base font-semibold text-neutral-900">{profile.full_name}</div>
            <div className="text-xs text-neutral-500">
              {profile.position} · {profile.department_name ?? 'Umum'}
            </div>
          </div>
          <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-[11px] font-medium text-neutral-700">
            {profile.is_remote_allowed ? 'Remote / Bebas Lokasi' : 'Wajib Area Kantor'}
          </span>
        </div>
      </div>

      {!profile.webauthn_registered && (
        <EnrollBiometricCard
          userId={profile.id}
          email={profile.email}
          fullName={profile.full_name}
          onEnrolled={loadContext}
        />
      )}

      <div className="rounded-2xl border border-neutral-200 bg-white p-4 tabular-nums">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-neutral-800">Status GPS ({office.name})</span>
          <button
            type="button"
            onClick={() => refreshGps(profile, office)}
            className="text-xs font-medium text-neutral-600 underline"
          >
            Refresh GPS
          </button>
        </div>

        {gpsError && <p className="mt-2 text-xs text-red-600">{gpsError}</p>}

        {gpsStatus && (
          <div className="mt-2.5 space-y-1 text-xs text-neutral-700">
            <div>Jarak dari titik kantor: {gpsStatus.distanceMeters} m (Radius {office.radius_meters} m)</div>
            <div>
              Status: {gpsStatus.allowed ? 'Siap Absen' : gpsStatus.reason}
            </div>
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-medium ${
            feedback.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={submitting || !profile.webauthn_registered}
          onClick={() => handleClock('clock_in')}
          className="rounded-2xl bg-neutral-900 py-3.5 text-sm font-semibold text-white disabled:opacity-40"
        >
          {submitting ? 'Memproses...' : 'Clock-In'}
        </button>
        <button
          type="button"
          disabled={submitting || !profile.webauthn_registered}
          onClick={() => handleClock('clock_out')}
          className="rounded-2xl border border-neutral-300 bg-white py-3.5 text-sm font-semibold text-neutral-900 disabled:opacity-40"
        >
          {submitting ? 'Memproses...' : 'Clock-Out'}
        </button>
      </div>
    </div>
  );
};