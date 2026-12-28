import React, { useMemo, useState } from 'react';
import {
  Search,
  ArrowUpDown,
  Download,
  Upload,
  AlertTriangle,
  MapPin,
  ArrowRight,
} from 'lucide-react';
import type { AdsbYearSummary, Celebrity, Flight, YearFilter } from '../types';
import {
  formatDateFR,
  formatDuration,
  formatFrenchEquivalent,
  formatNumberFR,
  getFlightCo2,
} from '../utils/carbon';

interface FlightsTableProps {
  celebrity: Celebrity;
  flights: Flight[];
  yearFilter: YearFilter;
  includeNonCo2: boolean;
  adsbSummary: AdsbYearSummary | null;
  hasImportedFlights: boolean;
  selectedFlightId: string | null;
  onSelectFlight: (flightId: string | null) => void;
  onScrollToMap: () => void;
  onOpenImportModal: () => void;
}

type SortKey = 'date' | 'distanceKm' | 'durationMin' | 'fuelLiters' | 'co2';
type DistanceFilter = 'all' | 'short' | 'medium' | 'long';

export const FlightsTable: React.FC<FlightsTableProps> = ({
  celebrity,
  flights,
  yearFilter,
  includeNonCo2,
  adsbSummary,
  hasImportedFlights,
  selectedFlightId,
  onSelectFlight,
  onScrollToMap,
  onOpenImportModal,
}) => {
  const [query, setQuery] = useState('');
  const [distanceFilter, setDistanceFilter] = useState<DistanceFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortAsc, setSortAsc] = useState(false); // Most recent first by default

  const counts = useMemo(() => {
    return {
      all: flights.length,
      short: flights.filter((f) => f.distanceKm < 500).length,
      medium: flights.filter((f) => f.distanceKm >= 500 && f.distanceKm <= 4000).length,
      long: flights.filter((f) => f.distanceKm > 4000).length,
    };
  }, [flights]);

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();

    const filtered = flights.filter((f) => {
      if (distanceFilter === 'short' && f.distanceKm >= 500) return false;
      if (distanceFilter === 'medium' && (f.distanceKm < 500 || f.distanceKm > 4000))
        return false;
      if (distanceFilter === 'long' && f.distanceKm <= 4000) return false;

      if (!q) return true;
      const haystack = `${f.date} ${f.from.code} ${f.from.city} ${f.from.country} ${f.to.code} ${f.to.city} ${f.to.country} ${f.note}`.toLowerCase();
      return haystack.includes(q);
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'date') cmp = a.date.localeCompare(b.date);
      else if (sortKey === 'distanceKm') cmp = a.distanceKm - b.distanceKm;
      else if (sortKey === 'durationMin') cmp = a.durationMin - b.durationMin;
      else if (sortKey === 'fuelLiters') cmp = a.fuelLiters - b.fuelLiters;
      else if (sortKey === 'co2')
        cmp = getFlightCo2(a, includeNonCo2) - getFlightCo2(b, includeNonCo2);
      return sortAsc ? cmp : -cmp;
    });
  }, [flights, query, distanceFilter, sortKey, sortAsc, includeNonCo2]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(key === 'date');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'Star',
      'Avion',
      'Depart_IATA',
      'Depart_Ville',
      'Arrivee_IATA',
      'Arrivee_Ville',
      'Distance_km',
      'Duree_min',
      'Kerosenes_L',
      includeNonCo2 ? 'CO2eq_tonnes' : 'CO2_direct_tonnes',
      'Contexte',
    ];
    const rows = filteredAndSorted.map((f) => [
      f.date,
      celebrity.name,
      celebrity.aircraft.model,
      f.from.code,
      f.from.city,
      f.to.code,
      f.to.city,
      f.distanceKm,
      f.durationMin,
      f.fuelLiters,
      getFlightCo2(f, includeNonCo2).toFixed(2),
      `"${f.note.replace(/"/g, '""')}"`,
    ]);

    const csv = '\uFEFF' + [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jettrace-${celebrity.id}-${yearFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const SortButton: React.FC<{ column: SortKey; label: string; alignRight?: boolean }> = ({
    column,
    label,
    alignRight,
  }) => (
    <button
      onClick={() => handleSort(column)}
      className={`inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider transition cursor-pointer ${
        sortKey === column ? 'text-sky-300' : 'text-slate-400 hover:text-slate-200'
      } ${alignRight ? 'ml-auto' : ''}`}
    >
      {label}
      <ArrowUpDown className="h-3 w-3 opacity-70" />
    </button>
  );

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-[#0a101f] shadow-xl overflow-hidden">
      {/* Table Header & Controls */}
      <div className="p-5 border-b border-slate-800/80 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-white">
              Journal détaillé des trajets — {celebrity.name} (
              {yearFilter === 'all' ? '2022–2026' : yearFilter})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {adsbSummary && !celebrity.isCustom && !hasImportedFlights
                ? `${flights.length} trajets majeurs illustrés ci-dessous (sur ~${formatNumberFR(adsbSummary.flights)} vols ADS-B recensés). Cliquez sur un vol pour le mettre en évidence sur la carte.`
                : 'Cliquez sur un trajet pour le mettre en évidence sur la carte animée ci-dessus.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              onClick={onOpenImportModal}
              className="inline-flex items-center gap-2 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/20 hover:text-white transition cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 text-sky-400" />
              Importer CSV / JSON
            </button>
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-sky-400" />
              Exporter CSV
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher une ville, code IATA (LBG, VNY...), ou événement..."
              className="w-full rounded-xl border border-slate-800 bg-slate-900/80 pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500/60 focus:outline-none focus:ring-1 focus:ring-sky-500/40"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Tous (${counts.all})` },
                { id: 'short', label: `Ultra-courts <500 km (${counts.short})` },
                { id: 'medium', label: `Moyens (${counts.medium})` },
                { id: 'long', label: `Long-courriers (${counts.long})` },
              ] as const
            ).map((f) => {
              const active = distanceFilter === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => setDistanceFilter(f.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium border transition cursor-pointer ${
                    active
                      ? f.id === 'short'
                        ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                        : 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Responsive Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800/80 bg-slate-900/50">
              <th className="py-3 px-4">
                <SortButton column="date" label="Date" />
              </th>
              <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Trajet (Départ → Arrivée)
              </th>
              <th className="py-3 px-4 text-right">
                <SortButton column="distanceKm" label="Distance" alignRight />
              </th>
              <th className="py-3 px-4 text-right">
                <SortButton column="durationMin" label="Durée" alignRight />
              </th>
              <th className="py-3 px-4 text-right hidden xl:table-cell">
                <SortButton column="fuelLiters" label="Kérosène" alignRight />
              </th>
              <th className="py-3 px-4 text-right">
                <SortButton
                  column="co2"
                  label={includeNonCo2 ? 'CO₂ éq.' : 'CO₂ direct'}
                  alignRight
                />
              </th>
              <th className="py-3 px-4 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Éq. Français
              </th>
              <th className="py-3 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Contexte / Remarque
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-xs">
            {filteredAndSorted.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-500">
                  Aucun vol ne correspond à votre recherche.
                </td>
              </tr>
            ) : (
              filteredAndSorted.map((flight) => {
                const co2 = getFlightCo2(flight, includeNonCo2);
                const isSelected = flight.id === selectedFlightId;
                return (
                  <tr
                    key={flight.id}
                    onClick={() => {
                      onSelectFlight(isSelected ? null : flight.id);
                      if (!isSelected) onScrollToMap();
                    }}
                    className={`transition cursor-pointer ${
                      isSelected
                        ? 'bg-yellow-400/10 hover:bg-yellow-400/15'
                        : 'hover:bg-slate-800/45'
                    }`}
                  >
                    <td className="py-3 px-4 whitespace-nowrap font-mono-num text-slate-300">
                      <div className="flex items-center gap-2">
                        {isSelected && (
                          <MapPin className="h-3.5 w-3.5 text-yellow-300 shrink-0" />
                        )}
                        {formatDateFR(flight.date)}
                      </div>
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-sky-300">
                          {flight.from.code}
                        </span>
                        <span className="text-slate-300 font-medium">{flight.from.city}</span>
                        <ArrowRight className="h-3 w-3 text-slate-500 mx-0.5 shrink-0" />
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-amber-300">
                          {flight.to.code}
                        </span>
                        <span className="text-slate-300 font-medium">{flight.to.city}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono-num text-slate-200">
                      {formatNumberFR(flight.distanceKm)} km
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono-num text-slate-400">
                      {formatDuration(flight.durationMin)}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono-num text-slate-400 hidden xl:table-cell">
                      {formatNumberFR(flight.fuelLiters)} L
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono-num font-bold text-amber-300">
                      {formatNumberFR(co2, 1)} t
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono-num text-rose-300 font-medium">
                      {formatFrenchEquivalent(co2)}
                    </td>

                    <td className="py-3 px-4 max-w-xs">
                      <div className="flex items-center gap-2">
                        {flight.isUltraShort && (
                          <span
                            title="Vol ultra-court inférieur à 500 km"
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-500/20 border border-rose-500/40 px-2 py-0.5 text-[10px] font-semibold text-rose-300"
                          >
                            <AlertTriangle className="h-2.5 w-2.5" />
                            Court
                          </span>
                        )}
                        <span className="text-slate-300 truncate" title={flight.note}>
                          {flight.note}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
