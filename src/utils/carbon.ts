import type { Aircraft, Flight, RawFlight } from '../types';
import { AIRPORTS } from '../data/airports';
import { haversineKm } from './geo';

/**
 * Références scientifiques & officielles (SDES 2025, ADEME, OACI/CORSIA)
 */
export const CARBON_BENCHMARKS = {
  /** Empreinte carbone moyenne d'un habitant en France (SDES 2025, 8,3 tCO2eq/an) */
  frenchAverageTonnesPerYear: 8.3,
  /** Objectif individuel Accord de Paris 2050 */
  parisAgreementTonnesPerYear: 2.0,
  /** Moyenne mondiale par habitant (~4,7 tCO2eq/an) */
  worldAverageTonnesPerYear: 4.7,
  /** Espérance de vie moyenne en France (années) */
  frenchLifeExpectancyYears: 82.5,
  /** Vol commercial A/R Paris <-> New York en classe éco (tonnes CO2eq) */
  parisNycRoundTripTonnes: 1.75,
  /** Voiture thermique moyenne (kg CO2 / km, ADEME) */
  carKgCo2PerKm: 0.193,
  /** Absorption annuelle d'un arbre mature (kg CO2 / an) */
  treeKgCo2PerYear: 25,
  /** Trajet Paris <-> Marseille en TGV (kg CO2, SNCF/ADEME) */
  tgvParisMarseilleKg: 2.4,
  /** Densité Jet A-1 (kg/L) */
  jetA1DensityKgPerLiter: 0.80,
  /** Facteur d'émission OACI/CORSIA combustion directe (kg CO2 / kg kérosène) */
  jetA1Co2KgPerKgFuel: 3.16,
  /** Multiplicateur effets hors-CO2 en altitude (traînées de condensation, NOx — ADEME/GIEC) */
  radiativeForcingMultiplier: 1.9,
  /** Prix moyen estimé du kérosène aviation d'affaires (€/L) */
  jetFuelEurPerLiter: 1.25,
  /** Circonférence équatoriale de la Terre (km) */
  earthCircumferenceKm: 40075,
};

/**
 * Enrichit un vol brut avec la distance orthodromique, durée réaliste,
 * consommation de kérosène et émissions CO2 (directes + effets hors-CO2).
 */
export function computeFlightMetrics(
  celebrityId: string,
  aircraft: Aircraft,
  raw: RawFlight,
  index: number
): Flight {
  const from = AIRPORTS[raw.from];
  const to = AIRPORTS[raw.to];
  if (!from || !to) {
    throw new Error(`Unknown airport code in flight: ${raw.from} -> ${raw.to}`);
  }

  const distanceKm = Math.max(25, Math.round(haversineKm(from, to)));
  // Temps de vol : croisière + 20 min de roulage/montée/approche (moins pour sauts très courts)
  const overheadHours = distanceKm < 200 ? 0.22 : 0.34;
  const durationHours = distanceKm / aircraft.cruiseSpeedKmh + overheadHours;
  const durationMin = Math.max(12, Math.round(durationHours * 60));

  // Surconsommation au décollage et en montée : les vols courts brûlent davantage au km
  const fuelOverheadHours = distanceKm < 200 ? 0.28 : 0.42;
  const effectiveFuelHours = distanceKm / aircraft.cruiseSpeedKmh + fuelOverheadHours;
  const fuelLiters = Math.round(effectiveFuelHours * aircraft.fuelBurnLitersPerHour);

  const co2KgPerLiter =
    CARBON_BENCHMARKS.jetA1DensityKgPerLiter * CARBON_BENCHMARKS.jetA1Co2KgPerKgFuel; // 2.528 kg/L
  const co2DirectTonnes = Number(((fuelLiters * co2KgPerLiter) / 1000).toFixed(2));
  const co2TotalTonnes = Number(
    (co2DirectTonnes * CARBON_BENCHMARKS.radiativeForcingMultiplier).toFixed(2)
  );
  const fuelCostEur = Math.round(fuelLiters * CARBON_BENCHMARKS.jetFuelEurPerLiter);
  const year = Number(raw.date.slice(0, 4));

  return {
    id: `${celebrityId}-${raw.date}-${index}`,
    celebrityId,
    year,
    date: raw.date,
    from,
    to,
    distanceKm,
    durationMin,
    fuelLiters,
    co2DirectTonnes,
    co2TotalTonnes,
    fuelCostEur,
    isUltraShort: distanceKm < 500,
    note: raw.note,
  };
}

export function getFlightCo2(flight: Flight, includeNonCo2: boolean): number {
  return includeNonCo2 ? flight.co2TotalTonnes : flight.co2DirectTonnes;
}

export function formatNumberFR(n: number, decimals = 0): string {
  return new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return `${h}h ${m.toString().padStart(2, '0')}`;
}

export function formatDateFR(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function formatFrenchEquivalent(co2Tonnes: number): string {
  const years = co2Tonnes / CARBON_BENCHMARKS.frenchAverageTonnesPerYear;
  if (years < 1) {
    const months = Math.max(0.1, years * 12);
    return `${formatNumberFR(months, 1)} mois`;
  }
  return `${formatNumberFR(years, 1)} ans`;
}
