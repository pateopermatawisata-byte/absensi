import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateHaversineMeters, evaluateGpsPolicy } from './geo.util.ts';

test('jarak titik yang sama adalah 0 meter', () => {
  assert.equal(calculateHaversineMeters(-8.65, 115.2167, -8.65, 115.2167), 0);
});

test('di luar radius ditolak jika tidak diizinkan remote', () => {
  const res = evaluateGpsPolicy({
    userLat: -8.652,
    userLng: 115.2167,
    accuracyMeters: 15,
    officeLat: -8.65,
    officeLng: 115.2167,
    radiusMeters: 100,
    maxAccuracyMeters: 100,
    isRemoteAllowed: false,
  });
  assert.equal(res.allowed, false);
  assert.ok(res.distanceMeters > 100);
});

test('di luar radius diizinkan jika di-assign remote', () => {
  const res = evaluateGpsPolicy({
    userLat: -8.652,
    userLng: 115.2167,
    accuracyMeters: 15,
    officeLat: -8.65,
    officeLng: 115.2167,
    radiusMeters: 100,
    maxAccuracyMeters: 100,
    isRemoteAllowed: true,
  });
  assert.equal(res.allowed, true);
  assert.equal(res.isRemoteUsage, true);
});