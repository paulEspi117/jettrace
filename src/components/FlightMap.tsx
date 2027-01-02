import React, { useEffect, useMemo, useRef, useState } from 'react';
import { geoEquirectangular, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection } from 'geojson';
import worldAtlas from 'world-atlas/countries-110m.json';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  Paper,
  Slider,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import ReplayIcon from '@mui/icons-material/Replay';
import FastForwardIcon from '@mui/icons-material/FastForward';
import VisibilityIcon from '@mui/icons-material/Visibility';
import MyLocationIcon from '@mui/icons-material/MyLocation';
import CenterFocusStrongIcon from '@mui/icons-material/CenterFocusStrong';
import FlightIcon from '@mui/icons-material/Flight';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import PublicIcon from '@mui/icons-material/Public';
import MapIcon from '@mui/icons-material/Map';
import AllInclusiveIcon from '@mui/icons-material/AllInclusive';
import type { Airport, Celebrity, Flight, YearFilter } from '../types';
import type { ThemeMode } from '../theme';
import {
  getGreatCircleSegments,
  getPlaneStateOnArc,
  interpolateGreatCircle,
} from '../utils/geo';
import {
  CARBON_BENCHMARKS,
  formatDateFR,
  formatDuration,
  formatFrenchEquivalent,
  formatNumberFR,
  getFlightCo2,
} from '../utils/carbon';

interface FlightMapProps {
  celebrity: Celebrity;
  flights: Flight[];
  yearFilter: YearFilter;
  includeNonCo2: boolean;
  themeMode: ThemeMode;
  selectedFlightId: string | null;
  onSelectFlight: (flightId: string | null) => void;
  animationKey: number;
}

type MapViewMode = 'infinite2d' | 'globe3d';

interface HoverInfo {
  x: number;
  y: number;
  type: 'airport' | 'flight';
  airport?: Airport;
  airportCount?: number;
  flight?: Flight;
}

const SPEEDS = [1, 2, 4, 8, 16];

// Parse Natural Earth countries TopoJSON once at module load
const WORLD_TOPOLOGY = worldAtlas as unknown as Topology<{
  countries: GeometryCollection;
}>;
const COUNTRIES_GEO = feature(
  WORLD_TOPOLOGY,
  WORLD_TOPOLOGY.objects.countries
) as unknown as FeatureCollection;

/**
 * Pre-compile all world country polygons into a single Path2D in normalized world space:
 * x in [0, 360] (lng + 180), y in [0, 180] (90 - lat).
 * Using d3-geo's geoEquirectangular() performs exact spherical antimeridian cutting
 * on Russia (Chukotka), Fiji, and Antarctica so NO horizontal lines ever cross the map!
 */
function buildNormalizedWorldPath(): Path2D {
  const eqProj = geoEquirectangular()
    .scale(180 / Math.PI)
    .translate([180, 90]);
  const svgPath = geoPath(eqProj)(COUNTRIES_GEO);
  return new Path2D(svgPath ?? '');
}

const NORMALIZED_WORLD_PATH =
  typeof Path2D !== 'undefined' ? buildNormalizedWorldPath() : null;

const GRATICULE_GEO = geoGraticule10();

/** Wrap value continuously into [-half, +half) with zero seam */
function wrapSigned(val: number, period: number): number {
  const half = period / 2;
  return ((((val + half) % period) + period) % period) - half;
}

/** Shortest signed delta from a to b modulo period */
function shortestWrappedDelta(from: number, to: number, period: number): number {
  return wrapSigned(to - from, period);
}

/** Draw crisp airplane silhouette centered at (x, y) rotated by bearingDeg (0 = North) */
function drawPlaneIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bearingDeg: number,
  accentColor: string,
  isDark: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((bearingDeg * Math.PI) / 180);

  // Subtle glow halo
  ctx.shadowColor = accentColor;
  ctx.shadowBlur = 12;

  ctx.beginPath();
  // Pointing UP (North = 0 deg)
  ctx.moveTo(0, -11);
  ctx.lineTo(2.4, -3.5);
  ctx.lineTo(10.5, 0.2);
  ctx.lineTo(10.5, 2.4);
  ctx.lineTo(2.4, 0.6);
  ctx.lineTo(2.0, 6.8);
  ctx.lineTo(5.0, 8.8);
  ctx.lineTo(5.0, 10.4);
  ctx.lineTo(0, 9.0);
  ctx.lineTo(-5.0, 10.4);
  ctx.lineTo(-5.0, 8.8);
  ctx.lineTo(-2.0, 6.8);
  ctx.lineTo(-2.4, 0.6);
  ctx.lineTo(-10.5, 2.4);
  ctx.lineTo(-10.5, 0.2);
  ctx.lineTo(-2.4, -3.5);
  ctx.closePath();

  ctx.fillStyle = isDark ? '#ffffff' : '#0f172a';
  ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = isDark ? accentColor : '#ffffff';
  ctx.stroke();

  ctx.restore();
}

