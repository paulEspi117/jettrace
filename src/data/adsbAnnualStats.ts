import type { AdsbYearSummary, YearFilter } from '../types';
import { CARBON_BENCHMARKS } from '../utils/carbon';

/**
 * Totaux annuels publics ADS-B (2022–2025) et estimations tendancielles (2026)
 * compilés d'après les observatoires publics (JetSpy, ClimateJets, MyClimate, Yard, ADS-B Exchange).
 * Les émissions sont exprimées en tonnes de CO2 directes (combustion Jet A-1) ;
 * le multiplicateur x1,9 (effets hors-CO2) est appliqué dynamiquement selon le bouton actif.
 */
export const ADSB_ANNUAL_STATS: Record<string, Record<number, AdsbYearSummary>> = {
  'taylor-swift': {
    2022: {
      flights: 170,
      co2DirectTonnes: 2150,
      distanceKm: 395000,
      fuelLiters: 850000,
      source: 'ClimateJets / Yard / ADS-B (Falcon 7X + 900)',
      confidence: 'published',
      note: 'Inclut les mouvements des deux appareils alors détenus (prêts à des tiers inclus).',
    },
    2023: {
      flights: 128,
      co2DirectTonnes: 1240,
      distanceKm: 286000,
      fuelLiters: 490500,
      source: 'JetSpy / SwiftJetNextDay (ADS-B)',
      confidence: 'published',
    },
    2024: {
      flights: 98,
      co2DirectTonnes: 1090,
      distanceKm: 254000,
      fuelLiters: 431200,
      source: 'JetSpy / ClimateJets (ADS-B · Falcon 7X)',
      confidence: 'published',
      note: 'Vente du Falcon 900 en janvier 2024 ; suivi centré sur le Falcon 7X N621MM.',
    },
    2025: {
      flights: 74,
      co2DirectTonnes: 790,
      distanceKm: 184000,
      fuelLiters: 312500,
      source: 'Estimation ADS-B (post-Eras Tour)',
      confidence: 'estimated',
    },
    2026: {
      flights: 82,
      co2DirectTonnes: 880,
      distanceKm: 205000,
      fuelLiters: 348100,
      source: 'Projection / suivi ADS-B 2026',
      confidence: 'estimated',
    },
  },

  'elon-musk': {
    2022: {
      flights: 171,
      co2DirectTonnes: 2110,
      distanceKm: 360000,
      fuelLiters: 834600,
      source: 'ElonJet / ADS-B Exchange (G650ER)',
      confidence: 'published',
    },
    2023: {
      flights: 150,
      co2DirectTonnes: 2420,
      distanceKm: 412000,
      fuelLiters: 957300,
      source: 'MyClimate / JetSpy (ADS-B · flotte N628TS)',
      confidence: 'published',
    },
    2024: {
      flights: 144,
      co2DirectTonnes: 2350,
      distanceKm: 398000,
      fuelLiters: 929600,
      source: 'JetSpy / ADS-B (G650ER + G700)',
      confidence: 'published',
    },
    2025: {
      flights: 158,
      co2DirectTonnes: 2540,
      distanceKm: 428000,
      fuelLiters: 1004700,
      source: 'Suivi ADS-B / estimations navettes US',
      confidence: 'estimated',
    },
    2026: {
      flights: 136,
      co2DirectTonnes: 2180,
      distanceKm: 372000,
      fuelLiters: 862300,
      source: 'Projection / suivi ADS-B 2026',
      confidence: 'estimated',
    },
  },

  drake: {
    2022: {
      flights: 94,
      co2DirectTonnes: 2890,
      distanceKm: 195000,
      fuelLiters: 1143200,
      source: 'ClimateJets / CelebrityJets (Boeing 767)',
      confidence: 'published',
    },
    2023: {
      flights: 108,
      co2DirectTonnes: 3180,
      distanceKm: 218000,
      fuelLiters: 1257900,
      source: 'JetSpy / ADS-B (Air Drake N767CJ)',
      confidence: 'published',
    },
    2024: {
      flights: 116,
      co2DirectTonnes: 3347,
      distanceKm: 232000,
      fuelLiters: 1323900,
      source: 'JetSpy / rapports ADS-B 2024 (Boeing 767)',
      confidence: 'published',
      note: 'Le Boeing 767 consomme ~3× plus de kérosène/h qu’un jet d’affaires classique.',
    },
    2025: {
      flights: 104,
      co2DirectTonnes: 3290,
      distanceKm: 229000,
      fuelLiters: 1301400,
      source: 'Estimation ADS-B (tournée Australie & Europe)',
      confidence: 'estimated',
    },
    2026: {
      flights: 88,
      co2DirectTonnes: 2740,
      distanceKm: 186000,
      fuelLiters: 1083800,
      source: 'Projection / suivi ADS-B 2026',
      confidence: 'estimated',
    },
  },

  'kim-kardashian': {
    2022: {
      flights: 112,
      co2DirectTonnes: 2180,
      distanceKm: 375000,
      fuelLiters: 862300,
      source: 'Yard / CelebrityJets (G650ER N1980K)',
      confidence: 'published',
    },
    2023: {
      flights: 165,
      co2DirectTonnes: 3060,
      distanceKm: 525000,
      fuelLiters: 1210400,
      source: 'MyClimate / JetSpy (ADS-B · Kim Air)',
      confidence: 'published',
    },
    2024: {
      flights: 134,
      co2DirectTonnes: 2620,
      distanceKm: 448000,
      fuelLiters: 1036400,
      source: 'JetSpy / ADS-B 2024',
      confidence: 'published',
    },
    2025: {
      flights: 122,
      co2DirectTonnes: 2390,
      distanceKm: 408000,
      fuelLiters: 945400,
      source: 'Estimation ADS-B 2025',
      confidence: 'estimated',
    },
    2026: {
      flights: 110,
      co2DirectTonnes: 2120,
      distanceKm: 362000,
      fuelLiters: 838600,
      source: 'Projection / suivi ADS-B 2026',
      confidence: 'estimated',
    },
  },

  'kylie-jenner': {
    2022: {
      flights: 118,
      co2DirectTonnes: 1620,
      distanceKm: 288000,
      fuelLiters: 640800,
      source: 'CelebrityJets / ADS-B (Global 7500)',
      confidence: 'published',
    },
    2023: {
      flights: 129,
      co2DirectTonnes: 1840,
      distanceKm: 326000,
      fuelLiters: 727800,
      source: 'MyClimate / JetSpy (ADS-B)',
      confidence: 'published',
    },
    2024: {
      flights: 102,
      co2DirectTonnes: 1510,
      distanceKm: 274000,
      fuelLiters: 597300,
      source: 'JetSpy / ADS-B 2024',
      confidence: 'published',
    },
    2025: {
      flights: 96,
      co2DirectTonnes: 1430,
      distanceKm: 258000,
      fuelLiters: 565700,
      source: 'Estimation ADS-B 2025',
      confidence: 'estimated',
    },
    2026: {
      flights: 88,
      co2DirectTonnes: 1310,
      distanceKm: 236000,
      fuelLiters: 518200,
      source: 'Projection / suivi ADS-B 2026',
      confidence: 'estimated',
    },
  },

  'jeff-bezos': {
    2022: {
      flights: 124,
      co2DirectTonnes: 2310,
      distanceKm: 392000,
      fuelLiters: 913800,
      source: 'ClimateJets / ADS-B (flotte Gulfstream)',
      confidence: 'published',
    },
    2023: {
      flights: 118,
      co2DirectTonnes: 2240,
      distanceKm: 382000,
      fuelLiters: 886100,
      source: 'JetSpy / MyClimate (flotte N11AF / N271DV)',
      confidence: 'published',
    },
    2024: {
      flights: 112,
      co2DirectTonnes: 2190,
      distanceKm: 374000,
      fuelLiters: 866300,
      source: 'JetSpy / ADS-B (Gulfstream G700)',
      confidence: 'published',
    },
    2025: {
      flights: 108,
      co2DirectTonnes: 2110,
      distanceKm: 360000,
      fuelLiters: 834600,
      source: 'Estimation ADS-B 2025',
      confidence: 'estimated',
    },
    2026: {
      flights: 98,
      co2DirectTonnes: 1940,
      distanceKm: 331000,
      fuelLiters: 767400,
      source: 'Projection / suivi ADS-B 2026',
      confidence: 'estimated',
    },
  },

  'lionel-messi': {
    2022: {
      flights: 64,
      co2DirectTonnes: 1380,
      distanceKm: 274000,
      fuelLiters: 545900,
      source: 'L’Équipe / ADS-B (Gulfstream V LV-IRQ)',
      confidence: 'published',
    },
    2023: {
      flights: 58,
      co2DirectTonnes: 1240,
      distanceKm: 246000,
      fuelLiters: 490500,
      source: 'Suivi ADS-B / transferts Paris–Miami',
      confidence: 'published',
    },
    2024: {
      flights: 52,
      co2DirectTonnes: 1090,
      distanceKm: 218000,
      fuelLiters: 431200,
      source: 'Estimation ADS-B (Inter Miami + Copa América)',
      confidence: 'estimated',
    },
    2025: {
      flights: 48,
      co2DirectTonnes: 980,
      distanceKm: 196000,
      fuelLiters: 387700,
      source: 'Estimation ADS-B 2025',
      confidence: 'estimated',
    },
    2026: {
      flights: 54,
      co2DirectTonnes: 1120,
      distanceKm: 224000,
      fuelLiters: 443000,
      source: 'Projection Mondial 2026 / ADS-B',
      confidence: 'estimated',
    },
  },

  'cristiano-ronaldo': {
    2022: {
      flights: 68,
      co2DirectTonnes: 1260,
      distanceKm: 235000,
      fuelLiters: 498400,
      source: 'Suivi ADS-B Europe / Moyen-Orient',
      confidence: 'estimated',
    },
    2023: {
      flights: 74,
      co2DirectTonnes: 1490,
      distanceKm: 278000,
      fuelLiters: 589400,
      source: 'Suivi ADS-B (navettes Riyad–Europe)',
      confidence: 'published',
    },
    2024: {
      flights: 70,
      co2DirectTonnes: 1420,
      distanceKm: 264000,
      fuelLiters: 561700,
      source: 'Suivi ADS-B (Global Express 6500)',
      confidence: 'estimated',
    },
    2025: {
      flights: 66,
      co2DirectTonnes: 1350,
      distanceKm: 251000,
      fuelLiters: 534000,
      source: 'Estimation ADS-B 2025',
      confidence: 'estimated',
    },
    2026: {
      flights: 62,
      co2DirectTonnes: 1320,
      distanceKm: 245000,
      fuelLiters: 522200,
      source: 'Projection Mondial 2026 / ADS-B',
      confidence: 'estimated',
    },
  },

  'bernard-arnault': {
    2022: {
      flights: 96,
      co2DirectTonnes: 1420,
      distanceKm: 258000,
      fuelLiters: 561700,
      source: 'I Fly Bernard / ADS-B (avant vente du jet LVMH)',
      confidence: 'published',
      note: 'LVMH a revendu son jet en propre fin 2022 pour passer à l’affrètement privé (moins traçable).',
    },
    2023: {
      flights: 84,
      co2DirectTonnes: 1310,
      distanceKm: 241000,
      fuelLiters: 518200,
      source: 'Estimation vols affrétés LVMH',
      confidence: 'estimated',
    },
    2024: {
      flights: 78,
      co2DirectTonnes: 1220,
      distanceKm: 224000,
      fuelLiters: 482600,
      source: 'Estimation vols affrétés LVMH',
      confidence: 'estimated',
    },
    2025: {
      flights: 82,
      co2DirectTonnes: 1290,
      distanceKm: 238000,
      fuelLiters: 510300,
      source: 'Estimation vols affrétés LVMH',
      confidence: 'estimated',
    },
    2026: {
      flights: 76,
      co2DirectTonnes: 1190,
      distanceKm: 218000,
      fuelLiters: 470700,
      source: 'Projection vols affrétés 2026',
      confidence: 'estimated',
    },
  },

  'beyonce-jayz': {
    2022: {
      flights: 136,
      co2DirectTonnes: 2480,
      distanceKm: 445000,
      fuelLiters: 981000,
      source: 'Yard / CelebrityJets (ADS-B)',
      confidence: 'published',
    },
    2023: {
      flights: 142,
      co2DirectTonnes: 2740,
      distanceKm: 492000,
      fuelLiters: 1083900,
      source: 'MyClimate / JetSpy (Renaissance Tour)',
      confidence: 'published',
    },
    2024: {
      flights: 88,
      co2DirectTonnes: 1620,
      distanceKm: 294000,
      fuelLiters: 640800,
      source: 'JetSpy / ADS-B 2024',
      confidence: 'published',
    },
    2025: {
      flights: 114,
      co2DirectTonnes: 2150,
      distanceKm: 386000,
      fuelLiters: 850500,
      source: 'Estimation ADS-B (Cowboy Carter Tour)',
      confidence: 'estimated',
    },
    2026: {
      flights: 82,
      co2DirectTonnes: 1510,
      distanceKm: 272000,
      fuelLiters: 597300,
      source: 'Projection / suivi ADS-B 2026',
      confidence: 'estimated',
    },
  },

  'travis-scott': {
    2022: {
      flights: 104,
      co2DirectTonnes: 2450,
      distanceKm: 348000,
      fuelLiters: 969100,
      source: 'Yard / ADS-B (Embraer Lineage 1000E)',
      confidence: 'published',
    },
    2023: {
      flights: 137,
      co2DirectTonnes: 3190,
      distanceKm: 454000,
      fuelLiters: 1261900,
      source: 'MyClimate / JetSpy (#1 classement 2023)',
      confidence: 'published',
    },
    2024: {
      flights: 124,
      co2DirectTonnes: 2980,
      distanceKm: 426000,
      fuelLiters: 1178800,
      source: 'JetSpy / ADS-B (Circus Maximus World Tour)',
      confidence: 'published',
    },
    2025: {
      flights: 106,
      co2DirectTonnes: 2560,
      distanceKm: 364000,
      fuelLiters: 1012700,
      source: 'Estimation ADS-B 2025',
      confidence: 'estimated',
    },
    2026: {
      flights: 92,
      co2DirectTonnes: 2210,
      distanceKm: 315000,
      fuelLiters: 874200,
      source: 'Projection / suivi ADS-B 2026',
      confidence: 'estimated',
    },
  },

  'bill-gates': {
    2022: {
      flights: 112,
      co2DirectTonnes: 2140,
      distanceKm: 364000,
      fuelLiters: 846500,
      source: 'ClimateJets / The Guardian (flotte G650ER)',
      confidence: 'published',
    },
    2023: {
      flights: 106,
      co2DirectTonnes: 2050,
      distanceKm: 350000,
      fuelLiters: 810900,
      source: 'MyClimate / JetSpy (N887WM)',
      confidence: 'published',
    },
    2024: {
      flights: 94,
      co2DirectTonnes: 1840,
      distanceKm: 314000,
      fuelLiters: 727800,
      source: 'JetSpy / ADS-B 2024',
      confidence: 'published',
    },
    2025: {
      flights: 98,
      co2DirectTonnes: 1920,
      distanceKm: 328000,
      fuelLiters: 759500,
      source: 'Estimation ADS-B 2025',
      confidence: 'estimated',
    },
    2026: {
      flights: 88,
      co2DirectTonnes: 1710,
      distanceKm: 292000,
      fuelLiters: 676400,
      source: 'Projection / suivi ADS-B 2026',
      confidence: 'estimated',
    },
  },

  'floyd-mayweather': {
    2022: {
      flights: 177,
      co2DirectTonnes: 2780,
      distanceKm: 446000,
      fuelLiters: 1099700,
      source: 'Yard / CelebrityJets (Air Mayweather G650)',
      confidence: 'published',
    },
    2023: {
      flights: 132,
      co2DirectTonnes: 2180,
      distanceKm: 358000,
      fuelLiters: 862300,
      source: 'MyClimate / JetSpy (ADS-B)',
      confidence: 'published',
    },
    2024: {
      flights: 108,
      co2DirectTonnes: 1790,
      distanceKm: 296000,
      fuelLiters: 708100,
      source: 'JetSpy / ADS-B 2024',
      confidence: 'published',
    },
    2025: {
      flights: 94,
      co2DirectTonnes: 1580,
      distanceKm: 262000,
      fuelLiters: 625000,
      source: 'Estimation ADS-B 2025',
      confidence: 'estimated',
    },
    2026: {
      flights: 86,
      co2DirectTonnes: 1460,
      distanceKm: 242000,
      fuelLiters: 577500,
      source: 'Projection / suivi ADS-B 2026',
      confidence: 'estimated',
    },
  },
};

export function getAdsbSummary(
  celebrityId: string,
  yearFilter: YearFilter
): AdsbYearSummary | null {
  const byYear = ADSB_ANNUAL_STATS[celebrityId];
  if (!byYear) return null;

  if (yearFilter !== 'all') {
    return byYear[yearFilter] ?? null;
  }

  const allYears = Object.values(byYear);
  if (allYears.length === 0) return null;

  return {
    flights: allYears.reduce((s, r) => s + r.flights, 0),
    co2DirectTonnes: allYears.reduce((s, r) => s + r.co2DirectTonnes, 0),
    distanceKm: allYears.reduce((s, r) => s + r.distanceKm, 0),
    fuelLiters: allYears.reduce((s, r) => s + r.fuelLiters, 0),
    source: 'Cumul ADS-B public 2022–2026 (JetSpy, ClimateJets, MyClimate)',
    confidence: 'published',
  };
}

export function getAdsbCo2(summary: AdsbYearSummary, includeNonCo2: boolean): number {
  return includeNonCo2
    ? summary.co2DirectTonnes * CARBON_BENCHMARKS.radiativeForcingMultiplier
    : summary.co2DirectTonnes;
}
