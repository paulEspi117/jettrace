import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Divider,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import ShareIcon from '@mui/icons-material/Share';
import ImageIcon from '@mui/icons-material/Image';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
import PublicIcon from '@mui/icons-material/Public';
import LocalGasStationIcon from '@mui/icons-material/LocalGasStation';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import FlightIcon from '@mui/icons-material/Flight';
import ParkIcon from '@mui/icons-material/Park';
import TrainIcon from '@mui/icons-material/Train';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlined';
import TrackChangesIcon from '@mui/icons-material/TrackChanges';
import type { Celebrity, DataMode, Flight, YearFilter } from '../types';
import { getAdsbCo2, getAdsbSummary } from '../data/adsbAnnualStats';
import {
  CARBON_BENCHMARKS,
  formatDuration,
  formatNumberFR,
  getFlightCo2,
} from '../utils/carbon';
import { downloadCarbonShareCard } from '../utils/share';

interface CarbonComparisonProps {
  celebrities: Celebrity[];
  flightsByCelebrity: Record<string, Flight[]>;
  importedCelebrityIds: Set<string>;
  dataMode: DataMode;
  celebrity: Celebrity;
  flights: Flight[];
  yearFilter: YearFilter;
  includeNonCo2: boolean;
  onSelectCelebrity: (id: string) => void;
  onShare: () => void;
  onCardDownloaded: () => void;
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
  onSelectCelebrity,
  onShare,
  onCardDownloaded,
}) => {
  const [showAllLeaderboard, setShowAllLeaderboard] = useState(false);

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
      ? Math.round(
          (activeAdsb.distanceKm / celebrity.aircraft.cruiseSpeedKmh + activeAdsb.flights * 0.34) *
            60
        )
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

  const leaderboard = useMemo(() => {
    const rows = celebrities
      .map((c) => {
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
      })
      .sort((a, b) => b.co2 - a.co2);
    const maxCo2 = Math.max(rows[0]?.co2 ?? 1, 1);
    return { rows, maxCo2 };
  }, [celebrities, flightsByCelebrity, importedCelebrityIds, dataMode, yearFilter, includeNonCo2]);

  const periodLabel = yearFilter === 'all' ? '2022–2026 (5 ans)' : `en ${yearFilter}`;

  return (
    <Stack spacing={2.5}>
      {/* Asymmetric Editorial Impact Centerpiece (Container Query + Fluid Scale) */}
      <Paper elevation={1} className="cq-carbon-panel" sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <Box className="cq-carbon-grid">
          {/* Left Hero Column: French Citizen Scale Anchor */}
          <Box
            className="cq-carbon-hero"
            sx={{
              p: 'var(--space-lg)',
              bgcolor: 'action.hover',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 2.5,
            }}
          >
            <Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
                Impact comparé à un citoyen français ({periodLabel})
              </Typography>

              <Stack direction="row" spacing={1.25} useFlexGap sx={{ alignItems: 'baseline', flexWrap: 'wrap', mt: 1 }}>
                <Typography
                  variant="h4"
                  className="font-mono-num"
                  sx={{ fontSize: 'var(--text-hero)', color: 'error.main' }}
                >
                  {formatNumberFR(stats.frenchTotalYears, 1)}
                </Typography>
                <Typography variant="h6" sx={{ color: 'text.primary' }}>
                  ans d’un Français
                </Typography>
              </Stack>

              <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 420 }}>
                Les vols de <strong>{celebrity.name}</strong> représentent{' '}
                <strong className="font-mono-num">×{formatNumberFR(stats.frenchRatio, 0)}</strong>{' '}
                l’empreinte annuelle moyenne en France (8,3 t CO₂eq/an, SDES 2025)
                {stats.frenchLifetimes >= 1 && (
                  <>
                    , soit environ{' '}
                    <strong className="font-mono-num">
                      {formatNumberFR(stats.frenchLifetimes, 1)} vies entières
                    </strong>
                  </>
                )}
                .
              </Typography>
            </Box>

            <Stack spacing={1.5}>
              <Paper
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: 2.5,
                  bgcolor: 'background.paper',
                  borderColor: 'divider',
                }}
              >
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                  Durée suffisante pour émettre l’empreinte annuelle complète d’un Français :
                </Typography>
                <Typography
                  variant="h5"
                  color="warning.main"
                  className="font-mono-num"
                  sx={{ mt: 0.5 }}
                >
                  {stats.daysToEqualOneFrenchYear < 1
                    ? `${Math.max(1, Math.round(stats.daysToEqualOneFrenchYear * 24))} heures`
                    : `${formatNumberFR(stats.daysToEqualOneFrenchYear, 1)} jours`}
                </Typography>
              </Paper>

              {/* Viral Share Actions */}
              <Stack direction="row" spacing={1} useFlexGap className="no-print" sx={{ flexWrap: 'wrap' }}>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<ShareIcon aria-hidden="true" />}
                  onClick={onShare}
                  sx={{ flex: '1 1 140px' }}
                >
                  Partager ce bilan
                </Button>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<ImageIcon aria-hidden="true" />}
                  onClick={() => {
                    downloadCarbonShareCard({
                      celebrity,
                      yearFilter,
                      frenchTotalYears: stats.frenchTotalYears,
                      frenchRatio: stats.frenchRatio,
                      daysToEqualOneFrenchYear: stats.daysToEqualOneFrenchYear,
                      totalCo2: stats.totalCo2,
                      totalFlightsCount: stats.totalFlightsCount,
                      totalDistance: stats.totalDistance,
                      includeNonCo2,
                      isAdsb: Boolean(activeAdsb),
                    });
                    onCardDownloaded();
                  }}
                  sx={{ flex: '1 1 140px' }}
                >
                  Carte PNG réseaux
                </Button>
              </Stack>
            </Stack>
          </Box>

          {/* Right Column: Secondary Metrics Strip + Proportional Comparison Bars */}
          <Box className="cq-kpi-strip" sx={{ p: 'var(--space-lg)', display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* 3 Tonal Metrics (Container Query responsive grid) */}
            <Box className="cq-kpi-grid">
              <Box>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', color: 'text.secondary' }}>
                  <LocalFireDepartmentIcon sx={{ fontSize: 16, color: 'warning.main' }} aria-hidden="true" />
                  <Typography variant="caption" sx={{ fontWeight: 600 }}>
                    Émissions totales
                  </Typography>
                </Stack>
                <Typography variant="h5" className="font-mono-num" sx={{ mt: 0.5 }}>
                  {formatNumberFR(stats.totalCo2, 1)}{' '}
                  <Box component="span" sx={{ fontSize: '0.85rem', color: 'warning.main' }}>
                    t CO₂{includeNonCo2 ? 'éq' : ''}
                  </Box>
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatNumberFR(stats.avgPerFlight, 1)} t/vol ·{' '}
                  {activeAdsb
                    ? `~${formatNumberFR(stats.totalFlightsCount)} vols ADS-B`
                    : `${stats.totalFlightsCount} trajets`}
                </Typography>
              </Box>

              <Box>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', color: 'text.secondary' }}>
                  <PublicIcon sx={{ fontSize: 16, color: 'primary.main' }} aria-hidden="true" />
                  <Typography variant="caption" sx={{ fontWeight: 600 }}>
                    Distance cumulée
                  </Typography>
                </Stack>
                <Typography variant="h5" className="font-mono-num" sx={{ mt: 0.5 }}>
                  {formatNumberFR(stats.totalDistance)}{' '}
                  <Box component="span" sx={{ fontSize: '0.85rem', color: 'primary.main' }}>
                    km
                  </Box>
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatNumberFR(stats.earthLaps, 1)} tours de Terre ·{' '}
                  {formatDuration(stats.totalDurationMin)}
                </Typography>
              </Box>

              <Box>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', color: 'text.secondary' }}>
                  <LocalGasStationIcon sx={{ fontSize: 16, color: 'secondary.main' }} aria-hidden="true" />
                  <Typography variant="caption" sx={{ fontWeight: 600 }}>
                    Kérosène Jet A-1
                  </Typography>
                </Stack>
                <Typography variant="h5" className="font-mono-num" sx={{ mt: 0.5 }}>
                  {formatNumberFR(Math.round(stats.totalFuelLiters / 1000))}{' '}
                  <Box component="span" sx={{ fontSize: '0.85rem', color: 'secondary.main' }}>
                    000 L
                  </Box>
                </Typography>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <Typography variant="caption" color="text.secondary">
                    ≈ {formatNumberFR(stats.totalFuelCostEur)} €
                  </Typography>
                  {stats.ultraShortCount > 0 && (
                    <Chip
                      icon={<WarningAmberIcon sx={{ fontSize: 13 }} aria-hidden="true" />}
                      label={`${stats.ultraShortCount} <500 km`}
                      size="small"
                      color="error"
                      variant="outlined"
                      sx={{ height: 19, fontSize: 10 }}
                    />
                  )}
                </Stack>
              </Box>
            </Box>

            <Divider />

            {/* Proportional Comparison Bars — Vector Icons Only (Zero Emojis) */}
            <Stack spacing={1.75}>
              <Box>
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', mb: 0.6 }}
                >
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', minWidth: 0 }}>
                    <FlightIcon sx={{ fontSize: 16, color: 'warning.main', flexShrink: 0 }} aria-hidden="true" />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {celebrity.name} — Jet privé ({yearFilter === 'all' ? 'moyenne annuelle' : yearFilter})
                    </Typography>
                  </Stack>
                  <Typography
                    variant="body2"
                    color="warning.main"
                    className="font-mono-num"
                    sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}
                  >
                    {formatNumberFR(yearFilter === 'all' ? stats.totalCo2 / 5 : stats.totalCo2, 1)} t/an
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={100}
                  color="warning"
                  sx={{ height: 10, borderRadius: 5 }}
                />
              </Box>

              <Box>
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', mb: 0.6 }}
                >
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', minWidth: 0 }}>
                    <PersonOutlineIcon sx={{ fontSize: 16, color: 'success.main', flexShrink: 0 }} aria-hidden="true" />
                    <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
                      Français moyen (logement, alimentation, transports et biens)
                    </Typography>
                  </Stack>
                  <Typography
                    variant="body2"
                    color="success.main"
                    className="font-mono-num"
                    sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}
                  >
                    8,3 t/an ({formatNumberFR(100 / Math.max(1, stats.frenchRatio), 1)}%)
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={Math.max(1.5, Math.min(100, (1 / Math.max(1, stats.frenchRatio)) * 100))}
                  color="success"
                  sx={{ height: 10, borderRadius: 5 }}
                />
              </Box>

              <Box>
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', mb: 0.6 }}
                >
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', minWidth: 0 }}>
                    <TrackChangesIcon sx={{ fontSize: 16, color: 'primary.main', flexShrink: 0 }} aria-hidden="true" />
                    <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
                      Objectif Accord de Paris 2050 par habitant
                    </Typography>
                  </Stack>
                  <Typography
                    variant="body2"
                    color="primary.main"
                    className="font-mono-num"
                    sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}
                  >
                    2,0 t/an (×{formatNumberFR(stats.parisRatio, 0)})
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={Math.max(1, Math.min(100, (1 / Math.max(1, stats.parisRatio)) * 100))}
                  color="primary"
                  sx={{ height: 10, borderRadius: 5 }}
                />
              </Box>
            </Stack>
          </Box>
        </Box>

        <Divider />

        {/* 4 Concrete Real-World Equivalences Strip (Intrinsic Auto-Fit Grid) */}
        <Box
          sx={{
            px: 'var(--space-lg)',
            py: 'var(--space-md)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 215px), 1fr))',
            gap: 'var(--space-md)',
          }}
        >
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <DirectionsCarIcon color="primary" aria-hidden="true" />
            <Box>
              <Typography variant="subtitle2" className="font-mono-num" sx={{ fontWeight: 700 }}>
                {formatNumberFR(stats.carKm)} km
              </Typography>
              <Typography variant="caption" color="text.secondary">
                en voiture essence ({formatNumberFR(stats.carKm / 40075, 1)} tours de Terre)
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <FlightIcon color="warning" aria-hidden="true" />
            <Box>
              <Typography variant="subtitle2" className="font-mono-num" sx={{ fontWeight: 700 }}>
                {formatNumberFR(stats.parisNycRoundTrips)} A/R
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Paris ↔ New York en classe éco
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <ParkIcon color="success" aria-hidden="true" />
            <Box>
              <Typography variant="subtitle2" className="font-mono-num" sx={{ fontWeight: 700 }}>
                {formatNumberFR(stats.treesNeeded)} arbres
              </Typography>
              <Typography variant="caption" color="text.secondary">
                pour absorber ces émissions en 1 an
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <TrainIcon color="secondary" aria-hidden="true" />
            <Box>
              <Typography variant="subtitle2" className="font-mono-num" sx={{ fontWeight: 700 }}>
                {formatNumberFR(stats.tgvTrips)} trajets
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Paris ↔ Marseille en TGV
              </Typography>
            </Box>
          </Stack>
        </Box>
      </Paper>

      {/* Global Ranking Leaderboard (Full-width 2-column desktop layout) */}
      <Paper elevation={1} sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={{ xs: 0.25, sm: 1 }}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <EmojiEventsIcon color="warning" fontSize="small" aria-hidden="true" />
            <Typography variant="h6">
              Classement carbone ({yearFilter === 'all' ? '2022–2026' : yearFilter})
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Sélectionnez une ligne pour afficher ses trajets
          </Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
          {celebrities.length} personnalités comparées en tonnes de CO₂
          {includeNonCo2 ? 'éq' : ''} ({dataMode === 'adsb' ? 'totaux ADS-B réels' : 'trajets animés'}).
        </Typography>

        <Box
          sx={{
            mt: 2,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
            gap: 1,
          }}
        >
          {(showAllLeaderboard ? leaderboard.rows : leaderboard.rows.slice(0, 14)).map((item, idx) => {
            const isCurrent = item.celebrity.id === celebrity.id;
            const widthPct = Math.max(4, (item.co2 / leaderboard.maxCo2) * 100);
            return (
              <Box
                key={item.celebrity.id}
                component="button"
                type="button"
                onClick={() => onSelectCelebrity(item.celebrity.id)}
                sx={{
                  all: 'unset',
                  cursor: 'pointer',
                  display: 'block',
                  width: '100%',
                  boxSizing: 'border-box',
                  borderRadius: 2,
                  px: 1.5,
                  py: 0.9,
                  bgcolor: isCurrent ? 'action.selected' : 'transparent',
                  border: '1px solid',
                  borderColor: isCurrent ? 'primary.main' : 'transparent',
                  transition: 'background-color 140ms ease',
                  '&:hover': { bgcolor: isCurrent ? 'action.selected' : 'action.hover' },
                }}
              >
                <Stack
                  direction="row"
                  sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.6 }}
                >
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      className="font-mono-num"
                      sx={{ width: 28, fontWeight: 600 }}
                    >
                      #{idx + 1}
                    </Typography>
                    <Typography
                      variant="body2"
                      noWrap
                      sx={{ fontWeight: isCurrent ? 700 : 500, fontSize: '0.84rem' }}
                    >
                      {item.celebrity.name}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: { xs: 'none', sm: 'inline' } }}
                    >
                      {item.celebrity.aircraft.model.split(' ')[0]}
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={{ xs: 1, sm: 1.5 }} sx={{ alignItems: 'center', flexShrink: 0 }}>
                    <Typography variant="caption" color="text.secondary" className="font-mono-num">
                      {item.count} vols
                    </Typography>
                    <Typography
                      variant="caption"
                      color="warning.main"
                      className="font-mono-num"
                      sx={{ fontWeight: 700, minWidth: { xs: 48, sm: 58 }, textAlign: 'right' }}
                    >
                      {formatNumberFR(item.co2, 0)} t
                    </Typography>
                  </Stack>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={widthPct}
                  sx={{
                    height: 6,
                    borderRadius: 3,
                    bgcolor: 'action.hover',
                    '& .MuiLinearProgress-bar': {
                      bgcolor: isCurrent ? 'primary.main' : item.celebrity.accentColor,
                      borderRadius: 3,
                    },
                  }}
                />
              </Box>
            );
          })}
        </Box>

        {leaderboard.rows.length > 14 && (
          <Box sx={{ mt: 2, textAlign: 'center' }}>
            <Button
              size="small"
              variant="outlined"
              onClick={() => setShowAllLeaderboard((v) => !v)}
            >
              {showAllLeaderboard
                ? 'Réduire au Top 14'
                : `Voir tout le classement (${leaderboard.rows.length} personnalités)`}
            </Button>
          </Box>
        )}
      </Paper>
    </Stack>
  );
};
