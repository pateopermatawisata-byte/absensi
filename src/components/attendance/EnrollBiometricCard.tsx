import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { registerDeviceBiometric } from '../../services/biometric.service';

interface EnrollBiometricCardProps {
  userId: string;
  email: string;
  fullName: string;
  onEnrolled: () => void;
}

export const EnrollBiometricCard: React.FC<EnrollBiometricCardProps> = ({
  userId,
  email,
  fullName,
  onEnrolled,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleEnroll = async () => {
    setLoading(true);
    setErrorMsg(null);

    const res = await registerDeviceBiometric({ userId, userEmail: email, displayName: fullName });
    if (!res.verified) {
      setErrorMsg(res.error ?? 'Aktivasi biometrik gagal.');
      setLoading(false);
      return;
    }

    const { error } = await supabase
      .from('profiles')
      .update({ webauthn_registered: true, updated_at: new Date().toISOString() })
      .eq('id', userId);

    setLoading(false);
    if (error) {
      setErrorMsg('Gagal menyimpan status biometrik ke database.');
      return;
    }
    onEnrolled();
  };

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4">
      <div className="text-sm font-semibold text-neutral-900">Aktifkan Face ID / Biometrik HP</div>
      <p className="mt-1 text-xs text-neutral-600">
        Daftarkan biometrik bawaan HP ini sekali agar Clock-In dan Clock-Out terverifikasi.
      </p>
      {errorMsg && (
        <p className="mt-2.5 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{errorMsg}</p>
      )}
      <button
        type="button"
        disabled={loading}
        onClick={handleEnroll}
        className="mt-3.5 w-full rounded-xl bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
      >
        {loading ? 'Menghubungkan Face ID...' : 'Daftarkan Face ID di HP Ini'}
      </button>
    </div>
  );
};