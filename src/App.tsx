import { useMemo, useRef, useState } from 'react';
import { Plane, BookOpen, Flame, Sparkles, Info, UserPlus, Upload } from 'lucide-react';
import { CELEBRITIES } from './data/celebrities';
import { getAdsbSummary } from './data/adsbAnnualStats';
import {
  buildFlightsMap,
  loadCustomCelebrities,
  saveCustomCelebrities,
} from './data/customCelebrities';
import {
  loadImportedFlightsMap,
  saveImportedFlightsMap,
} from './utils/importFlights';
import type { Celebrity, CelebrityCategory, DataMode, RawFlight, YearFilter } from './types';
import { SelectorBar } from './components/SelectorBar';
import { FlightMap } from './components/FlightMap';
import { TransparencyBanner } from './components/TransparencyBanner';
import { CarbonComparison } from './components/CarbonComparison';
import { FlightsTable } from './components/FlightsTable';
import { MethodologyModal } from './components/MethodologyModal';
import { AddCelebrityModal } from './components/AddCelebrityModal';
import { ImportFlightsModal } from './components/ImportFlightsModal';

export function App() {
  const [customCelebrities, setCustomCelebrities] = useState<Celebrity[]>(() =>
    loadCustomCelebrities()
  );
  const [importedFlightsMap, setImportedFlightsMap] = useState<Record<string, RawFlight[]>>(() =>
    loadImportedFlightsMap()
  );
  const [selectedCelebrityId, setSelectedCelebrityId] = useState<string>('taylor-swift');
  const [yearFilter, setYearFilter] = useState<YearFilter>(2024);
  const [categoryFilter, setCategoryFilter] = useState<CelebrityCategory | 'Toutes'>('Toutes');
  const [includeNonCo2, setIncludeNonCo2] = useState<boolean>(true);
  const [dataMode, setDataMode] = useState<DataMode>('adsb');
  const [selectedFlightId, setSelectedFlightId] = useState<string | null>(null);
  const [animationKey, setAnimationKey] = useState<number>(1);
  const [showMethodology, setShowMethodology] = useState<boolean>(false);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [showImportModal, setShowImportModal] = useState<boolean>(false);
  const [editingCelebrity, setEditingCelebrity] = useState<Celebrity | null>(null);

  const mapSectionRef = useRef<HTMLDivElement | null>(null);

  const importedCelebrityIds = useMemo(
    () => new Set(Object.keys(importedFlightsMap)),
    [importedFlightsMap]
  );

  // Merge custom celebrities + built-in celebrities, applying any imported CSV/JSON flight overrides
  const allCelebrities = useMemo(() => {
    const merged = [...customCelebrities, ...CELEBRITIES];
    return merged.map((c) => {
      const override = importedFlightsMap[c.id];
      if (!override) return c;
      return { ...c, rawFlights: override };
    });
  }, [customCelebrities, importedFlightsMap]);

  const flightsByCelebrity = useMemo(
    () => buildFlightsMap(allCelebrities),
    [allCelebrities]
  );

  const celebrity = useMemo(
    () => allCelebrities.find((c) => c.id === selectedCelebrityId) ?? allCelebrities[0],
    [allCelebrities, selectedCelebrityId]
  );

  const flights = useMemo(() => {
    const all = flightsByCelebrity[celebrity.id] ?? [];
    if (yearFilter === 'all') return all;
    return all.filter((f) => f.year === yearFilter);
  }, [flightsByCelebrity, celebrity.id, yearFilter]);

  const activeAdsbSummary = useMemo(
    () => getAdsbSummary(celebrity.id, yearFilter),
    [celebrity.id, yearFilter]
  );

  const hasImportedFlights = importedCelebrityIds.has(celebrity.id);

  const handleSelectCelebrity = (id: string) => {
    setSelectedCelebrityId(id);
    setSelectedFlightId(null);
    setAnimationKey((k) => k + 1);
  };

  const handleSelectYear = (year: YearFilter) => {
    setYearFilter(year);
    setSelectedFlightId(null);
    setAnimationKey((k) => k + 1);
  };

  const handleOpenAddModal = () => {
    setEditingCelebrity(null);
    setShowAddModal(true);
  };

  const handleEditCelebrity = (celeb: Celebrity) => {
    setEditingCelebrity(celeb);
    setShowAddModal(true);
  };

  const handleDeleteCelebrity = (id: string) => {
    const updated = customCelebrities.filter((c) => c.id !== id);
    setCustomCelebrities(updated);
    saveCustomCelebrities(updated);

    if (importedFlightsMap[id]) {
      const nextImported = { ...importedFlightsMap };
      delete nextImported[id];
      setImportedFlightsMap(nextImported);
      saveImportedFlightsMap(nextImported);
    }

    if (selectedCelebrityId === id) {
      setSelectedCelebrityId(updated[0]?.id ?? CELEBRITIES[0].id);
      setSelectedFlightId(null);
      setAnimationKey((k) => k + 1);
    }
  };

  const handleSaveCelebrity = (saved: Celebrity) => {
    const exists = customCelebrities.some((c) => c.id === saved.id);
    const updated = exists
      ? customCelebrities.map((c) => (c.id === saved.id ? saved : c))
      : [saved, ...customCelebrities];

    setCustomCelebrities(updated);
    saveCustomCelebrities(updated);

    if (categoryFilter !== 'Toutes' && categoryFilter !== saved.category) {
      setCategoryFilter('Toutes');
    }

    const yearsPresent = Array.from(
      new Set(saved.rawFlights.map((f) => Number(f.date.slice(0, 4))))
    );
    if (yearsPresent.length > 1) {
      setYearFilter('all');
    } else if (yearsPresent.length === 1 && yearsPresent[0] >= 2022 && yearsPresent[0] <= 2026) {
      setYearFilter(yearsPresent[0] as YearFilter);
    }

    setSelectedCelebrityId(saved.id);
    setSelectedFlightId(null);
    setShowAddModal(false);
    setEditingCelebrity(null);
    setAnimationKey((k) => k + 1);

    setTimeout(() => {
      mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const handleImportFlights = (
    targetCelebrityId: string,
    incomingFlights: RawFlight[],
    mode: 'replace' | 'merge'
  ) => {
    const target = allCelebrities.find((c) => c.id === targetCelebrityId);
    if (!target) return;

    const nextFlights =
      mode === 'merge'
        ? [...target.rawFlights, ...incomingFlights].sort((a, b) => a.date.localeCompare(b.date))
        : [...incomingFlights].sort((a, b) => a.date.localeCompare(b.date));

    if (target.isCustom) {
      const updatedCustom = customCelebrities.map((c) =>
        c.id === targetCelebrityId ? { ...c, rawFlights: nextFlights } : c
      );
      setCustomCelebrities(updatedCustom);
      saveCustomCelebrities(updatedCustom);
    } else {
      const nextMap = { ...importedFlightsMap, [targetCelebrityId]: nextFlights };
      setImportedFlightsMap(nextMap);
      saveImportedFlightsMap(nextMap);
    }

    const yearsPresent = Array.from(
      new Set(nextFlights.map((f) => Number(f.date.slice(0, 4))))
    );
    if (yearsPresent.length > 1) {
      setYearFilter('all');
    } else if (yearsPresent.length === 1 && yearsPresent[0] >= 2022 && yearsPresent[0] <= 2026) {
      setYearFilter(yearsPresent[0] as YearFilter);
    }

    setSelectedCelebrityId(targetCelebrityId);
    setSelectedFlightId(null);
    setShowImportModal(false);
    setAnimationKey((k) => k + 1);

    setTimeout(() => {
      mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const handleResetImportedFlights = () => {
    if (!importedFlightsMap[celebrity.id]) return;
    const nextMap = { ...importedFlightsMap };
    delete nextMap[celebrity.id];
    setImportedFlightsMap(nextMap);
    saveImportedFlightsMap(nextMap);
    setSelectedFlightId(null);
    setAnimationKey((k) => k + 1);
  };

  const handleScrollToMap = () => {
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="min-h-screen bg-[#060a13] text-slate-100">
      {/* Subtle ambient background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="absolute -top-40 left-1/4 h-[520px] w-[520px] rounded-full opacity-[0.07] blur-3xl transition-colors duration-700"
          style={{ backgroundColor: celebrity.accentColor }}
        />
        <div className="absolute top-1/3 right-0 h-[420px] w-[420px] rounded-full bg-sky-500/[0.06] blur-3xl" />
      </div>

      {/* Top Sticky Navbar */}
      <header className="sticky top-0 z-[1000] border-b border-slate-800/80 bg-[#060a13]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 text-slate-950 shadow-lg shadow-sky-500/25">
              <Plane className="h-5 w-5 -rotate-45 stroke-[2.3]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg font-bold tracking-tight text-white">
                  JetTrace
                </h1>
                <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-sky-300">
                  2022–2026
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-slate-400">
                Observatoire animé des jets privés & bilan carbone comparé
              </p>
            </div>
          </div>

          {/* Right Controls: Add star + Import CSV + Radiative forcing toggle + Methodology */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleOpenAddModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition cursor-pointer shadow-md shadow-sky-500/20"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ajouter une star</span>
              <span className="sm:hidden">Ajouter</span>
            </button>

            <button
              onClick={() => setShowImportModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden lg:inline">Importer CSV/JSON</span>
              <span className="lg:hidden">CSV</span>
            </button>

            <button
              onClick={() => setIncludeNonCo2((v) => !v)}
              title="L'ADEME et le GIEC recommandent d'appliquer un facteur ×1,9 pour intégrer les traînées de condensation et NOx en haute altitude."
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                includeNonCo2
                  ? 'border-amber-500/45 bg-amber-500/12 text-amber-200'
                  : 'border-slate-700/80 bg-slate-900/70 text-slate-300 hover:text-white'
              }`}
            >
              <Flame className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden md:inline">Effets hors-CO₂ (×1,9)</span>
              <span className="md:hidden">×1,9</span>
              <span
                className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition ${
                  includeNonCo2 ? 'bg-amber-400' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`h-3 w-3 rounded-full bg-slate-950 transition-transform ${
                    includeNonCo2 ? 'translate-x-3' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <button
              onClick={() => setShowMethodology(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden sm:inline">Méthodologie</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-6 space-y-6">
        {/* Intro banner */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/80 px-3 py-1 text-[11px] font-medium text-sky-300 mb-2">
              <Sparkles className="h-3 w-3" />
              Sélectionnez ou ajoutez une star et une année — l’animation démarre automatiquement
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Trajets aériens des plus grandes stars mondiales
            </h2>
            <p className="mt-1 text-sm text-slate-400 max-w-2xl">
              {celebrity.tagline}. Appareil principal :{' '}
              <span className="text-slate-200 font-medium">{celebrity.aircraft.model}</span> (
              {celebrity.aircraft.fuelBurnLitersPerHour.toLocaleString('fr-FR')} L kérosène/h).
            </p>
          </div>
        </div>

        {/* 1. Star & Year Selector */}
        <SelectorBar
          celebrities={allCelebrities}
          flightsByCelebrity={flightsByCelebrity}
          importedCelebrityIds={importedCelebrityIds}
          dataMode={dataMode}
          selectedCelebrityId={selectedCelebrityId}
          onSelectCelebrity={handleSelectCelebrity}
          yearFilter={yearFilter}
          onSelectYear={handleSelectYear}
          categoryFilter={categoryFilter}
          onSelectCategory={setCategoryFilter}
          includeNonCo2={includeNonCo2}
          onOpenAddModal={handleOpenAddModal}
          onEditCelebrity={handleEditCelebrity}
          onDeleteCelebrity={handleDeleteCelebrity}
        />

        {/* 2. Animated Interactive World Map */}
        <div ref={mapSectionRef}>
          <FlightMap
            celebrity={celebrity}
            flights={flights}
            yearFilter={yearFilter}
            includeNonCo2={includeNonCo2}
            selectedFlightId={selectedFlightId}
            onSelectFlight={setSelectedFlightId}
            animationKey={animationKey}
          />
        </div>

        {/* 2b. Transparent Data Scope Banner (ADS-B real totals vs Animated sample + CSV import) */}
        <TransparencyBanner
          celebrity={celebrity}
          yearFilter={yearFilter}
          mappedFlightsCount={flights.length}
          adsbSummary={activeAdsbSummary}
          dataMode={dataMode}
          onChangeDataMode={setDataMode}
          hasImportedFlights={hasImportedFlights}
          onOpenImportModal={() => setShowImportModal(true)}
          onResetImportedFlights={handleResetImportedFlights}
          onOpenMethodology={() => setShowMethodology(true)}
        />

        {/* 3. Carbon Footprint & French Citizen Comparator */}
        <CarbonComparison
          celebrities={allCelebrities}
          flightsByCelebrity={flightsByCelebrity}
          importedCelebrityIds={importedCelebrityIds}
          dataMode={dataMode}
          celebrity={celebrity}
          flights={flights}
          yearFilter={yearFilter}
          includeNonCo2={includeNonCo2}
          onSelectYear={handleSelectYear}
          onSelectCelebrity={handleSelectCelebrity}
        />

        {/* 4. Detailed Sortable & Filterable Data Table */}
        <FlightsTable
          celebrity={celebrity}
          flights={flights}
          yearFilter={yearFilter}
          includeNonCo2={includeNonCo2}
          adsbSummary={activeAdsbSummary}
          hasImportedFlights={hasImportedFlights}
          selectedFlightId={selectedFlightId}
          onSelectFlight={setSelectedFlightId}
          onScrollToMap={handleScrollToMap}
          onOpenImportModal={() => setShowImportModal(true)}
        />

        {/* Transparent Disclaimer Footer */}
        <footer className="rounded-2xl border border-slate-800/70 bg-slate-900/40 px-5 py-4 text-xs text-slate-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Info className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>JetTrace</strong> — Site 100 % statique hébergé sur Vercel. Empreinte
              française de référence :{' '}
              <span className="text-slate-200">8,3 t CO₂eq/an</span> (SDES 2025). Les bilans
              annuels ADS-B s’appuient sur les observatoires publics (JetSpy, ClimateJets,
              MyClimate, Yard) ; vos personnalités ajoutées et fichiers CSV/JSON importés sont
              sauvegardés localement dans votre navigateur.
            </p>
          </div>
          <button
            onClick={() => setShowMethodology(true)}
            className="shrink-0 font-semibold text-sky-300 hover:text-sky-200 underline underline-offset-4 cursor-pointer"
          >
            Voir les formules
          </button>
        </footer>
      </main>

      <MethodologyModal open={showMethodology} onClose={() => setShowMethodology(false)} />
      <AddCelebrityModal
        open={showAddModal}
        editingCelebrity={editingCelebrity}
        onClose={() => {
          setShowAddModal(false);
          setEditingCelebrity(null);
        }}
        onSave={handleSaveCelebrity}
      />
      <ImportFlightsModal
        open={showImportModal}
        celebrities={allCelebrities}
        activeCelebrityId={celebrity.id}
        onClose={() => setShowImportModal(false)}
        onImportFlights={handleImportFlights}
      />
    </div>
  );
}

export default App;