/** Distance from point (px, py) to segment (x1, y1)-(x2, y2) */
function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export const FlightMap: React.FC<FlightMapProps> = ({
  celebrity,
  flights,
  yearFilter,
  includeNonCo2,
  themeMode,
  selectedFlightId,
  onSelectFlight,
  animationKey,
}) => {
  const isDark = themeMode === 'dark';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [viewMode, setViewMode] = useState<MapViewMode>('infinite2d');
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(2);
  const [followPlane, setFollowPlane] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [cameraLabel, setCameraLabel] = useState({ lng: -15, lat: 28, zoom: 1.25 });

  // Imperative 60fps state refs
  const progressRef = useRef(0);
  const isPlayingRef = useRef(true);
  const speedRef = useRef(speed);
  const followPlaneRef = useRef(followPlane);
  const isDarkRef = useRef(isDark);
  const viewModeRef = useRef<MapViewMode>(viewMode);
  const selectedFlightIdRef = useRef<string | null>(selectedFlightId);
  const sizeRef = useRef({ width: 900, height: 560 });

  // Camera state: NO LIMITS on centerLng or centerLat!
  // centerLng wraps continuously [-180, 180) (China <-> USA seamless)
  // centerLat wraps continuously [-90, 90) (South Pole <-> North Pole seamless)
  const cameraRef = useRef({
    centerLng: -15,
    centerLat: 26,
    zoom: 1.15,
  });

  // Globe 3D rotation state: NO LIMITS on lambda (E-W) or phi (N-S)!
  const globeRef = useRef({
    rotLng: 15,
    rotLat: -24,
    zoom: 1.0,
  });

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    lastX: number;
    lastY: number;
  }>({ active: false, moved: false, lastX: 0, lastY: 0 });

  // Multi-touch pointer tracking for pinch-to-zoom on smartphones/tablets
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    followPlaneRef.current = followPlane;
  }, [followPlane]);

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);

  useEffect(() => {
    selectedFlightIdRef.current = selectedFlightId;
  }, [selectedFlightId]);

  // Precompute great-circle segments with adaptive detail for silky 60fps even with 500+ flights
  const flightArcs = useMemo(() => {
    const steps = flights.length > 260 ? 16 : flights.length > 90 ? 26 : 48;
    return flights.map((f) => getGreatCircleSegments(f.from, f.to, steps, 1));
  }, [flights]);

  // Compute smart initial view centered on active flights
  const recenterOnFlights = () => {
    if (flights.length === 0) {
      cameraRef.current = { centerLng: 0, centerLat: 20, zoom: 1.05 };
      globeRef.current = { rotLng: 0, rotLat: -20, zoom: 1.0 };
      setCameraLabel({ lng: 0, lat: 20, zoom: 1.05 });
      return;
    }

    // Circular mean for longitude so trans-Pacific clusters center cleanly!
    let sinSum = 0;
    let cosSum = 0;
    let latSum = 0;
    let count = 0;
    flights.forEach((f) => {
      [f.from, f.to].forEach((ap) => {
        const rad = (ap.lng * Math.PI) / 180;
        sinSum += Math.sin(rad);
        cosSum += Math.cos(rad);
        latSum += ap.lat;
        count++;
      });
    });

    const meanLng = (Math.atan2(sinSum / count, cosSum / count) * 180) / Math.PI;
    const meanLat = latSum / count;

    // Estimate angular spread to pick a comfortable zoom
    let maxLngSpan = 0;
    let maxLatSpan = 0;
    flights.forEach((f) => {
      [f.from, f.to].forEach((ap) => {
        maxLngSpan = Math.max(maxLngSpan, Math.abs(shortestWrappedDelta(meanLng, ap.lng, 360)));
        maxLatSpan = Math.max(maxLatSpan, Math.abs(ap.lat - meanLat));
      });
    });

    const zoomFromLng = maxLngSpan > 5 ? 135 / maxLngSpan : 3.2;
    const zoomFromLat = maxLatSpan > 5 ? 65 / maxLatSpan : 3.2;
    const computedZoom = Math.max(1.05, Math.min(3.5, Math.min(zoomFromLng, zoomFromLat)));

    const { width, height } = sizeRef.current;
    cameraRef.current = {
      centerLng: wrapSigned(meanLng, 360),
      centerLat: clampLatFor2D(meanLat, width, height, computedZoom),
      zoom: computedZoom,
    };
    globeRef.current = {
      rotLng: -wrapSigned(meanLng, 360),
      rotLat: -Math.max(-70, Math.min(70, meanLat)),
      zoom: 1.0,
    };
    setCameraLabel({
      lng: Math.round(cameraRef.current.centerLng),
      lat: Math.round(cameraRef.current.centerLat),
      zoom: Number(computedZoom.toFixed(1)),
    });
  };

  // Reset & auto-launch animation whenever star, year, or animationKey changes
  useEffect(() => {
    progressRef.current = 0;
    setProgress(0);
    setIsPlaying(true);
    isPlayingRef.current = true;
    setHoverInfo(null);
    recenterOnFlights();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrity.id, yearFilter, animationKey]);

  // Keep canvas sized crisply with ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      sizeRef.current = {
        width: Math.max(260, Math.round(rect.width)),
        height: Math.max(300, Math.round(rect.height)),
      };
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute world tile pixel size for 2D horizontal-infinite equirectangular view
  const get2DWorldDimensions = (width: number, height: number, zoom: number) => {
    const baseW = Math.max(width, height * 2);
    const worldW = baseW * zoom;
    const worldH = worldW / 2; // exact 2:1 aspect ratio for 360° x 180°
    return { worldW, worldH };
  };

  // Clamp latitude cleanly between North & South poles (no vertical wraparound)
  const clampLatFor2D = (lat: number, width: number, height: number, zoom: number) => {
    const { worldH } = get2DWorldDimensions(width, height, zoom);
    const maxLat = Math.max(0, 90 - (height / (2 * worldH)) * 180);
    return Math.max(-maxLat, Math.min(maxLat, lat));
  };

  // Project (lng, lat) into primary canvas pixel coordinates in 2D mode
  const project2DBase = (
    lng: number,
    lat: number,
    width: number,
    height: number,
    cam: { centerLng: number; centerLat: number; zoom: number }
  ) => {
    const { worldW, worldH } = get2DWorldDimensions(width, height, cam.zoom);
    const dLng = shortestWrappedDelta(cam.centerLng, lng, 360);
    const dLat = lat - cam.centerLat;
    const x = width / 2 + (dLng / 360) * worldW;
    const y = height / 2 - (dLat / 180) * worldH;
    return { x, y, worldW, worldH };
  };

  // Compute horizontal tile offsets (tx) visible in the viewport (East-West infinite only)
  const getVisible2DHorizontalOffsets = (width: number, worldW: number) => {
    const halfCols = Math.ceil(width / worldW) + 1;
    const offsets: number[] = [];
    for (let tx = -halfCols; tx <= halfCols; tx++) {
      offsets.push(tx);
    }
    return offsets;
  };

  // Render single 60fps frame (supports both Infinite 2D and 3D Globe)
  const drawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = sizeRef.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    const dark = isDarkRef.current;
    const mode = viewModeRef.current;
    const prog = Math.max(0, Math.min(flights.length, progressRef.current));
    const completedCount = Math.min(flights.length, Math.floor(prog));
    const selId = selectedFlightIdRef.current;

    // Aviation Cartography palette matching Material 3 Light / Dark theme
    const oceanColor = dark ? '#0A1322' : '#DCE7F5';
    const landFill = dark ? '#17253B' : '#F8FAFC';
    const landStroke = dark ? '#2A4063' : '#B8C8DC';
    const gridColor = dark ? 'rgba(148, 163, 184, 0.09)' : 'rgba(71, 85, 105, 0.11)';
    const equatorColor = dark ? 'rgba(124, 196, 250, 0.22)' : 'rgba(15, 61, 110, 0.18)';

    // Collect visited airports up to completedCount
    const airportVisits = new Map<string, { airport: Airport; count: number }>();
    for (let i = 0; i < completedCount && i < flights.length; i++) {
      const f = flights[i];
      const pf = airportVisits.get(f.from.code);
      airportVisits.set(f.from.code, { airport: f.from, count: (pf?.count ?? 0) + 1 });
      const pt = airportVisits.get(f.to.code);
      airportVisits.set(f.to.code, { airport: f.to, count: (pt?.count ?? 0) + 1 });
    }
    if (completedCount < flights.length) {
      const af = flights[completedCount];
      if (!airportVisits.has(af.from.code)) {
        airportVisits.set(af.from.code, { airport: af.from, count: 1 });
      }
    }

    if (mode === 'infinite2d') {
      // ================== INFINITE EAST-WEST 2D MAP (NO NORTH-SOUTH WRAP) ==================
      ctx.fillStyle = oceanColor;
      ctx.fillRect(0, 0, width, height);

      const cam = cameraRef.current;
      cam.centerLat = clampLatFor2D(cam.centerLat, width, height, cam.zoom);
      const { worldW, worldH } = get2DWorldDimensions(width, height, cam.zoom);

      // Anchor origin of primary horizontal tile where lng=-180, lat=+90 sits in pixel space
      const originX = width / 2 - ((cam.centerLng + 180) / 360) * worldW;
      const tileY = height / 2 - ((90 - cam.centerLat) / 180) * worldH;

      // Infinite horizontal tiles covering [0, width] (single vertical band, no polar wrap)
      const minTx = Math.floor(-originX / worldW) - 1;
      const maxTx = Math.ceil((width - originX) / worldW) + 1;

      const scaleX = worldW / 360;
      const scaleY = worldH / 180;

      // 1. Draw graticule + world landmasses seamlessly across every visible horizontal tile
      for (let tx = minTx; tx <= maxTx; tx++) {
        const tileX = originX + tx * worldW;

        // Subtle lat/lng radar grid
        ctx.lineWidth = 0.7;
        for (let lat = -60; lat <= 60; lat += 30) {
          const gy = tileY + (90 - lat) * scaleY;
          ctx.beginPath();
          ctx.moveTo(tileX, gy);
          ctx.lineTo(tileX + worldW, gy);
          ctx.strokeStyle = lat === 0 ? equatorColor : gridColor;
          ctx.setLineDash(lat === 0 ? [5, 5] : []);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        for (let lng = -150; lng <= 180; lng += 30) {
          const gx = tileX + (lng + 180) * scaleX;
          ctx.beginPath();
          ctx.moveTo(gx, tileY);
          ctx.lineTo(gx, tileY + worldH);
          ctx.strokeStyle = gridColor;
          ctx.stroke();
        }

        // World continents Path2D
        if (NORMALIZED_WORLD_PATH) {
          ctx.save();
          ctx.translate(tileX, tileY);
          ctx.scale(scaleX, scaleY);
          ctx.fillStyle = landFill;
          ctx.fill(NORMALIZED_WORLD_PATH);
          ctx.lineWidth = 0.85 / Math.max(scaleX, 0.5);
          ctx.strokeStyle = landStroke;
          ctx.stroke(NORMALIZED_WORLD_PATH);
          ctx.restore();
        }

          // 2. Completed flight arcs inside this tile (adaptive line weight & alpha for high-volume 100-600+ leg webs)
          const highDensity = flights.length > 90;
          const ultraDensity = flights.length > 250;
          for (let i = 0; i < completedCount && i < flights.length; i++) {
            const f = flights[i];
            const segments = flightArcs[i];
            const isSelected = f.id === selId;
            const color = isSelected
              ? '#ed6c02'
              : f.isUltraShort
              ? '#d32f2f'
              : celebrity.accentColor;

            for (const seg of segments) {
              if (seg.length < 2) continue;
              ctx.beginPath();
              for (let k = 0; k < seg.length; k++) {
                const px = tileX + (seg[k][1] + 180) * scaleX;
                const py = tileY + (90 - seg[k][0]) * scaleY;
                if (k === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }

              // Glow stroke (skip heavy double-pass on non-selected arcs when 250+ legs for locked 60fps)
              if (isSelected || !ultraDensity) {
                ctx.save();
                ctx.strokeStyle = color;
                ctx.lineWidth = isSelected ? 6 : highDensity ? 2.8 : 4;
                ctx.globalAlpha = isSelected ? 0.34 : highDensity ? 0.08 : 0.16;
                ctx.setLineDash([]);
                ctx.stroke();
                ctx.restore();
              }

              // Core crisp arc
              ctx.save();
              ctx.strokeStyle = isSelected ? '#ff9800' : color;
              ctx.lineWidth = isSelected ? 3.2 : ultraDensity ? 1.0 : highDensity ? 1.35 : 1.9;
              ctx.globalAlpha = isSelected ? 1 : ultraDensity ? 0.34 : highDensity ? 0.55 : 0.85;
              if (f.isUltraShort && !isSelected) ctx.setLineDash([5, 5]);
              ctx.stroke();
              ctx.restore();
            }
          }

          // 3. Active flight growing trail
          if (completedCount < flights.length) {
            const activeFlight = flights[completedCount];
            const legT = prog - completedCount;
            const activeColor = activeFlight.isUltraShort ? '#d32f2f' : '#1976d2';
            const trailSegs = getGreatCircleSegments(
              activeFlight.from,
              activeFlight.to,
              44,
              Math.max(0.01, legT)
            );

            for (const seg of trailSegs) {
              if (seg.length < 2) continue;
              ctx.beginPath();
              for (let k = 0; k < seg.length; k++) {
                const px = tileX + (seg[k][1] + 180) * scaleX;
                const py = tileY + (90 - seg[k][0]) * scaleY;
                if (k === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }
              ctx.save();
              ctx.strokeStyle = activeColor;
              ctx.lineWidth = 6;
              ctx.globalAlpha = 0.28;
              ctx.stroke();
              ctx.strokeStyle = dark ? '#ffffff' : activeColor;
              ctx.lineWidth = 2.4;
              ctx.globalAlpha = 0.96;
              ctx.stroke();
              ctx.restore();
            }
          }

          // 4. Airport beacons
          airportVisits.forEach(({ airport, count }) => {
            const ax = tileX + (airport.lng + 180) * scaleX;
            const ay = tileY + (90 - airport.lat) * scaleY;
            if (ax < -20 || ax > width + 20 || ay < -20 || ay > height + 20) return;

            const r = Math.min(7.5, 3 + Math.sqrt(count) * 1.25);
            ctx.beginPath();
            ctx.arc(ax, ay, r, 0, Math.PI * 2);
            ctx.fillStyle = celebrity.accentColor;
            ctx.fill();
            ctx.lineWidth = 1.3;
            ctx.strokeStyle = dark ? '#ffffff' : '#0f172a';
            ctx.stroke();

            // Show IATA label for major hubs or when zoomed in
            if (cam.zoom >= 1.7 || count >= 3) {
              ctx.font = '600 10px "Roboto Mono", monospace';
              ctx.fillStyle = dark ? 'rgba(241, 245, 249, 0.85)' : 'rgba(15, 23, 42, 0.82)';
              ctx.textAlign = 'left';
              ctx.fillText(airport.code, ax + r + 4, ay + 3);
            }
          });

          // 5. Highlight selected flight endpoints
          if (selId) {
            const sf = flights.find((f) => f.id === selId);
            if (sf) {
              [sf.from, sf.to].forEach((ap) => {
                const ax = tileX + (ap.lng + 180) * scaleX;
                const ay = tileY + (90 - ap.lat) * scaleY;
                ctx.beginPath();
                ctx.arc(ax, ay, 9, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255, 152, 0, 0.35)';
                ctx.fill();
                ctx.lineWidth = 2;
                ctx.strokeStyle = '#ed6c02';
                ctx.stroke();
              });
            }
          }

          // 6. Animated jet icon
          if (completedCount < flights.length) {
            const activeFlight = flights[completedCount];
            const legT = prog - completedCount;
            const { lat, lng, bearing } = getPlaneStateOnArc(
              activeFlight.from,
              activeFlight.to,
              legT
            );
            const px = tileX + (lng + 180) * scaleX;
            const py = tileY + (90 - lat) * scaleY;
            if (px > -30 && px < width + 30 && py > -30 && py < height + 30) {
              const activeColor = activeFlight.isUltraShort ? '#d32f2f' : '#1976d2';
              drawPlaneIcon(ctx, px, py, bearing, activeColor, dark);
            }
          }
      }
    } else {
      // ================== 3D INTERACTIVE GLOBE (NO LIMITS ON ANY AXIS!) ==================
      ctx.fillStyle = dark ? '#080e1a' : '#e2ecfc';
      ctx.fillRect(0, 0, width, height);

      const g = globeRef.current;
      const radius = Math.min(width, height) * 0.43 * g.zoom;
      const projection = geoOrthographic()
        .translate([width / 2, height / 2])
        .scale(radius)
        .rotate([g.rotLng, g.rotLat, 0])
        .clipAngle(90)
        .precision(0.1);

      const pathGen = geoPath(projection, ctx);

      // Atmosphere glow
      const grad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        radius * 0.88,
        width / 2,
        height / 2,
        radius * 1.12
      );
      grad.addColorStop(0, dark ? 'rgba(56, 189, 248, 0.22)' : 'rgba(25, 118, 210, 0.18)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, radius * 1.12, 0, Math.PI * 2);
      ctx.fill();

      // Ocean sphere
      ctx.beginPath();
      pathGen({ type: 'Sphere' });
      ctx.fillStyle = oceanColor;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(25, 118, 210, 0.28)';
      ctx.stroke();

      // Graticule
      ctx.beginPath();
      pathGen(GRATICULE_GEO);
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 0.65;
      ctx.stroke();

      // Countries
      ctx.beginPath();
      pathGen(COUNTRIES_GEO);
      ctx.fillStyle = landFill;
      ctx.fill();
      ctx.strokeStyle = landStroke;
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Completed flight arcs on 3D sphere (true great-circle LineStrings)
      for (let i = 0; i < completedCount && i < flights.length; i++) {
        const f = flights[i];
        const isSelected = f.id === selId;
        const color = isSelected
          ? '#ed6c02'
          : f.isUltraShort
          ? '#d32f2f'
          : celebrity.accentColor;

        const lineGeo: GeoJSON.LineString = {
          type: 'LineString',
          coordinates: [
            [f.from.lng, f.from.lat],
            [f.to.lng, f.to.lat],
          ],
        };

        ctx.beginPath();
        pathGen(lineGeo);
        ctx.save();
        ctx.strokeStyle = isSelected ? '#ff9800' : color;
        ctx.lineWidth = isSelected ? 3.2 : 1.9;
        ctx.globalAlpha = isSelected ? 1 : 0.85;
        if (f.isUltraShort && !isSelected) ctx.setLineDash([5, 5]);
        ctx.stroke();
        ctx.restore();
      }

      // Active flight trail on 3D sphere
      if (completedCount < flights.length) {
        const activeFlight = flights[completedCount];
        const legT = prog - completedCount;
        const activeColor = activeFlight.isUltraShort ? '#d32f2f' : '#1976d2';

        const steps = 32;
        const coords: [number, number][] = [];
        for (let s = 0; s <= steps; s++) {
          const p = interpolateGreatCircle(
            activeFlight.from,
            activeFlight.to,
            (s / steps) * Math.max(0.01, legT)
          );
          coords.push([p.lng, p.lat]);
        }

        ctx.beginPath();
        pathGen({ type: 'LineString', coordinates: coords });
        ctx.save();
        ctx.strokeStyle = activeColor;
        ctx.lineWidth = 5;
        ctx.globalAlpha = 0.28;
        ctx.stroke();
        ctx.strokeStyle = dark ? '#ffffff' : activeColor;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.96;
        ctx.stroke();
        ctx.restore();
      }

      // Airport beacons visible on front hemisphere
      airportVisits.forEach(({ airport, count }) => {
        // Test visibility via geoPath on Point (clipped when on back hemisphere)
        const visiblePath = pathGen({
          type: 'Point',
          coordinates: [airport.lng, airport.lat],
        });
        if (!visiblePath) return;
        const pt = projection([airport.lng, airport.lat]);
        if (!pt) return;
        const r = Math.min(7, 3 + Math.sqrt(count) * 1.2);
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], r, 0, Math.PI * 2);
        ctx.fillStyle = celebrity.accentColor;
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = dark ? '#ffffff' : '#0f172a';
        ctx.stroke();
      });

      // Animated jet on front hemisphere
      if (completedCount < flights.length) {
        const activeFlight = flights[completedCount];
        const legT = prog - completedCount;
        const state = getPlaneStateOnArc(activeFlight.from, activeFlight.to, legT);
        const visiblePt = pathGen({ type: 'Point', coordinates: [state.lng, state.lat] });
        if (visiblePt) {
          const pNow = projection([state.lng, state.lat]);
          const ahead = interpolateGreatCircle(
            activeFlight.from,
            activeFlight.to,
            Math.min(1, legT + 0.02)
          );
          const pAhead = projection([ahead.lng, ahead.lat]);
          if (pNow && pAhead) {
            const screenBearing =
              (Math.atan2(pAhead[0] - pNow[0], -(pAhead[1] - pNow[1])) * 180) / Math.PI;
            const activeColor = activeFlight.isUltraShort ? '#d32f2f' : '#1976d2';
            drawPlaneIcon(ctx, pNow[0], pNow[1], screenBearing, activeColor, dark);
          }
        }
      }
    }

    ctx.restore();
  };

  // Main 60fps animation & render loop
  useEffect(() => {
    let rafId: number;
    let lastTs = performance.now();
    let lastReactSync = 0;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.1, (now - lastTs) / 1000));
      lastTs = now;

      if (isPlayingRef.current && flights.length > 0 && dt > 0) {
        const clampedProg = Math.max(0, Math.min(flights.length, progressRef.current));
        const currentIdx = Math.max(0, Math.min(flights.length - 1, Math.floor(clampedProg)));
        const activeFlight = flights[currentIdx];
        if (activeFlight) {
          // Adaptive pace so 90-150 flights finish in ~22-30s at 2x, and 450+ flights in ~35-45s at 2x
          const densityScale =
            flights.length > 260
              ? 0.13
              : flights.length > 110
              ? 0.24
              : flights.length > 45
              ? 0.38
              : yearFilter === 'all'
              ? 0.58
              : 1;
          const legDurationSec =
            (0.95 + Math.min(1.4, activeFlight.distanceKm / 9000)) * densityScale;
          const deltaProgress = (dt * speedRef.current) / legDurationSec;

          progressRef.current = Math.max(
            0,
            Math.min(flights.length, clampedProg + deltaProgress)
          );

          // Follow plane smoothly along shortest wrapped path
          if (followPlaneRef.current && progressRef.current < flights.length) {
            const idx = Math.floor(progressRef.current);
            const legT = progressRef.current - idx;
            const plane = getPlaneStateOnArc(flights[idx].from, flights[idx].to, legT);
            const ease = Math.min(1, dt * 6);
            if (viewModeRef.current === 'infinite2d') {
              const { width, height } = sizeRef.current;
              const dLng = shortestWrappedDelta(cameraRef.current.centerLng, plane.lng, 360);
              const dLat = plane.lat - cameraRef.current.centerLat;
              cameraRef.current.centerLng = wrapSigned(
                cameraRef.current.centerLng + dLng * ease,
                360
              );
              cameraRef.current.centerLat = clampLatFor2D(
                cameraRef.current.centerLat + dLat * ease,
                width,
                height,
                cameraRef.current.zoom
              );
            } else {
              const dLng = shortestWrappedDelta(globeRef.current.rotLng, -plane.lng, 360);
              const dLat = -plane.lat - globeRef.current.rotLat;
              globeRef.current.rotLng = wrapSigned(globeRef.current.rotLng + dLng * ease, 360);
              globeRef.current.rotLat = Math.max(-82, Math.min(82, globeRef.current.rotLat + dLat * ease));
            }
          }

          if (now - lastReactSync > 42 || progressRef.current >= flights.length) {
            setProgress(progressRef.current);
            lastReactSync = now;
          }

          if (progressRef.current >= flights.length) {
            isPlayingRef.current = false;
            setIsPlaying(false);
          }
        }
      }

      drawCanvas();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flights, flightArcs, yearFilter, celebrity.accentColor]);

  // Attach non-passive wheel listener for smooth zoom without page scrolling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;

      if (viewModeRef.current === 'infinite2d') {
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const { width, height } = sizeRef.current;
        const cam = cameraRef.current;
        const oldDim = get2DWorldDimensions(width, height, cam.zoom);

        // Geographic point currently under cursor
        const cursorLng = wrapSigned(cam.centerLng + ((mx - width / 2) / oldDim.worldW) * 360, 360);
        const cursorLat = Math.max(
          -90,
          Math.min(90, cam.centerLat - ((my - height / 2) / oldDim.worldH) * 180)
        );

        const nextZoom = Math.max(1.0, Math.min(12, cam.zoom * factor));
        const newDim = get2DWorldDimensions(width, height, nextZoom);

        cam.zoom = nextZoom;
        cam.centerLng = wrapSigned(cursorLng - ((mx - width / 2) / newDim.worldW) * 360, 360);
        cam.centerLat = clampLatFor2D(
          cursorLat + ((my - height / 2) / newDim.worldH) * 180,
          width,
          height,
          nextZoom
        );

        setCameraLabel({
          lng: Math.round(cam.centerLng),
          lat: Math.round(cam.centerLat),
          zoom: Number(nextZoom.toFixed(1)),
        });
      } else {
        globeRef.current.zoom = Math.max(0.7, Math.min(5, globeRef.current.zoom * factor));
      }
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, []);

  // Hit-testing helper for hover tooltips & click-to-select (2D infinite mode)
  const hitTest2D = (mx: number, my: number): HoverInfo | null => {
    if (viewModeRef.current !== 'infinite2d' || flights.length === 0) return null;
    const { width, height } = sizeRef.current;
    const cam = cameraRef.current;
    const { worldW, worldH } = get2DWorldDimensions(width, height, cam.zoom);
    const completedCount = Math.min(flights.length, Math.floor(progressRef.current));
    const horizontalOffsets = getVisible2DHorizontalOffsets(width, worldW);

    // 1. Check airport beacons first
    const airportVisits = new Map<string, { airport: Airport; count: number }>();
    for (let i = 0; i < completedCount && i < flights.length; i++) {
      const f = flights[i];
      airportVisits.set(f.from.code, {
        airport: f.from,
        count: (airportVisits.get(f.from.code)?.count ?? 0) + 1,
      });
      airportVisits.set(f.to.code, {
        airport: f.to,
        count: (airportVisits.get(f.to.code)?.count ?? 0) + 1,
      });
    }

    for (const { airport, count } of airportVisits.values()) {
      const base = project2DBase(airport.lng, airport.lat, width, height, cam);
      for (const tx of horizontalOffsets) {
        const ax = base.x + tx * worldW;
        const ay = base.y;
        if (Math.hypot(mx - ax, my - ay) <= 11) {
          return { x: mx, y: my, type: 'airport', airport, airportCount: count };
        }
      }
    }

    // 2. Check completed flight arcs
    const originX = width / 2 - ((cam.centerLng + 180) / 360) * worldW;
    const tileY = height / 2 - ((90 - cam.centerLat) / 180) * worldH;
    const minTx = Math.floor(-originX / worldW) - 1;
    const maxTx = Math.ceil((width - originX) / worldW) + 1;
    const scaleX = worldW / 360;
    const scaleY = worldH / 180;

    let bestFlight: Flight | null = null;
    let bestDist = 9;

    for (let tx = minTx; tx <= maxTx; tx++) {
      const tileX = originX + tx * worldW;

      for (let i = 0; i < completedCount && i < flights.length; i++) {
        const segments = flightArcs[i];
        for (const seg of segments) {
          for (let k = 0; k < seg.length - 1; k += 2) {
            const x1 = tileX + (seg[k][1] + 180) * scaleX;
            const y1 = tileY + (90 - seg[k][0]) * scaleY;
            const x2 = tileX + (seg[Math.min(seg.length - 1, k + 2)][1] + 180) * scaleX;
            const y2 = tileY + (90 - seg[Math.min(seg.length - 1, k + 2)][0]) * scaleY;
            const d = distToSegment(mx, my, x1, y1, x2, y2);
            if (d < bestDist) {
              bestDist = d;
              bestFlight = flights[i];
            }
          }
        }
      }
    }

    if (bestFlight) {
      return { x: mx, y: my, type: 'flight', flight: bestFlight };
    }
    return null;
  };

  // Pointer drag & multi-touch pinch-to-zoom handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      pinchRef.current = null;
      dragRef.current = {
        active: true,
        moved: false,
        lastX: e.clientX,
        lastY: e.clientY,
      };
      setIsDragging(true);
      setHoverInfo(null);
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchRef.current = {
        dist: Math.max(10, dist),
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
      };
      dragRef.current.active = true;
      dragRef.current.moved = true;
      setHoverInfo(null);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch-to-zoom + simultaneous pan
    if (pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midClientX = (pts[0].x + pts[1].x) / 2;
      const midClientY = (pts[0].y + pts[1].y) / 2;

      if (pinchRef.current) {
        const rawFactor = dist / pinchRef.current.dist;
        const factor = Math.max(0.75, Math.min(1.35, rawFactor));
        const dx = midClientX - pinchRef.current.midX;
        const dy = midClientY - pinchRef.current.midY;
        const midX = midClientX - rect.left;
        const midY = midClientY - rect.top;

        if (followPlaneRef.current) {
          setFollowPlane(false);
        }

        const { width, height } = sizeRef.current;
        if (viewModeRef.current === 'infinite2d') {
          const cam = cameraRef.current;
          const oldDim = get2DWorldDimensions(width, height, cam.zoom);
          // Pan by midpoint translation first
          const pannedLng = wrapSigned(cam.centerLng - (dx / oldDim.worldW) * 360, 360);
          const pannedLat = clampLatFor2D(
            cam.centerLat + (dy / oldDim.worldH) * 180,
            width,
            height,
            cam.zoom
          );
          // Anchor zoom around pinch midpoint
          const anchorLng = wrapSigned(
            pannedLng + ((midX - width / 2) / oldDim.worldW) * 360,
            360
          );
          const anchorLat = Math.max(
            -90,
            Math.min(90, pannedLat - ((midY - height / 2) / oldDim.worldH) * 180)
          );

          const nextZoom = Math.max(1.0, Math.min(12, cam.zoom * factor));
          const newDim = get2DWorldDimensions(width, height, nextZoom);
          cam.zoom = nextZoom;
          cam.centerLng = wrapSigned(
            anchorLng - ((midX - width / 2) / newDim.worldW) * 360,
            360
          );
          cam.centerLat = clampLatFor2D(
            anchorLat + ((midY - height / 2) / newDim.worldH) * 180,
            width,
            height,
            nextZoom
          );
          setCameraLabel({
            lng: Math.round(cam.centerLng),
            lat: Math.round(cam.centerLat),
            zoom: Number(nextZoom.toFixed(1)),
          });
        } else {
          const nextZoom = Math.max(0.7, Math.min(5, globeRef.current.zoom * factor));
          globeRef.current.zoom = nextZoom;
          const sensitivity = 0.35 / Math.max(0.7, nextZoom);
          globeRef.current.rotLng = wrapSigned(globeRef.current.rotLng + dx * sensitivity, 360);
          globeRef.current.rotLat = Math.max(
            -82,
            Math.min(82, globeRef.current.rotLat - dy * sensitivity)
          );
          setCameraLabel({
            lng: Math.round(wrapSigned(-globeRef.current.rotLng, 360)),
            lat: Math.round(-globeRef.current.rotLat),
            zoom: Number(nextZoom.toFixed(1)),
          });
        }
      }

      pinchRef.current = { dist, midX: midClientX, midY: midClientY };
      return;
    }

    if (!dragRef.current.active) {
      if (e.pointerType === 'mouse') {
        setHoverInfo(hitTest2D(mx, my));
      }
      return;
    }

    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      dragRef.current.moved = true;
    }
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;

    if (followPlaneRef.current) {
      setFollowPlane(false);
    }

    const { width, height } = sizeRef.current;

    if (viewModeRef.current === 'infinite2d') {
      const cam = cameraRef.current;
      const { worldW, worldH } = get2DWorldDimensions(width, height, cam.zoom);
      // Infinite East-West horizontal wraparound, clamped North-South between poles
      cam.centerLng = wrapSigned(cam.centerLng - (dx / worldW) * 360, 360);
      cam.centerLat = clampLatFor2D(
        cam.centerLat + (dy / worldH) * 180,
        width,
        height,
        cam.zoom
      );
      setCameraLabel({
        lng: Math.round(cam.centerLng),
        lat: Math.round(cam.centerLat),
        zoom: Number(cam.zoom.toFixed(1)),
      });
    } else {
      const sensitivity = 0.35 / Math.max(0.7, globeRef.current.zoom);
      // Infinite East-West 360° spin, vertical tilt clamped between poles
      globeRef.current.rotLng = wrapSigned(globeRef.current.rotLng + dx * sensitivity, 360);
      globeRef.current.rotLat = Math.max(-82, Math.min(82, globeRef.current.rotLat - dy * sensitivity));
      setCameraLabel({
        lng: Math.round(wrapSigned(-globeRef.current.rotLng, 360)),
        lat: Math.round(-globeRef.current.rotLat),
        zoom: Number(globeRef.current.zoom.toFixed(1)),
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(e.pointerId);

    // If one finger remains after a 2-finger pinch, smoothly resume single-finger drag
    if (pointersRef.current.size === 1) {
      const remaining = Array.from(pointersRef.current.values())[0];
      pinchRef.current = null;
      dragRef.current.lastX = remaining.x;
      dragRef.current.lastY = remaining.y;
      dragRef.current.moved = true;
      return;
    }

    const wasMoved = dragRef.current.moved;
    pinchRef.current = null;
    dragRef.current.active = false;
    setIsDragging(false);

    if (!wasMoved) {
      const rect = e.currentTarget.getBoundingClientRect();
      const hit = hitTest2D(e.clientX - rect.left, e.clientY - rect.top);
      if (hit?.type === 'flight' && hit.flight) {
        onSelectFlight(hit.flight.id === selectedFlightId ? null : hit.flight.id);
      }
    }
  };

  const handleZoomBy = (factor: number) => {
    if (viewModeRef.current === 'infinite2d') {
      const { width, height } = sizeRef.current;
      const nextZoom = Math.max(1.0, Math.min(12, cameraRef.current.zoom * factor));
      cameraRef.current.zoom = nextZoom;
      cameraRef.current.centerLat = clampLatFor2D(
        cameraRef.current.centerLat,
        width,
        height,
        nextZoom
      );
      setCameraLabel({
        lng: Math.round(cameraRef.current.centerLng),
        lat: Math.round(cameraRef.current.centerLat),
        zoom: Number(nextZoom.toFixed(1)),
      });
    } else {
      globeRef.current.zoom = Math.max(0.7, Math.min(5, globeRef.current.zoom * factor));
      setCameraLabel((c) => ({ ...c, zoom: Number(globeRef.current.zoom.toFixed(1)) }));
    }
  };

  const liveStats = useMemo(() => {
    if (flights.length === 0) {
      return {
        completedFlights: 0,
        distanceKm: 0,
        co2Tonnes: 0,
        frenchYears: 0,
        activeFlight: null as Flight | null,
      };
    }

    const clampedProgress = Math.max(0, Math.min(flights.length, progress));
    const fullCount = Math.max(0, Math.min(flights.length, Math.floor(clampedProgress)));
    const frac = clampedProgress - fullCount;

    let distanceKm = 0;
    let co2Tonnes = 0;

    for (let i = 0; i < fullCount; i++) {
      distanceKm += flights[i].distanceKm;
      co2Tonnes += getFlightCo2(flights[i], includeNonCo2);
    }

    let activeFlight: Flight | null = null;
    if (fullCount < flights.length) {
      activeFlight = flights[fullCount];
      distanceKm += activeFlight.distanceKm * frac;
      co2Tonnes += getFlightCo2(activeFlight, includeNonCo2) * frac;
    } else {
      activeFlight = flights[flights.length - 1];
    }

    return {
      completedFlights: fullCount,
      distanceKm: Math.round(distanceKm),
      co2Tonnes,
      frenchYears: co2Tonnes / CARBON_BENCHMARKS.frenchAverageTonnesPerYear,
      activeFlight,
    };
  }, [flights, progress, includeNonCo2]);

  const focusedFlight = useMemo(() => {
    if (selectedFlightId) {
      return flights.find((f) => f.id === selectedFlightId) ?? liveStats.activeFlight;
    }
    return liveStats.activeFlight;
  }, [selectedFlightId, flights, liveStats.activeFlight]);

  const handleTogglePlay = () => {
    if (progressRef.current >= flights.length) {
      progressRef.current = 0;
      setProgress(0);
      setIsPlaying(true);
      isPlayingRef.current = true;
    } else {
      const next = !isPlaying;
      setIsPlaying(next);
      isPlayingRef.current = next;
    }
  };

  const handleRestart = () => {
    onSelectFlight(null);
    progressRef.current = 0;
    setProgress(0);
    setIsPlaying(true);
    isPlayingRef.current = true;
  };

  const handleShowAll = () => {
    progressRef.current = flights.length;
    setProgress(flights.length);
    setIsPlaying(false);
    isPlayingRef.current = false;
    recenterOnFlights();
  };

  const handleScrub = (val: number) => {
    progressRef.current = val;
    setProgress(val);
  };

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(speed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setSpeed(next);
  };

  const isFinished = progress >= flights.length && flights.length > 0;

  return (
    <Paper elevation={2} sx={{ borderRadius: 3, overflow: 'hidden' }}>
      {/* Interactive Boundless Map Canvas Container */}
      <Box
        ref={containerRef}
        className="cq-map-stage"
        sx={{
          position: 'relative',
          height: 'clamp(340px, 52dvh, 560px)',
          width: '100%',
          overflow: 'hidden',
          userSelect: 'none',
          touchAction: 'none',
        }}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            if (!dragRef.current.active) setHoverInfo(null);
          }}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            cursor: isDragging ? 'grabbing' : hoverInfo ? 'pointer' : 'grab',
          }}
          aria-label="Carte mondiale sans limites animée des vols en jet privé"
        />

        {/* Floating Cursor Hover Tooltip */}
        {hoverInfo && !isDragging && (
          <Paper
            elevation={6}
            sx={{
              position: 'absolute',
              left: Math.min(sizeRef.current.width - 240, Math.max(12, hoverInfo.x + 14)),
              top: Math.max(12, hoverInfo.y - 68),
              zIndex: 600,
              pointerEvents: 'none',
              px: 1.5,
              py: 1,
              maxWidth: 250,
              bgcolor: 'rgba(15, 23, 42, 0.94)',
              color: '#f8fafc',
            }}
          >
            {hoverInfo.type === 'airport' && hoverInfo.airport && (
              <Box>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>
                  {hoverInfo.airport.code} — {hoverInfo.airport.city}
                </Typography>
                <Typography variant="caption" sx={{ opacity: 0.78, fontSize: 11, display: 'block' }}>
                  {hoverInfo.airport.name} ({hoverInfo.airport.country})
                </Typography>
                <Typography variant="caption" sx={{ color: '#90caf9', fontSize: 11 }}>
                  {hoverInfo.airportCount} mouvement{(hoverInfo.airportCount ?? 0) > 1 ? 's' : ''}
                </Typography>
              </Box>
            )}
            {hoverInfo.type === 'flight' && hoverInfo.flight && (
              <Box>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>
                  {hoverInfo.flight.from.code} → {hoverInfo.flight.to.code}{' '}
                  <Box component="span" sx={{ fontWeight: 400, opacity: 0.75 }}>
                    ({formatDateFR(hoverInfo.flight.date)})
                  </Box>
                </Typography>
                <Typography variant="caption" sx={{ display: 'block', opacity: 0.9, fontSize: 11 }}>
                  {hoverInfo.flight.from.city} → {hoverInfo.flight.to.city}
                </Typography>
                <Typography
                  variant="caption"
                  className="font-mono-num"
                  sx={{ color: '#90caf9', fontSize: 11, display: 'block' }}
                >
                  {formatNumberFR(hoverInfo.flight.distanceKm)} km ·{' '}
                  {formatNumberFR(getFlightCo2(hoverInfo.flight, includeNonCo2), 1)} t CO₂
                </Typography>
              </Box>
            )}
          </Paper>
        )}

        {/* TOP-LEFT HUD: Star & Aircraft Card */}
        <Paper
          elevation={4}
          sx={{
            position: 'absolute',
            top: { xs: 10, sm: 14 },
            left: { xs: 10, sm: 14 },
            zIndex: 500,
            px: { xs: 1.25, sm: 1.75 },
            py: { xs: 0.85, sm: 1.25 },
            maxWidth: { xs: 'calc(100% - 140px)', sm: 370 },
            backdropFilter: 'blur(8px)',
            bgcolor: isDark ? 'rgba(30, 30, 30, 0.9)' : 'rgba(255, 255, 255, 0.92)',
          }}
        >
          <Stack direction="row" spacing={{ xs: 1, sm: 1.5 }} sx={{ alignItems: 'center' }}>
            <Avatar
              sx={{
                width: { xs: 30, sm: 38 },
                height: { xs: 30, sm: 38 },
                bgcolor: celebrity.accentColor,
                fontSize: { xs: 11, sm: 13 },
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {celebrity.initials}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                <Typography
                  variant="subtitle1"
                  noWrap
                  sx={{ fontWeight: 700, fontSize: { xs: '0.88rem', sm: '1rem' } }}
                >
                  {celebrity.name}
                </Typography>
                <Chip
                  label={yearFilter === 'all' ? '22–26' : yearFilter}
                  size="small"
                  color="primary"
                  sx={{ height: 19, fontSize: 10.5, fontFamily: 'JetBrains Mono', flexShrink: 0 }}
                />
              </Stack>
              <Stack
                direction="row"
                spacing={0.5}
                sx={{
                  alignItems: 'center',
                  color: 'text.secondary',
                  display: { xs: 'none', sm: 'flex' },
                }}
              >
                <FlightIcon sx={{ fontSize: 13 }} />
                <Typography variant="caption" noWrap>
                  {celebrity.aircraft.model} ·{' '}
                  <Box component="span" className="font-mono-num" sx={{ fontWeight: 600 }}>
                    {celebrity.aircraft.tailNumber}
                  </Box>
                </Typography>
              </Stack>
            </Box>
          </Stack>
        </Paper>

        {/* TOP-RIGHT HUD: Live Ticking Counters + View Mode Switch (2D Infinite / 3D Globe) */}
        <Stack
          spacing={1}
          sx={{
            position: 'absolute',
            top: { xs: 10, sm: 14 },
            right: { xs: 10, sm: 14 },
            zIndex: 500,
            alignItems: 'flex-end',
          }}
        >
          <Paper
            elevation={4}
            sx={{
              display: { xs: 'none', md: 'flex' },
              alignItems: 'center',
              gap: 2,
              px: 2,
              py: 1.25,
              backdropFilter: 'blur(8px)',
              bgcolor: isDark ? 'rgba(30, 30, 30, 0.9)' : 'rgba(255, 255, 255, 0.92)',
            }}
          >
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: 11, lineHeight: 1.2, display: 'block', fontWeight: 500 }}
              >
                Vols
              </Typography>
              <Typography variant="subtitle2" className="font-mono-num" sx={{ fontWeight: 700 }}>
                {Math.min(flights.length, Math.ceil(progress))}
                <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>
                  {' '}
                  / {flights.length}
                </Box>
              </Typography>
            </Box>
            <Divider orientation="vertical" flexItem />
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: 11, lineHeight: 1.2, display: 'block', fontWeight: 500 }}
              >
                Distance
              </Typography>
              <Typography
                variant="subtitle2"
                color="primary.main"
                className="font-mono-num"
                sx={{ fontWeight: 700 }}
              >
                {formatNumberFR(liveStats.distanceKm)} km
              </Typography>
            </Box>
            <Divider orientation="vertical" flexItem />
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: 11, lineHeight: 1.2, display: 'block', fontWeight: 500 }}
              >
                CO₂ {includeNonCo2 ? 'éq.' : 'direct'}
              </Typography>
              <Typography
                variant="subtitle2"
                color="warning.main"
                className="font-mono-num"
                sx={{ fontWeight: 700 }}
              >
                {formatNumberFR(liveStats.co2Tonnes, 1)} t
              </Typography>
            </Box>
            <Divider orientation="vertical" flexItem />
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: 11, lineHeight: 1.2, display: 'block', fontWeight: 500 }}
              >
                Éq. Français
              </Typography>
              <Typography
                variant="subtitle2"
                color="error.main"
                className="font-mono-num"
                sx={{ fontWeight: 700 }}
              >
                {formatNumberFR(liveStats.frenchYears, 1)} ans
              </Typography>
            </Box>
          </Paper>

          {/* 2D Infinite Map / 3D Globe Switcher */}
          <Paper
            elevation={3}
            sx={{
              bgcolor: isDark ? 'rgba(30, 30, 30, 0.9)' : 'rgba(255, 255, 255, 0.94)',
              backdropFilter: 'blur(8px)',
            }}
          >
            <ToggleButtonGroup
              value={viewMode}
              exclusive
              size="small"
              color="primary"
              aria-label="Mode de projection de la carte"
              onChange={(_e, val) => {
                if (val) setViewMode(val as MapViewMode);
              }}
            >
              <ToggleButton value="infinite2d" sx={{ px: { xs: 0.9, sm: 1.25 }, py: 0.5, fontSize: 11, gap: 0.5 }}>
                <MapIcon sx={{ fontSize: 15 }} />
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                  Carte infinie
                </Box>
                <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                  2D
                </Box>
              </ToggleButton>
              <ToggleButton value="globe3d" sx={{ px: { xs: 0.9, sm: 1.25 }, py: 0.5, fontSize: 11, gap: 0.5 }}>
                <PublicIcon sx={{ fontSize: 15 }} />
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                  Globe 3D
                </Box>
                <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                  3D
                </Box>
              </ToggleButton>
            </ToggleButtonGroup>
          </Paper>
        </Stack>

        {/* BOTTOM-RIGHT ZOOM & COORDINATES DOCK */}
        <Stack
          spacing={1}
          sx={{
            position: 'absolute',
            bottom: { xs: 10, sm: 14 },
            right: { xs: 10, sm: 14 },
            zIndex: 500,
            alignItems: 'flex-end',
          }}
        >
          <Paper
            elevation={3}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              bgcolor: isDark ? 'rgba(30, 30, 30, 0.92)' : 'rgba(255, 255, 255, 0.94)',
            }}
          >
            <Tooltip title="Zoom avant" placement="left">
              <IconButton size="small" aria-label="Zoom avant" onClick={() => handleZoomBy(1.35)}>
                <AddIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Divider />
            <Tooltip title="Zoom arrière" placement="left">
              <IconButton size="small" aria-label="Zoom arrière" onClick={() => handleZoomBy(1 / 1.35)}>
                <RemoveIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Paper>

          <Paper
            elevation={2}
            sx={{
              display: { xs: 'none', sm: 'block' },
              px: 1.25,
              py: 0.4,
              bgcolor: isDark ? 'rgba(30, 30, 30, 0.85)' : 'rgba(255, 255, 255, 0.88)',
            }}
          >
            <Typography variant="caption" color="text.secondary" className="font-mono-num" sx={{ fontSize: 10 }}>
              {cameraLabel.lat >= 0 ? `${cameraLabel.lat}°N` : `${Math.abs(cameraLabel.lat)}°S`},{' '}
              {cameraLabel.lng >= 0 ? `${cameraLabel.lng}°E` : `${Math.abs(cameraLabel.lng)}°O`} ·{' '}
              {cameraLabel.zoom}×
            </Typography>
          </Paper>
        </Stack>

        {/* EMPTY STATE OVERLAY */}
        {flights.length === 0 && (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              zIndex: 480,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              p: 2,
              pointerEvents: 'none',
            }}
          >
            <Paper elevation={6} sx={{ px: 3, py: 2.5, textAlign: 'center', maxWidth: 380 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Aucun vol enregistré pour {celebrity.name} en {yearFilter}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Sélectionnez une autre année, cliquez sur « 2022–2026 (Tout) », ou modifiez cette
                personnalité pour ajouter des trajets.
              </Typography>
            </Paper>
          </Box>
        )}

        {/* BOTTOM-LEFT FLOATING CARD: Active or Selected Flight Leg */}
        {focusedFlight && (
          <Paper
            elevation={5}
            sx={{
              position: 'absolute',
              bottom: { xs: 10, sm: 14 },
              left: { xs: 10, sm: 14 },
              right: { xs: 60, sm: 'auto' },
              maxWidth: { sm: 420 },
              zIndex: 500,
              px: { xs: 1.35, sm: 2 },
              py: { xs: 1, sm: 1.5 },
              borderLeft: '4px solid',
              borderLeftColor: selectedFlightId
                ? 'warning.main'
                : focusedFlight.isUltraShort
                ? 'error.main'
                : 'primary.main',
              backdropFilter: 'blur(8px)',
              bgcolor: isDark ? 'rgba(30, 30, 30, 0.92)' : 'rgba(255, 255, 255, 0.95)',
            }}
          >
            <Stack direction="row" spacing={0.75} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                <Typography variant="caption" className="font-mono-num" sx={{ fontWeight: 700, fontSize: { xs: 11, sm: 12 } }}>
                  {formatDateFR(focusedFlight.date)}
                </Typography>
                {selectedFlightId && (
                  <Chip
                    label="Sélectionné"
                    size="small"
                    color="warning"
                    sx={{ height: 18, fontSize: 10 }}
                  />
                )}
              </Stack>

              {focusedFlight.isUltraShort && (
                <Chip
                  icon={<WarningAmberIcon sx={{ fontSize: 13 }} />}
                  label="Ultra-court"
                  size="small"
                  color="error"
                  variant="outlined"
                  sx={{ height: 19, fontSize: 10 }}
                />
              )}
            </Stack>

            <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700, mt: 0.35, fontSize: { xs: '0.82rem', sm: '0.875rem' } }}>
              <Box component="span" className="font-mono-num" sx={{ color: 'primary.main' }}>
                {focusedFlight.from.code}
              </Box>{' '}
              <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}>
                {focusedFlight.from.city}
              </Box>{' '}
              →{' '}
              <Box component="span" className="font-mono-num" sx={{ color: 'warning.main' }}>
                {focusedFlight.to.code}
              </Box>{' '}
              <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}>
                {focusedFlight.to.city}
              </Box>
            </Typography>

            <Typography
              variant="caption"
              color="text.secondary"
              noWrap
              sx={{ display: { xs: 'none', sm: 'block' }, mt: 0.25 }}
            >
              {focusedFlight.note}
            </Typography>

            <Stack
              direction="row"
              spacing={0.75}
              useFlexGap
              className="font-mono-num"
              sx={{ flexWrap: 'wrap', mt: 0.5 }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: { xs: 11, sm: 12 } }}>
                {formatNumberFR(focusedFlight.distanceKm)} km
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: { xs: 11, sm: 12 } }}>
                · {formatDuration(focusedFlight.durationMin)}
              </Typography>
              <Typography variant="caption" color="warning.main" sx={{ fontWeight: 700, fontSize: { xs: 11, sm: 12 } }}>
                · {formatNumberFR(getFlightCo2(focusedFlight, includeNonCo2), 1)} t CO₂
              </Typography>
              <Typography
                variant="caption"
                color="error.main"
                sx={{ fontWeight: 600, display: { xs: 'none', sm: 'inline' } }}
              >
                · ≈ {formatFrenchEquivalent(getFlightCo2(focusedFlight, includeNonCo2))} d’un
                Français
              </Typography>
            </Stack>
          </Paper>
        )}
      </Box>

      {/* MOBILE LIVE TICKING COUNTERS STRIP (replaces hidden desktop top-right HUD) */}
      <Box
        sx={{
          display: { xs: 'grid', md: 'none' },
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          borderTop: '1px solid',
          borderColor: 'divider',
          bgcolor: 'action.hover',
          px: 1.5,
          py: 1,
          gap: 1,
        }}
      >
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5, display: 'block' }}>
            Vols
          </Typography>
          <Typography variant="caption" className="font-mono-num" sx={{ fontWeight: 700, fontSize: 12 }}>
            {Math.min(flights.length, Math.ceil(progress))}/{flights.length}
          </Typography>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5, display: 'block' }}>
            Distance
          </Typography>
          <Typography variant="caption" color="primary.main" className="font-mono-num" sx={{ fontWeight: 700, fontSize: 12 }}>
            {formatNumberFR(liveStats.distanceKm)} km
          </Typography>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5, display: 'block' }}>
            CO₂{includeNonCo2 ? 'éq' : ''}
          </Typography>
          <Typography variant="caption" color="warning.main" className="font-mono-num" sx={{ fontWeight: 700, fontSize: 12 }}>
            {formatNumberFR(liveStats.co2Tonnes, 0)} t
          </Typography>
        </Box>
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5, display: 'block' }}>
            Éq. FR
          </Typography>
          <Typography variant="caption" color="error.main" className="font-mono-num" sx={{ fontWeight: 700, fontSize: 12 }}>
            {formatNumberFR(liveStats.frenchYears, 1)} ans
          </Typography>
        </Box>
      </Box>

      <Divider />

      {/* PLAYBACK CONTROL BAR */}
      <Box className="no-print" sx={{ px: { xs: 1.5, sm: 2.5 }, py: { xs: 1.25, sm: 1.5 }, bgcolor: 'background.paper' }}>
        <Stack direction="row" spacing={{ xs: 1, sm: 1.5 }} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            size="small"
            startIcon={isPlaying ? <PauseIcon /> : <PlayArrowIcon />}
            onClick={handleTogglePlay}
          >
            {isPlaying ? 'Pause' : isFinished ? 'Relancer' : 'Lecture'}
          </Button>

          <Tooltip title="Rejouer l'animation depuis le début">
            <Button
              variant="outlined"
              size="small"
              aria-label="Rejouer l'animation"
              startIcon={<ReplayIcon />}
              onClick={handleRestart}
              sx={{
                minWidth: 0,
                px: { xs: 1.1, sm: 1.75 },
                '& .MuiButton-startIcon': { mr: { xs: 0, sm: 1 } },
              }}
            >
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                Rejouer
              </Box>
            </Button>
          </Tooltip>

          <Tooltip title="Changer la vitesse d'animation">
            <Button
              variant="outlined"
              size="small"
              startIcon={<FastForwardIcon />}
              onClick={cycleSpeed}
              className="font-mono-num"
              sx={{ minWidth: 0, px: { xs: 1.25, sm: 1.75 } }}
            >
              {speed}×
            </Button>
          </Tooltip>

          {/* MUI Slider for timeline */}
          <Stack
            direction="row"
            spacing={1.5}
            sx={{
              alignItems: 'center',
              flex: { xs: '1 0 100%', md: 1 },
              minWidth: { xs: '100%', md: 180 },
              order: { xs: 3, md: 0 },
              px: { xs: 0.5, sm: 1 },
            }}
          >
            <Slider
              size="small"
              min={0}
              max={Math.max(1, flights.length)}
              step={0.02}
              value={progress}
              onChange={(_e, val) => handleScrub(Array.isArray(val) ? val[0] : val)}
              aria-label="Chronologie des vols"
            />
            <Typography
              variant="caption"
              color="text.secondary"
              className="font-mono-num"
              sx={{ minWidth: 42, textAlign: 'right' }}
            >
              {Math.min(flights.length, Math.floor(progress))}/{flights.length}
            </Typography>
          </Stack>

          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', ml: { xs: 'auto', md: 0 } }}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<VisibilityIcon />}
              onClick={handleShowAll}
              sx={{ px: { xs: 1.1, sm: 1.75 }, minWidth: 0 }}
            >
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                Tout voir
              </Box>
              <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                Tout
              </Box>
            </Button>

            <Button
              variant={followPlane ? 'contained' : 'outlined'}
              size="small"
              color={followPlane ? 'primary' : 'inherit'}
              startIcon={<MyLocationIcon />}
              onClick={() => setFollowPlane((v) => !v)}
              sx={{ px: { xs: 1.1, sm: 1.75 }, minWidth: 0 }}
            >
              Suivre
            </Button>

            <Tooltip title="Recentrer sur tous les trajets">
              <IconButton
                size="small"
                aria-label="Recentrer sur tous les trajets"
                onClick={() => {
                  setFollowPlane(false);
                  recenterOnFlights();
                }}
              >
                <CenterFocusStrongIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>

        <Divider sx={{ my: 1.25 }} />

        <Stack
          direction="row"
          spacing={1.25}
          useFlexGap
          sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
        >
          <Stack direction="row" spacing={{ xs: 1.5, sm: 2.5 }} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
              <Box sx={{ width: 16, height: 3, borderRadius: 1, bgcolor: celebrity.accentColor }} />
              <Typography variant="caption" color="text.secondary">
                Moyen / long-courrier
              </Typography>
            </Stack>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
              <Box sx={{ width: 16, height: 0, borderTop: '2px dashed #d32f2f' }} />
              <Typography variant="caption" color="text.secondary">
                Ultra-court (&lt; 500 km)
              </Typography>
            </Stack>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', display: { xs: 'none', sm: 'flex' } }}>
              <AllInclusiveIcon sx={{ fontSize: 15, color: 'primary.main' }} />
              <Typography variant="caption" color="text.secondary">
                Défilement horizontal infini (Est ↔ Ouest · Chine ↔ États-Unis)
              </Typography>
            </Stack>
          </Stack>
          <Typography variant="caption" color="text.disabled">
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
              Glissez pour explorer · Molette pour zoomer
            </Box>
            <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
              Glissez · Pincez à 2 doigts pour zoomer
            </Box>
          </Typography>
        </Stack>
      </Box>
    </Paper>
  );
};
