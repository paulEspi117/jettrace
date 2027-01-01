import React, { useMemo, useState } from 'react';
import {
  Box,
  Chip,
  Divider,
  LinearProgress,
  Paper,
  Slider,
  Stack,
  Typography,
} from '@mui/material';
import TuneIcon from '@mui/icons-material/Tune';
import DirectionsCarIcon from '@mui/icons-material/DirectionsCar';
import RestaurantIcon from '@mui/icons-material/Restaurant';
import FlightIcon from '@mui/icons-material/Flight';
import PersonOutlineIcon from '@mui/icons-material/PersonOutlined';
import type { Celebrity, DataMode, Flight, YearFilter } from '../types';
import { getAdsbCo2, getAdsbSummary } from '../data/adsbAnnualStats';
import { CARBON_BENCHMARKS, formatNumberFR, getFlightCo2 } from '../utils/carbon';

interface PersonalCarbonSimulatorProps {
  celebrity: Celebrity;
  flights: Flight[];
  hasImportedFlights: boolean;
  dataMode: DataMode;
  yearFilter: YearFilter;
  includeNonCo2: boolean;
}

interface ProfilePreset {
  id: string;
  label: string;
  carKmPerYear: number;
  meatMealsPerWeek: number;
  commercialFlightsPerYear: number;
}

const PRESETS: ProfilePreset[] = [
  { id: 'fr', label: 'Français moyen (~8,3 t)', carKmPerYear: 10000, meatMealsPerWeek: 8, commercialFlightsPerYear: 1 },
  { id: 'eco', label: 'Sobriété (~4,6 t)', carKmPerYear: 2000, meatMealsPerWeek: 1, commercialFlightsPerYear: 0 },
  { id: 'driver', label: 'Gros rouleur (~10,9 t)', carKmPerYear: 22000, meatMealsPerWeek: 10, commercialFlightsPerYear: 1 },
  { id: 'traveler', label: 'Voyageur fréquent (~13,8 t)', carKmPerYear: 12000, meatMealsPerWeek: 8, commercialFlightsPerYear: 6 },
];

// Simplified ADEME / Nos Gestes Climat baseline:
// Housing + Goods + Public Services fixed average base: 4.1 t CO2eq/year
const BASE_HOUSING_SERVICES_TONNES = 4.1;
const BASE_VEGETARIAN_FOOD_TONNES = 1.1;

