import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Divider,
  InputAdornment,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import DownloadIcon from '@mui/icons-material/Download';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import PlaceIcon from '@mui/icons-material/Place';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import type { AdsbYearSummary, Celebrity, Flight, YearFilter } from '../types';
import {
  formatDateFR,
  formatDuration,
  formatFrenchEquivalent,
  formatNumberFR,
  getFlightCo2,
} from '../utils/carbon';

interface FlightsTableProps {
  celebrity: Celebrity;
  flights: Flight[];
  yearFilter: YearFilter;
  includeNonCo2: boolean;
  adsbSummary: AdsbYearSummary | null;
  hasImportedFlights: boolean;
  selectedFlightId: string | null;
  onSelectFlight: (flightId: string | null) => void;
  onScrollToMap: () => void;
  onOpenImportModal: () => void;
}

type SortKey = 'date' | 'distanceKm' | 'durationMin' | 'fuelLiters' | 'co2';
type DistanceFilter = 'all' | 'short' | 'medium' | 'long';

export const FlightsTable: React.FC<FlightsTableProps> = ({
  celebrity,
  flights,
  yearFilter,
  includeNonCo2,
  adsbSummary,
  hasImportedFlights,
  selectedFlightId,
  onSelectFlight,
  onScrollToMap,
  onOpenImportModal,
}) => {
  const [query, setQuery] = useState('');
  const [distanceFilter, setDistanceFilter] = useState<DistanceFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortAsc, setSortAsc] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(30);

  useEffect(() => {
    setVisibleLimit(30);
  }, [celebrity.id, yearFilter, distanceFilter, query]);

  const counts = useMemo(() => {
    return {
      all: flights.length,
      short: flights.filter((f) => f.distanceKm < 500).length,
      medium: flights.filter((f) => f.distanceKm >= 500 && f.distanceKm <= 4000).length,
      long: flights.filter((f) => f.distanceKm > 4000).length,
    };
  }, [flights]);

  const filteredAndSorted = useMemo(() => {
    const q = query.trim().toLowerCase();

    const filtered = flights.filter((f) => {
      if (distanceFilter === 'short' && f.distanceKm >= 500) return false;
      if (distanceFilter === 'medium' && (f.distanceKm < 500 || f.distanceKm > 4000)) return false;
      if (distanceFilter === 'long' && f.distanceKm <= 4000) return false;

      if (!q) return true;
      const haystack = `${f.date} ${f.from.code} ${f.from.city} ${f.from.country} ${f.to.code} ${f.to.city} ${f.to.country} ${f.note}`.toLowerCase();
      return haystack.includes(q);
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'date') cmp = a.date.localeCompare(b.date);
      else if (sortKey === 'distanceKm') cmp = a.distanceKm - b.distanceKm;
      else if (sortKey === 'durationMin') cmp = a.durationMin - b.durationMin;
      else if (sortKey === 'fuelLiters') cmp = a.fuelLiters - b.fuelLiters;
      else if (sortKey === 'co2')
        cmp = getFlightCo2(a, includeNonCo2) - getFlightCo2(b, includeNonCo2);
      return sortAsc ? cmp : -cmp;
    });
  }, [flights, query, distanceFilter, sortKey, sortAsc, includeNonCo2]);

  const visibleFlights = useMemo(
    () => filteredAndSorted.slice(0, visibleLimit),
    [filteredAndSorted, visibleLimit]
  );

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(key === 'date');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'Star',
      'Avion',
      'Depart_IATA',
      'Depart_Ville',
      'Arrivee_IATA',
      'Arrivee_Ville',
      'Distance_km',
      'Duree_min',
      'Kerosenes_L',
      includeNonCo2 ? 'CO2eq_tonnes' : 'CO2_direct_tonnes',
      'Contexte',
    ];
    const rows = filteredAndSorted.map((f) => [
      f.date,
      celebrity.name,
      celebrity.aircraft.model,
      f.from.code,
      f.from.city,
      f.to.code,
      f.to.city,
      f.distanceKm,
      f.durationMin,
      f.fuelLiters,
      getFlightCo2(f, includeNonCo2).toFixed(2),
      `"${f.note.replace(/"/g, '""')}"`,
    ]);

    const csv = '\uFEFF' + [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jettrace-${celebrity.id}-${yearFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Paper elevation={1} sx={{ borderRadius: 3, overflow: 'hidden' }}>
      {/* Header & Controls */}
      <Box sx={{ p: { xs: 1.75, sm: 2.5 } }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{
            justifyContent: 'space-between',
            alignItems: { xs: 'flex-start', sm: 'center' },
          }}
        >
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Journal détaillé des trajets — {celebrity.name} (
              {yearFilter === 'all' ? '2022–2026' : yearFilter})
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
              {adsbSummary && !celebrity.isCustom && !hasImportedFlights
                ? `${flights.length} trajets majeurs illustrés ci-dessous (sur ~${formatNumberFR(adsbSummary.flights)} vols ADS-B recensés). Cliquez sur un vol pour le mettre en évidence sur la carte.`
                : 'Cliquez sur un trajet pour le mettre en évidence sur la carte animée ci-dessus.'}
            </Typography>
          </Box>

          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<UploadFileIcon />}
              onClick={onOpenImportModal}
            >
              Importer CSV / JSON
            </Button>
            <Button
              variant="contained"
              size="small"
              startIcon={<DownloadIcon />}
              onClick={handleExportCsv}
            >
              Exporter CSV
            </Button>
          </Stack>
        </Stack>

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          sx={{
            justifyContent: 'space-between',
            alignItems: { xs: 'stretch', md: 'center' },
            mt: 2,
          }}
        >
          <TextField
            size="small"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une ville, code IATA (LBG, VNY...), ou événement..."
            sx={{ flex: 1, maxWidth: { md: 440 } }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" color="action" />
                  </InputAdornment>
                ),
              },
            }}
          />

          <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {(
              [
                { id: 'all', label: `Tous (${counts.all})`, color: 'primary' },
                { id: 'short', label: `Ultra-courts <500 km (${counts.short})`, color: 'error' },
                { id: 'medium', label: `Moyens (${counts.medium})`, color: 'primary' },
                { id: 'long', label: `Long-courriers (${counts.long})`, color: 'primary' },
              ] as const
            ).map((f) => {
              const active = distanceFilter === f.id;
              return (
                <Chip
                  key={f.id}
                  label={f.label}
                  size="small"
                  color={active ? f.color : 'default'}
                  variant={active ? 'filled' : 'outlined'}
                  onClick={() => setDistanceFilter(f.id)}
                />
              );
            })}
          </Stack>
        </Stack>
      </Box>

      <Divider />

      {/* Mobile Sort Bar (xs/sm only) */}
      <Box
        sx={{
          display: { xs: 'flex', md: 'none' },
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          px: 1.75,
          py: 1,
          bgcolor: 'action.hover',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
          Trier :
        </Typography>
        <Stack direction="row" spacing={0.5} className="jettrace-rail" sx={{ overflowX: 'auto' }}>
          {(
            [
              { key: 'date', label: 'Date' },
              { key: 'co2', label: 'CO₂' },
              { key: 'distanceKm', label: 'Distance' },
              { key: 'durationMin', label: 'Durée' },
            ] as const
          ).map((item) => {
            const active = sortKey === item.key;
            return (
              <Chip
                key={item.key}
                label={`${item.label}${active ? (sortAsc ? ' ↑' : ' ↓') : ''}`}
                size="small"
                color={active ? 'primary' : 'default'}
                variant={active ? 'filled' : 'outlined'}
                onClick={() => handleSort(item.key)}
                sx={{ height: 24, fontSize: 11, flexShrink: 0 }}
              />
            );
          })}
        </Stack>
      </Box>

      {/* Mobile Card List View (xs/sm — zero horizontal scroll) */}
      <Box sx={{ display: { xs: 'block', md: 'none' } }}>
        {filteredAndSorted.length === 0 ? (
          <Box sx={{ py: 5, px: 2, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              Aucun vol ne correspond à votre recherche.
            </Typography>
          </Box>
        ) : (
          <Stack divider={<Divider />}>
            {visibleFlights.map((flight) => {
              const co2 = getFlightCo2(flight, includeNonCo2);
              const isSelected = flight.id === selectedFlightId;
              return (
                <Box
                  key={flight.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    onSelectFlight(isSelected ? null : flight.id);
                    if (!isSelected) onScrollToMap();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectFlight(isSelected ? null : flight.id);
                      if (!isSelected) onScrollToMap();
                    }
                  }}
                  sx={{
                    px: 1.75,
                    py: 1.5,
                    cursor: 'pointer',
                    bgcolor: isSelected ? 'action.selected' : 'transparent',
                    borderLeft: isSelected ? '3px solid' : '3px solid transparent',
                    borderLeftColor: isSelected ? 'warning.main' : 'transparent',
                    '&:active': { bgcolor: 'action.hover' },
                  }}
                >
                  <Stack
                    direction="row"
                    sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}
                  >
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                      {isSelected && <PlaceIcon sx={{ fontSize: 15 }} color="warning" />}
                      <Typography variant="caption" color="text.secondary" className="font-mono-num" sx={{ fontWeight: 600 }}>
                        {formatDateFR(flight.date)}
                      </Typography>
                    </Stack>

                    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                      {flight.isUltraShort && (
                        <Chip
                          icon={<WarningAmberIcon sx={{ fontSize: 12 }} aria-hidden="true" />}
                          label="Court"
                          size="small"
                          color="error"
                          variant="outlined"
                          sx={{ height: 19, fontSize: 10 }}
                        />
                      )}
                      <Typography
                        variant="subtitle2"
                        color="warning.main"
                        className="font-mono-num"
                        sx={{ fontWeight: 700 }}
                      >
                        {formatNumberFR(co2, 1)} t CO₂
                      </Typography>
                    </Stack>
                  </Stack>

                  <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                    <Chip
                      label={flight.from.code}
                      size="small"
                      color="primary"
                      variant="outlined"
                      sx={{ height: 20, fontSize: 11, fontFamily: 'JetBrains Mono', fontWeight: 700 }}
                    />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {flight.from.city}
                    </Typography>
                    <ArrowForwardIcon sx={{ fontSize: 14, color: 'text.disabled' }} />
                    <Chip
                      label={flight.to.code}
                      size="small"
                      color="warning"
                      variant="outlined"
                      sx={{ height: 20, fontSize: 11, fontFamily: 'JetBrains Mono', fontWeight: 700 }}
                    />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {flight.to.city}
                    </Typography>
                  </Stack>

                  {flight.note && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        mt: 0.5,
                      }}
                    >
                      {flight.note}
                    </Typography>
                  )}

                  <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    className="font-mono-num"
                    sx={{ flexWrap: 'wrap', mt: 0.75, color: 'text.secondary' }}
                  >
                    <Typography variant="caption">{formatNumberFR(flight.distanceKm)} km</Typography>
                    <Typography variant="caption">· {formatDuration(flight.durationMin)}</Typography>
                    <Typography variant="caption" color="error.main" sx={{ fontWeight: 600 }}>
                      · ≈ {formatFrenchEquivalent(co2)} FR
                    </Typography>
                  </Stack>
                </Box>
              );
            })}
          </Stack>
        )}
      </Box>

      {/* Desktop MUI Table (md+) */}
      <TableContainer sx={{ display: { xs: 'none', md: 'block' } }}>
        <Table size="small" aria-label="Journal détaillé des trajets">
          <TableHead>
            <TableRow>
              <TableCell>
                <TableSortLabel
                  active={sortKey === 'date'}
                  direction={sortKey === 'date' ? (sortAsc ? 'asc' : 'desc') : 'desc'}
                  onClick={() => handleSort('date')}
                >
                  Date
                </TableSortLabel>
              </TableCell>
              <TableCell>Trajet (Départ → Arrivée)</TableCell>
              <TableCell align="right">
                <TableSortLabel
                  active={sortKey === 'distanceKm'}
                  direction={sortKey === 'distanceKm' ? (sortAsc ? 'asc' : 'desc') : 'desc'}
                  onClick={() => handleSort('distanceKm')}
                >
                  Distance
                </TableSortLabel>
              </TableCell>
              <TableCell align="right">
                <TableSortLabel
                  active={sortKey === 'durationMin'}
                  direction={sortKey === 'durationMin' ? (sortAsc ? 'asc' : 'desc') : 'desc'}
                  onClick={() => handleSort('durationMin')}
                >
                  Durée
                </TableSortLabel>
              </TableCell>
              <TableCell align="right" sx={{ display: { xs: 'none', xl: 'table-cell' } }}>
                <TableSortLabel
                  active={sortKey === 'fuelLiters'}
                  direction={sortKey === 'fuelLiters' ? (sortAsc ? 'asc' : 'desc') : 'desc'}
                  onClick={() => handleSort('fuelLiters')}
                >
                  Kérosène
                </TableSortLabel>
              </TableCell>
              <TableCell align="right">
                <TableSortLabel
                  active={sortKey === 'co2'}
                  direction={sortKey === 'co2' ? (sortAsc ? 'asc' : 'desc') : 'desc'}
                  onClick={() => handleSort('co2')}
                >
                  {includeNonCo2 ? 'CO₂ éq.' : 'CO₂ direct'}
                </TableSortLabel>
              </TableCell>
              <TableCell sx={{ display: { xs: 'none', lg: 'table-cell' } }} align="right">
                Éq. Français
              </TableCell>
              <TableCell>Contexte</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredAndSorted.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 5 }}>
                  <Typography variant="body2" color="text.secondary">
                    Aucun vol ne correspond à votre recherche.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              visibleFlights.map((flight) => {
                const co2 = getFlightCo2(flight, includeNonCo2);
                const isSelected = flight.id === selectedFlightId;
                return (
                  <TableRow
                    key={flight.id}
                    hover
                    selected={isSelected}
                    onClick={() => {
                      onSelectFlight(isSelected ? null : flight.id);
                      if (!isSelected) onScrollToMap();
                    }}
                    sx={{ cursor: 'pointer' }}
                  >
                    <TableCell sx={{ whiteSpace: 'nowrap' }} className="font-mono-num">
                      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                        {isSelected && <PlaceIcon sx={{ fontSize: 15 }} color="warning" />}
                        <span>{formatDateFR(flight.date)}</span>
                      </Stack>
                    </TableCell>

                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                        <Chip
                          label={flight.from.code}
                          size="small"
                          color="primary"
                          variant="outlined"
                          sx={{ height: 20, fontSize: 11, fontFamily: 'Roboto Mono', fontWeight: 700 }}
                        />
                        <Typography variant="body2">{flight.from.city}</Typography>
                        <ArrowForwardIcon sx={{ fontSize: 14, color: 'text.disabled' }} />
                        <Chip
                          label={flight.to.code}
                          size="small"
                          color="warning"
                          variant="outlined"
                          sx={{ height: 20, fontSize: 11, fontFamily: 'Roboto Mono', fontWeight: 700 }}
                        />
                        <Typography variant="body2">{flight.to.city}</Typography>
                      </Stack>
                    </TableCell>

                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }} className="font-mono-num">
                      {formatNumberFR(flight.distanceKm)} km
                    </TableCell>

                    <TableCell
                      align="right"
                      sx={{ whiteSpace: 'nowrap', color: 'text.secondary' }}
                      className="font-mono-num"
                    >
                      {formatDuration(flight.durationMin)}
                    </TableCell>

                    <TableCell
                      align="right"
                      sx={{
                        whiteSpace: 'nowrap',
                        color: 'text.secondary',
                        display: { xs: 'none', xl: 'table-cell' },
                      }}
                      className="font-mono-num"
                    >
                      {formatNumberFR(flight.fuelLiters)} L
                    </TableCell>

                    <TableCell
                      align="right"
                      sx={{ whiteSpace: 'nowrap', fontWeight: 700, color: 'warning.main' }}
                      className="font-mono-num"
                    >
                      {formatNumberFR(co2, 1)} t
                    </TableCell>

                    <TableCell
                      align="right"
                      sx={{
                        whiteSpace: 'nowrap',
                        fontWeight: 600,
                        color: 'error.main',
                        display: { xs: 'none', lg: 'table-cell' },
                      }}
                      className="font-mono-num"
                    >
                      {formatFrenchEquivalent(co2)}
                    </TableCell>

                    <TableCell sx={{ maxWidth: { xs: 190, lg: 240, xl: 300 } }}>
                      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                        {flight.isUltraShort && (
                          <Chip
                            icon={<WarningAmberIcon sx={{ fontSize: 13 }} aria-hidden="true" />}
                            label="Court"
                            size="small"
                            color="error"
                            variant="outlined"
                            sx={{ height: 20, fontSize: 10, flexShrink: 0 }}
                          />
                        )}
                        <Typography variant="body2" noWrap title={flight.note} sx={{ fontSize: '0.82rem' }}>
                          {flight.note}
                        </Typography>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {filteredAndSorted.length > visibleLimit && (
        <Box
          sx={{
            p: 2,
            borderTop: '1px solid',
            borderColor: 'divider',
            display: 'flex',
            justifyContent: 'center',
            gap: 1.25,
            flexWrap: 'wrap',
          }}
        >
          <Button
            size="small"
            variant="outlined"
            onClick={() => setVisibleLimit((n) => n + 50)}
          >
            Afficher 50 vols de plus ({filteredAndSorted.length - visibleLimit} restants)
          </Button>
          <Button
            size="small"
            variant="text"
            onClick={() => setVisibleLimit(filteredAndSorted.length)}
          >
            Tout afficher ({filteredAndSorted.length})
          </Button>
        </Box>
      )}
    </Paper>
  );
};
