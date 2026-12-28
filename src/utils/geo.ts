import type { Airport } from '../types';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const EARTH_RADIUS_KM = 6371;

export interface GeoPoint {
  lat: number;
  lng: number;
}

/**
 * Great-circle (orthodromic) distance in kilometers using the Haversine formula.
 */
export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = (b.lat - a.lat) * DEG_TO_RAD;
  const dLng = (b.lng - a.lng) * DEG_TO_RAD;
  const lat1 = a.lat * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return EARTH_RADIUS_KM * c;
}

/**
 * Spherical linear interpolation (SLERP) along the great circle between two points.
 * t in [0, 1].
 */
export function interpolateGreatCircle(a: GeoPoint, b: GeoPoint, t: number): GeoPoint {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped === 0) return { lat: a.lat, lng: a.lng };
  if (clamped === 1) return { lat: b.lat, lng: b.lng };

  const lat1 = a.lat * DEG_TO_RAD;
  const lng1 = a.lng * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;
  const lng2 = b.lng * DEG_TO_RAD;

  const x1 = Math.cos(lat1) * Math.cos(lng1);
  const y1 = Math.cos(lat1) * Math.sin(lng1);
  const z1 = Math.sin(lat1);

  const x2 = Math.cos(lat2) * Math.cos(lng2);
  const y2 = Math.cos(lat2) * Math.sin(lng2);
  const z2 = Math.sin(lat2);

  const dot = Math.max(-1, Math.min(1, x1 * x2 + y1 * y2 + z1 * z2));
  const omega = Math.acos(dot);

  if (omega < 1e-6) {
    return {
      lat: a.lat + (b.lat - a.lat) * clamped,
      lng: a.lng + (b.lng - a.lng) * clamped,
    };
  }

  const sinOmega = Math.sin(omega);
  const factorA = Math.sin((1 - clamped) * omega) / sinOmega;
  const factorB = Math.sin(clamped * omega) / sinOmega;

  const x = factorA * x1 + factorB * x2;
  const y = factorA * y1 + factorB * y2;
  const z = factorA * z1 + factorB * z2;

  const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * RAD_TO_DEG;
  const lng = Math.atan2(y, x) * RAD_TO_DEG;

  return { lat, lng };
}

/**
 * Initial bearing in degrees [0, 360) from point a to point b (0 = North, 90 = East).
 */
export function computeBearing(a: GeoPoint, b: GeoPoint): number {
  const lat1 = a.lat * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;
  const dLng = (b.lng - a.lng) * DEG_TO_RAD;

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const theta = Math.atan2(y, x);
  return ((theta * RAD_TO_DEG) + 360) % 360;
}

/**
 * Sample a great-circle arc up to progress `maxT` in [0, 1],
 * splitting cleanly at the antimeridian (+/- 180 deg) so Leaflet polylines never draw horizontal artifacts across the globe.
 */
export function getGreatCircleSegments(
  from: Airport | GeoPoint,
  to: Airport | GeoPoint,
  steps = 64,
  maxT = 1
): [number, number][][] {
  const clampedMaxT = Math.max(0, Math.min(1, maxT));
  if (clampedMaxT <= 0) return [];

  const actualSteps = Math.max(2, Math.ceil(steps * clampedMaxT));
  const points: GeoPoint[] = [];
  for (let i = 0; i <= actualSteps; i++) {
    const t = (i / actualSteps) * clampedMaxT;
    points.push(interpolateGreatCircle(from, to, t));
  }

  const segments: [number, number][][] = [];
  let current: [number, number][] = [[points[0].lat, points[0].lng]];

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const deltaLng = curr.lng - prev.lng;

    if (Math.abs(deltaLng) > 180) {
      // Antimeridian crossing
      const exitLng = deltaLng > 0 ? -180 : 180;
      const enterLng = -exitLng;
      const adjustedDelta = deltaLng > 0 ? deltaLng - 360 : deltaLng + 360;
      const frac = Math.abs(adjustedDelta) > 1e-6 ? (exitLng - prev.lng) / adjustedDelta : 0.5;
      const crossLat = prev.lat + (curr.lat - prev.lat) * Math.max(0, Math.min(1, frac));

      current.push([crossLat, exitLng]);
      segments.push(current);
      current = [[crossLat, enterLng], [curr.lat, curr.lng]];
    } else {
      current.push([curr.lat, curr.lng]);
    }
  }

  if (current.length > 0) {
    segments.push(current);
  }
  return segments;
}

/**
 * Compute position and tangent bearing at progress t in [0, 1].
 */
export function getPlaneStateOnArc(
  from: GeoPoint,
  to: GeoPoint,
  t: number
): { lat: number; lng: number; bearing: number } {
  const pos = interpolateGreatCircle(from, to, t);
  const aheadT = Math.min(1, t + 0.015);
  const behindT = Math.max(0, t - 0.015);
  const p1 = interpolateGreatCircle(from, to, behindT);
  const p2 = interpolateGreatCircle(from, to, aheadT);
  const bearing = computeBearing(p1, p2);
  return { lat: pos.lat, lng: pos.lng, bearing };
}
