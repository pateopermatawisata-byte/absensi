export interface BiometricResult {
  verified: boolean;
  credentialId?: string;
  error?: string;
}

function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.PublicKeyCredential) &&
    typeof navigator.credentials?.create === 'function' &&
    typeof navigator.credentials?.get === 'function'
  );
}

export async function registerDeviceBiometric(params: {
  userId: string;
  userEmail: string;
  displayName: string;
}): Promise<BiometricResult> {
  if (!isWebAuthnSupported()) {
    return {
      verified: false,
      error: 'Perangkat atau browser tidak mendukung WebAuthn / biometrik.',
    };
  }

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'Absensi Kantor', id: window.location.hostname },
        user: {
          id: new TextEncoder().encode(params.userId),
          name: params.userEmail,
          displayName: params.displayName,
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },
          { alg: -257, type: 'public-key' },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { verified: false, error: 'Pendaftaran biometrik dibatalkan.' };
    }
    return { verified: true, credentialId: credential.id };
  } catch (err) {
    return {
      verified: false,
      error: err instanceof Error ? err.message : 'Gagal mendaftarkan Face ID / biometrik.',
    };
  }
}

export async function verifyDeviceBiometric(): Promise<BiometricResult> {
  if (!isWebAuthnSupported()) {
    return {
      verified: false,
      error: 'Perangkat atau browser tidak mendukung WebAuthn / biometrik.',
    };
  }

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge,
        timeout: 60_000,
        userVerification: 'required',
        rpId: window.location.hostname,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return { verified: false, error: 'Verifikasi biometrik dibatalkan.' };
    }
    return { verified: true, credentialId: assertion.id };
  } catch (err) {
    return {
      verified: false,
      error: err instanceof Error ? err.message : 'Gagal memverifikasi Face ID / biometrik.',
    };
  }
}