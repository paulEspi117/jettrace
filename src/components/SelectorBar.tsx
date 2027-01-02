import React, { useMemo, useRef, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import type { Celebrity, CelebrityCategory, DataMode, Flight, YearFilter } from '../types';
import { YEARS } from '../data/celebrities';
import { getAdsbCo2, getAdsbSummary } from '../data/adsbAnnualStats';
import { formatNumberFR, getFlightCo2 } from '../utils/carbon';

interface SelectorBarProps {
  celebrities: Celebrity[];
  flightsByCelebrity: Record<string, Flight[]>;
  importedCelebrityIds: Set<string>;
  dataMode: DataMode;
  selectedCelebrityId: string;
  onSelectCelebrity: (id: string) => void;
  yearFilter: YearFilter;
  onSelectYear: (year: YearFilter) => void;
  categoryFilter: CelebrityCategory | 'Toutes';
  onSelectCategory: (cat: CelebrityCategory | 'Toutes') => void;
  includeNonCo2: boolean;
  onOpenAddModal: () => void;
  onEditCelebrity: (celebrity: Celebrity) => void;
  onDeleteCelebrity: (id: string) => void;
}

const CATEGORIES: (CelebrityCategory | 'Toutes')[] = [
  'Toutes',
  'Fortunes Françaises',
  'Musique',
  'Sport',
  'Tech & Business',
  'Cinéma',
  'Médias & Mode',
];

export const SelectorBar: React.FC<SelectorBarProps> = ({
  celebrities,
  flightsByCelebrity,
  importedCelebrityIds,
  dataMode,
  selectedCelebrityId,
  onSelectCelebrity,
  yearFilter,
  onSelectYear,
  categoryFilter,
  onSelectCategory,
  includeNonCo2,
  onOpenAddModal,
  onEditCelebrity,
  onDeleteCelebrity,
}) => {
  const railRef = useRef<HTMLDivElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCelebrities = useMemo(() => {
    const q = searchQuery
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    return celebrities.filter((c) => {
      if (categoryFilter !== 'Toutes' && c.category !== categoryFilter) return false;
      if (!q) return true;
      const haystack = `${c.name} ${c.category} ${c.nationality} ${c.aircraft.model} ${c.tagline}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return haystack.includes(q);
    });
  }, [celebrities, categoryFilter, searchQuery]);

  const scrollRail = (delta: number) => {
    railRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <Paper elevation={1} sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 3 }}>
      {/* Top row: Compact Year selector + Category filter + Add CTA */}
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        spacing={{ xs: 1, sm: 1.5 }}
        sx={{
          justifyContent: 'space-between',
          alignItems: { xs: 'stretch', lg: 'center' },
          pb: { xs: 1.25, sm: 1.5 },
        }}
      >
        <Stack
          direction="row"
          spacing={1}
          className="jettrace-rail"
          sx={{ alignItems: 'center', overflowX: 'auto', maxWidth: '100%' }}
        >
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ fontWeight: 600, display: { xs: 'none', sm: 'block' }, flexShrink: 0 }}
          >
            Période
          </Typography>

          <ToggleButtonGroup
            value={yearFilter}
            exclusive
            size="small"
            aria-label="Filtrer par année"
            onChange={(_e, val) => {
              if (val !== null) onSelectYear(val as YearFilter);
            }}
            sx={{ flexWrap: 'nowrap', flexShrink: 0 }}
          >
            {YEARS.map((yr) => (
              <ToggleButton
                key={yr}
                value={yr}
                sx={{
                  px: { xs: 0.72, sm: 1.4 },
                  py: { xs: 0.45, sm: 0.5 },
                  fontSize: { xs: '0.72rem', sm: '0.82rem' },
                  fontFamily: 'JetBrains Mono',
                }}
              >
                {yr}
              </ToggleButton>
            ))}
            <ToggleButton
              value="all"
              sx={{
                px: { xs: 0.85, sm: 1.5 },
                py: { xs: 0.45, sm: 0.5 },
                fontSize: { xs: '0.72rem', sm: '0.82rem' },
                whiteSpace: 'nowrap',
              }}
            >
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                2022–2026
              </Box>
              <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                Tout
              </Box>
            </ToggleButton>
          </ToggleButtonGroup>
        </Stack>

        <Stack
          direction="row"
          spacing={0.75}
          className="jettrace-rail"
          sx={{
            alignItems: 'center',
            flexWrap: { xs: 'nowrap', sm: 'wrap' },
            overflowX: { xs: 'auto', sm: 'visible' },
            maxWidth: '100%',
          }}
        >
          {CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <Chip
                key={cat}
                label={cat}
                size="small"
                color={active ? 'primary' : 'default'}
                variant={active ? 'filled' : 'outlined'}
                onClick={() => onSelectCategory(cat)}
                sx={{ flexShrink: 0 }}
              />
            );
          })}

          <Divider orientation="vertical" flexItem sx={{ mx: 0.5, display: { xs: 'none', sm: 'block' } }} />

          <Button
            variant="outlined"
            size="small"
            startIcon={<PersonAddIcon aria-hidden="true" />}
            onClick={onOpenAddModal}
            sx={{ minHeight: 30, py: 0.25, display: { xs: 'none', sm: 'inline-flex' }, flexShrink: 0 }}
          >
            Nouvelle star
          </Button>
        </Stack>
      </Stack>

      <Divider />

      {/* Search bar + live filtered counter for instant access across 128 stars & French fortunes */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        sx={{ alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between', mt: 1.25 }}
      >
        <TextField
          size="small"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            railRef.current?.scrollTo({ left: 0 });
          }}
          placeholder={`Rechercher parmi ${celebrities.length} stars & fortunes françaises (ex. Mbappé, Bolloré, Verstappen…)`}
          sx={{
            flex: 1,
            maxWidth: { sm: 520 },
            '& .MuiInputBase-root': { fontSize: '0.84rem' },
          }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
              endAdornment: searchQuery ? (
                <InputAdornment position="end">
                  <IconButton
                    size="small"
                    aria-label="Effacer la recherche"
                    onClick={() => setSearchQuery('')}
                  >
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : undefined,
            },
          }}
        />
        <Typography variant="caption" color="text.secondary" className="font-mono-num" sx={{ flexShrink: 0 }}>
          {filteredCelebrities.length} / {celebrities.length} personnalités affichées
        </Typography>
      </Stack>

      {/* Compact single-row horizontal scrollable celebrity rail so the Hero Map stays above the fold! */}
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 1.25 }}>
        <Tooltip title="Défiler à gauche">
          <IconButton
            size="small"
            aria-label="Défiler les personnalités à gauche"
            onClick={() => scrollRail(-320)}
            sx={{ display: { xs: 'none', sm: 'inline-flex' }, border: '1px solid', borderColor: 'divider' }}
          >
            <ChevronLeftIcon fontSize="small" />
          </IconButton>
        </Tooltip>

        <Box
          ref={railRef}
          className="jettrace-rail"
          sx={{
            display: 'flex',
            gap: 1.25,
            overflowX: 'auto',
            py: 0.25,
            px: 0.25,
            flex: 1,
            scrollSnapType: 'x proximity',
          }}
        >
          {filteredCelebrities.map((celeb) => {
            const isSelected = celeb.id === selectedCelebrityId;
            const isImported = importedCelebrityIds.has(celeb.id);
            const celebFlights = (flightsByCelebrity[celeb.id] ?? []).filter((f) =>
              yearFilter === 'all' ? true : f.year === yearFilter
            );
            const adsb =
              dataMode === 'adsb' && !celeb.isCustom && !isImported
                ? getAdsbSummary(celeb.id, yearFilter)
                : null;
            const displayFlightsCount = adsb ? adsb.flights : celebFlights.length;
            const totalCo2 = adsb
              ? getAdsbCo2(adsb, includeNonCo2)
              : celebFlights.reduce((acc, f) => acc + getFlightCo2(f, includeNonCo2), 0);

            return (
              <Box
                key={celeb.id}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                onClick={() => onSelectCelebrity(celeb.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCelebrity(celeb.id);
                  }
                }}
                sx={{
                  scrollSnapAlign: 'start',
                  flexShrink: 0,
                  minWidth: { xs: 172, sm: 196 },
                  px: { xs: 1.25, sm: 1.5 },
                  py: { xs: 0.95, sm: 1.1 },
                  borderRadius: 2.5,
                  cursor: 'pointer',
                  border: '1.5px solid',
                  borderColor: isSelected ? 'primary.main' : 'divider',
                  bgcolor: isSelected ? 'action.selected' : 'background.paper',
                  transition: 'border-color 140ms ease, background-color 140ms ease',
                  '&:hover': {
                    borderColor: isSelected ? 'primary.main' : 'text.secondary',
                    bgcolor: isSelected ? 'action.selected' : 'action.hover',
                  },
                }}
              >
                <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                  <Stack direction="row" spacing={1.1} sx={{ alignItems: 'center', minWidth: 0 }}>
                    <Avatar
                      sx={{
                        width: 32,
                        height: 32,
                        fontSize: 11.5,
                        fontWeight: 700,
                        bgcolor: celeb.accentColor,
                        color: '#ffffff',
                      }}
                    >
                      {celeb.initials}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                        <Typography variant="subtitle2" noWrap sx={{ fontSize: '0.84rem' }}>
                          {celeb.name}
                        </Typography>
                        {celeb.isCustom && (
                          <Chip
                            label="Perso"
                            size="small"
                            color="primary"
                            variant="outlined"
                            sx={{ height: 16, fontSize: 10, '& .MuiChip-label': { px: 0.5 } }}
                          />
                        )}
                        {isImported && !celeb.isCustom && (
                          <Chip
                            label="CSV"
                            size="small"
                            color="success"
                            variant="outlined"
                            sx={{ height: 16, fontSize: 10, '& .MuiChip-label': { px: 0.5 } }}
                          />
                        )}
                      </Stack>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        className="font-mono-num"
                        sx={{ display: 'block', fontSize: '0.72rem' }}
                      >
                        {adsb ? `~${displayFlightsCount}` : displayFlightsCount} vols ·{' '}
                        <Box component="span" sx={{ color: 'warning.main', fontWeight: 700 }}>
                          {formatNumberFR(totalCo2, 0)} t
                        </Box>
                      </Typography>
                    </Box>
                  </Stack>

                  {celeb.isCustom && (
                    <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
                      <Tooltip title="Modifier">
                        <IconButton
                          size="small"
                          aria-label={`Modifier ${celeb.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditCelebrity(celeb);
                          }}
                          sx={{ p: 0.4 }}
                        >
                          <EditIcon sx={{ fontSize: 14 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton
                          size="small"
                          color="error"
                          aria-label={`Supprimer ${celeb.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCelebrity(celeb.id);
                          }}
                          sx={{ p: 0.4 }}
                        >
                          <DeleteOutlineIcon sx={{ fontSize: 14 }} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  )}
                </Stack>
              </Box>
            );
          })}
        </Box>

        <Tooltip title="Défiler à droite">
          <IconButton
            size="small"
            aria-label="Défiler les personnalités à droite"
            onClick={() => scrollRail(320)}
            sx={{ display: { xs: 'none', sm: 'inline-flex' }, border: '1px solid', borderColor: 'divider' }}
          >
            <ChevronRightIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
    </Paper>
  );
};
