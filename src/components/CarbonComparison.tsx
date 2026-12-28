import React, { useMemo } from 'react';
import {
  Avatar,
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
import GroupsIcon from '@mui/icons-material/Groups';
import PublicIcon from '@mui/icons-material/Public';
import LocalGasStationIcon from '@mui/icons-material/LocalGasStation';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import FlightIcon from '@mui/icons-material/Flight';
import ParkIcon from '@mui/icons-material/Park';
import TrainIcon from '@mui/icons-material/Train';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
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
    <Stack spacing={3}>
      {/* 4 Material KPI Cards */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, minmax(0, 1fr))',
            lg: 'repeat(4, minmax(0, 1fr))',
          },
          gap: 2,
        }}
      >
        {/* KPI 1: Total CO2 */}
        <Card elevation={1} sx={{ borderTop: '4px solid', borderTopColor: 'warning.main' }}>
          <CardContent>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                Bilan Carbone Total
              </Typography>
              <Avatar sx={{ width: 34, height: 34, bgcolor: 'warning.main' }}>
                <LocalFireDepartmentIcon fontSize="small" />
              </Avatar>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', mt: 1.5 }}>
              <Typography variant="h4" className="font-mono-num" sx={{ fontWeight: 700 }}>
                {formatNumberFR(stats.totalCo2, 1)}
              </Typography>
              <Typography variant="subtitle2" color="warning.main" sx={{ fontWeight: 700 }}>
                t CO₂{includeNonCo2 ? 'éq' : ''}
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              Moyenne de{' '}
              <strong className="font-mono-num">{formatNumberFR(stats.avgPerFlight, 1)} t</strong>{' '}
              par vol (
              {activeAdsb
                ? `~${formatNumberFR(stats.totalFlightsCount)} vols ADS-B`
                : `${stats.totalFlightsCount} trajets`}{' '}
              {periodLabel})
            </Typography>
          </CardContent>
        </Card>

        {/* KPI 2: French Citizen Comparison */}
        <Card elevation={1} sx={{ borderTop: '4px solid', borderTopColor: 'error.main' }}>
          <CardContent>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                Comparé à un Français
              </Typography>
              <Avatar sx={{ width: 34, height: 34, bgcolor: 'error.main' }}>
                <GroupsIcon fontSize="small" />
              </Avatar>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', mt: 1.5 }}>
              <Typography variant="h4" className="font-mono-num" sx={{ fontWeight: 700 }}>
                {formatNumberFR(stats.frenchTotalYears, 1)}
              </Typography>
              <Typography variant="subtitle2" color="error.main" sx={{ fontWeight: 700 }}>
                ans d’un Français
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              Soit{' '}
              <Box
                component="span"
                className="font-mono-num"
                sx={{ color: 'error.main', fontWeight: 700 }}
              >
                ×{formatNumberFR(stats.frenchRatio, 0)}
              </Box>{' '}
              l’empreinte annuelle moyenne (8,3 t/an)
              {stats.frenchLifetimes >= 1 && (
                <span> · ≈ {formatNumberFR(stats.frenchLifetimes, 1)} vies</span>
              )}
            </Typography>
          </CardContent>
        </Card>

        {/* KPI 3: Distance & Earth Laps */}
        <Card elevation={1} sx={{ borderTop: '4px solid', borderTopColor: 'primary.main' }}>
          <CardContent>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                Distance & Temps en vol
              </Typography>
              <Avatar sx={{ width: 34, height: 34, bgcolor: 'primary.main' }}>
                <PublicIcon fontSize="small" />
              </Avatar>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', mt: 1.5 }}>
              <Typography variant="h4" className="font-mono-num" sx={{ fontWeight: 700 }}>
                {formatNumberFR(stats.totalDistance)}
              </Typography>
              <Typography variant="subtitle2" color="primary.main" sx={{ fontWeight: 700 }}>
                km
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              <strong className="font-mono-num">{formatNumberFR(stats.earthLaps, 1)} tours</strong>{' '}
              de la Terre · {formatDuration(stats.totalDurationMin)} dans les airs
            </Typography>
          </CardContent>
        </Card>

        {/* KPI 4: Jet Fuel */}
        <Card elevation={1} sx={{ borderTop: '4px solid', borderTopColor: 'secondary.main' }}>
          <CardContent>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
                Kérosène Jet A-1 Brûlé
              </Typography>
              <Avatar sx={{ width: 34, height: 34, bgcolor: 'secondary.main' }}>
                <LocalGasStationIcon fontSize="small" />
              </Avatar>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', mt: 1.5 }}>
              <Typography variant="h4" className="font-mono-num" sx={{ fontWeight: 700 }}>
                {formatNumberFR(Math.round(stats.totalFuelLiters / 1000))}
              </Typography>
              <Typography variant="subtitle2" color="secondary.main" sx={{ fontWeight: 700 }}>
                000 L
              </Typography>
            </Stack>
            <Stack
              direction="row"
              spacing={1}
              sx={{ justifyContent: 'space-between', alignItems: 'center', mt: 1 }}
            >
              <Typography variant="caption" color="text.secondary">
                ≈ {formatNumberFR(stats.totalFuelCostEur)} € carburant
              </Typography>
              {stats.ultraShortCount > 0 && (
                <Chip
                  icon={<WarningAmberIcon sx={{ fontSize: 13 }} />}
                  label={`${stats.ultraShortCount} <500 km`}
                  size="small"
                  color="error"
                  variant="outlined"
                  sx={{ height: 20, fontSize: 10 }}
                />
              )}
            </Stack>
          </CardContent>
        </Card>
      </Box>

      {/* Deep French Citizen Comparison Panel */}
      <Paper elevation={1} sx={{ p: { xs: 2.5, sm: 3 }, borderRadius: 3 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          sx={{
            justifyContent: 'space-between',
            alignItems: { xs: 'flex-start', md: 'center' },
            pb: 2.5,
          }}
        >
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Face-à-Face : {celebrity.name} vs un citoyen français moyen
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
              Comparaison basée sur l’empreinte carbone moyenne d’un Français (
              <Box component="span" sx={{ color: 'success.main', fontWeight: 700 }}>
                8,3 t CO₂eq/an
              </Box>
              , SDES 2025) et l’objectif Accord de Paris (
              <Box component="span" sx={{ color: 'primary.main', fontWeight: 700 }}>
                2,0 t CO₂eq/an
              </Box>
              ).
            </Typography>
          </Box>

          <Paper
            variant="outlined"
            sx={{
              px: 2.5,
              py: 1.5,
              borderColor: 'error.main',
              bgcolor: 'action.hover',
              textAlign: { xs: 'left', md: 'right' },
              flexShrink: 0,
            }}
          >
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
              Pour émettre autant qu’un Français en 1 an, il suffit de :
            </Typography>
            <Typography
              variant="h5"
              color="error.main"
              className="font-mono-num"
              sx={{ fontWeight: 700 }}
            >
              {stats.daysToEqualOneFrenchYear < 1
                ? `${Math.max(1, Math.round(stats.daysToEqualOneFrenchYear * 24))} heures`
                : `${formatNumberFR(stats.daysToEqualOneFrenchYear, 1)} jours`}
            </Typography>
          </Paper>
        </Stack>

        <Divider />

        {/* Visual Scale Bars using MUI LinearProgress */}
        <Stack spacing={2.25} sx={{ mt: 2.5 }}>
          <Box>
            <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.75 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                ✈️ {celebrity.name} — Jet privé seul (
                {yearFilter === 'all' ? 'moyenne/an' : yearFilter})
              </Typography>
              <Typography
                variant="body2"
                color="warning.main"
                className="font-mono-num"
                sx={{ fontWeight: 700 }}
              >
                {formatNumberFR(yearFilter === 'all' ? stats.totalCo2 / 5 : stats.totalCo2, 1)} t
                CO₂/an
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={100}
              color="warning"
              sx={{ height: 12, borderRadius: 6 }}
            />
          </Box>

          <Box>
            <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.75 }}>
              <Typography variant="body2" color="success.main" sx={{ fontWeight: 500 }}>
                🇫🇷 Français moyen (logement, alimentation, transports, biens inclus)
              </Typography>
              <Typography
                variant="body2"
                color="success.main"
                className="font-mono-num"
                sx={{ fontWeight: 700 }}
              >
                8,3 t CO₂eq/an ({formatNumberFR(100 / Math.max(1, stats.frenchRatio), 1)}%)
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={Math.max(1.5, Math.min(100, (1 / Math.max(1, stats.frenchRatio)) * 100))}
              color="success"
              sx={{ height: 12, borderRadius: 6 }}
            />
          </Box>

          <Box>
            <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.75 }}>
              <Typography variant="body2" color="primary.main" sx={{ fontWeight: 500 }}>
                🎯 Objectif Accord de Paris 2050 (budget soutenable par habitant)
              </Typography>
              <Typography
                variant="body2"
                color="primary.main"
                className="font-mono-num"
                sx={{ fontWeight: 700 }}
              >
                2,0 t CO₂eq/an (×{formatNumberFR(stats.parisRatio, 0)} dépassé)
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={Math.max(1, Math.min(100, (1 / Math.max(1, stats.parisRatio)) * 100))}
              color="primary"
              sx={{ height: 12, borderRadius: 6 }}
            />
          </Box>
        </Stack>

        {/* 4 Concrete Real-World Equivalences */}
        <Box
          sx={{
            mt: 3,
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
              lg: 'repeat(4, minmax(0, 1fr))',
            },
            gap: 2,
          }}
        >
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'text.secondary' }}>
              <DirectionsCarIcon fontSize="small" color="primary" />
              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                En voiture essence
              </Typography>
            </Stack>
            <Typography variant="h6" className="font-mono-num" sx={{ fontWeight: 700, mt: 0.75 }}>
              {formatNumberFR(stats.carKm)} km
            </Typography>
            <Typography variant="caption" color="text.secondary">
              ≈ {formatNumberFR(stats.carKm / 40075, 1)} tours de la Terre
            </Typography>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'text.secondary' }}>
              <FlightIcon fontSize="small" color="warning" />
              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                Paris ↔ New York (éco)
              </Typography>
            </Stack>
            <Typography variant="h6" className="font-mono-num" sx={{ fontWeight: 700, mt: 0.75 }}>
              {formatNumberFR(stats.parisNycRoundTrips)} A/R
            </Typography>
            <Typography variant="caption" color="text.secondary">
              sur vol commercial (1,75 t CO₂/AR)
            </Typography>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'text.secondary' }}>
              <ParkIcon fontSize="small" color="success" />
              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                Arbres pour absorber
              </Typography>
            </Stack>
            <Typography variant="h6" className="font-mono-num" sx={{ fontWeight: 700, mt: 0.75 }}>
              {formatNumberFR(stats.treesNeeded)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              arbres matures pendant 1 an complet
            </Typography>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'text.secondary' }}>
              <TrainIcon fontSize="small" color="secondary" />
              <Typography variant="caption" sx={{ fontWeight: 600 }}>
                Paris ↔ Marseille en TGV
              </Typography>
            </Stack>
            <Typography variant="h6" className="font-mono-num" sx={{ fontWeight: 700, mt: 0.75 }}>
              {formatNumberFR(stats.tgvTrips)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              trajets en train électrique (2,4 kg CO₂)
            </Typography>
          </Paper>
        </Box>
      </Paper>

      {/* Bottom Charts Grid: Yearly Evolution + Leaderboard */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, minmax(0, 1fr))' },
          gap: 3,
        }}
      >
        {/* Yearly Evolution 2022–2026 */}
        <Paper
          elevation={1}
          sx={{
            p: 2.5,
            borderRadius: 3,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <Box>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <TrendingUpIcon color="primary" fontSize="small" />
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  Évolution annuelle — {celebrity.name}
                </Typography>
              </Stack>
              <Typography variant="caption" color="text.disabled">
                Cliquez une année
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              {activeAdsb
                ? 'Totaux annuels ADS-B recensés / estimés (2022–2026).'
                : 'Émissions de CO₂ par année sur les trajets cartographiés (2022–2026).'}
            </Typography>
          </Box>

          <Box
            sx={{
              mt: 3,
              display: 'grid',
              gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
              gap: 1.5,
              alignItems: 'end',
              height: 210,
              pt: 2,
            }}
          >
            {yearlyData.rows.map((row) => {
              const heightPct = Math.max(10, (row.co2 / yearlyData.maxCo2) * 100);
              const isSelected = yearFilter === row.year;
              return (
                <Box
                  key={row.year}
                  component="button"
                  type="button"
                  onClick={() => onSelectYear(row.year as YearFilter)}
                  sx={{
                    all: 'unset',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    height: '100%',
                    justifyContent: 'flex-end',
                    '&:hover .bar-fill': { opacity: 1 },
                  }}
                >
                  <Typography
                    variant="caption"
                    className="font-mono-num"
                    sx={{ fontWeight: 700, mb: 0.75 }}
                  >
                    {formatNumberFR(row.co2, 0)} t
                  </Typography>
                  <Box
                    sx={{
                      width: '100%',
                      flex: 1,
                      display: 'flex',
                      alignItems: 'flex-end',
                      justifyContent: 'center',
                    }}
                  >
                    <Box
                      className="bar-fill"
                      sx={{
                        width: '100%',
                        maxWidth: 46,
                        height: `${heightPct}%`,
                        borderRadius: '8px 8px 0 0',
                        bgcolor: isSelected ? 'primary.main' : celebrity.accentColor,
                        opacity: isSelected ? 1 : 0.72,
                        boxShadow: isSelected ? 3 : 0,
                        transition: 'all 0.35s ease',
                      }}
                    />
                  </Box>
                  <Typography
                    variant="caption"
                    color={isSelected ? 'primary.main' : 'text.primary'}
                    className="font-mono-num"
                    sx={{ fontWeight: 700, mt: 1 }}
                  >
                    {row.year}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10 }}>
                    {row.count} vols
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </Paper>

        {/* Global Ranking Leaderboard */}
        <Paper elevation={1} sx={{ p: 2.5, borderRadius: 3 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <EmojiEventsIcon color="warning" fontSize="small" />
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Classement carbone ({yearFilter === 'all' ? '2022–2026' : yearFilter})
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.disabled">
              Cliquez une star
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
            Comparaison des {celebrities.length} personnalités suivies (en tonnes de CO₂
            {includeNonCo2 ? 'éq' : ''} —{' '}
            {dataMode === 'adsb' ? 'totaux ADS-B réels' : 'trajets animés'}).
          </Typography>

          <Stack spacing={1} sx={{ mt: 2 }}>
            {leaderboard.rows.map((item, idx) => {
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
                    px: 1.25,
                    py: 0.75,
                    bgcolor: isCurrent ? 'action.selected' : 'transparent',
                    border: '1px solid',
                    borderColor: isCurrent ? 'primary.main' : 'transparent',
                    transition: 'background-color 0.15s ease',
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                >
                  <Stack
                    direction="row"
                    sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}
                  >
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
                      <Typography
                        variant="caption"
                        color="text.disabled"
                        className="font-mono-num"
                        sx={{ width: 22 }}
                      >
                        #{idx + 1}
                      </Typography>
                      <Typography
                        variant="caption"
                        noWrap
                        sx={{ fontWeight: isCurrent ? 700 : 500 }}
                      >
                        {item.celebrity.name}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.disabled"
                        sx={{ display: { xs: 'none', sm: 'inline' }, fontSize: 11 }}
                      >
                        ({item.celebrity.aircraft.model.split(' ')[0]})
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexShrink: 0 }}>
                      <Typography variant="caption" color="text.secondary" className="font-mono-num">
                        {item.count} vols
                      </Typography>
                      <Typography
                        variant="caption"
                        color="warning.main"
                        className="font-mono-num"
                        sx={{ fontWeight: 700 }}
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
          </Stack>
        </Paper>
      </Box>
    </Stack>
  );
};
