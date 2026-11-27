import React, { useEffect, useState } from 'react';
import { DEFAULT_MAP_CENTER } from '../../config/constants';
import {
  getCompanyAndOffice,
  saveCompanyAndOffice,
  uploadCompanyLogo,
} from '../../services/company.service';
import { OfficeMapPicker } from './OfficeMapPicker';

export const CompanySettingsForm: React.FC = () => {
  const [companyId, setCompanyId] = useState<string | undefined>();
  const [officeId, setOfficeId] = useState<string | undefined>();
  const [companyName, setCompanyName] = useState('');
  const [address, setAddress] = useState('');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [timezone, setTimezone] = useState('Asia/Makassar');
  const [officeName, setOfficeName] = useState('Kantor Utama');
  const [latitude, setLatitude] = useState(DEFAULT_MAP_CENTER.lat);
  const [longitude, setLongitude] = useState(DEFAULT_MAP_CENTER.lng);
  const [radiusMeters, setRadiusMeters] = useState(DEFAULT_MAP_CENTER.radiusMeters);
  const [maxAccuracyMeters, setMaxAccuracyMeters] = useState(100);
  const [workStartTime, setWorkStartTime] = useState('09:00:00');
  const [workEndTime, setWorkEndTime] = useState('17:00:00');
  const [lateGraceMinutes, setLateGraceMinutes] = useState(15);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getCompanyAndOffice().then(({ company, office }) => {
      if (company) {
        setCompanyId(company.id);
        setCompanyName(company.company_name);
        setAddress(company.address ?? '');
        setLogoUrl(company.logo_url);
        setTimezone(company.default_timezone || 'Asia/Makassar');
      }
      if (office) {
        setOfficeId(office.id);
        setOfficeName(office.name);
        setLatitude(office.latitude);
        setLongitude(office.longitude);
        setRadiusMeters(office.radius_meters);
        setMaxAccuracyMeters(office.max_gps_accuracy_meters);
        setWorkStartTime(office.work_start_time);
        setWorkEndTime(office.work_end_time);
        setLateGraceMinutes(office.late_grace_minutes);
      }
    });
  }, []);

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    try {
      const url = await uploadCompanyLogo(file);
      setLogoUrl(url);
      setStatusMsg('Logo berhasil diunggah.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal upload logo.');
    }
  };

  const useCurrentGps = () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setStatusMsg('Koordinat diperbarui dari GPS perangkat saat ini.');
      },
      () => setStatusMsg('Gagal mengambil lokasi GPS saat ini.'),
      { enableHighAccuracy: true }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      await saveCompanyAndOffice({
        companyId,
        companyName,
        address,
        logoUrl,
        timezone,
        officeId,
        officeName,
        latitude,
        longitude,
        radiusMeters,
        maxAccuracyMeters,
        workStartTime,
        workEndTime,
        lateGraceMinutes,
      });
      setStatusMsg('Pengaturan perusahaan & lokasi GPS tersimpan.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-neutral-700">Nama Perusahaan</label>
          <input
            type="text"
            required
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-700">Nama Lokasi / Kantor</label>
          <input
            type="text"
            required
            value={officeName}
            onChange={(e) => setOfficeName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-neutral-700">Alamat</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-700">Logo Perusahaan</label>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleLogoFile}
            className="mt-1 block w-full text-xs text-neutral-600"
          />
          {logoUrl && (
            <img
              src={logoUrl}
              alt="Preview Logo"
              className="mt-2 h-12 w-12 rounded-xl border border-neutral-200 object-contain p-1"
            />
          )}
        </div>
        <div>
          <label className="block text-xs font-medium text-neutral-700">Timezone</label>
          <input
            type="text"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="space-y-2 border-t border-neutral-200 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-800">Peta & Koordinat GPS Kantor</span>
          <button
            type="button"
            onClick={useCurrentGps}
            className="rounded-xl border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-800"
          >
            Ambil Lokasi Saat Ini
          </button>
        </div>

        <OfficeMapPicker
          latitude={latitude}
          longitude={longitude}
          radiusMeters={radiusMeters}
          onChangeLocation={(lat, lng) => {
            setLatitude(lat);
            setLongitude(lng);
          }}
        />

        <div className="grid gap-3 pt-2 sm:grid-cols-4 tabular-nums">
          <div>
            <label className="block text-xs text-neutral-600">Latitude</label>
            <input
              type="number"
              step="any"
              value={latitude}
              onChange={(e) => setLatitude(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-600">Longitude</label>
            <input
              type="number"
              step="any"
              value={longitude}
              onChange={(e) => setLongitude(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-600">Radius (Meter)</label>
            <input
              type="number"
              min={10}
              value={radiusMeters}
              onChange={(e) => setRadiusMeters(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-600">Max Akurasi GPS (m)</label>
            <input
              type="number"
              min={10}
              value={maxAccuracyMeters}
              onChange={(e) => setMaxAccuracyMeters(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-1.5 text-xs"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-3 border-t border-neutral-200 pt-4 sm:grid-cols-3 tabular-nums">
        <div>
          <label className="block text-xs text-neutral-600">Jam Masuk</label>
          <input
            type="time"
            step="1"
            value={workStartTime}
            onChange={(e) => setWorkStartTime(e.target.value)}
            className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs text-neutral-600">Jam Pulang</label>
          <input
            type="time"
            step="1"
            value={workEndTime}
            onChange={(e) => setWorkEndTime(e.target.value)}
            className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs text-neutral-600">Toleransi Telat (Menit)</label>
          <input
            type="number"
            min={0}
            value={lateGraceMinutes}
            onChange={(e) => setLateGraceMinutes(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {statusMsg && (
        <p className="rounded-xl bg-neutral-100 px-3.5 py-2 text-xs text-neutral-800">{statusMsg}</p>
      )}

      <button
        type="submit"
        disabled={saving}
        className="rounded-xl bg-neutral-900 px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
      >
        {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
      </button>
    </form>
  );
};