export interface Airport {
  code: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lng: number;
}

export interface Aircraft {
  model: string;
  manufacturer: string;
  tailNumber: string;
  cruiseSpeedKmh: number;
  fuelBurnLitersPerHour: number;
  rangeKm: number;
  passengers: number;
}

export interface RawFlight {
  date: string; // YYYY-MM-DD
  from: string; // IATA code
  to: string;   // IATA code
  note: string;
}

export interface Flight {
  id: string;
  celebrityId: string;
  year: number;
  date: string;
  from: Airport;
  to: Airport;
  distanceKm: number;
  durationMin: number;
  fuelLiters: number;
  co2DirectTonnes: number;
  co2TotalTonnes: number; // With radiative forcing (x1.9)
  fuelCostEur: number;
  isUltraShort: boolean; // < 500 km
  note: string;
}

export type CelebrityCategory =
  | 'Fortunes Françaises'
  | 'Musique'
  | 'Tech & Business'
  | 'Sport'
  | 'Cinéma'
  | 'Médias & Mode';

export interface Celebrity {
  id: string;
  name: string;
  category: CelebrityCategory;
  nationality: string;
  initials: string;
  accentColor: string;
  tagline: string;
  aircraft: Aircraft;
  rawFlights: RawFlight[];
  isCustom?: boolean;
}

export type YearFilter = 2022 | 2023 | 2024 | 2025 | 2026 | 'all';

export type DataMode = 'adsb' | 'mapped';

export interface AdsbYearSummary {
  flights: number;
  co2DirectTonnes: number;
  distanceKm: number;
  fuelLiters: number;
  source: string;
  confidence: 'published' | 'estimated';
  note?: string;
}

