import type { Celebrity, DataMode, YearFilter } from '../types';
import { formatNumberFR } from './carbon';

const VALID_YEARS = new Set(['2022', '2023', '2024', '2025', '2026', 'all']);

export interface UrlInitialState {
  celebrityId: string;
  vsCelebrityId: string | null;
  yearFilter: YearFilter;
  includeNonCo2: boolean;
  dataMode: DataMode;
}

export function parseInitialUrlState(validCelebrityIds: string[]): UrlInitialState {
  const defaults: UrlInitialState = {
    celebrityId: 'taylor-swift',
    vsCelebrityId: null,
    yearFilter: 2024,
    includeNonCo2: true,
    dataMode: 'adsb',
  };

  if (typeof window === 'undefined') return defaults;

  try {
    const params = new URLSearchParams(window.location.search);
    const star = params.get('star');
    const vs = params.get('vs');
    const year = params.get('year');
    const nonco2 = params.get('nonco2');
    const mode = params.get('mode');

    return {
      celebrityId:
        star && validCelebrityIds.includes(star) ? star : defaults.celebrityId,
      vsCelebrityId: vs && validCelebrityIds.includes(vs) ? vs : null,
      yearFilter:
        year && VALID_YEARS.has(year)
          ? year === 'all'
            ? 'all'
            : (Number(year) as YearFilter)
          : defaults.yearFilter,
      includeNonCo2: nonco2 === '0' ? false : defaults.includeNonCo2,
      dataMode: mode === 'mapped' ? 'mapped' : defaults.dataMode,
    };
  } catch {
    return defaults;
  }
}

export function buildShareUrl(
  celebrityId: string,
  yearFilter: YearFilter,
  includeNonCo2: boolean,
  dataMode: DataMode,
  vsCelebrityId?: string | null
): string {
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://jettrace.vercel.app/';

  const params = new URLSearchParams();
  params.set('star', celebrityId);
  if (vsCelebrityId && vsCelebrityId !== celebrityId) {
    params.set('vs', vsCelebrityId);
  }
  params.set('year', String(yearFilter));
  if (!includeNonCo2) params.set('nonco2', '0');
  if (dataMode === 'mapped') params.set('mode', 'mapped');
  return `${base}?${params.toString()}`;
}

export function buildDuelShareMessage(params: {
  starAName: string;
  starBName: string;
  co2A: number;
  co2B: number;
  frenchYearsA: number;
  frenchYearsB: number;
  yearFilter: YearFilter;
  includeNonCo2: boolean;
}): string {
  const { starAName, starBName, co2A, co2B, frenchYearsA, frenchYearsB, yearFilter, includeNonCo2 } =
    params;
  const period = yearFilter === 'all' ? '2022–2026' : String(yearFilter);
  const unit = includeNonCo2 ? 't CO₂éq' : 't CO₂';

  return `Duel jets privés (${period}) : ${starAName} (${formatNumberFR(co2A, 0)} ${unit} = ${formatNumberFR(frenchYearsA, 1)} ans d'un Français) vs ${starBName} (${formatNumberFR(co2B, 0)} ${unit} = ${formatNumberFR(frenchYearsB, 1)} ans). Voir le duel animé sur JetTrace :`;
}

