import React, { useMemo } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import BoltIcon from '@mui/icons-material/Bolt';
import ShareIcon from '@mui/icons-material/Share';
import ImageIcon from '@mui/icons-material/Image';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import FlightIcon from '@mui/icons-material/Flight';
import type { Celebrity, DataMode, Flight, YearFilter } from '../types';
import { getAdsbCo2, getAdsbSummary } from '../data/adsbAnnualStats';
import { CARBON_BENCHMARKS, formatNumberFR, getFlightCo2 } from '../utils/carbon';
import {
  buildDuelShareMessage,
  buildShareUrl,
  downloadDuelShareCard,
} from '../utils/share';

interface DuelArenaProps {
  celebrities: Celebrity[];
  flightsByCelebrity: Record<string, Flight[]>;
  importedCelebrityIds: Set<string>;
  dataMode: DataMode;
  yearFilter: YearFilter;
  includeNonCo2: boolean;
  starAId: string;
  starBId: string;
  onChangeStarA: (id: string) => void;
  onChangeStarB: (id: string) => void;
  onSelectForMap: (id: string) => void;
  onToast: (message: string) => void;
}

interface DuelMetrics {
  celebrity: Celebrity;
  co2: number;
  flightsCount: number;
  distanceKm: number;
  frenchYears: number;
  isAdsb: boolean;
}

const PRESET_DUELS: { label: string; a: string; b: string }[] = [
  { label: 'Taylor Swift vs Bernard Arnault', a: 'taylor-swift', b: 'bernard-arnault' },
  { label: 'Bernard Arnault vs Vincent Bolloré', a: 'bernard-arnault', b: 'vincent-bollore' },
  { label: 'Kylian Mbappé vs Lionel Messi', a: 'kylian-mbappe', b: 'lionel-messi' },
  { label: 'Elon Musk vs Mark Zuckerberg', a: 'elon-musk', b: 'mark-zuckerberg' },
  { label: 'Max Verstappen vs Lewis Hamilton', a: 'max-verstappen', b: 'lewis-hamilton' },
];

