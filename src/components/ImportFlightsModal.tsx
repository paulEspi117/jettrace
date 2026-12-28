import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  Download,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ClipboardPaste,
} from 'lucide-react';
import type { Celebrity, RawFlight } from '../types';
import {
  parseFlightsFileContent,
  SAMPLE_IMPORT_CSV,
  type ParsedImportResult,
} from '../utils/importFlights';
import { formatDateFR } from '../utils/carbon';

interface ImportFlightsModalProps {
  open: boolean;
  celebrities: Celebrity[];
  activeCelebrityId: string;
  onClose: () => void;
  onImportFlights: (
    targetCelebrityId: string,
    flights: RawFlight[],
    mode: 'replace' | 'merge'
  ) => void;
}

export const ImportFlightsModal: React.FC<ImportFlightsModalProps> = ({
  open,
  celebrities,
  activeCelebrityId,
  onClose,
  onImportFlights,
}) => {
  const [targetId, setTargetId] = useState(activeCelebrityId);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setTargetId(activeCelebrityId);
    setImportMode('replace');
    setRawText('');
    setFileName('');
    setShowPasteBox(false);
  }, [open, activeCelebrityId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const parsed: ParsedImportResult | null = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseFlightsFileContent(rawText, fileName || 'paste.csv');
  }, [rawText, fileName]);

  if (!open) return null;

  const handleReadFile = (file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setRawText(String(reader.result ?? ''));
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob(['\uFEFF' + SAMPLE_IMPORT_CSV], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modele-jettrace-vols.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadSample = () => {
    setFileName('exemple-vols-2024-2026.csv');
    setRawText(SAMPLE_IMPORT_CSV);
    setShowPasteBox(true);
  };

  const handleConfirm = () => {
    if (!parsed || parsed.flights.length === 0) return;
    onImportFlights(targetId, parsed.flights, importMode);
  };

  const targetCelebrity = celebrities.find((c) => c.id === targetId);

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-flights-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1222] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/30">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 id="import-flights-title" className="font-display text-lg font-bold text-white">
                Importer un historique de vols (CSV / JSON)
              </h2>
              <p className="text-xs text-slate-400">
                Chargez des centaines de trajets (exports ADS-B, ClimateJets, tableur Excel ou JSON).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* Target & Strategy */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Personnalité cible
              </label>
              <select
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              >
                {celebrities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.aircraft.model})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Mode d’importation
              </label>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                    importMode === 'replace'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Remplacer
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('merge')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                    importMode === 'merge'
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Fusionner
                </button>
              </div>
            </div>
          </div>

          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleReadFile(f);
            }}
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${
              isDragging
                ? 'border-sky-400 bg-sky-500/10'
                : 'border-slate-700/80 bg-slate-900/45 hover:border-slate-600'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleReadFile(f);
              }}
            />

            <Upload className="mx-auto h-7 w-7 text-sky-400 mb-2" />
            <p className="text-xs sm:text-sm font-semibold text-white">
              {fileName ? (
                <>Fichier chargé : <span className="text-sky-300 font-mono-num">{fileName}</span></>
              ) : (
                'Glissez-déposez un fichier .csv ou .json ici'
              )}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Colonnes reconnues : <code className="text-slate-200">Date</code>,{' '}
              <code className="text-slate-200">Depart_IATA / from</code>,{' '}
              <code className="text-slate-200">Arrivee_IATA / to</code>,{' '}
              <code className="text-slate-200">Contexte / note</code> (séparateur <code>;</code> ou{' '}
              <code>,</code>, codes IATA ou OACI).
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Choisir un fichier
              </button>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-sky-400" />
                Télécharger un modèle CSV
              </button>
              <button
                type="button"
                onClick={() => setShowPasteBox((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition cursor-pointer"
              >
                <ClipboardPaste className="h-3.5 w-3.5 text-amber-400" />
                {showPasteBox ? 'Masquer la zone texte' : 'Coller du CSV / JSON'}
              </button>
              <button
                type="button"
                onClick={handleLoadSample}
                className="text-xs font-medium text-sky-300 hover:text-sky-200 underline underline-offset-4 px-2 py-1 cursor-pointer"
              >
                Tester avec un exemple
              </button>
            </div>
          </div>

          {/* Optional Paste Textarea */}
          {showPasteBox && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Contenu CSV ou JSON brut
              </label>
              <textarea
                rows={6}
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  if (!fileName) setFileName('saisie-manuelle.csv');
                }}
                placeholder={'Date;Depart_IATA;Arrivee_IATA;Contexte\n2024-05-10;LBG;NCE;Festival de Cannes'}
                className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 p-3 font-mono-num text-[11px] text-slate-200 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
              />
            </div>
          )}

          {/* Parsed Result Preview */}
          {parsed && (
            <div className="space-y-3">
              {parsed.errors.length > 0 ? (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                  <div>{parsed.errors.join(' ')}</div>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      {parsed.flights.length} trajet{parsed.flights.length > 1 ? 's' : ''} valide
                      {parsed.flights.length > 1 ? 's' : ''} prêt
                      {parsed.flights.length > 1 ? 's' : ''} à être importé
                      {parsed.flights.length > 1 ? 's' : ''} pour {targetCelebrity?.name}
                    </span>
                    {parsed.skippedRows > 0 && (
                      <span className="text-[11px] text-amber-300">
                        {parsed.skippedRows} ligne{parsed.skippedRows > 1 ? 's' : ''} ignorée
                        {parsed.skippedRows > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>

                  {parsed.unknownAirports.length > 0 && (
                    <div className="text-[11px] text-amber-200/90">
                      Codes aéroports non reconnus :{' '}
                      <span className="font-mono-num">{parsed.unknownAirports.join(', ')}</span>
                    </div>
                  )}

                  <div className="mt-2 max-h-36 overflow-y-auto rounded-lg border border-slate-800/80 bg-[#080d1a] divide-y divide-slate-800/60">
                    {parsed.flights.slice(0, 6).map((f, idx) => (
                      <div
                        key={`${f.date}-${f.from}-${f.to}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono-num text-slate-400">
                            {formatDateFR(f.date)}
                          </span>
                          <span className="font-mono-num font-bold text-sky-300">{f.from}</span>
                          <ArrowRight className="h-3 w-3 text-slate-500" />
                          <span className="font-mono-num font-bold text-amber-300">{f.to}</span>
                        </div>
                        <span className="text-slate-400 truncate max-w-[240px]">{f.note}</span>
                      </div>
                    ))}
                    {parsed.flights.length > 6 && (
                      <div className="px-3 py-1.5 text-center text-[11px] text-slate-500">
                        + {parsed.flights.length - 6} autres trajets…
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={!parsed || parsed.flights.length === 0}
            onClick={handleConfirm}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-sky-500/20"
          >
            <Upload className="h-3.5 w-3.5" />
            Importer{' '}
            {parsed && parsed.flights.length > 0 ? `${parsed.flights.length} vols` : ''} et lancer
            l’animation
          </button>
        </div>
      </div>
    </div>
  );
};