export function buildShareMessage(params: {
  celebrity: Celebrity;
  yearFilter: YearFilter;
  frenchTotalYears: number;
  totalCo2: number;
  totalFlightsCount: number;
  includeNonCo2: boolean;
}): string {
  const { celebrity, yearFilter, frenchTotalYears, totalCo2, totalFlightsCount, includeNonCo2 } =
    params;
  const period = yearFilter === 'all' ? 'de 2022 à 2026' : `en ${yearFilter}`;
  const unit = includeNonCo2 ? 't CO₂éq' : 't CO₂';

  return `${period.charAt(0).toUpperCase() + period.slice(1)}, les vols en jet privé de ${celebrity.name} (${formatNumberFR(totalFlightsCount)} vols) représentent ${formatNumberFR(frenchTotalYears, 1)} ans d'empreinte carbone d'un Français moyen (${formatNumberFR(totalCo2, 0)} ${unit}). Voir la carte animée sur JetTrace :`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generate and download a crisp 1200x630 PNG social infographic card
 * ready to post on X, LinkedIn, Instagram, TikTok, or Reddit.
 */
export function downloadCarbonShareCard(params: {
  celebrity: Celebrity;
  yearFilter: YearFilter;
  frenchTotalYears: number;
  frenchRatio: number;
  daysToEqualOneFrenchYear: number;
  totalCo2: number;
  totalFlightsCount: number;
  totalDistance: number;
  includeNonCo2: boolean;
  isAdsb: boolean;
}) {
  const {
    celebrity,
    yearFilter,
    frenchTotalYears,
    frenchRatio,
    daysToEqualOneFrenchYear,
    totalCo2,
    totalFlightsCount,
    totalDistance,
    includeNonCo2,
    isAdsb,
  } = params;

  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background Night Flight Deck gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0B111B');
  bg.addColorStop(1, '#101B2D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle radar grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
  ctx.lineWidth = 1;
  for (let gx = 60; gx < width; gx += 80) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = 60; gy < height; gy += 80) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Decorative great-circle flight arcs in top-right background
  ctx.save();
  ctx.strokeStyle = 'rgba(124, 196, 250, 0.25)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(640, 520);
  ctx.quadraticCurveTo(880, 120, 1170, 210);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(251, 146, 60, 0.32)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(720, 90);
  ctx.quadraticCurveTo(960, 250, 1140, 480);
  ctx.stroke();
  ctx.restore();

  // Top-left brand badge
  drawRoundedRect(ctx, 56, 46, 44, 44, 11);
  ctx.fillStyle = '#7CC4FA';
  ctx.fill();
  ctx.fillStyle = '#08121E';
  ctx.font = '800 22px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('JT', 78, 76);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#F1F5F9';
  ctx.font = '800 28px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText('JetTrace', 114, 77);

  // Period pill top-right
  const periodText = yearFilter === 'all' ? '2022–2026 (5 ans)' : `Bilan ${yearFilter}`;
  drawRoundedRect(ctx, width - 270, 48, 214, 42, 21);
  ctx.fillStyle = 'rgba(124, 196, 250, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(124, 196, 250, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#BAE0FD';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(periodText, width - 163, 75);

  // Celebrity name + aircraft
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 54px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText(celebrity.name, 56, 166);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 22px Inter, sans-serif';
  ctx.fillText(
    `${celebrity.aircraft.model} · ${celebrity.aircraft.tailNumber}`,
    56,
    202
  );

  // Hero metric panel
  drawRoundedRect(ctx, 56, 232, 650, 224, 20);
  ctx.fillStyle = 'rgba(19, 28, 43, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 19px Inter, sans-serif';
  ctx.fillText('Équivalent empreinte carbone citoyenne (8,3 t/an, SDES 2025)', 84, 274);

  ctx.fillStyle = '#F87171';
  ctx.font = '800 84px "JetBrains Mono", monospace';
  const heroVal = formatNumberFR(frenchTotalYears, 1);
  ctx.fillText(heroVal, 84, 366);
  const heroWidth = ctx.measureText(heroVal).width;

  ctx.fillStyle = '#F1F5F9';
  ctx.font = '700 32px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText("ans d'un Français", Math.min(84 + heroWidth + 18, 410), 362);

  const timeEquiv =
    daysToEqualOneFrenchYear < 1
      ? `${Math.max(1, Math.round(daysToEqualOneFrenchYear * 24))} heures`
      : `${formatNumberFR(daysToEqualOneFrenchYear, 1)} jours`;
  ctx.fillStyle = '#FB923C';
  ctx.font = '600 21px Inter, sans-serif';
  ctx.fillText(
    `×${formatNumberFR(frenchRatio, 0)} la moyenne annuelle · 1 an d'un Français émis en ${timeEquiv}`,
    84,
    424
  );

  // Right 3 KPI stack
  const kpis = [
    {
      label: includeNonCo2 ? 'Émissions totales (hors-CO₂ ×1,9)' : 'Émissions CO₂ directes',
      value: `${formatNumberFR(totalCo2, 0)} t CO₂${includeNonCo2 ? 'éq' : ''}`,
      color: '#FB923C',
    },
    {
      label: isAdsb ? 'Vols recensés (ADS-B)' : 'Trajets suivis',
      value: `${isAdsb ? '~' : ''}${formatNumberFR(totalFlightsCount)} vols`,
      color: '#7CC4FA',
    },
    {
      label: 'Distance cumulée',
      value: `${formatNumberFR(totalDistance)} km`,
      color: '#4ADE80',
    },
  ];

  kpis.forEach((kpi, idx) => {
    const ky = 232 + idx * 78;
    drawRoundedRect(ctx, 730, ky, 414, 68, 14);
    ctx.fillStyle = 'rgba(19, 28, 43, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 15px Inter, sans-serif';
    ctx.fillText(kpi.label, 752, ky + 25);

    ctx.fillStyle = kpi.color;
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText(kpi.value, 752, ky + 55);
  });

  // Footer bar
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.beginPath();
  ctx.moveTo(56, 540);
  ctx.lineTo(width - 56, 540);
  ctx.stroke();

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 18px Inter, sans-serif';
  ctx.fillText('Carte mondiale animée 2D / Globe 3D · Données ADS-B & OACI', 56, 582);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#7CC4FA';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText('jettrace.vercel.app', width - 56, 582);

  const link = document.createElement('a');
  link.download = `jettrace-${celebrity.id}-${yearFilter}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

/**
 * Generate and download a 1200x630 PNG VS Duel graphic ready for TikTok, X, Instagram, or Reddit.
 */
export function downloadDuelShareCard(params: {
  starA: Celebrity;
  starB: Celebrity;
  co2A: number;
  co2B: number;
  flightsA: number;
  flightsB: number;
  frenchYearsA: number;
  frenchYearsB: number;
  yearFilter: YearFilter;
  includeNonCo2: boolean;
}) {
  const {
    starA,
    starB,
    co2A,
    co2B,
    flightsA,
    flightsB,
    frenchYearsA,
    frenchYearsB,
    yearFilter,
    includeNonCo2,
  } = params;

  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0B111B');
  bg.addColorStop(1, '#101B2D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Header brand + Duel badge
  ctx.fillStyle = '#7CC4FA';
  drawRoundedRect(ctx, 52, 42, 40, 40, 10);
  ctx.fill();
  ctx.fillStyle = '#08121E';
  ctx.font = '800 20px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('JT', 72, 69);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#F1F5F9';
  ctx.font = '800 26px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillText('JetTrace · Duel Jets Privés', 106, 71);

  const periodText = yearFilter === 'all' ? '2022–2026' : `Bilan ${yearFilter}`;
  drawRoundedRect(ctx, width - 242, 42, 190, 40, 20);
  ctx.fillStyle = 'rgba(251, 146, 60, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 146, 60, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FDBA74';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(periodText, width - 147, 68);

  const unit = includeNonCo2 ? 't CO₂éq' : 't CO₂';
  const cards = [
    {
      x: 52,
      star: starA,
      co2: co2A,
      flights: flightsA,
      frenchYears: frenchYearsA,
      winner: co2A >= co2B,
    },
    {
      x: 632,
      star: starB,
      co2: co2B,
      flights: flightsB,
      frenchYears: frenchYearsB,
      winner: co2B > co2A,
    },
  ];

  cards.forEach((c) => {
    drawRoundedRect(ctx, c.x, 120, 516, 392, 22);
    ctx.fillStyle = 'rgba(19, 28, 43, 0.94)';
    ctx.fill();
    ctx.strokeStyle = c.winner ? '#FB923C' : 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = c.winner ? 2.5 : 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 38px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillText(c.star.name.slice(0, 22), c.x + 30, 182);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 19px Inter, sans-serif';
    ctx.fillText(c.star.aircraft.model, c.x + 30, 214);

    ctx.fillStyle = '#FB923C';
    ctx.font = '800 62px "JetBrains Mono", monospace';
    ctx.fillText(`${formatNumberFR(c.co2, 0)} t`, c.x + 30, 310);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 18px Inter, sans-serif';
    ctx.fillText(`Émissions totales (${unit})`, c.x + 30, 340);

    ctx.fillStyle = '#F87171';
    ctx.font = '700 34px "JetBrains Mono", monospace';
    ctx.fillText(`${formatNumberFR(c.frenchYears, 1)} ans`, c.x + 30, 412);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 18px Inter, sans-serif';
    ctx.fillText("d'un Français moyen (8,3 t/an)", c.x + 30, 442);

    ctx.fillStyle = '#7CC4FA';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(`~${formatNumberFR(c.flights)} vols recensés`, c.x + 30, 486);
  });

  // Center VS badge
  ctx.beginPath();
  ctx.arc(width / 2, 316, 36, 0, Math.PI * 2);
  ctx.fillStyle = '#FB923C';
  ctx.fill();
  ctx.fillStyle = '#08121E';
  ctx.font = '800 26px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VS', width / 2, 325);

  // Footer
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 18px Inter, sans-serif';
  ctx.fillText('Comparez toutes les stars sur la carte mondiale animée', 52, 578);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#7CC4FA';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText('jettrace.vercel.app', width - 52, 578);

  const link = document.createElement('a');
  link.download = `jettrace-duel-${starA.id}-vs-${starB.id}-${yearFilter}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
