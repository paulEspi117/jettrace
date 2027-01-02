import React from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import SensorsIcon from '@mui/icons-material/Sensors';
import MapIcon from '@mui/icons-material/Map';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import type { AdsbYearSummary, Celebrity, DataMode, YearFilter } from '../types';
import { formatNumberFR } from '../utils/carbon';

interface TransparencyBannerProps {
  celebrity: Celebrity;
  yearFilter: YearFilter;
  mappedFlightsCount: number;
  adsbSummary: AdsbYearSummary | null;
  dataMode: DataMode;
  onChangeDataMode: (mode: DataMode) => void;
  hasImportedFlights: boolean;
  onOpenImportModal: () => void;
  onResetImportedFlights: () => void;
  onOpenMethodology: () => void;
}

export const TransparencyBanner: React.FC<TransparencyBannerProps> = ({
  celebrity,
  yearFilter,
  mappedFlightsCount,
  adsbSummary,
  dataMode,
  onChangeDataMode,
  hasImportedFlights,
  onOpenImportModal,
  onResetImportedFlights,
  onOpenMethodology,
}) => {
  const periodLabel = yearFilter === 'all' ? '2022–2026' : `en ${yearFilter}`;
  const showAdsbComparison = Boolean(adsbSummary && !celebrity.isCustom && !hasImportedFlights);

  return (
    <Alert
      severity={hasImportedFlights ? 'success' : 'info'}
      variant="outlined"
      aria-label="Transparence des données et mode de calcul"
      sx={{
        borderRadius: 3,
        bgcolor: 'background.paper',
        alignItems: { xs: 'flex-start', lg: 'center' },
        '& .MuiAlert-message': { width: '100%' },
      }}
    >
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        spacing={2}
        sx={{
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', lg: 'center' },
        }}
      >
        {/* Left text */}
        <Box sx={{ minWidth: 0 }}>
          {hasImportedFlights ? (
            <>
              <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Historique CSV / JSON importé pour {celebrity.name} ({mappedFlightsCount} vol
                  {mappedFlightsCount > 1 ? 's' : ''} {periodLabel})
                </Typography>
                <Chip label="Données importées" size="small" color="success" sx={{ height: 20, fontSize: 11 }} />
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                La carte, les compteurs et le bilan carbone utilisent exactement vos trajets importés
                (stockés localement dans votre navigateur).
              </Typography>
            </>
          ) : showAdsbComparison && adsbSummary ? (
            <>
              <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  <Box component="span" className="font-mono-num" sx={{ color: 'primary.main' }}>
                    {formatNumberFR(mappedFlightsCount)}
                  </Box>{' '}
                  vols animés sur la carte · Total ADS-B recensé {periodLabel} :{' '}
                  <Box component="span" className="font-mono-num" sx={{ color: 'warning.main' }}>
                    ~{formatNumberFR(adsbSummary.flights)} vols
                  </Box>
                </Typography>
                <Chip
                  label={
                    adsbSummary.confidence === 'published'
                      ? 'Bilan ADS-B publié'
                      : 'Estimation ADS-B'
                  }
                  size="small"
                  color={adsbSummary.confidence === 'published' ? 'success' : 'warning'}
                  variant="outlined"
                  sx={{ height: 20, fontSize: 11 }}
                />
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.4 }}>
                Source : <strong>{adsbSummary.source}</strong>. L’animation associe les grands
                trajets documentés et un maillage de liaisons cohérentes calé sur le volume annuel
                ADS-B réel (les logs complets étant partiellement masqués via FAA LADD/PIA).{' '}
                {adsbSummary.note && <span>{adsbSummary.note} </span>}
                <Button
                  size="small"
                  variant="text"
                  onClick={onOpenMethodology}
                  sx={{ p: 0, minWidth: 0, fontSize: 'inherit', verticalAlign: 'baseline' }}
                >
                  En savoir plus
                </Button>
              </Typography>
            </>
          ) : (
            <>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Personnalité personnalisée — {mappedFlightsCount} trajet
                {mappedFlightsCount > 1 ? 's' : ''} enregistré{mappedFlightsCount > 1 ? 's' : ''}{' '}
                {periodLabel}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                Le bilan carbone ci-dessous correspond exactement aux trajets saisis ou importés pour{' '}
                {celebrity.name}.
              </Typography>
            </>
          )}
        </Box>

        {/* Right controls */}
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ flexWrap: 'wrap', alignItems: 'center', flexShrink: 0, maxWidth: '100%' }}
        >
          {showAdsbComparison && (
            <ToggleButtonGroup
              value={dataMode}
              exclusive
              size="small"
              color="primary"
              aria-label="Base de calcul du bilan carbone"
              onChange={(_e, val) => {
                if (val !== null) onChangeDataMode(val as DataMode);
              }}
              sx={{ maxWidth: '100%', flexWrap: 'wrap' }}
            >
              <ToggleButton value="adsb" sx={{ px: { xs: 1, sm: 1.5 }, gap: 0.6, fontSize: { xs: 11.5, sm: 12 } }}>
                <SensorsIcon sx={{ fontSize: 15 }} />
                Total ADS-B réel
              </ToggleButton>
              <ToggleButton value="mapped" sx={{ px: { xs: 1, sm: 1.5 }, gap: 0.6, fontSize: { xs: 11.5, sm: 12 } }}>
                <MapIcon sx={{ fontSize: 15 }} />
                Trajets animés ({mappedFlightsCount})
              </ToggleButton>
            </ToggleButtonGroup>
          )}

          <Button
            variant="outlined"
            size="small"
            startIcon={<UploadFileIcon />}
            onClick={onOpenImportModal}
          >
            Importer CSV / JSON
          </Button>

          {hasImportedFlights && (
            <Button
              variant="outlined"
              size="small"
              color="error"
              startIcon={<RestartAltIcon />}
              onClick={onResetImportedFlights}
            >
              Réinitialiser
            </Button>
          )}
        </Stack>
      </Stack>
    </Alert>
  );
};
