import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  UserPlus,
  Plane,
  Plus,
  Trash2,
  Wand2,
  ArrowRight,
  AlertCircle,
  Check,
} from 'lucide-react';
import type { Aircraft, Celebrity, CelebrityCategory, RawFlight } from '../types';
import { AIRPORTS } from '../data/airports';
import {
  ACCENT_COLORS,
  AIRCRAFT_PRESETS,
  computeInitials,
  generateSampleFlights,
} from '../data/customCelebrities';
import { computeFlightMetrics, formatDateFR, formatNumberFR } from '../utils/carbon';

interface AddCelebrityModalProps {
  open: boolean;
  editingCelebrity?: Celebrity | null;
  onClose: () => void;
  onSave: (celebrity: Celebrity) => void;
}

const CATEGORIES: CelebrityCategory[] = [
  'Musique',
  'Tech & Business',
  'Sport',
  'Médias & Mode',
];

const SORTED_AIRPORTS = Object.values(AIRPORTS).sort((a, b) =>
  a.city.localeCompare(b.city, 'fr')
);

export const AddCelebrityModal: React.FC<AddCelebrityModalProps> = ({
  open,
  editingCelebrity,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CelebrityCategory>('Sport');
  const [nationality, setNationality] = useState('France');
  const [accentColor, setAccentColor] = useState(ACCENT_COLORS[0]);
  const [tagline, setTagline] = useState('');

  // Aircraft fields
  const [presetId, setPresetId] = useState<string>(AIRCRAFT_PRESETS[0].id);
  const [aircraftModel, setAircraftModel] = useState(AIRCRAFT_PRESETS[0].aircraft.model);
  const [tailNumber, setTailNumber] = useState(AIRCRAFT_PRESETS[0].aircraft.tailNumber);
  const [cruiseSpeedKmh, setCruiseSpeedKmh] = useState(
    AIRCRAFT_PRESETS[0].aircraft.cruiseSpeedKmh
  );
  const [fuelBurnLitersPerHour, setFuelBurnLitersPerHour] = useState(
    AIRCRAFT_PRESETS[0].aircraft.fuelBurnLitersPerHour
  );

  // Flights list & new flight draft
  const [flights, setFlights] = useState<RawFlight[]>([]);
  const [draftDate, setDraftDate] = useState('2025-06-15');
  const [draftFrom, setDraftFrom] = useState('LBG');
  const [draftTo, setDraftTo] = useState('TEB');
  const [draftNote, setDraftNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Reset or hydrate form when opening
  useEffect(() => {
    if (!open) return;
    setError(null);

    if (editingCelebrity) {
      setName(editingCelebrity.name);
      setCategory(editingCelebrity.category);
      setNationality(editingCelebrity.nationality);
      setAccentColor(editingCelebrity.accentColor);
      setTagline(editingCelebrity.tagline);
      setAircraftModel(editingCelebrity.aircraft.model);
      setTailNumber(editingCelebrity.aircraft.tailNumber);
      setCruiseSpeedKmh(editingCelebrity.aircraft.cruiseSpeedKmh);
      setFuelBurnLitersPerHour(editingCelebrity.aircraft.fuelBurnLitersPerHour);
      const matched = AIRCRAFT_PRESETS.find(
        (p) => p.aircraft.model === editingCelebrity.aircraft.model
      );
      setPresetId(matched ? matched.id : 'custom');
      setFlights([...editingCelebrity.rawFlights]);
      const last = editingCelebrity.rawFlights[editingCelebrity.rawFlights.length - 1];
      if (last) {
        setDraftFrom(last.to);
        setDraftTo(last.to === 'LBG' ? 'TEB' : 'LBG');
        setDraftDate(last.date);
      }
    } else {
      setName('');
      setCategory('Sport');
      setNationality('France');
      setAccentColor(ACCENT_COLORS[Math.floor(Math.random() * ACCENT_COLORS.length)]);
      setTagline('');
      setPresetId(AIRCRAFT_PRESETS[0].id);
      setAircraftModel(AIRCRAFT_PRESETS[0].aircraft.model);
      setTailNumber('Affrètement privé');
      setCruiseSpeedKmh(AIRCRAFT_PRESETS[0].aircraft.cruiseSpeedKmh);
      setFuelBurnLitersPerHour(AIRCRAFT_PRESETS[0].aircraft.fuelBurnLitersPerHour);
      setFlights([]);
      setDraftDate('2025-05-15');
      setDraftFrom('LBG');
      setDraftTo('NCE');
      setDraftNote('');
    }
  }, [open, editingCelebrity]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const currentAircraft: Aircraft = useMemo(
    () => ({
      model: aircraftModel.trim() || 'Jet privé',
      manufacturer: aircraftModel.trim().split(' ')[0] || 'Privé',
      tailNumber: tailNumber.trim() || 'Privé',
      cruiseSpeedKmh: Math.max(400, Number(cruiseSpeedKmh) || 900),
      fuelBurnLitersPerHour: Math.max(300, Number(fuelBurnLitersPerHour) || 1500),
      rangeKm: 11000,
      passengers: 16,
    }),
    [aircraftModel, tailNumber, cruiseSpeedKmh, fuelBurnLitersPerHour]
  );

  // Preview metrics for all currently added flights
  const previewFlights = useMemo(() => {
    return flights
      .map((raw, idx) => computeFlightMetrics('preview', currentAircraft, raw, idx))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [flights, currentAircraft]);

  const totalPreviewCo2 = useMemo(
    () => previewFlights.reduce((sum, f) => sum + f.co2TotalTonnes, 0),
    [previewFlights]
  );

  if (!open) return null;

  const handlePresetChange = (id: string) => {
    setPresetId(id);
    const preset = AIRCRAFT_PRESETS.find((p) => p.id === id);
    if (preset) {
      setAircraftModel(preset.aircraft.model);
      setCruiseSpeedKmh(preset.aircraft.cruiseSpeedKmh);
      setFuelBurnLitersPerHour(preset.aircraft.fuelBurnLitersPerHour);
      if (!tailNumber || tailNumber === 'Affrètement privé' || tailNumber.startsWith('N') || tailNumber.startsWith('F-')) {
        setTailNumber(preset.aircraft.tailNumber);
      }
    }
  };

  const handleAddFlight = () => {
    setError(null);
    if (!draftDate) {
      setError('Veuillez choisir une date entre 2022 et 2026.');
      return;
    }
    const year = Number(draftDate.slice(0, 4));
    if (year < 2022 || year > 2026) {
      setError('La date du vol doit être comprise entre 2022 et 2026.');
      return;
    }
    if (draftFrom === draftTo) {
      setError("L'aéroport de départ et d'arrivée doivent être différents.");
      return;
    }

    const fromCity = AIRPORTS[draftFrom]?.city ?? draftFrom;
    const toCity = AIRPORTS[draftTo]?.city ?? draftTo;
    const nextFlight: RawFlight = {
      date: draftDate,
      from: draftFrom,
      to: draftTo,
      note: draftNote.trim() || `Trajet privé ${fromCity} → ${toCity}`,
    };

    setFlights((prev) => [...prev, nextFlight]);
    // Smart chaining: next departure = previous arrival!
    setDraftFrom(draftTo);
    setDraftTo(draftTo === 'LBG' ? 'TEB' : 'LBG');
    setDraftNote('');
  };

  const handleRemoveFlight = (index: number) => {
    setFlights((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleGenerateSamples = () => {
    setError(null);
    const samples = generateSampleFlights();
    setFlights((prev) => (prev.length === 0 ? samples : [...prev, ...samples]));
    const last = samples[samples.length - 1];
    setDraftFrom(last.to);
    setDraftTo('LBG');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Veuillez saisir le nom de la personnalité.');
      return;
    }
    if (flights.length === 0) {
      setError(
        'Ajoutez au moins un trajet (ou cliquez sur « Générer des trajets d’exemple »).'
      );
      return;
    }

    const slugBase = name
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const id = editingCelebrity?.id ?? `custom-${slugBase || 'star'}-${Date.now()}`;

    const newCeleb: Celebrity = {
      id,
      name: name.trim(),
      category,
      nationality: nationality.trim() || 'International',
      initials: computeInitials(name),
      accentColor,
      tagline:
        tagline.trim() ||
        `Déplacements privés personnalisés en ${currentAircraft.model} (${flights.length} trajets suivis)`,
      aircraft: currentAircraft,
      rawFlights: [...flights].sort((a, b) => a.date.localeCompare(b.date)),
      isCustom: true,
    };

    onSave(newCeleb);
  };

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-celebrity-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1222] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-lg"
              style={{
                background: `linear-gradient(135deg, ${accentColor}, #1e293b)`,
              }}
            >
              {name.trim() ? (
                <span className="text-xs font-bold">{computeInitials(name)}</span>
              ) : (
                <UserPlus className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 id="add-celebrity-title" className="font-display text-lg font-bold text-white">
                {editingCelebrity
                  ? `Modifier ${editingCelebrity.name}`
                  : 'Ajouter une personnalité'}
              </h2>
              <p className="text-xs text-slate-400">
                Sauvegardée localement dans votre navigateur — intégrée à la carte, au bilan
                carbone et au classement.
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

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Profil */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
              1. Profil de la personnalité
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nom complet *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex : Kylian Mbappé, Rihanna, Mark Zuckerberg..."
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500/40"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Catégorie
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CelebrityCategory)}
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 px-2.5 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Nationalité
                  </label>
                  <input
                    type="text"
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                    placeholder="France"
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Description courte (optionnel)
                </label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Ex : Navettes Madrid ↔ Paris, compétitions & vacances"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Couleur des trajectoires sur la carte
                </label>
                <div className="flex items-center gap-2">
                  {ACCENT_COLORS.map((color) => {
                    const selected = accentColor === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setAccentColor(color)}
                        aria-label={`Couleur ${color}`}
                        className={`flex h-7 w-7 items-center justify-center rounded-full transition cursor-pointer ${
                          selected ? 'ring-2 ring-white scale-110' : 'opacity-75 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: color }}
                      >
                        {selected && <Check className="h-3.5 w-3.5 text-slate-950 stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Jet Privé */}
          <div className="space-y-3 border-t border-slate-800/80 pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
              <Plane className="h-3.5 w-3.5" />
              2. Jet privé / Appareil utilisé
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Modèle prédéfini (consommation réelle)
                </label>
                <select
                  value={presetId}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                >
                  {AIRCRAFT_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                  <option value="custom">Personnalisé...</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Immatriculation (ou affrètement)
                </label>
                <input
                  type="text"
                  value={tailNumber}
                  onChange={(e) => setTailNumber(e.target.value)}
                  placeholder="Ex : F-HMBP ou Affrètement privé"
                  className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 font-mono-num text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Nom de l’appareil
                </label>
                <input
                  type="text"
                  value={aircraftModel}
                  onChange={(e) => {
                    setAircraftModel(e.target.value);
                    setPresetId('custom');
                  }}
                  className="w-full rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Consommation (L/h)
                </label>
                <input
                  type="number"
                  min={300}
                  max={10000}
                  value={fuelBurnLitersPerHour}
                  onChange={(e) => {
                    setFuelBurnLitersPerHour(Number(e.target.value));
                    setPresetId('custom');
                  }}
                  className="w-full rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-1.5 font-mono-num text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Vitesse croisière (km/h)
                </label>
                <input
                  type="number"
                  min={400}
                  max={1200}
                  value={cruiseSpeedKmh}
                  onChange={(e) => {
                    setCruiseSpeedKmh(Number(e.target.value));
                    setPresetId('custom');
                  }}
                  className="w-full rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-1.5 font-mono-num text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Trajets 2022–2026 */}
          <div className="space-y-3 border-t border-slate-800/80 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                3. Trajets en jet (2022–2026) — {flights.length} ajouté
                {flights.length > 1 ? 's' : ''}
              </h3>
              <button
                type="button"
                onClick={handleGenerateSamples}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20 transition cursor-pointer"
              >
                <Wand2 className="h-3 w-3" />
                Générer des trajets d’exemple (2022–2026)
              </button>
            </div>

            {/* Draft flight builder box */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Départ
                  </label>
                  <select
                    value={draftFrom}
                    onChange={(e) => setDraftFrom(e.target.value)}
                    className="w-full rounded-lg border border-slate-700/80 bg-[#0b1222] px-2.5 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                  >
                    {SORTED_AIRPORTS.map((ap) => (
                      <option key={ap.code} value={ap.code}>
                        {ap.city} ({ap.code}) — {ap.country}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Arrivée
                  </label>
                  <select
                    value={draftTo}
                    onChange={(e) => setDraftTo(e.target.value)}
                    className="w-full rounded-lg border border-slate-700/80 bg-[#0b1222] px-2.5 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
                  >
                    {SORTED_AIRPORTS.map((ap) => (
                      <option key={ap.code} value={ap.code}>
                        {ap.city} ({ap.code}) — {ap.country}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Date (2022–2026)
                  </label>
                  <input
                    type="date"
                    min="2022-01-01"
                    max="2026-12-31"
                    value={draftDate}
                    onChange={(e) => setDraftDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-700/80 bg-[#0b1222] px-2.5 py-1.5 font-mono-num text-xs text-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  placeholder="Contexte / événement (ex : Match Ligue des Champions, Fashion Week...)"
                  className="flex-1 rounded-lg border border-slate-700/80 bg-[#0b1222] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddFlight}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-500/20 border border-sky-400/50 px-4 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/30 transition cursor-pointer shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ajouter ce trajet
                </button>
              </div>
            </div>

            {/* Added flights list */}
            {flights.length > 0 ? (
              <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-800/80 divide-y divide-slate-800/60 bg-slate-900/40">
                {flights.map((raw, idx) => {
                  const m = computeFlightMetrics('tmp', currentAircraft, raw, idx);
                  return (
                    <div
                      key={`${raw.date}-${raw.from}-${raw.to}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-slate-800/40"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-mono-num text-[11px] text-slate-400">
                          {formatDateFR(raw.date)}
                        </span>
                        <span className="font-mono-num font-bold text-sky-300">{raw.from}</span>
                        <ArrowRight className="h-3 w-3 text-slate-500" />
                        <span className="font-mono-num font-bold text-amber-300">{raw.to}</span>
                        <span className="text-slate-400 truncate max-w-[180px] sm:max-w-[240px]">
                          {raw.note}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono-num text-[11px] text-slate-400 hidden sm:inline">
                          {formatNumberFR(m.distanceKm)} km
                        </span>
                        <span className="font-mono-num text-[11px] font-semibold text-amber-300">
                          {formatNumberFR(m.co2TotalTonnes, 1)} t
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveFlight(idx)}
                          title="Supprimer ce trajet"
                          className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300 transition cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-800 py-5 text-center text-xs text-slate-500">
                Aucun trajet ajouté pour l’instant. Choisissez un départ et une arrivée ci-dessus, ou
                cliquez sur <strong>« Générer des trajets d’exemple »</strong>.
              </div>
            )}
          </div>

          {/* Sticky Footer inside form */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-800 pt-4">
            <div className="text-xs text-slate-400">
              {flights.length > 0 ? (
                <>
                  Total estimé :{' '}
                  <strong className="font-mono-num text-amber-300">
                    {formatNumberFR(totalPreviewCo2, 1)} t CO₂éq
                  </strong>{' '}
                  sur {flights.length} vol{flights.length > 1 ? 's' : ''}
                </>
              ) : (
                'Ajoutez au moins 1 vol pour visualiser sur la carte.'
              )}
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition cursor-pointer shadow-lg shadow-sky-500/20"
              >
                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                {editingCelebrity
                  ? 'Enregistrer les modifications'
                  : 'Enregistrer et lancer l’animation'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
