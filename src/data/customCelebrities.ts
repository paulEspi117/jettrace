import type { Aircraft, Celebrity, Flight, RawFlight } from '../types';
import { computeFlightMetrics } from '../utils/carbon';

export const CUSTOM_CELEBRITIES_STORAGE_KEY = 'jettrace_custom_celebrities_v1';

export interface AircraftPreset {
  id: string;
  label: string;
  aircraft: Aircraft;
}

export const AIRCRAFT_PRESETS: AircraftPreset[] = [
  {
    id: 'falcon-7x',
    label: 'Dassault Falcon 7X (~3,7 t CO₂/h)',
    aircraft: {
      model: 'Dassault Falcon 7X',
      manufacturer: 'Dassault Aviation',
      tailNumber: 'F-XXXX',
      cruiseSpeedKmh: 900,
      fuelBurnLitersPerHour: 1475,
      rangeKm: 11000,
      passengers: 16,
    },
  },
  {
    id: 'global-7500',
    label: 'Bombardier Global 7500 (~4,4 t CO₂/h)',
    aircraft: {
      model: 'Bombardier Global 7500',
      manufacturer: 'Bombardier',
      tailNumber: 'N7500X',
      cruiseSpeedKmh: 956,
      fuelBurnLitersPerHour: 1740,
      rangeKm: 14260,
      passengers: 19,
    },
  },
  {
    id: 'g650er',
    label: 'Gulfstream G650ER (~4,7 t CO₂/h)',
    aircraft: {
      model: 'Gulfstream G650ER',
      manufacturer: 'Gulfstream Aerospace',
      tailNumber: 'N650XX',
      cruiseSpeedKmh: 956,
      fuelBurnLitersPerHour: 1850,
      rangeKm: 13890,
      passengers: 18,
    },
  },
  {
    id: 'g700',
    label: 'Gulfstream G700 (~4,8 t CO₂/h)',
    aircraft: {
      model: 'Gulfstream G700',
      manufacturer: 'Gulfstream Aerospace',
      tailNumber: 'N700XX',
      cruiseSpeedKmh: 956,
      fuelBurnLitersPerHour: 1900,
      rangeKm: 14350,
      passengers: 19,
    },
  },
  {
    id: 'citation-longitude',
    label: 'Cessna Citation Longitude — jet moyen (~2,3 t CO₂/h)',
    aircraft: {
      model: 'Cessna Citation Longitude',
      manufacturer: 'Cessna',
      tailNumber: 'N700CL',
      cruiseSpeedKmh: 895,
      fuelBurnLitersPerHour: 920,
      rangeKm: 6482,
      passengers: 12,
    },
  },
  {
    id: 'lineage-1000e',
    label: 'Embraer Lineage 1000E (~5,2 t CO₂/h)',
    aircraft: {
      model: 'Embraer Lineage 1000E',
      manufacturer: 'Embraer',
      tailNumber: 'N1000E',
      cruiseSpeedKmh: 874,
      fuelBurnLitersPerHour: 2050,
      rangeKm: 8519,
      passengers: 19,
    },
  },
  {
    id: 'boeing-767-vip',
    label: 'Boeing 767 VIP — avion de ligne privé (~14,3 t CO₂/h)',
    aircraft: {
      model: 'Boeing 767-200ER VIP',
      manufacturer: 'Boeing',
      tailNumber: 'N767VP',
      cruiseSpeedKmh: 850,
      fuelBurnLitersPerHour: 5650,
      rangeKm: 11800,
      passengers: 30,
    },
  },
];

export const ACCENT_COLORS = [
  '#38bdf8', // Sky
  '#f43f5e', // Rose
  '#f59e0b', // Amber
  '#10b981', // Emerald
  '#a78bfa', // Violet
  '#ec4899', // Pink
  '#f97316', // Orange
  '#06b6d4', // Cyan
];

export function computeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function buildFlightsForCelebrity(celeb: Celebrity): Flight[] {
  return celeb.rawFlights
    .map((raw, idx) => computeFlightMetrics(celeb.id, celeb.aircraft, raw, idx))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function buildFlightsMap(celebrities: Celebrity[]): Record<string, Flight[]> {
  return Object.fromEntries(celebrities.map((c) => [c.id, buildFlightsForCelebrity(c)]));
}

export function loadCustomCelebrities(): Celebrity[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CELEBRITIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is Celebrity =>
        Boolean(c && typeof c.id === 'string' && typeof c.name === 'string' && Array.isArray(c.rawFlights))
    );
  } catch {
    return [];
  }
}

export function saveCustomCelebrities(celebrities: Celebrity[]): void {
  try {
    localStorage.setItem(CUSTOM_CELEBRITIES_STORAGE_KEY, JSON.stringify(celebrities));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

/**
 * Génère rapidement un itinéraire réaliste multi-années (2022–2026) pour tester une personnalité ajoutée.
 */
export function generateSampleFlights(): RawFlight[] {
  return [
    { date: '2022-05-19', from: 'LBG', to: 'NCE', note: 'Festival de Cannes & Côte d’Azur' },
    { date: '2022-09-14', from: 'NCE', to: 'TEB', note: 'Déplacement affaires New York' },
    { date: '2023-03-11', from: 'TEB', to: 'VNY', note: 'Événements & studio Los Angeles' },
    { date: '2023-07-08', from: 'VNY', to: 'LBG', note: 'Retour estival Paris' },
    { date: '2024-02-16', from: 'LBG', to: 'FAB', note: 'Vol ultra-court Paris → Londres' },
    { date: '2024-06-22', from: 'FAB', to: 'LIN', note: 'Fashion Week Milan' },
    { date: '2024-10-12', from: 'LIN', to: 'DXB', note: 'Gala & événement privé Dubaï' },
    { date: '2025-04-05', from: 'DXB', to: 'HND', note: 'Déplacement promotionnel Tokyo' },
    { date: '2025-08-18', from: 'HND', to: 'LBG', note: 'Retour Japon → Paris' },
    { date: '2026-03-21', from: 'LBG', to: 'OPF', note: 'Événement printemps Miami' },
    { date: '2026-07-14', from: 'OPF', to: 'IBZ', note: 'Vacances estivales Ibiza' },
  ];
}