export const DuelArena: React.FC<DuelArenaProps> = ({
  celebrities,
  flightsByCelebrity,
  importedCelebrityIds,
  dataMode,
  yearFilter,
  includeNonCo2,
  starAId,
  starBId,
  onChangeStarA,
  onChangeStarB,
  onSelectForMap,
  onToast,
}) => {
  const computeMetrics = (id: string): DuelMetrics => {
    const celebrity = celebrities.find((c) => c.id === id) ?? celebrities[0];
    const isImported = importedCelebrityIds.has(celebrity.id);
    const adsb =
      dataMode === 'adsb' && !celebrity.isCustom && !isImported
        ? getAdsbSummary(celebrity.id, yearFilter)
        : null;

    if (adsb) {
      const co2 = getAdsbCo2(adsb, includeNonCo2);
      return {
        celebrity,
        co2,
        flightsCount: adsb.flights,
        distanceKm: adsb.distanceKm,
        frenchYears: co2 / CARBON_BENCHMARKS.frenchAverageTonnesPerYear,
        isAdsb: true,
      };
    }

    const cFlights = (flightsByCelebrity[celebrity.id] ?? []).filter((f) =>
      yearFilter === 'all' ? true : f.year === yearFilter
    );
    const co2 = cFlights.reduce((sum, f) => sum + getFlightCo2(f, includeNonCo2), 0);
    const distanceKm = cFlights.reduce((sum, f) => sum + f.distanceKm, 0);

    return {
      celebrity,
      co2,
      flightsCount: cFlights.length,
      distanceKm,
      frenchYears: co2 / CARBON_BENCHMARKS.frenchAverageTonnesPerYear,
      isAdsb: false,
    };
  };

  const metricsA = useMemo(
    () => computeMetrics(starAId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [starAId, celebrities, flightsByCelebrity, importedCelebrityIds, dataMode, yearFilter, includeNonCo2]
  );

  const metricsB = useMemo(
    () => computeMetrics(starBId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [starBId, celebrities, flightsByCelebrity, importedCelebrityIds, dataMode, yearFilter, includeNonCo2]
  );

  const leader = metricsA.co2 >= metricsB.co2 ? metricsA : metricsB;
  const runnerUp = metricsA.co2 >= metricsB.co2 ? metricsB : metricsA;
  const ratio = runnerUp.co2 > 0 ? leader.co2 / runnerUp.co2 : 1;
  const diffCo2 = Math.abs(metricsA.co2 - metricsB.co2);
  const diffFrenchYears = diffCo2 / CARBON_BENCHMARKS.frenchAverageTonnesPerYear;

  const periodLabel = yearFilter === 'all' ? '2022–2026' : String(yearFilter);
  const unit = includeNonCo2 ? 't CO₂éq' : 't CO₂';

  const handleSwap = () => {
    const prevA = metricsA.celebrity.id;
    const prevB = metricsB.celebrity.id;
    onChangeStarA(prevB);
    onChangeStarB(prevA);
  };

  const handleShareDuel = async () => {
    const shareUrl = buildShareUrl(
      metricsA.celebrity.id,
      yearFilter,
      includeNonCo2,
      dataMode,
      metricsB.celebrity.id
    );
    const shareText = buildDuelShareMessage({
      starAName: metricsA.celebrity.name,
      starBName: metricsB.celebrity.name,
      co2A: metricsA.co2,
      co2B: metricsB.co2,
      frenchYearsA: metricsA.frenchYears,
      frenchYearsB: metricsB.frenchYears,
      yearFilter,
      includeNonCo2,
    });

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Duel JetTrace : ${metricsA.celebrity.name} vs ${metricsB.celebrity.name} (${periodLabel})`,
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
      onToast(`Duel copié : ${metricsA.celebrity.name} vs ${metricsB.celebrity.name} (${periodLabel})`);
    } catch {
      onToast(`Lien du duel prêt : ${shareUrl}`);
    }
  };

  const handleDownloadDuelCard = () => {
    downloadDuelShareCard({
      starA: metricsA.celebrity,
      starB: metricsB.celebrity,
      co2A: metricsA.co2,
      co2B: metricsB.co2,
      flightsA: metricsA.flightsCount,
      flightsB: metricsB.flightsCount,
      frenchYearsA: metricsA.frenchYears,
      frenchYearsB: metricsB.frenchYears,
      yearFilter,
      includeNonCo2,
    });
    onToast(`Carte PNG du duel téléchargée (${metricsA.celebrity.name} vs ${metricsB.celebrity.name})`);
  };

  const metricRows = [
    {
      label: `Émissions (${unit})`,
      valA: metricsA.co2,
      valB: metricsB.co2,
      textA: `${formatNumberFR(metricsA.co2, 0)} t`,
      textB: `${formatNumberFR(metricsB.co2, 0)} t`,
    },
    {
      label: 'Équivalent Français moyen',
      valA: metricsA.frenchYears,
      valB: metricsB.frenchYears,
      textA: `${formatNumberFR(metricsA.frenchYears, 1)} ans`,
      textB: `${formatNumberFR(metricsB.frenchYears, 1)} ans`,
    },
    {
      label: 'Nombre de vols',
      valA: metricsA.flightsCount,
      valB: metricsB.flightsCount,
      textA: `${metricsA.isAdsb ? '~' : ''}${formatNumberFR(metricsA.flightsCount)} vols`,
      textB: `${metricsB.isAdsb ? '~' : ''}${formatNumberFR(metricsB.flightsCount)} vols`,
    },
    {
      label: 'Distance cumulée',
      valA: metricsA.distanceKm,
      valB: metricsB.distanceKm,
      textA: `${formatNumberFR(metricsA.distanceKm)} km`,
      textB: `${formatNumberFR(metricsB.distanceKm)} km`,
    },
  ];

  return (
    <Paper id="duel-arena" elevation={1} sx={{ p: 'var(--space-lg)', borderRadius: 3 }}>
      {/* Header */}
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1.5}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' } }}
      >
        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <BoltIcon color="warning" aria-hidden="true" />
            <Typography variant="h6">
              Duel face-à-face ({periodLabel})
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
            Comparez deux personnalités côte à côte et exportez une carte prête à partager sur TikTok, X ou Reddit.
          </Typography>
        </Box>

        <Stack direction="row" spacing={1} useFlexGap className="no-print" sx={{ flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            size="small"
            startIcon={<ShareIcon aria-hidden="true" />}
            onClick={handleShareDuel}
          >
            Partager ce duel
          </Button>
          <Button
            variant="outlined"
            size="small"
            startIcon={<ImageIcon aria-hidden="true" />}
            onClick={handleDownloadDuelCard}
          >
            Carte PNG duel
          </Button>
        </Stack>
      </Stack>

      {/* Preset iconic duels */}
      <Stack
        direction="row"
        spacing={0.75}
        className="jettrace-rail no-print"
        sx={{ mt: 1.75, overflowX: 'auto', pb: 0.5 }}
      >
        {PRESET_DUELS.map((preset) => {
          const exists =
            celebrities.some((c) => c.id === preset.a) &&
            celebrities.some((c) => c.id === preset.b);
          if (!exists) return null;
          const active =
            (metricsA.celebrity.id === preset.a && metricsB.celebrity.id === preset.b) ||
            (metricsA.celebrity.id === preset.b && metricsB.celebrity.id === preset.a);
          return (
            <Chip
              key={preset.label}
              label={preset.label}
              size="small"
              color={active ? 'primary' : 'default'}
              variant={active ? 'filled' : 'outlined'}
              onClick={() => {
                onChangeStarA(preset.a);
                onChangeStarB(preset.b);
              }}
              sx={{ flexShrink: 0 }}
            />
          );
        })}
      </Stack>

      {/* Two Selectors + Swap Button */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        sx={{ alignItems: { xs: 'stretch', sm: 'center' }, mt: 2 }}
      >
        <FormControl size="small" fullWidth>
          <InputLabel id="duel-star-a-label">Personnalité A</InputLabel>
          <Select
            labelId="duel-star-a-label"
            label="Personnalité A"
            value={metricsA.celebrity.id}
            onChange={(e) => onChangeStarA(e.target.value)}
          >
            {celebrities.map((c) => (
              <MenuItem key={c.id} value={c.id}>
                {c.name} — {c.aircraft.model}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Tooltip title="Inverser A et B">
          <IconButton
            size="small"
            aria-label="Inverser les deux personnalités"
            onClick={handleSwap}
            sx={{
              alignSelf: 'center',
              border: '1px solid',
              borderColor: 'divider',
              flexShrink: 0,
            }}
          >
            <CompareArrowsIcon fontSize="small" />
          </IconButton>
        </Tooltip>

        <FormControl size="small" fullWidth>
          <InputLabel id="duel-star-b-label">Personnalité B</InputLabel>
          <Select
            labelId="duel-star-b-label"
            label="Personnalité B"
            value={metricsB.celebrity.id}
            onChange={(e) => onChangeStarB(e.target.value)}
          >
            {celebrities.map((c) => (
              <MenuItem key={c.id} value={c.id}>
                {c.name} — {c.aircraft.model}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Stack>

      {/* Verdict Strip */}
      <Paper
        variant="outlined"
        sx={{
          mt: 2,
          px: 2,
          py: 1.5,
          borderRadius: 2.5,
          bgcolor: 'action.hover',
          borderColor: 'divider',
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' } }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <EmojiEventsIcon color="warning" fontSize="small" aria-hidden="true" />
            <Typography variant="body2">
              {metricsA.celebrity.id === metricsB.celebrity.id ? (
                <>Sélectionnez deux personnalités différentes pour lancer le duel.</>
              ) : (
                <>
                  <strong>{leader.celebrity.name}</strong> émet{' '}
                  <Box component="span" className="font-mono-num" sx={{ color: 'warning.main', fontWeight: 700 }}>
                    ×{formatNumberFR(ratio, 1)}
                  </Box>{' '}
                  plus de CO₂ que <strong>{runnerUp.celebrity.name}</strong> en {periodLabel}
                </>
              )}
            </Typography>
          </Stack>

          {metricsA.celebrity.id !== metricsB.celebrity.id && (
            <Typography variant="caption" color="text.secondary" className="font-mono-num" sx={{ flexShrink: 0 }}>
              Écart : +{formatNumberFR(diffCo2, 0)} t ({formatNumberFR(diffFrenchYears, 1)} ans d’un Français)
            </Typography>
          )}
        </Stack>
      </Paper>

      {/* Two Fighter Summary Cards */}
      <Box
        sx={{
          mt: 2,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
          gap: 1.5,
        }}
      >
        {[metricsA, metricsB].map((side, index) => {
          const isHigher =
            metricsA.celebrity.id !== metricsB.celebrity.id &&
            side.celebrity.id === leader.celebrity.id;
          return (
            <Paper
              key={`${side.celebrity.id}-${index}`}
              variant="outlined"
              sx={{
                p: 2,
                borderRadius: 2.5,
                borderColor: isHigher ? 'warning.main' : 'divider',
                bgcolor: 'background.paper',
              }}
            >
              <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0 }}>
                  <Avatar
                    sx={{
                      width: 38,
                      height: 38,
                      bgcolor: side.celebrity.accentColor,
                      fontWeight: 700,
                      fontSize: 13,
                    }}
                  >
                    {side.celebrity.initials}
                  </Avatar>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="subtitle1" noWrap sx={{ fontWeight: 700 }}>
                      {side.celebrity.name}
                    </Typography>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: 'text.secondary' }}>
                      <FlightIcon sx={{ fontSize: 13 }} aria-hidden="true" />
                      <Typography variant="caption" noWrap>
                        {side.celebrity.aircraft.model}
                      </Typography>
                    </Stack>
                  </Box>
                </Stack>

                {isHigher && (
                  <Chip label="Plus émetteur" size="small" color="warning" sx={{ height: 22, fontSize: 11 }} />
                )}
              </Stack>

              <Stack
                direction="row"
                spacing={2}
                sx={{ mt: 1.75, alignItems: 'baseline', justifyContent: 'space-between' }}
              >
                <Box>
                  <Typography variant="h5" color="warning.main" className="font-mono-num" sx={{ fontWeight: 800 }}>
                    {formatNumberFR(side.co2, 0)} t
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    ≈ {formatNumberFR(side.frenchYears, 1)} ans d’un Français
                  </Typography>
                </Box>
                <Button
                  size="small"
                  variant="text"
                  onClick={() => onSelectForMap(side.celebrity.id)}
                  sx={{ flexShrink: 0 }}
                >
                  Voir sur la carte
                </Button>
              </Stack>
            </Paper>
          );
        })}
      </Box>

      <Divider sx={{ my: 2 }} />

      {/* Side-by-side Proportional Bars */}
      <Stack spacing={1.5}>
        {metricRows.map((row) => {
          const maxVal = Math.max(row.valA, row.valB, 1);
          const pctA = Math.max(3, (row.valA / maxVal) * 100);
          const pctB = Math.max(3, (row.valB / maxVal) * 100);
          return (
            <Box key={row.label}>
              <Stack
                direction="row"
                spacing={1}
                sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.6 }}
              >
                <Typography
                  variant="caption"
                  className="font-mono-num"
                  sx={{ fontWeight: 700, color: metricsA.celebrity.accentColor }}
                >
                  {row.textA}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, textAlign: 'center' }}>
                  {row.label}
                </Typography>
                <Typography
                  variant="caption"
                  className="font-mono-num"
                  sx={{ fontWeight: 700, color: metricsB.celebrity.accentColor }}
                >
                  {row.textB}
                </Typography>
              </Stack>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 0.75,
                }}
              >
                {/* Left bar fills right-to-left visually using scaleX(-1) */}
                <LinearProgress
                  variant="determinate"
                  value={pctA}
                  sx={{
                    height: 8,
                    borderRadius: 4,
                    transform: 'scaleX(-1)',
                    bgcolor: 'action.hover',
                    '& .MuiLinearProgress-bar': {
                      bgcolor: metricsA.celebrity.accentColor,
                      borderRadius: 4,
                    },
                  }}
                />
                <LinearProgress
                  variant="determinate"
                  value={pctB}
                  sx={{
                    height: 8,
                    borderRadius: 4,
                    bgcolor: 'action.hover',
                    '& .MuiLinearProgress-bar': {
                      bgcolor: metricsB.celebrity.accentColor,
                      borderRadius: 4,
                    },
                  }}
                />
              </Box>
            </Box>
          );
        })}
      </Stack>
    </Paper>
  );
};
