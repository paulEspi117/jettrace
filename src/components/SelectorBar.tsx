import React from 'react';
import {
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  IconButton,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import FlightIcon from '@mui/icons-material/Flight';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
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
  'Musique',
  'Tech & Business',
  'Sport',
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
  const filteredCelebrities =
    categoryFilter === 'Toutes'
      ? celebrities
      : celebrities.filter((c) => c.category === categoryFilter);

  return (
    <Paper elevation={1} sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3 }}>
      {/* Row 1: Year ToggleButtonGroup + Category Chips */}
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        spacing={2}
        sx={{
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', lg: 'center' },
          pb: 2,
        }}
      >
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <CalendarMonthIcon fontSize="small" color="primary" />
            <Typography variant="subtitle2" color="text.secondary" sx={{ fontWeight: 600 }}>
              Année :
            </Typography>
          </Stack>

          <ToggleButtonGroup
            value={yearFilter}
            exclusive
            size="small"
            color="primary"
            onChange={(_e, val) => {
              if (val !== null) onSelectYear(val as YearFilter);
            }}
            sx={{ flexWrap: 'wrap' }}
          >
            {YEARS.map((yr) => (
              <ToggleButton key={yr} value={yr} sx={{ px: 1.75, fontFamily: 'Roboto Mono' }}>
                {yr}
              </ToggleButton>
            ))}
            <ToggleButton value="all" sx={{ px: 1.75, fontWeight: 600 }}>
              2022–2026 (Tout)
            </ToggleButton>
          </ToggleButtonGroup>
        </Stack>

        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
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
              />
            );
          })}
        </Stack>
      </Stack>

      <Divider />

      {/* Row 2: Celebrity Cards Grid */}
      <Box sx={{ mt: 2 }}>
        <Stack
          direction="row"
          spacing={1.5}
          useFlexGap
          sx={{
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            mb: 1.75,
          }}
        >
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <AutoAwesomeIcon fontSize="small" color="warning" />
            <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
              Sélectionnez une personnalité pour lancer l’animation des vols ({filteredCelebrities.length}) :
            </Typography>
          </Stack>

          <Button
            variant="outlined"
            size="small"
            startIcon={<PersonAddIcon />}
            onClick={onOpenAddModal}
          >
            Ajouter une personnalité
          </Button>
        </Stack>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              sm: 'repeat(3, minmax(0, 1fr))',
              lg: 'repeat(5, minmax(0, 1fr))',
            },
            gap: 1.5,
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
              <Card
                key={celeb.id}
                variant={isSelected ? 'elevation' : 'outlined'}
                elevation={isSelected ? 3 : 0}
                role="button"
                tabIndex={0}
                onClick={() => onSelectCelebrity(celeb.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectCelebrity(celeb.id);
                  }
                }}
                sx={{
                  p: 1.5,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  transition: 'all 0.18s ease',
                  border: '2px solid',
                  borderColor: isSelected ? 'primary.main' : 'divider',
                  bgcolor: isSelected ? 'action.selected' : 'background.paper',
                  '&:hover': {
                    borderColor: 'primary.light',
                    transform: 'translateY(-1px)',
                  },
                }}
              >
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
                >
                  <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0 }}>
                    <Avatar
                      sx={{
                        width: 34,
                        height: 34,
                        fontSize: 12,
                        fontWeight: 700,
                        bgcolor: celeb.accentColor,
                        color: '#ffffff',
                      }}
                    >
                      {celeb.initials}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>
                        {celeb.name}
                      </Typography>
                      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                        <Typography variant="caption" color="text.secondary" noWrap>
                          {celeb.category}
                        </Typography>
                        {celeb.isCustom && (
                          <Chip
                            label="Perso"
                            size="small"
                            color="primary"
                            variant="outlined"
                            sx={{ height: 16, fontSize: 10, '& .MuiChip-label': { px: 0.6 } }}
                          />
                        )}
                        {isImported && !celeb.isCustom && (
                          <Chip
                            label="CSV"
                            size="small"
                            color="success"
                            variant="outlined"
                            sx={{ height: 16, fontSize: 10, '& .MuiChip-label': { px: 0.6 } }}
                          />
                        )}
                      </Stack>
                    </Box>
                  </Stack>

                  {celeb.isCustom && (
                    <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
                      <Tooltip title="Modifier cette personnalité">
                        <IconButton
                          size="small"
                          aria-label="Modifier cette personnalité"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditCelebrity(celeb);
                          }}
                          sx={{ p: 0.4 }}
                        >
                          <EditIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer cette personnalité">
                        <IconButton
                          size="small"
                          color="error"
                          aria-label="Supprimer cette personnalité"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCelebrity(celeb.id);
                          }}
                          sx={{ p: 0.4 }}
                        >
                          <DeleteOutlineIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  )}
                </Stack>

                <Divider sx={{ my: 1 }} />

                <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: 'text.secondary' }}>
                    <FlightIcon sx={{ fontSize: 13 }} />
                    <Typography variant="caption" className="font-mono-num">
                      {adsb ? `~${displayFlightsCount}` : displayFlightsCount} vols
                    </Typography>
                  </Stack>
                  <Typography
                    variant="caption"
                    color="warning.main"
                    className="font-mono-num"
                    sx={{ fontWeight: 700 }}
                  >
                    {formatNumberFR(totalCo2, 0)} t
                  </Typography>
                </Stack>
              </Card>
            );
          })}
        </Box>
      </Box>
    </Paper>
  );
};
