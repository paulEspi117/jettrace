import React, { useMemo, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import TrainIcon from '@mui/icons-material/Train';
import MapIcon from '@mui/icons-material/Map';
import type { Celebrity, Flight, YearFilter } from '../types';
import {
  CARBON_BENCHMARKS,
  formatDateFR,
  formatDuration,
  formatFrenchEquivalent,
  formatNumberFR,
  getFlightCo2,
} from '../utils/carbon';

interface UltraShortHallOfShameProps {
  celebrities: Celebrity[];
  flightsByCelebrity: Record<string, Flight[]>;
  yearFilter: YearFilter;
  includeNonCo2: boolean;
  onInspectFlight: (celebrityId: string, flightId: string) => void;
}

type SortBy = 'shortest' | 'highestCo2';

export const UltraShortHallOfShame: React.FC<UltraShortHallOfShameProps> = ({
  celebrities,
  flightsByCelebrity,
  yearFilter,
  includeNonCo2,
  onInspectFlight,
}) => {
  const [sortBy, setSortBy] = useState<SortBy>('shortest');
  const [expanded, setExpanded] = useState(false);

  const celebrityMap = useMemo(() => {
    const map = new Map<string, Celebrity>();
    celebrities.forEach((c) => map.set(c.id, c));
    return map;
  }, [celebrities]);

  const ultraShortFlights = useMemo(() => {
    const items: { flight: Flight; celebrity: Celebrity; co2: number }[] = [];

    celebrities.forEach((c) => {
      const list = flightsByCelebrity[c.id] ?? [];
      list.forEach((f) => {
        if (yearFilter !== 'all' && f.year !== yearFilter) return;
        if (!f.isUltraShort) return;
        items.push({
          flight: f,
          celebrity: celebrityMap.get(f.celebrityId) ?? c,
          co2: getFlightCo2(f, includeNonCo2),
        });
      });
    });

    return items.sort((a, b) => {
      if (sortBy === 'shortest') return a.flight.distanceKm - b.flight.distanceKm;
      return b.co2 - a.co2;
    });
  }, [celebrities, flightsByCelebrity, celebrityMap, yearFilter, includeNonCo2, sortBy]);

  if (ultraShortFlights.length === 0) return null;

  const totalShortCo2 = ultraShortFlights.reduce((sum, item) => sum + item.co2, 0);
  const topList = ultraShortFlights.slice(0, 24);
  const visibleItems = expanded ? topList : topList.slice(0, 6);
  const periodLabel = yearFilter === 'all' ? '2022–2026' : `en ${yearFilter}`;

  return (
    <Paper elevation={1} sx={{ p: 'var(--space-lg)', borderRadius: 3 }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1.5}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' } }}
      >
        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <WarningAmberIcon color="error" aria-hidden="true" />
            <Typography variant="h6">
              Pires vols ultra-courts (&lt; 500 km · {periodLabel})
            </Typography>
            <Chip
              label={`${ultraShortFlights.length} vol${ultraShortFlights.length > 1 ? 's' : ''}`}
              size="small"
              color="error"
              variant="outlined"
              sx={{ height: 22, fontSize: 11 }}
            />
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.35 }}>
            Des trajets faisables en voiture ou en train, cumulant{' '}
            <Box component="span" className="font-mono-num" sx={{ color: 'warning.main', fontWeight: 700 }}>
              {formatNumberFR(totalShortCo2, 1)} t CO₂{includeNonCo2 ? 'éq' : ''}
            </Box>{' '}
            (≈ {formatFrenchEquivalent(totalShortCo2)} d’un Français). Cliquez sur une carte pour voir le vol sur la carte.
          </Typography>
        </Box>

        <ToggleButtonGroup
          value={sortBy}
          exclusive
          size="small"
          aria-label="Trier les vols ultra-courts"
          onChange={(_e, val) => {
            if (val) setSortBy(val as SortBy);
          }}
          sx={{ flexShrink: 0 }}
        >
          <ToggleButton value="shortest" sx={{ px: 1.25, fontSize: 12 }}>
            Plus courts (km)
          </ToggleButton>
          <ToggleButton value="highestCo2" sx={{ px: 1.25, fontSize: 12 }}>
            Plus polluants
          </ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      <Box
        sx={{
          mt: 2,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))',
          gap: 1.5,
        }}
      >
        {visibleItems.map(({ flight, celebrity, co2 }, idx) => {
          // Ground alternative comparison: ~80 km/h door-to-door by car or regional rail
          const driveMinutes = Math.max(15, Math.round((flight.distanceKm / 78) * 60));
          const carCo2Tonnes = (flight.distanceKm * CARBON_BENCHMARKS.carKgCo2PerKm) / 1000;
          const co2ReductionPct =
            co2 > 0 ? Math.min(99.9, Math.max(85, ((co2 - carCo2Tonnes) / co2) * 100)) : 98;
          const isRailFriendly = flight.distanceKm >= 160;

          return (
            <Paper
              key={flight.id}
              variant="outlined"
              role="button"
              tabIndex={0}
              onClick={() => onInspectFlight(celebrity.id, flight.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onInspectFlight(celebrity.id, flight.id);
                }
              }}
              sx={{
                p: 1.75,
                borderRadius: 2.5,
                cursor: 'pointer',
                borderLeft: '3px solid',
                borderLeftColor: 'error.main',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 1.25,
                transition: 'border-color 140ms ease, background-color 140ms ease',
                '&:hover': {
                  bgcolor: 'action.hover',
                  borderColor: 'error.main',
                },
              }}
            >
              <Box>
                {/* Top row: Rank + Star + Distance pill */}
                <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
                    <Typography
                      variant="caption"
                      color="error.main"
                      className="font-mono-num"
                      sx={{ fontWeight: 800 }}
                    >
                      #{idx + 1}
                    </Typography>
                    <Avatar
                      sx={{
                        width: 24,
                        height: 24,
                        fontSize: 10,
                        fontWeight: 700,
                        bgcolor: celebrity.accentColor,
                      }}
                    >
                      {celebrity.initials}
                    </Avatar>
                    <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700, fontSize: '0.84rem' }}>
                      {celebrity.name}
                    </Typography>
                  </Stack>

                  <Chip
                    label={`${formatNumberFR(flight.distanceKm)} km`}
                    size="small"
                    color="error"
                    sx={{ height: 21, fontSize: 11, fontFamily: 'JetBrains Mono', fontWeight: 700 }}
                  />
                </Stack>

                {/* Route line */}
                <Stack
                  direction="row"
                  spacing={0.65}
                  useFlexGap
                  sx={{ alignItems: 'center', flexWrap: 'wrap', mt: 1 }}
                >
                  <Typography variant="body2" className="font-mono-num" sx={{ fontWeight: 700, color: 'primary.main' }}>
                    {flight.from.code}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {flight.from.city}
                  </Typography>
                  <ArrowForwardIcon sx={{ fontSize: 13, color: 'text.disabled' }} />
                  <Typography variant="body2" className="font-mono-num" sx={{ fontWeight: 700, color: 'warning.main' }}>
                    {flight.to.code}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {flight.to.city}
                  </Typography>
                </Stack>

                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', mt: 0.35 }}>
                  {formatDateFR(flight.date)} · {flight.note}
                </Typography>
              </Box>

              <Box>
                <Divider sx={{ mb: 1 }} />
                <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box>
                    <Typography
                      variant="subtitle2"
                      color="warning.main"
                      className="font-mono-num"
                      sx={{ fontWeight: 700, lineHeight: 1.1 }}
                    >
                      {formatNumberFR(co2, 1)} t CO₂ · {formatDuration(flight.durationMin)}
                    </Typography>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', mt: 0.35, color: 'success.main' }}>
                      {isRailFriendly ? (
                        <TrainIcon sx={{ fontSize: 13 }} aria-hidden="true" />
                      ) : (
                        <DirectionsCarIcon sx={{ fontSize: 13 }} aria-hidden="true" />
                      )}
                      <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.72rem' }}>
                        ≈ {formatDuration(driveMinutes)} par route · -{formatNumberFR(co2ReductionPct, 0)}% CO₂
                      </Typography>
                    </Stack>
                  </Box>

                  <MapIcon fontSize="small" color="action" aria-hidden="true" />
                </Stack>
              </Box>
            </Paper>
          );
        })}
      </Box>

      {topList.length > 6 && (
        <Box sx={{ mt: 2, textAlign: 'center' }}>
          <Button size="small" variant="outlined" onClick={() => setExpanded((v) => !v)}>
            {expanded
              ? 'Afficher moins'
              : `Voir le Top ${topList.length} des vols ultra-courts`}
          </Button>
        </Box>
      )}
    </Paper>
  );
};
