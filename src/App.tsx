import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppBar,
  Box,
  Button,
  Container,
  CssBaseline,
  FormControlLabel,
  IconButton,
  Paper,
  Snackbar,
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
import ShareIcon from '@mui/icons-material/Share';
import { createJetTraceTheme, type ThemeMode } from './theme';
import { CELEBRITIES } from './data/celebrities';
import { getAdsbCo2, getAdsbSummary } from './data/adsbAnnualStats';
import {
  buildFlightsMap,
  loadCustomCelebrities,
  saveCustomCelebrities,
} from './data/customCelebrities';
import {
  loadImportedFlightsMap,
  saveImportedFlightsMap,
} from './utils/importFlights';
import { CARBON_BENCHMARKS, getFlightCo2 } from './utils/carbon';
import {
  buildShareMessage,
  buildShareUrl,
  parseInitialUrlState,
} from './utils/share';
import type { Celebrity, CelebrityCategory, DataMode, RawFlight, YearFilter } from './types';
import { SelectorBar } from './components/SelectorBar';
import { FlightMap } from './components/FlightMap';
import { TransparencyBanner } from './components/TransparencyBanner';
import { CarbonComparison } from './components/CarbonComparison';
import { PersonalCarbonSimulator } from './components/PersonalCarbonSimulator';
import { DuelArena } from './components/DuelArena';
import { UltraShortHallOfShame } from './components/UltraShortHallOfShame';
import { FlightsTable } from './components/FlightsTable';
import { MethodologyModal } from './components/MethodologyModal';
import { AddCelebrityModal } from './components/AddCelebrityModal';
import { ImportFlightsModal } from './components/ImportFlightsModal';

