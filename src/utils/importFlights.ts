import type { RawFlight } from '../types';
import { AIRPORTS } from '../data/airports';

export const IMPORTED_FLIGHTS_STORAGE_KEY = 'jettrace_imported_flights_v1';

export interface ParsedImportResult {
  flights: RawFlight[];
  skippedRows: number;
  unknownAirports: string[];
  errors: string[];
}

export function loadImportedFlightsMap(): Record<string, RawFlight[]> {
  try {
    const raw = localStorage.getItem(IMPORTED_FLIGHTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, RawFlight[]>;
  } catch {
    return {};
  }
}

export function saveImportedFlightsMap(map: Record<string, RawFlight[]>): void {
  try {
    localStorage.setItem(IMPORTED_FLIGHTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors gracefully
  }
}

/**
 * Resolve airport IATA code or city name to a known airport code in AIRPORTS.
 */
function resolveAirportCode(rawVal: string): string | null {
  const cleaned = rawVal.trim().toUpperCase();
  if (!cleaned) return null;

  // Direct 3-letter IATA match
  if (AIRPORTS[cleaned]) return cleaned;

  // Extract 3-letter code inside parentheses e.g. "Paris (LBG)"
  const parenMatch = cleaned.match(/\(([A-Z]{3})\)/);
  if (parenMatch && AIRPORTS[parenMatch[1]]) return parenMatch[1];

  // Common 4-letter ICAO -> IATA fallback (K prefix for US, LFPG/LFPB etc.)
  const icaoMap: Record<string, string> = {
    LFPB: 'LBG',
    LFPG: 'LBG',
    LFMN: 'NCE',
    EGLF: 'FAB',
    EGSS: 'STN',
    LSGG: 'GVA',
    LSZH: 'ZRH',
    LIML: 'LIN',
    LEMD: 'MAD',
    LEBL: 'BCN',
    LPPT: 'LIS',
    KVNY: 'VNY',
    KLAX: 'LAX',
    KTEB: 'TEB',
    KBNA: 'BNA',
    KAUS: 'AUS',
    KOPF: 'OPF',
    KLAS: 'LAS',
    KMCI: 'MCI',
    KBFI: 'BFI',
    CYYZ: 'YYZ',
    RJTT: 'HND',
    OMDW: 'DXB',
    OERK: 'RUH',
    SAEZ: 'EZE',
    SAAR: 'ROS',
  };
  if (icaoMap[cleaned]) return icaoMap[cleaned];
  if (cleaned.length === 4 && cleaned.startsWith('K') && AIRPORTS[cleaned.slice(1)]) {
    return cleaned.slice(1);
  }

  // City name fuzzy match
  const lower = rawVal.trim().toLowerCase();
  const byCity = Object.values(AIRPORTS).find(
    (ap) => ap.city.toLowerCase() === lower || ap.city.toLowerCase().includes(lower)
  );
  return byCity ? byCity.code : null;
}

/**
 * Normalize date string (YYYY-MM-DD, DD/MM/YYYY, ISO timestamp) to YYYY-MM-DD.
 */
function normalizeDate(rawDate: string): string | null {
  const trimmed = rawDate.trim();
  if (!trimmed) return null;

  // ISO prefix YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // French format DD/MM/YYYY or DD-MM-YYYY
  const frMatch = trimmed.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (frMatch) {
    const [, d, m, y] = frMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return null;
}

/**
 * Parse a single CSV line respecting quoted fields.
 */
function splitCsvLine(line: string, delimiter: string): string[] {
  const cols: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

/**
 * Parse a CSV or JSON string into validated RawFlight[] (2022–2026).
 */
export function parseFlightsFileContent(
  content: string,
  fileName: string
): ParsedImportResult {
  const cleanedContent = content.replace(/^\uFEFF/, '').trim();
  if (!cleanedContent) {
    return {
      flights: [],
      skippedRows: 0,
      unknownAirports: [],
      errors: ['Le fichier est vide.'],
    };
  }

  const isJson =
    fileName.toLowerCase().endsWith('.json') ||
    cleanedContent.startsWith('[') ||
    cleanedContent.startsWith('{');

  const rawRecords: { date: string; from: string; to: string; note: string }[] = [];

  if (isJson) {
    try {
      const parsed = JSON.parse(cleanedContent);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.flights)
        ? parsed.flights
        : null;

      if (!list) {
        return {
          flights: [],
          skippedRows: 0,
          unknownAirports: [],
          errors: [
            'Format JSON non reconnu : fournissez un tableau `[...]` ou un objet `{ "flights": [...] }`.',
          ],
        };
      }

      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        const dateVal = String(
          rec.date ?? rec.Date ?? rec.departure_date ?? rec.day ?? ''
        );
        const fromVal = String(
          rec.from ?? rec.origin ?? rec.departure ?? rec.Depart_IATA ?? rec.dep ?? ''
        );
        const toVal = String(
          rec.to ?? rec.destination ?? rec.arrival ?? rec.Arrivee_IATA ?? rec.arr ?? ''
        );
        const noteVal = String(
          rec.note ?? rec.Contexte ?? rec.context ?? rec.reason ?? rec.motif ?? ''
        );
        rawRecords.push({ date: dateVal, from: fromVal, to: toVal, note: noteVal });
      }
    } catch {
      return {
        flights: [],
        skippedRows: 0,
        unknownAirports: [],
        errors: ['JSON invalide : impossible de lire le fichier.'],
      };
    }
  } else {
    // CSV parsing
    const lines = cleanedContent.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return {
        flights: [],
        skippedRows: 0,
        unknownAirports: [],
        errors: ['Le fichier CSV doit contenir une ligne d’en-têtes et au moins un trajet.'],
      };
    }

    const headerLine = lines[0];
    const delimiter =
      (headerLine.match(/;/g)?.length ?? 0) >= (headerLine.match(/,/g)?.length ?? 0)
        ? ';'
        : ',';
    const headers = splitCsvLine(headerLine, delimiter).map((h) => h.toLowerCase());

    const findCol = (candidates: string[]) =>
      headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

    const dateIdx = findCol(['date', 'jour', 'day', 'time']);
    const fromIdx = findCol(['depart_iata', 'from', 'origin', 'depart', 'dep']);
    const toIdx = findCol(['arrivee_iata', 'to', 'destination', 'arrivee', 'arr', 'dest']);
    const noteIdx = findCol(['contexte', 'note', 'motif', 'reason', 'comment', 'event']);

    if (dateIdx === -1 || fromIdx === -1 || toIdx === -1) {
      return {
        flights: [],
        skippedRows: 0,
        unknownAirports: [],
        errors: [
          'Colonnes requises introuvables. En-têtes attendus : Date, Depart_IATA (ou from), Arrivee_IATA (ou to), Contexte (optionnel).',
        ],
      };
    }

    for (let i = 1; i < lines.length; i++) {
      const cols = splitCsvLine(lines[i], delimiter);
      rawRecords.push({
        date: cols[dateIdx] ?? '',
        from: cols[fromIdx] ?? '',
        to: cols[toIdx] ?? '',
        note: noteIdx !== -1 ? cols[noteIdx] ?? '' : '',
      });
    }
  }

  const flights: RawFlight[] = [];
  const unknownSet = new Set<string>();
  let skippedRows = 0;

  for (const rec of rawRecords) {
    const normDate = normalizeDate(rec.date);
    const fromCode = resolveAirportCode(rec.from);
    const toCode = resolveAirportCode(rec.to);

    if (!fromCode && rec.from.trim()) unknownSet.add(rec.from.trim().toUpperCase());
    if (!toCode && rec.to.trim()) unknownSet.add(rec.to.trim().toUpperCase());

    if (!normDate || !fromCode || !toCode || fromCode === toCode) {
      skippedRows++;
      continue;
    }

    const yr = Number(normDate.slice(0, 4));
    if (yr < 2022 || yr > 2026) {
      skippedRows++;
      continue;
    }

    const fromCity = AIRPORTS[fromCode].city;
    const toCity = AIRPORTS[toCode].city;
    flights.push({
      date: normDate,
      from: fromCode,
      to: toCode,
      note: rec.note.trim() || `Vol importé ${fromCity} → ${toCity}`,
    });
  }

  flights.sort((a, b) => a.date.localeCompare(b.date));

  return {
    flights,
    skippedRows,
    unknownAirports: Array.from(unknownSet).slice(0, 12),
    errors:
      flights.length === 0
        ? ['Aucun trajet valide (2022–2026) n’a pu être extrait de ce fichier.']
        : [],
  };
}

export const SAMPLE_IMPORT_CSV = `Date;Depart_IATA;Arrivee_IATA;Contexte
2024-02-04;VNY;HND;Tournée internationale — Tokyo
2024-02-10;HND;LAS;Retour transpacifique express
2024-05-08;TEB;LBG;Arrivée Paris-Le Bourget
2024-05-15;LBG;NCE;Festival de Cannes
2024-05-20;NCE;FAB;Vol européen Nice → Londres
2024-06-12;FAB;LIN;Déplacement Milan
2024-08-22;LIN;TEB;Retour Côte Est États-Unis
2025-03-14;TEB;OPF;Séjour printemps Miami
2025-07-04;OPF;IBZ;Vacances estivales Ibiza
2026-01-20;LBG;ZRH;Forum de Davos (vol court)`;
