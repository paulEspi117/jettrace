import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import DownloadIcon from '@mui/icons-material/Download';
import ContentPasteIcon from '@mui/icons-material/ContentPaste';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import type { Celebrity, RawFlight } from '../types';
import {
  parseFlightsFileContent,
  SAMPLE_IMPORT_CSV,
  type ParsedImportResult,
} from '../utils/importFlights';
import { formatDateFR } from '../utils/carbon';

interface ImportFlightsModalProps {
  open: boolean;
  celebrities: Celebrity[];
  activeCelebrityId: string;
  onClose: () => void;
  onImportFlights: (
    targetCelebrityId: string,
    flights: RawFlight[],
    mode: 'replace' | 'merge'
  ) => void;
}

export const ImportFlightsModal: React.FC<ImportFlightsModalProps> = ({
  open,
  celebrities,
  activeCelebrityId,
  onClose,
  onImportFlights,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const [targetId, setTargetId] = useState(activeCelebrityId);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setTargetId(activeCelebrityId);
    setImportMode('replace');
    setRawText('');
    setFileName('');
    setShowPasteBox(false);
  }, [open, activeCelebrityId]);

  const parsed: ParsedImportResult | null = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseFlightsFileContent(rawText, fileName || 'paste.csv');
  }, [rawText, fileName]);

  const handleReadFile = (file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setRawText(String(reader.result ?? ''));
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob(['\uFEFF' + SAMPLE_IMPORT_CSV], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modele-jettrace-vols.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadSample = () => {
    setFileName('exemple-vols-2024-2026.csv');
    setRawText(SAMPLE_IMPORT_CSV);
    setShowPasteBox(true);
  };

  const handleConfirm = () => {
    if (!parsed || parsed.flights.length === 0) return;
    onImportFlights(targetId, parsed.flights, importMode);
  };

  const targetCelebrity = celebrities.find((c) => c.id === targetId);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      fullScreen={isMobile}
      aria-labelledby="import-flights-title"
    >
      <DialogTitle id="import-flights-title">
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
            <UploadFileIcon color="primary" />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                Importer un historique de vols (CSV / JSON)
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Exports ADS-B, ClimateJets, tableur Excel ou JSON.
              </Typography>
            </Box>
          </Stack>
          <IconButton onClick={onClose} aria-label="Fermer" size="small">
            <CloseIcon />
          </IconButton>
        </Stack>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2.5}>
          {/* Target & Mode */}
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ alignItems: { sm: 'center' } }}
          >
            <FormControl size="small" fullWidth>
              <InputLabel>Personnalité cible</InputLabel>
              <Select
                label="Personnalité cible"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              >
                {celebrities.map((c) => (
                  <MenuItem key={c.id} value={c.id}>
                    {c.name} ({c.aircraft.model})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <ToggleButtonGroup
              value={importMode}
              exclusive
              size="small"
              color="primary"
              onChange={(_e, val) => {
                if (val) setImportMode(val as 'replace' | 'merge');
              }}
              sx={{ flexShrink: 0 }}
            >
              <ToggleButton value="replace">Remplacer</ToggleButton>
              <ToggleButton value="merge">Fusionner</ToggleButton>
            </ToggleButtonGroup>
          </Stack>

          {/* Dropzone */}
          <Paper
            variant="outlined"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleReadFile(f);
            }}
            sx={{
              p: 3,
              textAlign: 'center',
              borderStyle: 'dashed',
              borderWidth: 2,
              borderColor: isDragging ? 'primary.main' : 'divider',
              bgcolor: isDragging ? 'action.selected' : 'action.hover',
              borderRadius: 2.5,
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,.txt"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleReadFile(f);
              }}
            />

            <CloudUploadIcon color="primary" sx={{ fontSize: 36, mb: 1 }} />
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              {fileName
                ? `Fichier chargé : ${fileName}`
                : 'Glissez-déposez un fichier .csv ou .json ici'}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              Colonnes reconnues : Date, Depart_IATA / from, Arrivee_IATA / to, Contexte / note
              (codes IATA ou OACI).
            </Typography>

            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              sx={{ justifyContent: 'center', flexWrap: 'wrap', mt: 2 }}
            >
              <Button
                variant="contained"
                size="small"
                startIcon={<CloudUploadIcon />}
                onClick={() => fileInputRef.current?.click()}
              >
                Choisir un fichier
              </Button>
              <Button
                variant="outlined"
                size="small"
                startIcon={<DownloadIcon />}
                onClick={handleDownloadTemplate}
              >
                Modèle CSV
              </Button>
              <Button
                variant="outlined"
                size="small"
                startIcon={<ContentPasteIcon />}
                onClick={() => setShowPasteBox((v) => !v)}
              >
                {showPasteBox ? 'Masquer texte' : 'Coller CSV / JSON'}
              </Button>
              <Button size="small" onClick={handleLoadSample}>
                Tester avec un exemple
              </Button>
            </Stack>
          </Paper>

          {showPasteBox && (
            <TextField
              label="Contenu CSV ou JSON brut"
              multiline
              rows={5}
              fullWidth
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (!fileName) setFileName('saisie-manuelle.csv');
              }}
              slotProps={{
                input: { sx: { fontFamily: 'Roboto Mono', fontSize: 12 } },
              }}
            />
          )}

          {parsed && (
            <Box>
              {parsed.errors.length > 0 ? (
                <Alert severity="error">{parsed.errors.join(' ')}</Alert>
              ) : (
                <Alert severity="success" sx={{ '& .MuiAlert-message': { width: '100%' } }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    {parsed.flights.length} trajet{parsed.flights.length > 1 ? 's' : ''} valide
                    {parsed.flights.length > 1 ? 's' : ''} prêt
                    {parsed.flights.length > 1 ? 's' : ''} pour {targetCelebrity?.name}
                  </Typography>
                  {parsed.skippedRows > 0 && (
                    <Typography variant="caption" sx={{ display: 'block' }}>
                      {parsed.skippedRows} ligne(s) ignorée(s)
                      {parsed.unknownAirports.length > 0 &&
                        ` — codes inconnus : ${parsed.unknownAirports.join(', ')}`}
                    </Typography>
                  )}

                  <Paper variant="outlined" sx={{ mt: 1.5, maxHeight: 150, overflowY: 'auto' }}>
                    {parsed.flights.slice(0, 6).map((f, idx) => (
                      <Stack
                        key={`${f.date}-${f.from}-${f.to}-${idx}`}
                        direction="row"
                        sx={{
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          px: 1.25,
                          py: 0.75,
                          borderBottom:
                            idx < Math.min(5, parsed.flights.length - 1) ? '1px solid' : 'none',
                          borderColor: 'divider',
                        }}
                      >
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <Typography variant="caption" color="text.secondary" className="font-mono-num">
                            {formatDateFR(f.date)}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="primary.main"
                            className="font-mono-num"
                            sx={{ fontWeight: 700 }}
                          >
                            {f.from}
                          </Typography>
                          <ArrowForwardIcon sx={{ fontSize: 12 }} />
                          <Typography
                            variant="caption"
                            color="warning.main"
                            className="font-mono-num"
                            sx={{ fontWeight: 700 }}
                          >
                            {f.to}
                          </Typography>
                        </Stack>
                        <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 200 }}>
                          {f.note}
                        </Typography>
                      </Stack>
                    ))}
                  </Paper>
                </Alert>
              )}
            </Box>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} color="inherit">
          Annuler
        </Button>
        <Button
          variant="contained"
          disabled={!parsed || parsed.flights.length === 0}
          startIcon={<UploadFileIcon />}
          onClick={handleConfirm}
        >
          Importer {parsed && parsed.flights.length > 0 ? `${parsed.flights.length} vols` : ''} et
          lancer l’animation
        </Button>
      </DialogActions>
    </Dialog>
  );
};