export function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');
  const [customCelebrities, setCustomCelebrities] = useState<Celebrity[]>(() =>
    loadCustomCelebrities()
  );
  const [importedFlightsMap, setImportedFlightsMap] = useState<Record<string, RawFlight[]>>(() =>
    loadImportedFlightsMap()
  );
  const initialUrlState = useMemo(() => {
    const ids = [...customCelebrities, ...CELEBRITIES].map((c) => c.id);
    return parseInitialUrlState(ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [selectedCelebrityId, setSelectedCelebrityId] = useState<string>(
    initialUrlState.celebrityId
  );
  const [duelOpponentId, setDuelOpponentId] = useState<string>(
    initialUrlState.vsCelebrityId ??
      (initialUrlState.celebrityId === 'bernard-arnault' ? 'taylor-swift' : 'bernard-arnault')
  );
  const [yearFilter, setYearFilter] = useState<YearFilter>(initialUrlState.yearFilter);
  const [categoryFilter, setCategoryFilter] = useState<CelebrityCategory | 'Toutes'>('Toutes');
  const [includeNonCo2, setIncludeNonCo2] = useState<boolean>(initialUrlState.includeNonCo2);
  const [dataMode, setDataMode] = useState<DataMode>(initialUrlState.dataMode);
  const [selectedFlightId, setSelectedFlightId] = useState<string | null>(null);
  const [animationKey, setAnimationKey] = useState<number>(1);
  const [showMethodology, setShowMethodology] = useState<boolean>(false);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [showImportModal, setShowImportModal] = useState<boolean>(false);
  const [editingCelebrity, setEditingCelebrity] = useState<Celebrity | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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

  // Sync shareable URL (?star=...&year=...) and dynamic SEO <title>
  useEffect(() => {
    const periodLabel = yearFilter === 'all' ? '2022–2026' : String(yearFilter);
    document.title = `${celebrity.name} (${periodLabel}) — Vols en jet privé & bilan carbone | JetTrace`;

    if (typeof window !== 'undefined' && !celebrity.isCustom) {
      const nextUrl = buildShareUrl(celebrity.id, yearFilter, includeNonCo2, dataMode);
      window.history.replaceState(null, '', nextUrl);
    }
  }, [celebrity.id, celebrity.name, celebrity.isCustom, yearFilter, includeNonCo2, dataMode]);

  const handleShare = async () => {
    const shareUrl = celebrity.isCustom
      ? window.location.origin + window.location.pathname
      : buildShareUrl(celebrity.id, yearFilter, includeNonCo2, dataMode);

    const useAdsb = dataMode === 'adsb' && !celebrity.isCustom && !hasImportedFlights && activeAdsbSummary;
    const totalFlightsCount = useAdsb ? activeAdsbSummary.flights : flights.length;
    const totalCo2 = useAdsb
      ? getAdsbCo2(activeAdsbSummary, includeNonCo2)
      : flights.reduce((sum, f) => sum + getFlightCo2(f, includeNonCo2), 0);
    const frenchTotalYears = totalCo2 / CARBON_BENCHMARKS.frenchAverageTonnesPerYear;

    const shareText = buildShareMessage({
      celebrity,
      yearFilter,
      frenchTotalYears,
      totalCo2,
      totalFlightsCount,
      includeNonCo2,
    });

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `JetTrace — ${celebrity.name} (${yearFilter === 'all' ? '2022–2026' : yearFilter})`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setToastMessage(
        `Lien & résumé copiés pour ${celebrity.name} (${yearFilter === 'all' ? '2022–2026' : yearFilter})`
      );
    } catch {
      setToastMessage(`Lien prêt : ${shareUrl}`);
    }
  };

  const handleSelectCelebrity = (id: string) => {
    if (id === duelOpponentId && id !== selectedCelebrityId) {
      setDuelOpponentId(selectedCelebrityId);
    }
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

  const handleInspectUltraShortFlight = (celebId: string, flightId: string) => {
    if (celebId !== selectedCelebrityId) {
      setSelectedCelebrityId(celebId);
      setAnimationKey((k) => k + 1);
    }
    setSelectedFlightId(flightId);
    setTimeout(() => {
      mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default', color: 'text.primary' }}>
        {/* Clean Material 3 AppBar */}
        <AppBar
          position="sticky"
          color="default"
          elevation={0}
          sx={{
            bgcolor: 'background.paper',
            borderBottom: '1px solid',
            borderColor: 'divider',
            zIndex: 1100,
            pt: 'env(safe-area-inset-top)',
          }}
        >
          <Container maxWidth="xl" sx={{ px: { xs: 1.5, sm: 3 } }}>
            <Toolbar disableGutters sx={{ gap: { xs: 0.75, sm: 1.5 }, minHeight: { xs: 54, sm: 62 } }}>
              {/* Brand */}
              <Stack direction="row" spacing={{ xs: 0.9, sm: 1.25 }} sx={{ alignItems: 'center', flexGrow: 1, minWidth: 0 }}>
                <Box
                  aria-hidden="true"
                  sx={{
                    width: { xs: 30, sm: 34 },
                    height: { xs: 30, sm: 34 },
                    borderRadius: 2,
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <FlightTakeoffIcon sx={{ fontSize: { xs: 17, sm: 19 } }} />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline' }}>
                    <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.1, fontSize: 'clamp(0.92rem, 0.84rem + 0.4vw, 1.15rem)' }}>
                      JetTrace
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      className="font-mono-num"
                      sx={{ display: { xs: 'none', sm: 'inline' }, whiteSpace: 'nowrap', flexShrink: 0 }}
                    >
                      2022–2026
                    </Typography>
                  </Stack>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    noWrap
                    sx={{ display: { xs: 'none', md: 'block' } }}
                  >
                    Suivi des vols en jet privé et bilan carbone comparé
                  </Typography>
                </Box>
              </Stack>

              {/* Toolbar Actions */}
              <Stack direction="row" spacing={{ xs: 0.5, sm: 1 }} sx={{ alignItems: 'center', flexShrink: 0 }}>
                <Button
                  variant="contained"
                  size="small"
                  aria-label="Ajouter une star"
                  startIcon={<PersonAddIcon aria-hidden="true" />}
                  onClick={handleOpenAddModal}
                  sx={{
                    px: { xs: 1.1, sm: 1.75 },
                    whiteSpace: 'nowrap',
                    minWidth: 0,
                    '& .MuiButton-startIcon': { mr: { xs: 0.5, sm: 1 } },
                    '@media (max-width: 365px)': {
                      px: 1,
                      '& .MuiButton-startIcon': { mr: 0 },
                      '& .jettrace-add-short': { display: 'none' },
                    },
                  }}
                >
                  <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                    Ajouter une star
                  </Box>
                  <Box
                    component="span"
                    className="jettrace-add-short"
                    sx={{ display: { xs: 'inline', sm: 'none' } }}
                  >
                    Ajouter
                  </Box>
                </Button>

                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<UploadFileIcon aria-hidden="true" />}
                  onClick={() => setShowImportModal(true)}
                  sx={{ display: { xs: 'none', sm: 'inline-flex' }, whiteSpace: 'nowrap' }}
                >
                  Importer CSV/JSON
                </Button>

                <Tooltip title="Inclure les effets hors-CO₂ en haute altitude (traînées de condensation et NOx, multiplicateur ×1,9 recommandé par l'ADEME et le GIEC).">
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
                      <Typography variant="caption" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                          Hors-CO₂ ×1,9
                        </Box>
                        <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }} className="font-mono-num">
                          ×1,9
                        </Box>
                      </Typography>
                    }
                    sx={{ ml: { xs: 0, sm: 0.25 }, mr: { xs: 0, sm: 0.25 } }}
                  />
                </Tooltip>

                <Button
                  variant="text"
                  size="small"
                  startIcon={<MenuBookIcon aria-hidden="true" />}
                  onClick={() => setShowMethodology(true)}
                  sx={{ display: { xs: 'none', md: 'inline-flex' }, whiteSpace: 'nowrap' }}
                >
                  Méthodologie
                </Button>

                <Tooltip title="Partager ce bilan (lien direct)">
                  <IconButton
                    size="small"
                    color="primary"
                    aria-label="Partager ce bilan"
                    onClick={handleShare}
                    sx={{
                      display: { xs: 'none', sm: 'inline-flex' },
                      border: '1px solid',
                      borderColor: 'divider',
                      flexShrink: 0,
                    }}
                  >
                    <ShareIcon fontSize="small" />
                  </IconButton>
                </Tooltip>

                <Tooltip
                  title={
                    themeMode === 'light'
                      ? 'Activer le thème sombre'
                      : 'Activer le thème clair'
                  }
                >
                  <IconButton
                    size="small"
                    color="primary"
                    aria-label="Changer le thème clair ou sombre"
                    onClick={() => setThemeMode((m) => (m === 'light' ? 'dark' : 'light'))}
                    sx={{ border: '1px solid', borderColor: 'divider', flexShrink: 0 }}
                  >
                    {themeMode === 'light' ? (
                      <DarkModeIcon fontSize="small" />
                    ) : (
                      <LightModeIcon fontSize="small" />
                    )}
                  </IconButton>
                </Tooltip>
              </Stack>
            </Toolbar>
          </Container>
        </AppBar>

        {/* Main Content — Hero-first vertical rhythm */}
        <Container maxWidth="xl" sx={{ py: 'var(--space-md)', px: { xs: 1.5, sm: 3 } }}>
          <Stack spacing={2.5}>
            {/* 1. Compact Command Bar (Year + Category + Horizontal Celebrity Rail) */}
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

            {/* 2. HERO: Animated Infinite World Map immediately visible above the fold */}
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

            {/* 3. Transparent Data Scope Strip */}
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

            {/* 4. Asymmetric Editorial Carbon Impact & French Citizen Comparator */}
            <CarbonComparison
              celebrities={allCelebrities}
              flightsByCelebrity={flightsByCelebrity}
              importedCelebrityIds={importedCelebrityIds}
              dataMode={dataMode}
              celebrity={celebrity}
              flights={flights}
              yearFilter={yearFilter}
              includeNonCo2={includeNonCo2}
              onSelectCelebrity={handleSelectCelebrity}
              onShare={handleShare}
              onCardDownloaded={() =>
                setToastMessage(`Image PNG téléchargée pour ${celebrity.name} — prête à partager !`)
              }
            />

            {/* 5. Interactive Personal Carbon Simulator ("Et comparé à MON bilan ?") */}
            <PersonalCarbonSimulator
              celebrity={celebrity}
              flights={flights}
              hasImportedFlights={hasImportedFlights}
              dataMode={dataMode}
              yearFilter={yearFilter}
              includeNonCo2={includeNonCo2}
            />

            {/* 6. Viral Head-to-Head Duel Arena (Star A vs Star B + PNG Duel Export) */}
            <DuelArena
              celebrities={allCelebrities}
              flightsByCelebrity={flightsByCelebrity}
              importedCelebrityIds={importedCelebrityIds}
              dataMode={dataMode}
              yearFilter={yearFilter}
              includeNonCo2={includeNonCo2}
              starAId={celebrity.id}
              starBId={duelOpponentId}
              onChangeStarA={handleSelectCelebrity}
              onChangeStarB={setDuelOpponentId}
              onSelectForMap={(id) => {
                handleSelectCelebrity(id);
                handleScrollToMap();
              }}
              onToast={setToastMessage}
            />

            {/* 7. Worst Ultra-Short Private Jet Flights (< 500 km) across all stars */}
            <UltraShortHallOfShame
              celebrities={allCelebrities}
              flightsByCelebrity={flightsByCelebrity}
              yearFilter={yearFilter}
              includeNonCo2={includeNonCo2}
              onInspectFlight={handleInspectUltraShortFlight}
            />

            {/* 8. Sortable & Filterable Flight Log Table */}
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
                  <InfoOutlinedIcon
                    fontSize="small"
                    color="primary"
                    aria-hidden="true"
                    sx={{ mt: 0.15 }}
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ maxWidth: 820 }}>
                    <strong>JetTrace</strong> — Empreinte française de référence :{' '}
                    <strong>8,3 t CO₂eq/an</strong> (SDES 2025). Les volumes annuels ADS-B proviennent
                    des observatoires publics (JetSpy, ClimateJets, MyClimate, Yard). Les
                    personnalités ajoutées et fichiers importés restent stockés localement dans
                    votre navigateur.
                  </Typography>
                </Stack>
                <Button
                  size="small"
                  variant="text"
                  onClick={() => setShowMethodology(true)}
                  sx={{ flexShrink: 0 }}
                >
                  Méthodologie et formules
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

        <Snackbar
          open={Boolean(toastMessage)}
          autoHideDuration={3500}
          onClose={() => setToastMessage(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert
            severity="success"
            variant="filled"
            onClose={() => setToastMessage(null)}
            sx={{ borderRadius: 2.5 }}
          >
            {toastMessage}
          </Alert>
        </Snackbar>
      </Box>
    </ThemeProvider>
  );
}

export default App;
