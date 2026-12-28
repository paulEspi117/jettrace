import React from 'react';
import {
  Info,
  Radio,
  Map as MapIcon,
  Upload,
  RotateCcw,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import type { AdsbYearSummary, Celebrity, DataMode, YearFilter } from '../types';
import { formatNumberFR } from '../utils/carbon';

interface TransparencyBannerProps {
  celebrity: Celebrity;
  yearFilter: YearFilter;
  mappedFlightsCount: number;
  adsbSummary: AdsbYearSummary | null;
  dataMode: DataMode;
  onChangeDataMode: (mode: DataMode) => void;
  hasImportedFlights: boolean;
  onOpenImportModal: () => void;
  onResetImportedFlights: () => void;
  onOpenMethodology: () => void;
}

export const TransparencyBanner: React.FC<TransparencyBannerProps> = ({
  celebrity,
  yearFilter,
  mappedFlightsCount,
  adsbSummary,
  dataMode,
  onChangeDataMode,
  hasImportedFlights,
  onOpenImportModal,
  onResetImportedFlights,
  onOpenMethodology,
}) => {
  const periodLabel = yearFilter === 'all' ? '2022–2026' : `en ${yearFilter}`;
  const showAdsbComparison = Boolean(adsbSummary && !celebrity.isCustom && !hasImportedFlights);

  return (
    <section
      aria-label="Transparence des données et mode de calcul"
      className="rounded-2xl border border-sky-500/25 bg-gradient-to-r from-[#0b1326] via-[#0a1020] to-[#0b1326] px-4 py-3.5 sm:px-5 shadow-lg"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Clear factual explanation */}
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
              hasImportedFlights
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-sky-500/35 bg-sky-500/12 text-sky-300'
            }`}
          >
            {hasImportedFlights ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <Info className="h-4 w-4" />
            )}
          </div>

          <div className="min-w-0 space-y-1">
            {hasImportedFlights ? (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-white">
                  <span>
                    Historique CSV / JSON importé pour {celebrity.name} ({mappedFlightsCount} vol
                    {mappedFlightsCount > 1 ? 's' : ''} {periodLabel})
                  </span>
                  <span className="rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    Données importées
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  La carte, les compteurs et le bilan carbone utilisent exactement vos trajets
                  importés (stockés localement dans votre navigateur).
                </p>
              </>
            ) : showAdsbComparison && adsbSummary ? (
              <>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm font-semibold text-white">
                  <span>
                    <span className="font-mono-num text-sky-300">{mappedFlightsCount}</span> trajets
                    majeurs animés sur la carte
                  </span>
                  <span className="text-slate-600">·</span>
                  <span>
                    Total ADS-B recensé {periodLabel} :{' '}
                    <span className="font-mono-num text-amber-300">
                      ~{formatNumberFR(adsbSummary.flights)} vols
                    </span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                      adsbSummary.confidence === 'published'
                        ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300'
                        : 'border-amber-500/35 bg-amber-500/12 text-amber-200'
                    }`}
                  >
                    {adsbSummary.confidence === 'published'
                      ? 'Bilan ADS-B publié'
                      : 'Estimation ADS-B'}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                  Source : <span className="text-slate-300">{adsbSummary.source}</span>. La carte
                  anime un échantillon des grands trajets documentés (les logs ADS-B complets étant
                  payants ou masqués via FAA LADD/PIA, et certains appareils étant parfois prêtés à
                  des tiers).{' '}
                  {adsbSummary.note && (
                    <span className="text-slate-300/90">{adsbSummary.note} </span>
                  )}
                  <button
                    type="button"
                    onClick={onOpenMethodology}
                    className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 underline underline-offset-2 cursor-pointer"
                  >
                    <BookOpen className="h-3 w-3" />
                    En savoir plus
                  </button>
                </p>
              </>
            ) : (
              <>
                <div className="text-xs sm:text-sm font-semibold text-white">
                  Personnalité personnalisée — {mappedFlightsCount} trajet
                  {mappedFlightsCount > 1 ? 's' : ''} enregistré{mappedFlightsCount > 1 ? 's' : ''}{' '}
                  {periodLabel}
                </div>
                <p className="text-xs text-slate-400">
                  Le bilan carbone ci-dessous correspond exactement aux trajets saisis ou importés
                  pour {celebrity.name}.
                </p>
              </>
            )}
          </div>
        </div>

        {/* Right: Mode Toggle + CSV Import */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {showAdsbComparison && (
            <div
              role="group"
              aria-label="Base de calcul du bilan carbone"
              className="inline-flex items-center rounded-xl border border-slate-700/80 bg-slate-900/90 p-1"
            >
              <button
                type="button"
                onClick={() => onChangeDataMode('adsb')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                  dataMode === 'adsb'
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Radio className="h-3 w-3" />
                Total ADS-B réel
              </button>
              <button
                type="button"
                onClick={() => onChangeDataMode('mapped')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                  dataMode === 'mapped'
                    ? 'bg-sky-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <MapIcon className="h-3 w-3" />
                Trajets animés ({mappedFlightsCount})
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenImportModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-800/70 px-3 py-2 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 hover:text-white transition cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-sky-400" />
            Importer CSV / JSON
          </button>

          {hasImportedFlights && (
            <button
              type="button"
              onClick={onResetImportedFlights}
              title="Revenir aux trajets d'origine pour cette personnalité"
              className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 py-2 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20 transition cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Réinitialiser
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
