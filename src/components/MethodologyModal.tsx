import React from 'react';
import {
  Alert,
  AlertTitle,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import MenuBookIcon from '@mui/icons-material/MenuBook';

interface MethodologyModalProps {
  open: boolean;
  onClose: () => void;
}

export const MethodologyModal: React.FC<MethodologyModalProps> = ({ open, onClose }) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      fullScreen={isMobile}
      aria-labelledby="methodology-title"
    >
      <DialogTitle id="methodology-title">
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
            <MenuBookIcon color="primary" />
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Méthodologie, Formules & Sources
            </Typography>
          </Stack>
          <IconButton onClick={onClose} aria-label="Fermer" size="small">
            <CloseIcon />
          </IconButton>
        </Stack>
      </DialogTitle>

      <DialogContent dividers>
        <Stack spacing={2.5}>
          <Alert severity="info" variant="outlined">
            <AlertTitle sx={{ fontWeight: 700 }}>
              1. Calcul physique des émissions par appareil
            </AlertTitle>
            <Typography variant="body2" sx={{ mb: 1 }}>
              Chaque trajet utilise la <strong>distance orthodromique</strong> (grand cercle) entre
              les coordonnées réelles des aéroports, majorée d’une phase de roulage, décollage et
              montée.
            </Typography>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              <li>
                <Typography variant="caption">
                  <strong>Combustion directe (OACI / CORSIA) :</strong> 1 L de kérosène Jet A-1
                  (0,80 kg/L) × 3,16 kg CO₂/kg = <strong>2,528 kg CO₂/L</strong>.
                </Typography>
              </li>
              <li>
                <Typography variant="caption">
                  <strong>Effets hors-CO₂ en altitude (option ×1,9, ADEME / GIEC) :</strong> intègre
                  le forçage radiatif lié aux traînées de condensation et NOx en haute atmosphère.
                </Typography>
              </li>
              <li>
                <Typography variant="caption">
                  <strong>Consommations par appareil :</strong> Falcon 7X (~1 475 L/h), Gulfstream V
                  (~1 620 L/h), Global 7500 (~1 740 L/h), G650ER/G700 (~1 850–1 900 L/h), Lineage
                  1000E (~2 050 L/h), Boeing 767 « Air Drake » (~5 650 L/h).
                </Typography>
              </li>
            </ul>
          </Alert>

          <Alert severity="success" variant="outlined">
            <AlertTitle sx={{ fontWeight: 700 }}>
              2. Référentiels de comparaison (France & Climat)
            </AlertTitle>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              <li>
                <Typography variant="caption">
                  <strong>Français moyen :</strong> <strong>8,3 t CO₂eq/an</strong> (empreinte
                  carbone totale incluant les importations — SDES / Ministère de la Transition
                  écologique, estimation 2025).
                </Typography>
              </li>
              <li>
                <Typography variant="caption">
                  <strong>Objectif Accord de Paris 2050 :</strong> <strong>2,0 t CO₂eq/an</strong>{' '}
                  par personne.
                </Typography>
              </li>
              <li>
                <Typography variant="caption">
                  <strong>Équivalences ADEME :</strong> voiture thermique (193 g CO₂/km), vol
                  commercial Paris ↔ New York A/R classe éco (~1,75 t CO₂eq), TGV Paris ↔ Marseille
                  (~2,4 kg CO₂eq), absorption d’un arbre mature (~25 kg CO₂/an).
                </Typography>
              </li>
            </ul>
          </Alert>

          <Alert severity="warning" variant="outlined">
            <AlertTitle sx={{ fontWeight: 700 }}>
              3. Distinction entre trajets animés et totaux ADS-B réels (2022–2026)
            </AlertTitle>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              <li>
                <Typography variant="caption">
                  <strong>Total annuel ADS-B (mode par défaut) :</strong> reprend les volumes
                  annuels recensés par les observatoires publics (<em>JetSpy</em>,{' '}
                  <em>ClimateJets</em>, <em>MyClimate</em>, <em>Yard</em>, <em>ADS-B Exchange</em>)
                  — ex. ~98 vols pour le Falcon 7X de Taylor Swift en 2024 ou ~116 vols pour le
                  Boeing 767 de Drake. Les transpondeurs suivent l’appareil (qui peut être prêté ou
                  repositionné à vide) et les vols affrétés peuvent être masqués (FAA LADD/PIA).
                </Typography>
              </li>
              <li>
                <Typography variant="caption">
                  <strong>Trajets animés sur la carte :</strong> échantillon documenté des grands
                  déplacements publics pour offrir une visualisation lisible.
                </Typography>
              </li>
              <li>
                <Typography variant="caption">
                  <strong>Import CSV / JSON complet :</strong> importez vos propres exports pour
                  animer et analyser des centaines de trajets exacts.
                </Typography>
              </li>
            </ul>
          </Alert>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 1.5 }}>
        <Button onClick={onClose} variant="contained">
          J’ai compris
        </Button>
      </DialogActions>
    </Dialog>
  );
};
