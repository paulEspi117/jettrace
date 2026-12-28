import React from 'react';
import { Calendar, Plane, Sparkles, UserPlus, Pencil, Trash2 } from 'lucide-react';
import type { Celebrity, CelebrityCategory, DataMode, Flight, YearFilter } from '../types';
import { YEARS } from '../data/celebrities';
import { getAdsbCo2, getAdsbSummary } from '../data/adsbAnnualStats';
import { formatNumberFR, getFlightCo2 } from '../utils/carbon';

interface SelectorBarProps {
  celebrities: Celebrity[];
  flightsByCelebrity: Record<string, Flight[]>;
  importedCelebrityIds: Set<string>;
  dataMode: DataMode;
  selectedCelebrityId: string;
  onSelectCelebrity: (id: string) => void;
  yearFilter: YearFilter;
  onSelectYear: (year: YearFilter) => void;
  categoryFilter: CelebrityCategory | 'Toutes';
  onSelectCategory: (cat: CelebrityCategory | 'Toutes') => void;
  includeNonCo2: boolean;
  onOpenAddModal: () => void;
  onEditCelebrity: (celebrity: Celebrity) => void;
  onDeleteCelebrity: (id: string) => void;
}

const CATEGORIES: (CelebrityCategory | 'Toutes')[] = [
  'Toutes',
  'Musique',
  'Tech & Business',
  'Sport',
  'Médias & Mode',
];

export const SelectorBar: React.FC<SelectorBarProps> = ({
  celebrities,
  flightsByCelebrity,
  importedCelebrityIds,
  dataMode,
  selectedCelebrityId,
  onSelectCelebrity,
  yearFilter,
  onSelectYear,
  categoryFilter,
  onSelectCategory,
  includeNonCo2,
  onOpenAddModal,
  onEditCelebrity,
  onDeleteCelebrity,
}) => {
  const filteredCelebrities =
    categoryFilter === 'Toutes'
      ? celebrities
      : celebrities.filter((c) => c.category === categoryFilter);

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-[#0a101f]/90 p-4 sm:p-5 shadow-xl">
      {/* Row 1: Year selector + Category filter */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-800/80">
        {/* Year selector */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 mr-1">
            <Calendar className="h-3.5 w-3.5 text-sky-400" />
            Année :
          </div>
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-900/90 p-1 border border-slate-800">
            {YEARS.map((yr) => {
              const active = yearFilter === yr;
              return (
                <button
                  key={yr}
                  onClick={() => onSelectYear(yr as YearFilter)}
                  className={`rounded-lg px-3 py-1.5 font-mono-num text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/25'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {yr}
                </button>
              );
            })}
            <button
              onClick={() => onSelectYear('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                yearFilter === 'all'
                  ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow-md shadow-sky-500/25'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              2022–2026 (Tout)
            </button>
          </div>
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                onClick={() => onSelectCategory(cat)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer border ${
                  active
                    ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: Celebrity Cards Grid */}
      <div className="mt-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Sélectionnez une personnalité pour lancer l’animation des vols ({filteredCelebrities.length}) :
          </span>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 hover:text-white transition cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Ajouter une personnalité
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {filteredCelebrities.map((celeb) => {
            const isSelected = celeb.id === selectedCelebrityId;
            const isImported = importedCelebrityIds.has(celeb.id);
            const celebFlights = (flightsByCelebrity[celeb.id] ?? []).filter((f) =>
              yearFilter === 'all' ? true : f.year === yearFilter
            );
            const adsb =
              dataMode === 'adsb' && !celeb.isCustom && !isImported
                ? getAdsbSummary(celeb.id, yearFilter)
                : null;
            const displayFlightsCount = adsb ? adsb.flights : celebFlights.length;
            const totalCo2 = adsb
              ? getAdsbCo2(adsb, includeNonCo2)
              : celebFlights.reduce((acc, f) => acc + getFlightCo2(f, includeNonCo2), 0);

            return (
              <div
                key={celeb.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectCelebrity(celeb.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCelebrity(celeb.id);
                  }
                }}
                className={`group relative flex flex-col justify-between rounded-xl border p-3 text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'border-sky-400/80 bg-slate-800/80 shadow-lg shadow-sky-500/10 ring-1 ring-sky-400/40'
                    : 'border-slate-800/90 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white shadow"
                      style={{
                        background: `linear-gradient(135deg, ${celeb.accentColor}, #1e293b)`,
                      }}
                    >
                      {celeb.initials}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-display text-xs sm:text-sm font-bold text-white group-hover:text-sky-200 transition">
                        {celeb.name}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                        <span className="truncate">{celeb.category}</span>
                        {celeb.isCustom && (
                          <span className="shrink-0 rounded bg-sky-500/20 px-1 py-0.2 text-[9px] font-semibold text-sky-300 border border-sky-500/30">
                            Perso
                          </span>
                        )}
                        {isImported && !celeb.isCustom && (
                          <span className="shrink-0 rounded bg-emerald-500/20 px-1 py-0.2 text-[9px] font-semibold text-emerald-300 border border-emerald-500/30">
                            CSV
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {celeb.isCustom ? (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        title="Modifier cette personnalité"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditCelebrity(celeb);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-sky-300 transition cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title="Supprimer cette personnalité"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCelebrity(celeb.id);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 transition cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    isSelected && (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8] mt-1" />
                    )
                  )}
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-slate-800/80 pt-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 text-slate-400 font-mono-num">
                    <Plane className="h-2.5 w-2.5" />
                    {adsb ? `~${displayFlightsCount}` : displayFlightsCount} vols
                  </span>
                  <span className="font-mono-num font-semibold text-amber-300">
                    {formatNumberFR(totalCo2, 0)} t
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
