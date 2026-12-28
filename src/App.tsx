import { useMemo, useRef, useState } from 'react';
import {
  AppBar,
  Box,
  Button,
  Chip,
  Container,
  CssBaseline,
  FormControlLabel,
  IconButton,
  Paper,
  Stack,
  Switch,
  ThemeProvider,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import FlightTakeoffIcon from '@mui/icons-material/FlightTakeoff';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { createJetTraceTheme, type ThemeMode } from './theme';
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
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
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

  const theme = useMemo(() => createJetTraceTheme(themeMode), [themeMode]);

  const importedCelebrityIds = useMemo(
    () => new Set(Object.keys(importedFlightsMap)),
    [importedFlightsMap]
  );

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
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', color: 'text.primary' }}>
        {/* Material AppBar */}
        <AppBar
          position="sticky"
          color="default"
          elevation={1}
          sx={{ bgcolor: 'background.paper', zIndex: 1100 }}
        >
          <Container maxWidth="xl">
            <Toolbar disableGutters sx={{ gap: 1.5, flexWrap: 'wrap', py: 0.75 }}>
              {/* Brand */}
              <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', flexGrow: 1 }}>
                <Box
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: 2,
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: 2,
                  }}
                >
                  <FlightTakeoffIcon fontSize="small" />
                </Box>
                <Box>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.1 }}>
                      JetTrace
                    </Typography>
                    <Chip
                      label="2022–2026"
                      size="small"
                      color="primary"
                      variant="outlined"
                      sx={{ height: 20, fontSize: 11, fontFamily: 'Roboto Mono' }}
                    />
                  </Stack>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: { xs: 'none', sm: 'block' } }}
                  >
                    Observatoire animé des jets privés & bilan carbone comparé
                  </Typography>
                </Box>
              </Stack>

              {/* Toolbar Actions */}
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ alignItems: 'center', flexWrap: 'wrap' }}
              >
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<PersonAddIcon />}
                  onClick={handleOpenAddModal}
                >
                  Ajouter une star
                </Button>

                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<UploadFileIcon />}
                  onClick={() => setShowImportModal(true)}
                >
                  Importer CSV/JSON
                </Button>

                <Tooltip title="L'ADEME et le GIEC recommandent un facteur ×1,9 pour les effets hors-CO₂ en haute altitude (traînées de condensation, NOx).">
                  <FormControlLabel
                    control={
                      <Switch
                        size="small"
                        color="warning"
                        checked={includeNonCo2}
                        onChange={(e) => setIncludeNonCo2(e.target.checked)}
                      />
                    }
                    label={
                      <Typography variant="caption" sx={{ fontWeight: 600 }}>
                        Hors-CO₂ (×1,9)
                      </Typography>
                    }
                    sx={{ ml: 0.5, mr: 0.5 }}
                  />
                </Tooltip>

                <Button
                  variant="text"
                  size="small"
                  startIcon={<MenuBookIcon />}
                  onClick={() => setShowMethodology(true)}
                >
                  Méthodologie
                </Button>

                <Tooltip
                  title={
                    themeMode === 'light'
                      ? 'Passer en thème sombre Material UI'
                      : 'Passer en thème clair Material UI'
                  }
                >
                  <IconButton
                    size="small"
                    color="primary"
                    aria-label="Changer le thème clair ou sombre"
                    onClick={() => setThemeMode((m) => (m === 'light' ? 'dark' : 'light'))}
                  >
                    {themeMode === 'light' ? <DarkModeIcon /> : <LightModeIcon />}
                  </IconButton>
                </Tooltip>
              </Stack>
            </Toolbar>
          </Container>
        </AppBar>

        {/* Main Content */}
        <Container maxWidth="xl" sx={{ py: 3 }}>
          <Stack spacing={3}>
            {/* Intro Heading */}
            <Box>
              <Typography variant="h4" component="h2" gutterBottom>
                Trajets aériens des plus grandes stars mondiales
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 780 }}>
                {celebrity.tagline}. Appareil principal :{' '}
                <strong>{celebrity.aircraft.model}</strong> (
                {celebrity.aircraft.fuelBurnLitersPerHour.toLocaleString('fr-FR')} L kérosène/h).
              </Typography>
            </Box>

            {/* 1. Selector Bar */}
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

            {/* 2. Animated Map */}
            <Box ref={mapSectionRef}>
              <FlightMap
                celebrity={celebrity}
                flights={flights}
                yearFilter={yearFilter}
                includeNonCo2={includeNonCo2}
                themeMode={themeMode}
                selectedFlightId={selectedFlightId}
                onSelectFlight={setSelectedFlightId}
                animationKey={animationKey}
              />
            </Box>

            {/* 2b. Transparency Banner */}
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

            {/* 3. Carbon Comparison & Charts */}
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

            {/* 4. Data Table */}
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

            {/* Footer */}
            <Paper variant="outlined" sx={{ px: 2.5, py: 2, borderRadius: 3 }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
                sx={{
                  justifyContent: 'space-between',
                  alignItems: { xs: 'flex-start', sm: 'center' },
                }}
              >
                <Stack direction="row" spacing={1.25} sx={{ alignItems: 'flex-start' }}>
                  <InfoOutlinedIcon fontSize="small" color="primary" sx={{ mt: 0.2 }} />
                  <Typography variant="caption" color="text.secondary">
                    <strong>JetTrace</strong> — Interface Material UI hébergée gratuitement sur
                    Vercel. Empreinte française de référence : <strong>8,3 t CO₂eq/an</strong> (SDES
                    2025). Les bilans annuels ADS-B s’appuient sur les observatoires publics
                    (JetSpy, ClimateJets, MyClimate, Yard).
                  </Typography>
                </Stack>
                <Button
                  size="small"
                  variant="text"
                  onClick={() => setShowMethodology(true)}
                  sx={{ flexShrink: 0 }}
                >
                  Voir les formules
                </Button>
              </Stack>
            </Paper>
          </Stack>
        </Container>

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
      </Box>
    </ThemeProvider>
  );
}

export default App;
