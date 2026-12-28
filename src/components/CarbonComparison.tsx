import React, { useMemo } from 'react';
import {
  Flame,
  Users,
  Globe,
  Fuel,
  Car,
  TreePine,
  TrainFront,
  Plane,
  TrendingUp,
  Trophy,
  AlertTriangle,
} from 'lucide-react';
import type { Celebrity, DataMode, Flight, YearFilter } from '../types';
import { YEARS } from '../data/celebrities';
import { getAdsbCo2, getAdsbSummary } from '../data/adsbAnnualStats';
import {
  CARBON_BENCHMARKS,
  formatDuration,
  formatNumberFR,
  getFlightCo2,
} from '../utils/carbon';

interface CarbonComparisonProps {
  celebrities: Celebrity[];
  flightsByCelebrity: Record<string, Flight[]>;
  importedCelebrityIds: Set<string>;
  dataMode: DataMode;
  celebrity: Celebrity;
  flights: Flight[];
  yearFilter: YearFilter;
  includeNonCo2: boolean;
  onSelectYear: (year: YearFilter) => void;
  onSelectCelebrity: (id: string) => void;
}

export const CarbonComparison: React.FC<CarbonComparisonProps> = ({
  celebrities,
  flightsByCelebrity,
  importedCelebrityIds,
  dataMode,
  celebrity,
  flights,
  yearFilter,
  includeNonCo2,
  onSelectYear,
  onSelectCelebrity,
}) => {
  const isImported = importedCelebrityIds.has(celebrity.id);
  const activeAdsb =
    dataMode === 'adsb' && !celebrity.isCustom && !isImported
      ? getAdsbSummary(celebrity.id, yearFilter)
      : null;

  const stats = useMemo(() => {
    const ultraShortCount = flights.filter((f) => f.isUltraShort).length;

    const totalFlightsCount = activeAdsb ? activeAdsb.flights : flights.length;
    const totalCo2 = activeAdsb
      ? getAdsbCo2(activeAdsb, includeNonCo2)
      : flights.reduce((sum, f) => sum + getFlightCo2(f, includeNonCo2), 0);
    const totalDistance = activeAdsb
      ? activeAdsb.distanceKm
      : flights.reduce((sum, f) => sum + f.distanceKm, 0);
    const totalDurationMin = activeAdsb
      ? Math.round((activeAdsb.distanceKm / celebrity.aircraft.cruiseSpeedKmh + activeAdsb.flights * 0.34) * 60)
      : flights.reduce((sum, f) => sum + f.durationMin, 0);
    const totalFuelLiters = activeAdsb
      ? activeAdsb.fuelLiters
      : flights.reduce((sum, f) => sum + f.fuelLiters, 0);
    const totalFuelCostEur = activeAdsb
      ? Math.round(activeAdsb.fuelLiters * CARBON_BENCHMARKS.jetFuelEurPerLiter)
      : flights.reduce((sum, f) => sum + f.fuelCostEur, 0);

    const spanYears = yearFilter === 'all' ? 5 : 1;
    const avgAnnualCo2 = totalCo2 / spanYears;
    const frenchAvg = CARBON_BENCHMARKS.frenchAverageTonnesPerYear;
    const frenchRatio = avgAnnualCo2 / frenchAvg;
    const frenchTotalYears = totalCo2 / frenchAvg;
    const frenchLifetimes = frenchTotalYears / CARBON_BENCHMARKS.frenchLifeExpectancyYears;
    const parisRatio = avgAnnualCo2 / CARBON_BENCHMARKS.parisAgreementTonnesPerYear;
    const daysToEqualOneFrenchYear =
      avgAnnualCo2 > 0 ? Math.max(0.2, (frenchAvg / avgAnnualCo2) * 365) : 365;

    return {
      totalFlightsCount,
      totalCo2,
      avgPerFlight: totalFlightsCount > 0 ? totalCo2 / totalFlightsCount : 0,
      totalDistance,
      earthLaps: totalDistance / CARBON_BENCHMARKS.earthCircumferenceKm,
      totalDurationMin,
      totalFuelLiters,
      totalFuelCostEur,
      ultraShortCount,
      frenchRatio,
      frenchTotalYears,
      frenchLifetimes,
      parisRatio,
      daysToEqualOneFrenchYear,
      carKm: Math.round((totalCo2 * 1000) / CARBON_BENCHMARKS.carKgCo2PerKm),
      parisNycRoundTrips: Math.round(totalCo2 / CARBON_BENCHMARKS.parisNycRoundTripTonnes),
      treesNeeded: Math.round((totalCo2 * 1000) / CARBON_BENCHMARKS.treeKgCo2PerYear),
      tgvTrips: Math.round((totalCo2 * 1000) / CARBON_BENCHMARKS.tgvParisMarseilleKg),
    };
  }, [activeAdsb, celebrity.aircraft.cruiseSpeedKmh, flights, includeNonCo2, yearFilter]);

  // Yearly evolution for the selected celebrity (2022–2026)
  const yearlyData = useMemo(() => {
    const allCelebFlights = flightsByCelebrity[celebrity.id] ?? [];
    const rows = YEARS.map((yr) => {
      const yrAdsb =
        dataMode === 'adsb' && !celebrity.isCustom && !isImported
          ? getAdsbSummary(celebrity.id, yr as YearFilter)
          : null;
      if (yrAdsb) {
        return { year: yr, count: yrAdsb.flights, co2: getAdsbCo2(yrAdsb, includeNonCo2) };
      }
      const yrFlights = allCelebFlights.filter((f) => f.year === yr);
      const co2 = yrFlights.reduce((acc, f) => acc + getFlightCo2(f, includeNonCo2), 0);
      return { year: yr, count: yrFlights.length, co2 };
    });
    const maxCo2 = Math.max(...rows.map((r) => r.co2), 1);
    return { rows, maxCo2 };
  }, [celebrity.id, celebrity.isCustom, isImported, dataMode, flightsByCelebrity, includeNonCo2]);

  // Leaderboard across all stars for the active yearFilter
  const leaderboard = useMemo(() => {
    const rows = celebrities.map((c) => {
      const cImported = importedCelebrityIds.has(c.id);
      const cAdsb =
        dataMode === 'adsb' && !c.isCustom && !cImported
          ? getAdsbSummary(c.id, yearFilter)
          : null;
      if (cAdsb) {
        return { celebrity: c, co2: getAdsbCo2(cAdsb, includeNonCo2), count: cAdsb.flights };
      }
      const cFlights = (flightsByCelebrity[c.id] ?? []).filter((f) =>
        yearFilter === 'all' ? true : f.year === yearFilter
      );
      const co2 = cFlights.reduce((acc, f) => acc + getFlightCo2(f, includeNonCo2), 0);
      return { celebrity: c, co2, count: cFlights.length };
    }).sort((a, b) => b.co2 - a.co2);
    const maxCo2 = Math.max(rows[0]?.co2 ?? 1, 1);
    return { rows, maxCo2 };
  }, [celebrities, flightsByCelebrity, importedCelebrityIds, dataMode, yearFilter, includeNonCo2]);

  const periodLabel = yearFilter === 'all' ? '2022–2026 (5 ans)' : `en ${yearFilter}`;

  return (
    <section className="space-y-6">
      {/* 4 Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total CO2 */}
        <div className="rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-500/10 via-[#0a101f] to-[#0a101f] p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-300/90">
              Bilan Carbone Total
            </span>
            <div className="rounded-lg bg-amber-500/15 p-2 text-amber-400">
              <Flame className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-white font-mono-num">
              {formatNumberFR(stats.totalCo2, 1)}
            </span>
            <span className="text-sm font-semibold text-amber-300">
              t CO₂{includeNonCo2 ? 'éq' : ''}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Moyenne de{' '}
            <span className="font-mono-num font-semibold text-slate-200">
              {formatNumberFR(stats.avgPerFlight, 1)} t
            </span>{' '}
            par vol ({activeAdsb ? `~${formatNumberFR(stats.totalFlightsCount)} vols ADS-B` : `${stats.totalFlightsCount} trajets`} {periodLabel})
          </p>
        </div>

        {/* Card 2: French Citizen Comparison */}
        <div className="rounded-2xl border border-rose-500/25 bg-gradient-to-br from-rose-500/10 via-[#0a101f] to-[#0a101f] p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-rose-300/90">
              Comparé à un Français
            </span>
            <div className="rounded-lg bg-rose-500/15 p-2 text-rose-400">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-white font-mono-num">
              {formatNumberFR(stats.frenchTotalYears, 1)}
            </span>
            <span className="text-sm font-semibold text-rose-300">ans d’un Français</span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Soit{' '}
            <span className="font-mono-num font-semibold text-rose-300">
              ×{formatNumberFR(stats.frenchRatio, 0)}
            </span>{' '}
            l’empreinte annuelle moyenne (8,3 t/an)
            {stats.frenchLifetimes >= 1 && (
              <span className="text-slate-300">
                {' '}
                · ≈ {formatNumberFR(stats.frenchLifetimes, 1)} vies
              </span>
            )}
          </p>
        </div>

        {/* Card 3: Distance & Earth Laps */}
        <div className="rounded-2xl border border-sky-500/25 bg-gradient-to-br from-sky-500/10 via-[#0a101f] to-[#0a101f] p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-300/90">
              Distance & Temps en vol
            </span>
            <div className="rounded-lg bg-sky-500/15 p-2 text-sky-400">
              <Globe className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-white font-mono-num">
              {formatNumberFR(stats.totalDistance)}
            </span>
            <span className="text-sm font-semibold text-sky-300">km</span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            <span className="font-mono-num font-semibold text-slate-200">
              {formatNumberFR(stats.earthLaps, 1)} tours
            </span>{' '}
            de la Terre · {formatDuration(stats.totalDurationMin)} dans les airs
          </p>
        </div>

        {/* Card 4: Fuel & Short Hops */}
        <div className="rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-indigo-500/10 via-[#0a101f] to-[#0a101f] p-5 shadow-lg">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300/90">
              Kérosène Jet A-1 Brûlé
            </span>
            <div className="rounded-lg bg-indigo-500/15 p-2 text-indigo-400">
              <Fuel className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-white font-mono-num">
              {formatNumberFR(Math.round(stats.totalFuelLiters / 1000))}
            </span>
            <span className="text-sm font-semibold text-indigo-300">000 L</span>
          </div>
          <p className="mt-2 text-xs text-slate-400 flex items-center justify-between gap-2">
            <span>≈ {formatNumberFR(stats.totalFuelCostEur)} € carburant</span>
            {stats.ultraShortCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                <AlertTriangle className="h-2.5 w-2.5" />
                {stats.ultraShortCount} vol{stats.ultraShortCount > 1 ? 's' : ''} &lt;500 km
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Deep French Citizen Comparison Panel */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0a101f] p-5 sm:p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-5 border-b border-slate-800/80">
          <div>
            <h3 className="font-display text-lg font-bold text-white">
              Face-à-Face : {celebrity.name} vs un citoyen français moyen
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Comparaison basée sur l’empreinte carbone moyenne d’un Français (
              <span className="text-emerald-300 font-semibold">8,3 t CO₂eq/an</span>, SDES 2025) et
              l’objectif de l’Accord de Paris (
              <span className="text-sky-300 font-semibold">2,0 t CO₂eq/an</span>).
            </p>
          </div>
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-right shrink-0">
            <div className="text-[11px] text-rose-200/80">
              Pour émettre autant qu’un Français en 1 an, il suffit de :
            </div>
            <div className="font-display text-xl font-bold text-rose-300 font-mono-num">
              {stats.daysToEqualOneFrenchYear < 1
                ? `${Math.max(1, Math.round(stats.daysToEqualOneFrenchYear * 24))} heures`
                : `${formatNumberFR(stats.daysToEqualOneFrenchYear, 1)} jours`}
            </div>
          </div>
        </div>

        {/* Visual Scale Bars */}
        <div className="mt-5 space-y-4">
          {/* Star Bar */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-white">
                ✈️ {celebrity.name} — Jet privé seul ({yearFilter === 'all' ? 'moyenne/an' : yearFilter})
              </span>
              <span className="font-mono-num font-bold text-amber-300">
                {formatNumberFR(yearFilter === 'all' ? stats.totalCo2 / 5 : stats.totalCo2, 1)} t
                CO₂/an
              </span>
            </div>
            <div className="h-4 w-full rounded-full bg-slate-900 overflow-hidden p-0.5 border border-slate-800">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: '100%',
                  background: `linear-gradient(90deg, ${celebrity.accentColor}, #f59e0b)`,
                }}
              />
            </div>
          </div>

          {/* French Citizen Bar */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-emerald-300">
                🇫🇷 Français moyen (logement, alimentation, transports, biens inclus)
              </span>
              <span className="font-mono-num font-semibold text-emerald-300">
                8,3 t CO₂eq/an ({formatNumberFR(100 / Math.max(1, stats.frenchRatio), 1)}%)
              </span>
            </div>
            <div className="h-4 w-full rounded-full bg-slate-900 overflow-hidden p-0.5 border border-slate-800">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-700"
                style={{
                  width: `${Math.max(1.2, Math.min(100, (1 / Math.max(1, stats.frenchRatio)) * 100))}%`,
                }}
              />
            </div>
          </div>

          {/* Paris Agreement Target Bar */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-sky-300">
                🎯 Objectif Accord de Paris 2050 (budget soutenable par habitant)
              </span>
              <span className="font-mono-num font-semibold text-sky-300">
                2,0 t CO₂eq/an (×{formatNumberFR(stats.parisRatio, 0)} dépassé)
              </span>
            </div>
            <div className="h-4 w-full rounded-full bg-slate-900 overflow-hidden p-0.5 border border-slate-800">
              <div
                className="h-full rounded-full bg-sky-400 transition-all duration-700"
                style={{
                  width: `${Math.max(0.7, Math.min(100, (1 / Math.max(1, stats.parisRatio)) * 100))}%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* 4 Concrete Real-World Equivalences */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-800/80 bg-slate-900/60 p-3.5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Car className="h-4 w-4 text-sky-400" />
              <span>En voiture essence</span>
            </div>
            <div className="mt-1.5 font-mono-num text-lg font-bold text-white">
              {formatNumberFR(stats.carKm)} km
            </div>
            <div className="text-[11px] text-slate-500">
              ≈ {formatNumberFR(stats.carKm / 40075, 1)} tours de la Terre
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-slate-900/60 p-3.5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Plane className="h-4 w-4 text-amber-400" />
              <span>Paris ↔ New York (éco)</span>
            </div>
            <div className="mt-1.5 font-mono-num text-lg font-bold text-white">
              {formatNumberFR(stats.parisNycRoundTrips)} A/R
            </div>
            <div className="text-[11px] text-slate-500">
              sur vol commercial (1,75 t CO₂/AR)
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-slate-900/60 p-3.5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <TreePine className="h-4 w-4 text-emerald-400" />
              <span>Arbres pour absorber</span>
            </div>
            <div className="mt-1.5 font-mono-num text-lg font-bold text-white">
              {formatNumberFR(stats.treesNeeded)}
            </div>
            <div className="text-[11px] text-slate-500">
              arbres matures pendant 1 an complet
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-slate-900/60 p-3.5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <TrainFront className="h-4 w-4 text-indigo-400" />
              <span>Paris ↔ Marseille en TGV</span>
            </div>
            <div className="mt-1.5 font-mono-num text-lg font-bold text-white">
              {formatNumberFR(stats.tgvTrips)}
            </div>
            <div className="text-[11px] text-slate-500">
              trajets en train électrique (2,4 kg CO₂)
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Charts Grid: Yearly Evolution + Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Yearly Evolution 2022–2026 */}
        <div className="rounded-2xl border border-slate-800/90 bg-[#0a101f] p-5 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-sky-400" />
                Évolution annuelle — {celebrity.name}
              </h3>
              <span className="text-[11px] text-slate-500">Cliquez une année</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {activeAdsb
                ? 'Totaux annuels ADS-B recensés / estimés (2022–2026).'
                : 'Émissions de CO₂ par année sur les trajets cartographiés (2022–2026).'}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-5 gap-3 items-end h-48 pt-6">
            {yearlyData.rows.map((row) => {
              const heightPct = Math.max(10, (row.co2 / yearlyData.maxCo2) * 100);
              const isSelected = yearFilter === row.year;
              return (
                <button
                  key={row.year}
                  onClick={() => onSelectYear(row.year as YearFilter)}
                  className="group flex flex-col items-center h-full justify-end cursor-pointer"
                >
                  <div className="mb-1.5 text-[11px] font-mono-num font-semibold text-slate-300 group-hover:text-white transition">
                    {formatNumberFR(row.co2, 0)} t
                  </div>
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[44px] rounded-t-lg transition-all duration-500 ${
                        isSelected
                          ? 'ring-2 ring-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.35)]'
                          : 'opacity-75 group-hover:opacity-100'
                      }`}
                      style={{
                        height: `${heightPct}%`,
                        background: isSelected
                          ? `linear-gradient(180deg, #38bdf8, ${celebrity.accentColor})`
                          : `linear-gradient(180deg, ${celebrity.accentColor}, #1e293b)`,
                      }}
                    />
                  </div>
                  <div
                    className={`mt-2 font-mono-num text-xs font-bold ${
                      isSelected ? 'text-sky-300' : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                  >
                    {row.year}
                  </div>
                  <div className="text-[10px] text-slate-500">{row.count} vols</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Global Ranking Leaderboard */}
        <div className="rounded-2xl border border-slate-800/90 bg-[#0a101f] p-5 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-400" />
              Classement carbone ({yearFilter === 'all' ? '2022–2026' : yearFilter})
            </h3>
            <span className="text-[11px] text-slate-500">Cliquez une star</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Comparaison des {celebrities.length} personnalités suivies (en tonnes de CO₂{includeNonCo2 ? 'éq' : ''} —{' '}
            {dataMode === 'adsb' ? 'totaux ADS-B réels' : 'trajets animés'}).
          </p>

          <div className="mt-4 space-y-2">
            {leaderboard.rows.map((item, idx) => {
              const isCurrent = item.celebrity.id === celebrity.id;
              const widthPct = Math.max(4, (item.co2 / leaderboard.maxCo2) * 100);
              return (
                <button
                  key={item.celebrity.id}
                  onClick={() => onSelectCelebrity(item.celebrity.id)}
                  className={`w-full rounded-lg px-2.5 py-1.5 text-left transition cursor-pointer ${
                    isCurrent
                      ? 'bg-slate-800/90 ring-1 ring-sky-400/60'
                      : 'hover:bg-slate-800/45'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-num text-[11px] text-slate-500 w-4">
                        #{idx + 1}
                      </span>
                      <span
                        className={`truncate font-medium ${
                          isCurrent ? 'text-white font-semibold' : 'text-slate-300'
                        }`}
                      >
                        {item.celebrity.name}
                      </span>
                      <span className="hidden sm:inline text-[10px] text-slate-500 truncate">
                        ({item.celebrity.aircraft.model.split(' ')[0]})
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono-num">
                      <span className="text-[11px] text-slate-500">{item.count} vols</span>
                      <span className="font-semibold text-amber-300">
                        {formatNumberFR(item.co2, 0)} t
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: isCurrent ? '#38bdf8' : item.celebrity.accentColor,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
