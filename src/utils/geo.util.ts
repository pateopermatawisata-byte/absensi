const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function calculateHaversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

export interface GpsEvaluationInput {
  userLat: number;
  userLng: number;
  accuracyMeters: number;
  officeLat: number;
  officeLng: number;
  radiusMeters: number;
  maxAccuracyMeters: number;
  isRemoteAllowed: boolean;
}

export interface GpsEvaluationResult {
  allowed: boolean;
  distanceMeters: number;
  isRemoteUsage: boolean;
  reason?: string;
}

export function evaluateGpsPolicy(input: GpsEvaluationInput): GpsEvaluationResult {
  const distanceMeters = calculateHaversineMeters(
    input.userLat,
    input.userLng,
    input.officeLat,
    input.officeLng
  );

  if (input.isRemoteAllowed) {
    return {
      allowed: true,
      distanceMeters,
      isRemoteUsage: distanceMeters > input.radiusMeters,
    };
  }

  if (input.accuracyMeters > input.maxAccuracyMeters) {
    return {
      allowed: false,
      distanceMeters,
      isRemoteUsage: false,
      reason: `Akurasi GPS (${Math.round(input.accuracyMeters)}m) melebihi batas (${input.maxAccuracyMeters}m).`,
    };
  }

  if (distanceMeters > input.radiusMeters) {
    return {
      allowed: false,
      distanceMeters,
      isRemoteUsage: false,
      reason: `Jarak ${distanceMeters}m dari kantor melebihi radius (${input.radiusMeters}m).`,
    };
  }

  return {
    allowed: true,
    distanceMeters,
    isRemoteUsage: false,
  };
}