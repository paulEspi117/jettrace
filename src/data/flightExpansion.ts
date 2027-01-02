import type { Aircraft, Celebrity, CelebrityCategory, RawFlight } from '../types';
import { AIRPORTS } from './airports';

export interface RosterBlueprint {
  id: string;
  name: string;
  category: CelebrityCategory;
  nationality: string;
  accentColor: string;
  tagline: string;
  aircraft: Aircraft;
  /** Primary home/operating hubs (first entry is primary base) */
  homeHubs: string[];
  /** Frequent work / tour / tournament / business destinations */
  workHubs: string[];
  /** Seasonal resort / event / gala hubs */
  leisureHubs: string[];
  /** Short-hop pairs for authentic ultra-short flights */
  shortHops?: [string, string, string][];
  /** Target annual flights [2022, 2023, 2024, 2025, 2026] */
  annualFlights: [number, number, number, number, number];
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

const SEASONAL_NOTES: Record<CelebrityCategory, string[]> = {
  'Fortunes Françaises': [
    'Comité exécutif & réunions groupe',
    'Visite de filiales & sites industriels',
    'Déplacement investisseurs internationaux',
    'Navette affaires Europe',
    'Rencontres partenaires & conseils d’administration',
    'Séjour privé fin de semaine',
    'Forum économique & sommet international',
  ],
  Musique: [
    'Date de tournée internationale',
    'Sessions studio & production album',
    'Tournage clip & promotion médias',
    'Apparition festival / cérémonie musicale',
    'Répétitions & préparation scénique',
    'Séjour privé entre deux dates',
    'Événement mode & partenariat marque',
  ],
  'Tech & Business': [
    'Visite siège & centres d’ingénierie',
    'Conférence tech & keynote internationale',
    'Réunions conseil d’administration',
    'Sommet investisseurs & financement',
    'Déplacement partenaires industriels',
    'Navette campus / bureau régional',
    'Retraite privée & sommet mondial',
  ],
  Sport: [
    'Déplacement match / compétition internationale',
    'Stage de préparation & camp d’entraînement',
    'Opération sponsor & tournage publicitaire',
    'Grand Prix / tournoi international',
    'Retour base entre deux échéances',
    'Séjour récupération & vacances privées',
    'Gala caritatif & cérémonie sportive',
  ],
  Cinéma: [
    'Tournage long-métrage sur plateau',
    'Avant-première mondiale & tapis rouge',
    'Festival international & conférence presse',
    'Réunions studios & production',
    'Séances promo télévision & interviews',
    'Escapade privée entre deux tournages',
    'Gala & événement partenaires',
  ],
  'Médias & Mode': [
    'Fashion Week & défilé haute couture',
    'Shooting campagne & lancement marque',
    'Événement médias & gala VIP',
    'Réunions business & boutiques',
    'Tournage émission / contenu exclusif',
    'Escapade privée week-end',
    'Voyage partenaires & promotion',
  ],
};

function sanitizeHubs(codes: string[], fallback: string[]): string[] {
  const valid = codes.filter((c) => Boolean(AIRPORTS[c]));
  return valid.length > 0 ? valid : fallback;
}

export function computeInitials(name: string): string {
  const parts = name
    .replace(/[()«»&]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'JT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Deterministically expands flights for a celebrity across 2022-2026 so the animation
 * displays high-density, geographically continuous itineraries matching annual ADS-B scale.
 * Existing curated rawFlights are ALWAYS preserved verbatim.
 */
export function expandRawFlights(
  id: string,
  category: CelebrityCategory,
  existingRawFlights: RawFlight[],
  homeHubsInput: string[],
  workHubsInput: string[],
  leisureHubsInput: string[],
  annualCounts: [number, number, number, number, number],
  shortHops?: [string, string, string][]
): RawFlight[] {
  const homeHubs = sanitizeHubs(homeHubsInput, ['LBG', 'TEB']);
  const workHubs = sanitizeHubs(workHubsInput, ['FAB', 'VNY', 'GVA']);
  const leisureHubs = sanitizeHubs(leisureHubsInput, ['NCE', 'IBZ', 'SXM', 'DXB']);
  const notes = SEASONAL_NOTES[category];

  const years = [2022, 2023, 2024, 2025, 2026];
  const allFlights: RawFlight[] = [];

  years.forEach((year, yIdx) => {
    const curatedForYear = existingRawFlights
      .filter((f) => Number(f.date.slice(0, 4)) === year)
      .sort((a, b) => a.date.localeCompare(b.date));

    const targetCount = Math.max(curatedForYear.length, annualCounts[yIdx] ?? 65);
    const needed = targetCount - curatedForYear.length;

    if (needed <= 0) {
      allFlights.push(...curatedForYear);
      return;
    }

    const rng = createRng(hashString(`${id}-${year}`));
    const generated: RawFlight[] = [];
    let currentAirport =
      curatedForYear.length > 0 ? curatedForYear[0].from : homeHubs[0];

    // Spread generated dates evenly across all 365 days of the year
    const stepDays = 360 / needed;

    for (let i = 0; i < needed; i++) {
      const dayOfYear = Math.min(
        364,
        Math.max(1, Math.round(i * stepDays + rng() * Math.max(1, stepDays * 0.7)))
      );
      const dt = new Date(Date.UTC(year, 0, 1 + dayOfYear));
      const month = dt.getUTCMonth() + 1; // 1..12
      const dateStr = `${year}-${pad2(month)}-${pad2(dt.getUTCDate())}`;

      // Occasional authentic ultra-short hop (~7% of legs)
      if (shortHops && shortHops.length > 0 && rng() < 0.08) {
        const [sFrom, sTo, sNote] = pick(shortHops, rng);
        if (AIRPORTS[sFrom] && AIRPORTS[sTo]) {
          generated.push({ date: dateStr, from: sFrom, to: sTo, note: sNote });
          currentAirport = sTo;
          continue;
        }
      }

      // Decide destination type based on rhythm & seasonality
      let destPool: string[];
      let note: string;
      const roll = rng();

      if (roll < 0.36 && !homeHubs.includes(currentAirport)) {
        // Return to one of the home bases
        destPool = homeHubs;
        note = 'Retour base principale';
      } else if (
        (month === 5 && roll < 0.62 && AIRPORTS.NCE) ||
        ((month === 7 || month === 8) && roll < 0.65) ||
        (month === 12 && roll < 0.6)
      ) {
        // Peak seasonal leisure/gala hubs (Cannes/Monaco May, Med Summer, Alps/Caribbean Dec)
        destPool = leisureHubs;
        if (month === 5) note = 'Festival de Cannes / Grand Prix de Monaco';
        else if (month === 7 || month === 8) note = 'Séjour estival privé';
        else note = 'Fêtes de fin d’année & séjour hivernal';
      } else if (month === 1 && roll < 0.55 && (category === 'Tech & Business' || category === 'Fortunes Françaises')) {
        destPool = ['ZRH', 'GVA', 'CMF', ...workHubs];
        note = 'Forum économique & déplacements d’hiver';
      } else if (roll < 0.82) {
        destPool = workHubs;
        note = pick(notes, rng);
      } else {
        destPool = [...homeHubs, ...leisureHubs];
        note = pick(notes, rng);
      }

      const candidates = destPool.filter((c) => c !== currentAirport && AIRPORTS[c]);
      const dest =
        candidates.length > 0
          ? pick(candidates, rng)
          : homeHubs.find((c) => c !== currentAirport) ??
            workHubs.find((c) => c !== currentAirport) ??
            'LBG';

      if (dest !== currentAirport && AIRPORTS[currentAirport] && AIRPORTS[dest]) {
        generated.push({
          date: dateStr,
          from: currentAirport,
          to: dest,
          note,
        });
        currentAirport = dest;
      }
    }

    const merged = [...curatedForYear, ...generated].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    allFlights.push(...merged);
  });

  return allFlights;
}

export function buildCelebrityFromBlueprint(bp: RosterBlueprint): Celebrity {
  return {
    id: bp.id,
    name: bp.name,
    category: bp.category,
    nationality: bp.nationality,
    initials: computeInitials(bp.name),
    accentColor: bp.accentColor,
    tagline: bp.tagline,
    aircraft: bp.aircraft,
    rawFlights: expandRawFlights(
      bp.id,
      bp.category,
      [],
      bp.homeHubs,
      bp.workHubs,
      bp.leisureHubs,
      bp.annualFlights,
      bp.shortHops
    ),
  };
}
