import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import FlightIcon from '@mui/icons-material/Flight';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CheckIcon from '@mui/icons-material/Check';
import type { Aircraft, Celebrity, CelebrityCategory, RawFlight } from '../types';
import { AIRPORTS } from '../data/airports';
import {
  ACCENT_COLORS,
  AIRCRAFT_PRESETS,
  computeInitials,
  generateSampleFlights,
} from '../data/customCelebrities';
import { computeFlightMetrics, formatDateFR, formatNumberFR } from '../utils/carbon';

interface AddCelebrityModalProps {
  open: boolean;
  editingCelebrity?: Celebrity | null;
  onClose: () => void;
  onSave: (celebrity: Celebrity) => void;
}

const CATEGORIES: CelebrityCategory[] = [
  'Fortunes Françaises',
  'Musique',
  'Tech & Business',
  'Sport',
  'Cinéma',
  'Médias & Mode',
];

const SORTED_AIRPORTS = Object.values(AIRPORTS).sort((a, b) =>
  a.city.localeCompare(b.city, 'fr')
);

export const AddCelebrityModal: React.FC<AddCelebrityModalProps> = ({
  open,
  editingCelebrity,
  onClose,
  onSave,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const [name, setName] = useState('');
  const [category, setCategory] = useState<CelebrityCategory>('Sport');
  const [nationality, setNationality] = useState('France');
  const [accentColor, setAccentColor] = useState(ACCENT_COLORS[0]);
  const [tagline, setTagline] = useState('');

  const [presetId, setPresetId] = useState<string>(AIRCRAFT_PRESETS[0].id);
  const [aircraftModel, setAircraftModel] = useState(AIRCRAFT_PRESETS[0].aircraft.model);
  const [tailNumber, setTailNumber] = useState(AIRCRAFT_PRESETS[0].aircraft.tailNumber);
  const [cruiseSpeedKmh, setCruiseSpeedKmh] = useState(
    AIRCRAFT_PRESETS[0].aircraft.cruiseSpeedKmh
  );
  const [fuelBurnLitersPerHour, setFuelBurnLitersPerHour] = useState(
    AIRCRAFT_PRESETS[0].aircraft.fuelBurnLitersPerHour
  );

  const [flights, setFlights] = useState<RawFlight[]>([]);
  const [draftDate, setDraftDate] = useState('2025-06-15');
  const [draftFrom, setDraftFrom] = useState('LBG');
  const [draftTo, setDraftTo] = useState('TEB');
  const [draftNote, setDraftNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (editingCelebrity) {
      setName(editingCelebrity.name);
      setCategory(editingCelebrity.category);
      setNationality(editingCelebrity.nationality);
      setAccentColor(editingCelebrity.accentColor);
      setTagline(editingCelebrity.tagline);
      setAircraftModel(editingCelebrity.aircraft.model);
      setTailNumber(editingCelebrity.aircraft.tailNumber);
      setCruiseSpeedKmh(editingCelebrity.aircraft.cruiseSpeedKmh);
      setFuelBurnLitersPerHour(editingCelebrity.aircraft.fuelBurnLitersPerHour);
      const matched = AIRCRAFT_PRESETS.find(
        (p) => p.aircraft.model === editingCelebrity.aircraft.model
      );
      setPresetId(matched ? matched.id : 'custom');
      setFlights([...editingCelebrity.rawFlights]);
      const last = editingCelebrity.rawFlights[editingCelebrity.rawFlights.length - 1];
      if (last) {
        setDraftFrom(last.to);
        setDraftTo(last.to === 'LBG' ? 'TEB' : 'LBG');
        setDraftDate(last.date);
      }
    } else {
      setName('');
      setCategory('Sport');
      setNationality('France');
      setAccentColor(ACCENT_COLORS[Math.floor(Math.random() * ACCENT_COLORS.length)]);
      setTagline('');
      setPresetId(AIRCRAFT_PRESETS[0].id);
      setAircraftModel(AIRCRAFT_PRESETS[0].aircraft.model);
      setTailNumber('Affrètement privé');
      setCruiseSpeedKmh(AIRCRAFT_PRESETS[0].aircraft.cruiseSpeedKmh);
      setFuelBurnLitersPerHour(AIRCRAFT_PRESETS[0].aircraft.fuelBurnLitersPerHour);
      setFlights([]);
      setDraftDate('2025-05-15');
      setDraftFrom('LBG');
      setDraftTo('NCE');
      setDraftNote('');
    }
  }, [open, editingCelebrity]);

  const currentAircraft: Aircraft = useMemo(
    () => ({
      model: aircraftModel.trim() || 'Jet privé',
      manufacturer: aircraftModel.trim().split(' ')[0] || 'Privé',
      tailNumber: tailNumber.trim() || 'Privé',
      cruiseSpeedKmh: Math.max(400, Number(cruiseSpeedKmh) || 900),
      fuelBurnLitersPerHour: Math.max(300, Number(fuelBurnLitersPerHour) || 1500),
      rangeKm: 11000,
      passengers: 16,
    }),
    [aircraftModel, tailNumber, cruiseSpeedKmh, fuelBurnLitersPerHour]
  );

  const previewFlights = useMemo(() => {
    return flights
      .map((raw, idx) => computeFlightMetrics('preview', currentAircraft, raw, idx))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [flights, currentAircraft]);

  const totalPreviewCo2 = useMemo(
    () => previewFlights.reduce((sum, f) => sum + f.co2TotalTonnes, 0),
    [previewFlights]
  );

  const handlePresetChange = (id: string) => {
    setPresetId(id);
    const preset = AIRCRAFT_PRESETS.find((p) => p.id === id);
    if (preset) {
      setAircraftModel(preset.aircraft.model);
      setCruiseSpeedKmh(preset.aircraft.cruiseSpeedKmh);
      setFuelBurnLitersPerHour(preset.aircraft.fuelBurnLitersPerHour);
      if (
        !tailNumber ||
        tailNumber === 'Affrètement privé' ||
        tailNumber.startsWith('N') ||
        tailNumber.startsWith('F-')
      ) {
        setTailNumber(preset.aircraft.tailNumber);
      }
    }
  };

  const handleAddFlight = () => {
    setError(null);
    if (!draftDate) {
      setError('Veuillez choisir une date entre 2022 et 2026.');
      return;
    }
    const year = Number(draftDate.slice(0, 4));
    if (year < 2022 || year > 2026) {
      setError('La date du vol doit être comprise entre 2022 et 2026.');
      return;
    }
    if (draftFrom === draftTo) {
      setError("L'aéroport de départ et d'arrivée doivent être différents.");
      return;
    }

    const fromCity = AIRPORTS[draftFrom]?.city ?? draftFrom;
    const toCity = AIRPORTS[draftTo]?.city ?? draftTo;
    const nextFlight: RawFlight = {
      date: draftDate,
      from: draftFrom,
      to: draftTo,
      note: draftNote.trim() || `Trajet privé ${fromCity} → ${toCity}`,
    };

    setFlights((prev) => [...prev, nextFlight]);
    setDraftFrom(draftTo);
    setDraftTo(draftTo === 'LBG' ? 'TEB' : 'LBG');
    setDraftNote('');
  };

  const handleRemoveFlight = (index: number) => {
    setFlights((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleGenerateSamples = () => {
    setError(null);
    const samples = generateSampleFlights();
    setFlights((prev) => (prev.length === 0 ? samples : [...prev, ...samples]));
    const last = samples[samples.length - 1];
    setDraftFrom(last.to);
    setDraftTo('LBG');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Veuillez saisir le nom de la personnalité.');
      return;
    }
    if (flights.length === 0) {
      setError(
        'Ajoutez au moins un trajet (ou cliquez sur « Générer des trajets d’exemple »).'
      );
      return;
    }

    const slugBase = name
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const id = editingCelebrity?.id ?? `custom-${slugBase || 'star'}-${Date.now()}`;

    const newCeleb: Celebrity = {
      id,
      name: name.trim(),
      category,
      nationality: nationality.trim() || 'International',
      initials: computeInitials(name),
      accentColor,
      tagline:
        tagline.trim() ||
        `Déplacements privés personnalisés en ${currentAircraft.model} (${flights.length} trajets suivis)`,
      aircraft: currentAircraft,
      rawFlights: [...flights].sort((a, b) => a.date.localeCompare(b.date)),
      isCustom: true,
    };

    onSave(newCeleb);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      fullScreen={isMobile}
      aria-labelledby="add-celebrity-title"
    >
      <form
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
      >
        <DialogTitle id="add-celebrity-title">
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Avatar
                sx={{
                  bgcolor: accentColor,
                  width: 38,
                  height: 38,
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {name.trim() ? computeInitials(name) : <PersonAddIcon fontSize="small" />}
              </Avatar>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                  {editingCelebrity
                    ? `Modifier ${editingCelebrity.name}`
                    : 'Ajouter une personnalité'}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Sauvegardée localement — intégrée à la carte, au bilan carbone et au classement.
                </Typography>
              </Box>
            </Stack>
            <IconButton onClick={onClose} aria-label="Fermer" size="small">
              <CloseIcon />
            </IconButton>
          </Stack>
        </DialogTitle>

        <DialogContent dividers>
          <Stack spacing={3}>
            {error && <Alert severity="error">{error}</Alert>}

            {/* Section 1: Profil */}
            <Box>
              <Typography variant="overline" color="primary" sx={{ fontWeight: 700 }}>
                1. Profil de la personnalité
              </Typography>
              <Box
                sx={{
                  mt: 1,
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                  gap: 2,
                }}
              >
                <TextField
                  label="Nom complet *"
                  size="small"
                  fullWidth
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex : Kylian Mbappé, Rihanna..."
                />

                <Stack direction="row" spacing={1.5}>
                  <FormControl size="small" fullWidth>
                    <InputLabel>Catégorie</InputLabel>
                    <Select
                      label="Catégorie"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as CelebrityCategory)}
                    >
                      {CATEGORIES.map((c) => (
                        <MenuItem key={c} value={c}>
                          {c}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <TextField
                    label="Nationalité"
                    size="small"
                    fullWidth
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                  />
                </Stack>

                <TextField
                  label="Description courte (optionnel)"
                  size="small"
                  fullWidth
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Ex : Navettes Madrid ↔ Paris, compétitions & vacances"
                />

                <Box>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', mb: 0.75 }}
                  >
                    Couleur des trajectoires sur la carte
                  </Typography>
                  <Stack direction="row" spacing={1}>
                    {ACCENT_COLORS.map((color) => {
                      const selected = accentColor === color;
                      return (
                        <IconButton
                          key={color}
                          size="small"
                          aria-label={`Couleur ${color}`}
                          onClick={() => setAccentColor(color)}
                          sx={{
                            width: 28,
                            height: 28,
                            bgcolor: color,
                            color: '#ffffff',
                            border: selected ? '2px solid' : 'none',
                            borderColor: 'text.primary',
                            '&:hover': { bgcolor: color, opacity: 0.9 },
                          }}
                        >
                          {selected && <CheckIcon sx={{ fontSize: 16 }} />}
                        </IconButton>
                      );
                    })}
                  </Stack>
                </Box>
              </Box>
            </Box>

            <Divider />

            {/* Section 2: Jet privé */}
            <Box>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                <FlightIcon fontSize="small" color="primary" />
                <Typography variant="overline" color="primary" sx={{ fontWeight: 700 }}>
                  2. Jet privé / Appareil utilisé
                </Typography>
              </Stack>

              <Box
                sx={{
                  mt: 1,
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                  gap: 2,
                }}
              >
                <FormControl size="small" fullWidth>
                  <InputLabel>Modèle prédéfini</InputLabel>
                  <Select
                    label="Modèle prédéfini"
                    value={presetId}
                    onChange={(e) => handlePresetChange(e.target.value)}
                  >
                    {AIRCRAFT_PRESETS.map((p) => (
                      <MenuItem key={p.id} value={p.id}>
                        {p.label}
                      </MenuItem>
                    ))}
                    <MenuItem value="custom">Personnalisé...</MenuItem>
                  </Select>
                </FormControl>

                <TextField
                  label="Immatriculation (ou affrètement)"
                  size="small"
                  fullWidth
                  value={tailNumber}
                  onChange={(e) => setTailNumber(e.target.value)}
                />
              </Box>

              <Box
                sx={{
                  mt: 2,
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
                  gap: 2,
                }}
              >
                <TextField
                  label="Nom de l'appareil"
                  size="small"
                  value={aircraftModel}
                  onChange={(e) => {
                    setAircraftModel(e.target.value);
                    setPresetId('custom');
                  }}
                />
                <TextField
                  label="Consommation (L/h)"
                  type="number"
                  size="small"
                  value={fuelBurnLitersPerHour}
                  onChange={(e) => {
                    setFuelBurnLitersPerHour(Number(e.target.value));
                    setPresetId('custom');
                  }}
                />
                <TextField
                  label="Vitesse croisière (km/h)"
                  type="number"
                  size="small"
                  value={cruiseSpeedKmh}
                  onChange={(e) => {
                    setCruiseSpeedKmh(Number(e.target.value));
                    setPresetId('custom');
                  }}
                />
              </Box>
            </Box>

            <Divider />

            {/* Section 3: Trajets */}
            <Box>
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
              >
                <Typography variant="overline" color="primary" sx={{ fontWeight: 700 }}>
                  3. Trajets en jet (2022–2026) — {flights.length} ajouté
                  {flights.length > 1 ? 's' : ''}
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  color="warning"
                  startIcon={<AutoFixHighIcon />}
                  onClick={handleGenerateSamples}
                >
                  Générer des trajets d’exemple (2022–2026)
                </Button>
              </Stack>

              <Paper variant="outlined" sx={{ mt: 1.5, p: 2, borderRadius: 2 }}>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
                    gap: 1.5,
                  }}
                >
                  <FormControl size="small" fullWidth>
                    <InputLabel>Départ</InputLabel>
                    <Select
                      label="Départ"
                      value={draftFrom}
                      onChange={(e) => setDraftFrom(e.target.value)}
                    >
                      {SORTED_AIRPORTS.map((ap) => (
                        <MenuItem key={ap.code} value={ap.code}>
                          {ap.city} ({ap.code}) — {ap.country}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl size="small" fullWidth>
                    <InputLabel>Arrivée</InputLabel>
                    <Select
                      label="Arrivée"
                      value={draftTo}
                      onChange={(e) => setDraftTo(e.target.value)}
                    >
                      {SORTED_AIRPORTS.map((ap) => (
                        <MenuItem key={ap.code} value={ap.code}>
                          {ap.city} ({ap.code}) — {ap.country}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <TextField
                    label="Date (2022–2026)"
                    type="date"
                    size="small"
                    value={draftDate}
                    onChange={(e) => setDraftDate(e.target.value)}
                    slotProps={{
                      inputLabel: { shrink: true },
                      htmlInput: { min: '2022-01-01', max: '2026-12-31' },
                    }}
                  />
                </Box>

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 1.5 }}>
                  <TextField
                    size="small"
                    fullWidth
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="Contexte / événement (ex : Match Ligue des Champions, Fashion Week...)"
                  />
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={<AddIcon />}
                    onClick={handleAddFlight}
                    sx={{ flexShrink: 0 }}
                  >
                    Ajouter ce trajet
                  </Button>
                </Stack>
              </Paper>

              {flights.length > 0 ? (
                <Paper
                  variant="outlined"
                  sx={{ mt: 1.5, maxHeight: 190, overflowY: 'auto', borderRadius: 2 }}
                >
                  {flights.map((raw, idx) => {
                    const m = computeFlightMetrics('tmp', currentAircraft, raw, idx);
                    return (
                      <Stack
                        key={`${raw.date}-${raw.from}-${raw.to}-${idx}`}
                        direction="row"
                        spacing={1}
                        sx={{
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          px: 1.5,
                          py: 1,
                          borderBottom: idx < flights.length - 1 ? '1px solid' : 'none',
                          borderColor: 'divider',
                        }}
                      >
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
                          <Typography variant="caption" color="text.secondary" className="font-mono-num">
                            {formatDateFR(raw.date)}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="primary.main"
                            className="font-mono-num"
                            sx={{ fontWeight: 700 }}
                          >
                            {raw.from}
                          </Typography>
                          <ArrowForwardIcon sx={{ fontSize: 13, color: 'text.disabled' }} />
                          <Typography
                            variant="caption"
                            color="warning.main"
                            className="font-mono-num"
                            sx={{ fontWeight: 700 }}
                          >
                            {raw.to}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" noWrap>
                            {raw.note}
                          </Typography>
                        </Stack>
                        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', flexShrink: 0 }}>
                          <Typography variant="caption" color="text.secondary" className="font-mono-num">
                            {formatNumberFR(m.distanceKm)} km
                          </Typography>
                          <Typography
                            variant="caption"
                            color="warning.main"
                            className="font-mono-num"
                            sx={{ fontWeight: 700 }}
                          >
                            {formatNumberFR(m.co2TotalTonnes, 1)} t
                          </Typography>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleRemoveFlight(idx)}
                            aria-label="Supprimer ce trajet"
                          >
                            <DeleteOutlineIcon sx={{ fontSize: 16 }} />
                          </IconButton>
                        </Stack>
                      </Stack>
                    );
                  })}
                </Paper>
              ) : (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  align="center"
                  sx={{ display: 'block', mt: 1.5, py: 2 }}
                >
                  Aucun trajet ajouté pour l’instant. Choisissez un départ et une arrivée ci-dessus,
                  ou cliquez sur <strong>« Générer des trajets d’exemple »</strong>.
                </Typography>
              )}
            </Box>
          </Stack>
        </DialogContent>

        <DialogActions
          sx={{ px: 3, py: 2, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}
        >
          <Typography variant="caption" color="text.secondary">
            {flights.length > 0 ? (
              <>
                Total estimé :{' '}
                <Box
                  component="span"
                  className="font-mono-num"
                  sx={{ fontWeight: 700, color: 'warning.main' }}
                >
                  {formatNumberFR(totalPreviewCo2, 1)} t CO₂éq
                </Box>{' '}
                sur {flights.length} vol{flights.length > 1 ? 's' : ''}
              </>
            ) : (
              'Ajoutez au moins 1 vol pour visualiser sur la carte.'
            )}
          </Typography>

          <Stack direction="row" spacing={1}>
            <Button onClick={onClose} color="inherit">
              Annuler
            </Button>
            <Button type="submit" variant="contained" startIcon={<CheckIcon />}>
              {editingCelebrity
                ? 'Enregistrer les modifications'
                : 'Enregistrer et lancer l’animation'}
            </Button>
          </Stack>
        </DialogActions>
      </form>
    </Dialog>
  );
};