export const PersonalCarbonSimulator: React.FC<PersonalCarbonSimulatorProps> = ({
  celebrity,
  flights,
  hasImportedFlights,
  dataMode,
  yearFilter,
  includeNonCo2,
}) => {
  const [carKmPerYear, setCarKmPerYear] = useState<number>(10000);
  const [meatMealsPerWeek, setMeatMealsPerWeek] = useState<number>(8);
  const [commercialFlightsPerYear, setCommercialFlightsPerYear] = useState<number>(1);

  const starCo2 = useMemo(() => {
    const adsb =
      dataMode === 'adsb' && !celebrity.isCustom && !hasImportedFlights
        ? getAdsbSummary(celebrity.id, yearFilter)
        : null;
    if (adsb) return getAdsbCo2(adsb, includeNonCo2);
    return flights.reduce((sum, f) => sum + getFlightCo2(f, includeNonCo2), 0);
  }, [celebrity.id, celebrity.isCustom, hasImportedFlights, dataMode, yearFilter, includeNonCo2, flights]);

  const personalStats = useMemo(() => {
    const carTonnes = (carKmPerYear * CARBON_BENCHMARKS.carKgCo2PerKm) / 1000;
    const foodTonnes = BASE_VEGETARIAN_FOOD_TONNES + meatMealsPerWeek * 0.145;
    // Average medium/long-haul commercial round-trip ~ 1.05 t CO2eq
    const flightsTonnes = commercialFlightsPerYear * 1.05;
    const personalAnnualTonnes =
      BASE_HOUSING_SERVICES_TONNES + carTonnes + foodTonnes + flightsTonnes;

    const spanYears = yearFilter === 'all' ? 5 : 1;
    const starAnnualCo2 = starCo2 / spanYears;

    const yearsOfYourLife = starCo2 / Math.max(0.5, personalAnnualTonnes);
    const annualRatio = starAnnualCo2 / Math.max(0.5, personalAnnualTonnes);
    const daysToBurnYourYear =
      starAnnualCo2 > 0 ? Math.max(0.1, (personalAnnualTonnes / starAnnualCo2) * 365) : 365;

    return {
      personalAnnualTonnes,
      yearsOfYourLife,
      annualRatio,
      daysToBurnYourYear,
      starAnnualCo2,
    };
  }, [carKmPerYear, meatMealsPerWeek, commercialFlightsPerYear, starCo2, yearFilter]);

  const periodLabel = yearFilter === 'all' ? '2022–2026' : `en ${yearFilter}`;

  return (
    <Paper elevation={1} sx={{ p: 'var(--space-lg)', borderRadius: 3 }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1.5}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'center' } }}
      >
        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <TuneIcon color="primary" aria-hidden="true" />
            <Typography variant="h6">
              Et comparé à VOTRE propre bilan carbone ?
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
            Ajustez 3 curseurs rapides (estimation simplifiée ADEME) pour mesurer le jet de{' '}
            <strong>{celebrity.name}</strong> face à votre quotidien.
          </Typography>
        </Box>

        <Stack direction="row" spacing={0.75} className="jettrace-rail" sx={{ overflowX: 'auto', maxWidth: '100%' }}>
          {PRESETS.map((p) => {
            const active =
              carKmPerYear === p.carKmPerYear &&
              meatMealsPerWeek === p.meatMealsPerWeek &&
              commercialFlightsPerYear === p.commercialFlightsPerYear;
            return (
              <Chip
                key={p.id}
                label={p.label}
                size="small"
                color={active ? 'primary' : 'default'}
                variant={active ? 'filled' : 'outlined'}
                onClick={() => {
                  setCarKmPerYear(p.carKmPerYear);
                  setMeatMealsPerWeek(p.meatMealsPerWeek);
                  setCommercialFlightsPerYear(p.commercialFlightsPerYear);
                }}
                sx={{ flexShrink: 0 }}
              />
            );
          })}
        </Stack>
      </Stack>

      <Box
        sx={{
          mt: 2.5,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '7fr 5fr' },
          gap: 3,
          alignItems: 'center',
        }}
      >
        {/* Left: 3 Fast Interactive Sliders */}
        <Stack spacing={2.25}>
          {/* Slider 1: Car */}
          <Box>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                <DirectionsCarIcon sx={{ fontSize: 17, color: 'primary.main' }} aria-hidden="true" />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Voiture parcourue par an
                </Typography>
              </Stack>
              <Typography variant="body2" className="font-mono-num" sx={{ fontWeight: 700, color: 'primary.main' }}>
                {formatNumberFR(carKmPerYear)} km / an
              </Typography>
            </Stack>
            <Slider
              size="small"
              min={0}
              max={30000}
              step={1000}
              value={carKmPerYear}
              onChange={(_e, val) => setCarKmPerYear(Array.isArray(val) ? val[0] : val)}
              aria-label="Kilomètres en voiture par an"
            />
          </Box>

          {/* Slider 2: Meat meals */}
          <Box>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                <RestaurantIcon sx={{ fontSize: 17, color: 'success.main' }} aria-hidden="true" />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Repas avec viande / semaine
                </Typography>
              </Stack>
              <Typography variant="body2" className="font-mono-num" sx={{ fontWeight: 700, color: 'success.main' }}>
                {meatMealsPerWeek === 0 ? 'Végétarien (0)' : `${meatMealsPerWeek} repas / sem.`}
              </Typography>
            </Stack>
            <Slider
              size="small"
              color="success"
              min={0}
              max={14}
              step={1}
              value={meatMealsPerWeek}
              onChange={(_e, val) => setMeatMealsPerWeek(Array.isArray(val) ? val[0] : val)}
              aria-label="Repas avec viande par semaine"
            />
          </Box>

          {/* Slider 3: Commercial Flights */}
          <Box>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                <FlightIcon sx={{ fontSize: 17, color: 'warning.main' }} aria-hidden="true" />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Vols commerciaux A/R par an
                </Typography>
              </Stack>
              <Typography variant="body2" className="font-mono-num" sx={{ fontWeight: 700, color: 'warning.main' }}>
                {commercialFlightsPerYear} A/R / an
              </Typography>
            </Stack>
            <Slider
              size="small"
              color="warning"
              min={0}
              max={10}
              step={1}
              value={commercialFlightsPerYear}
              onChange={(_e, val) => setCommercialFlightsPerYear(Array.isArray(val) ? val[0] : val)}
              aria-label="Vols commerciaux aller-retour par an"
            />
          </Box>
        </Stack>

        {/* Right: Personalized Verdict Card */}
        <Paper
          variant="outlined"
          sx={{
            p: 2.5,
            borderRadius: 2.5,
            bgcolor: 'action.hover',
            borderColor: 'divider',
          }}
        >
          <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
              <PersonOutlineIcon sx={{ fontSize: 18, color: 'primary.main' }} aria-hidden="true" />
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                Votre empreinte estimée
              </Typography>
            </Stack>
            <Chip
              label={`${formatNumberFR(personalStats.personalAnnualTonnes, 1)} t CO₂éq / an`}
              size="small"
              color="primary"
              sx={{ fontFamily: 'JetBrains Mono', fontWeight: 700 }}
            />
          </Stack>

          <Divider sx={{ my: 1.5 }} />

          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            Les vols de <strong>{celebrity.name}</strong> ({periodLabel}) représentent :
          </Typography>

          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'baseline', flexWrap: 'wrap', mt: 0.5 }}>
            <Typography variant="h4" color="error.main" className="font-mono-num" sx={{ fontWeight: 800 }}>
              {formatNumberFR(personalStats.yearsOfYourLife, 1)}
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              ans de VOTRE bilan
            </Typography>
          </Stack>

          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            Son jet privé émet toute votre année en seulement{' '}
            <Box component="span" className="font-mono-num" sx={{ color: 'warning.main', fontWeight: 700 }}>
              {personalStats.daysToBurnYourYear < 1
                ? `${Math.max(1, Math.round(personalStats.daysToBurnYourYear * 24))} heures`
                : `${formatNumberFR(personalStats.daysToBurnYourYear, 1)} jours`}
            </Box>{' '}
            (×{formatNumberFR(personalStats.annualRatio, 0)} votre rythme annuel).
          </Typography>

          <Box sx={{ mt: 1.75 }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="caption" color="text.secondary">
                Votre part vs {celebrity.name}
              </Typography>
              <Typography variant="caption" color="primary.main" className="font-mono-num" sx={{ fontWeight: 700 }}>
                {formatNumberFR(100 / Math.max(1, personalStats.annualRatio), 2)}%
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={Math.max(1.5, Math.min(100, (1 / Math.max(1, personalStats.annualRatio)) * 100))}
              color="primary"
              sx={{ height: 8, borderRadius: 4 }}
            />
          </Box>
        </Paper>
      </Box>
    </Paper>
  );
};
