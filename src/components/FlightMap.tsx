import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, GeoJsonObject } from 'geojson';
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
import type { Celebrity, Flight, YearFilter } from '../types';
import type { ThemeMode } from '../theme';
import { getGreatCircleSegments, getPlaneStateOnArc } from '../utils/geo';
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

const SPEEDS = [1, 2, 4, 8];

function createPlaneDivIcon(color: string, bearing: number, isDark: boolean): L.DivIcon {
  const fill = isDark ? '#ffffff' : '#0f172a';
  const stroke = isDark ? color : '#ffffff';
  const html = `
    <div style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;--jet-color:${color};">
      <svg
        class="jet-icon-svg"
        width="26"
        height="26"
        viewBox="0 0 24 24"
        fill="${fill}"
        style="transform: rotate(${bearing.toFixed(1)}deg);"
      >
        <path d="M12 2L14.2 9.2L21 12.2V14.2L14.2 12.6L13.8 18.2L16.5 20V21.5L12 20.3L7.5 21.5V20L10.2 18.2L9.8 12.6L3 14.2V12.2L9.8 9.2L12 2Z" stroke="${stroke}" stroke-width="0.9"/>
      </svg>
    </div>
  `;
  return L.divIcon({
    className: 'jet-marker-wrapper',
    html,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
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

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const countriesLayerRef = useRef<L.GeoJSON | null>(null);
  const graticuleGroupRef = useRef<L.LayerGroup | null>(null);
  const completedGroupRef = useRef<L.LayerGroup | null>(null);
  const activeTrailGroupRef = useRef<L.LayerGroup | null>(null);
  const highlightGroupRef = useRef<L.LayerGroup | null>(null);
  const airportsGroupRef = useRef<L.LayerGroup | null>(null);
  const planeMarkerRef = useRef<L.Marker | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(2);
  const [followPlane, setFollowPlane] = useState(false);
  const [progress, setProgress] = useState(0);

  const progressRef = useRef(0);
  const isPlayingRef = useRef(true);
  const speedRef = useRef(speed);
  const followPlaneRef = useRef(followPlane);
  const isDarkRef = useRef(isDark);
  const lastRenderedCompletedCountRef = useRef(-1);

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

  const flightArcs = useMemo(() => {
    return flights.map((f) => getGreatCircleSegments(f.from, f.to, 56, 1));
  }, [flights]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [26, -10],
      zoom: 2,
      minZoom: 2,
      maxZoom: 8,
      zoomControl: false,
      attributionControl: true,
      worldCopyJump: false,
      maxBounds: [
        [-80, -195],
        [84, 195],
      ],
      maxBoundsViscosity: 0.85,
    });

    map.attributionControl.setPrefix('');
    map.attributionControl.addAttribution('Carte vectorielle : Natural Earth · JetTrace');

    const basemapPane = map.createPane('basemapPane');
    basemapPane.style.zIndex = '200';
    basemapPane.style.pointerEvents = 'none';

    const graticuleGroup = L.layerGroup().addTo(map);
    graticuleGroupRef.current = graticuleGroup;

    const topology = worldAtlas as unknown as Topology<{
      countries: GeometryCollection;
    }>;
    const countriesGeo = feature(
      topology,
      topology.objects.countries
    ) as unknown as FeatureCollection;

    countriesLayerRef.current = L.geoJSON(countriesGeo as GeoJsonObject, {
      pane: 'basemapPane',
      interactive: false,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    completedGroupRef.current = L.layerGroup().addTo(map);
    airportsGroupRef.current = L.layerGroup().addTo(map);
    activeTrailGroupRef.current = L.layerGroup().addTo(map);
    highlightGroupRef.current = L.layerGroup().addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const graticuleGroup = graticuleGroupRef.current;
    const countriesLayer = countriesLayerRef.current;
    if (!map || !graticuleGroup || !countriesLayer) return;

    const container = map.getContainer();
    container.classList.toggle('mui-map-dark', isDark);
    container.classList.toggle('mui-map-light', !isDark);

    countriesLayer.setStyle({
      fillColor: isDark ? '#1a263e' : '#f8fafc',
      fillOpacity: 0.96,
      color: isDark ? '#2e446b' : '#cbd5e1',
      weight: 0.85,
      opacity: 0.95,
    });

    graticuleGroup.clearLayers();
    for (let lat = -60; lat <= 60; lat += 30) {
      L.polyline(
        [
          [lat, -180],
          [lat, 180],
        ],
        {
          pane: 'basemapPane',
          color: lat === 0 ? (isDark ? '#38bdf8' : '#1976d2') : isDark ? '#64748b' : '#94a3b8',
          weight: lat === 0 ? 0.9 : 0.55,
          opacity: lat === 0 ? 0.22 : isDark ? 0.12 : 0.24,
          dashArray: lat === 0 ? '4 6' : undefined,
          interactive: false,
        }
      ).addTo(graticuleGroup);
    }
    for (let lng = -180; lng <= 180; lng += 30) {
      L.polyline(
        [
          [-78, lng],
          [82, lng],
        ],
        {
          pane: 'basemapPane',
          color: isDark ? '#64748b' : '#94a3b8',
          weight: 0.55,
          opacity: isDark ? 0.12 : 0.24,
          interactive: false,
        }
      ).addTo(graticuleGroup);
    }
  }, [isDark]);

  const fitMapToFlights = () => {
    const map = mapRef.current;
    if (!map || flights.length === 0) return;
    const coords: [number, number][] = [];
    flights.forEach((f) => {
      coords.push([f.from.lat, f.from.lng], [f.to.lat, f.to.lng]);
    });
    const bounds = L.latLngBounds(coords);
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [55, 55], maxZoom: 5, animate: true, duration: 0.8 });
    }
  };

  useEffect(() => {
    progressRef.current = 0;
    lastRenderedCompletedCountRef.current = -1;
    setProgress(0);
    setIsPlaying(true);
    isPlayingRef.current = true;

    completedGroupRef.current?.clearLayers();
    activeTrailGroupRef.current?.clearLayers();
    airportsGroupRef.current?.clearLayers();
    if (planeMarkerRef.current && mapRef.current) {
      mapRef.current.removeLayer(planeMarkerRef.current);
      planeMarkerRef.current = null;
    }

    fitMapToFlights();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrity.id, yearFilter, animationKey]);

  const renderCompletedAndAirports = (completedCount: number) => {
    const completedGroup = completedGroupRef.current;
    const airportsGroup = airportsGroupRef.current;
    if (!completedGroup || !airportsGroup) return;

    completedGroup.clearLayers();
    airportsGroup.clearLayers();

    const airportVisits = new Map<string, { airport: Flight['from']; count: number }>();

    for (let i = 0; i < completedCount && i < flights.length; i++) {
      const f = flights[i];
      const segments = flightArcs[i];
      const isSelected = f.id === selectedFlightId;
      const strokeColor = f.isUltraShort ? '#d32f2f' : celebrity.accentColor;

      segments.forEach((seg) => {
        L.polyline(seg, {
          color: strokeColor,
          weight: isSelected ? 6 : 4,
          opacity: isSelected ? 0.35 : 0.16,
          interactive: false,
        }).addTo(completedGroup);

        const line = L.polyline(seg, {
          color: isSelected ? '#ed6c02' : strokeColor,
          weight: isSelected ? 3.2 : 1.9,
          opacity: isSelected ? 1 : 0.8,
          dashArray: f.isUltraShort ? '4 5' : undefined,
        });

        const co2Val = getFlightCo2(f, includeNonCo2);
        line.bindTooltip(
          `<div>
            <div style="font-weight:700">${f.from.code} → ${f.to.code} <span style="opacity:0.75;font-weight:400">(${formatDateFR(f.date)})</span></div>
            <div style="opacity:0.9">${f.from.city} → ${f.to.city}</div>
            <div style="color:#90caf9;font-family:Roboto Mono,monospace;font-size:11px;margin-top:2px">${formatNumberFR(f.distanceKm)} km · ${formatDuration(f.durationMin)} · ${formatNumberFR(co2Val, 1)} t CO₂</div>
            <div style="opacity:0.75;font-size:11px;font-style:italic">${f.note}</div>
          </div>`,
          { sticky: true, className: 'jettrace-tooltip', direction: 'top' }
        );

        line.on('click', () => {
          onSelectFlight(f.id === selectedFlightId ? null : f.id);
        });

        line.addTo(completedGroup);
      });

      const prevFrom = airportVisits.get(f.from.code);
      airportVisits.set(f.from.code, { airport: f.from, count: (prevFrom?.count ?? 0) + 1 });
      const prevTo = airportVisits.get(f.to.code);
      airportVisits.set(f.to.code, { airport: f.to, count: (prevTo?.count ?? 0) + 1 });
    }

    if (completedCount < flights.length) {
      const activeFlight = flights[completedCount];
      if (!airportVisits.has(activeFlight.from.code)) {
        airportVisits.set(activeFlight.from.code, { airport: activeFlight.from, count: 1 });
      }
    }

    airportVisits.forEach(({ airport, count }) => {
      const radius = Math.min(7.5, 3.2 + Math.sqrt(count) * 1.3);
      const marker = L.circleMarker([airport.lat, airport.lng], {
        radius,
        color: isDarkRef.current ? '#ffffff' : '#0f172a',
        weight: 1.2,
        fillColor: celebrity.accentColor,
        fillOpacity: 0.92,
      });

      marker.bindTooltip(
        `<div>
          <div style="font-weight:700">${airport.code} — ${airport.city}</div>
          <div style="opacity:0.8;font-size:11px">${airport.name} (${airport.country})</div>
          <div style="color:#90caf9;font-size:11px;margin-top:2px">${count} mouvement${count > 1 ? 's' : ''} observé${count > 1 ? 's' : ''}</div>
        </div>`,
        { className: 'jettrace-tooltip', direction: 'top', offset: [0, -6] }
      );
      marker.addTo(airportsGroup);
    });
  };

  useEffect(() => {
    const completedCount = Math.min(flights.length, Math.floor(progressRef.current));
    renderCompletedAndAirports(completedCount);
    lastRenderedCompletedCountRef.current = completedCount;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [includeNonCo2, selectedFlightId, flights, celebrity.accentColor, isDark]);

  useEffect(() => {
    const hlGroup = highlightGroupRef.current;
    const map = mapRef.current;
    if (!hlGroup || !map) return;

    hlGroup.clearLayers();
    if (!selectedFlightId) return;

    const idx = flights.findIndex((f) => f.id === selectedFlightId);
    if (idx === -1) return;

    const f = flights[idx];
    const segments = flightArcs[idx];

    segments.forEach((seg) => {
      L.polyline(seg, {
        color: '#ed6c02',
        weight: 7,
        opacity: 0.32,
        interactive: false,
      }).addTo(hlGroup);
      L.polyline(seg, {
        color: '#ff9800',
        weight: 3.2,
        opacity: 1,
        interactive: false,
      }).addTo(hlGroup);
    });

    [f.from, f.to].forEach((ap) => {
      L.circleMarker([ap.lat, ap.lng], {
        radius: 9,
        color: '#ed6c02',
        weight: 2,
        fillColor: '#ff9800',
        fillOpacity: 0.35,
        interactive: false,
      }).addTo(hlGroup);
    });
  }, [selectedFlightId, flights, flightArcs]);

  const paintFrame = (p: number) => {
    const map = mapRef.current;
    const activeTrailGroup = activeTrailGroupRef.current;
    if (!map || !activeTrailGroup || flights.length === 0) return;

    const clamped = Math.max(0, Math.min(flights.length, p));
    const completedCount = Math.min(flights.length, Math.floor(clamped));

    if (completedCount !== lastRenderedCompletedCountRef.current) {
      renderCompletedAndAirports(completedCount);
      lastRenderedCompletedCountRef.current = completedCount;
    }

    activeTrailGroup.clearLayers();

    if (completedCount >= flights.length) {
      if (planeMarkerRef.current) {
        map.removeLayer(planeMarkerRef.current);
        planeMarkerRef.current = null;
      }
      return;
    }

    const activeFlight = flights[completedCount];
    const legT = clamped - completedCount;

    const trailSegments = getGreatCircleSegments(
      activeFlight.from,
      activeFlight.to,
      44,
      Math.max(0.01, legT)
    );
    const activeColor = activeFlight.isUltraShort ? '#d32f2f' : '#1976d2';

    trailSegments.forEach((seg) => {
      L.polyline(seg, {
        color: activeColor,
        weight: 6,
        opacity: 0.3,
        interactive: false,
      }).addTo(activeTrailGroup);
      L.polyline(seg, {
        color: isDarkRef.current ? '#ffffff' : activeColor,
        weight: 2.4,
        opacity: 0.95,
        interactive: false,
      }).addTo(activeTrailGroup);
    });

    const { lat, lng, bearing } = getPlaneStateOnArc(activeFlight.from, activeFlight.to, legT);
    const icon = createPlaneDivIcon(activeColor, bearing, isDarkRef.current);

    if (!planeMarkerRef.current) {
      planeMarkerRef.current = L.marker([lat, lng], {
        icon,
        zIndexOffset: 1000,
        interactive: false,
      }).addTo(map);
    } else {
      planeMarkerRef.current.setLatLng([lat, lng]);
      planeMarkerRef.current.setIcon(icon);
    }

    if (followPlaneRef.current) {
      map.panTo([lat, lng], { animate: false });
    }
  };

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
          const multiYearFactor = yearFilter === 'all' ? 0.58 : 1;
          const legDurationSec =
            (0.95 + Math.min(1.4, activeFlight.distanceKm / 9000)) * multiYearFactor;
          const deltaProgress = (dt * speedRef.current) / legDurationSec;

          progressRef.current = Math.max(
            0,
            Math.min(flights.length, clampedProg + deltaProgress)
          );
          paintFrame(progressRef.current);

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

      rafId = requestAnimationFrame(tick);
    };

    paintFrame(progressRef.current);
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flights, yearFilter, celebrity.accentColor]);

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
      lastRenderedCompletedCountRef.current = -1;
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
    lastRenderedCompletedCountRef.current = -1;
    setProgress(0);
    setIsPlaying(true);
    isPlayingRef.current = true;
    paintFrame(0);
  };

  const handleShowAll = () => {
    progressRef.current = flights.length;
    setProgress(flights.length);
    setIsPlaying(false);
    isPlayingRef.current = false;
    paintFrame(flights.length);
    fitMapToFlights();
  };

  const handleScrub = (val: number) => {
    progressRef.current = val;
    setProgress(val);
    paintFrame(val);
  };

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(speed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setSpeed(next);
  };

  const isFinished = progress >= flights.length && flights.length > 0;

  return (
    <Paper elevation={2} sx={{ borderRadius: 3, overflow: 'hidden' }}>
      {/* Map Canvas Container */}
      <Box sx={{ position: 'relative', height: { xs: 480, sm: 540, lg: 580 }, width: '100%' }}>
        <Box ref={mapContainerRef} sx={{ height: '100%', width: '100%', zIndex: 0 }} />

        {/* TOP-LEFT HUD: Star & Aircraft Card */}
        <Paper
          elevation={4}
          sx={{
            position: 'absolute',
            top: 14,
            left: 14,
            zIndex: 500,
            px: 1.75,
            py: 1.25,
            maxWidth: { xs: 'calc(100% - 28px)', sm: 370 },
            backdropFilter: 'blur(8px)',
            bgcolor: isDark ? 'rgba(30, 30, 30, 0.9)' : 'rgba(255, 255, 255, 0.92)',
          }}
        >
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <Avatar
              sx={{
                width: 38,
                height: 38,
                bgcolor: celebrity.accentColor,
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              {celebrity.initials}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography variant="subtitle1" noWrap sx={{ fontWeight: 700 }}>
                  {celebrity.name}
                </Typography>
                <Chip
                  label={yearFilter === 'all' ? '2022–2026' : yearFilter}
                  size="small"
                  color="primary"
                  sx={{ height: 20, fontSize: 11, fontFamily: 'Roboto Mono' }}
                />
              </Stack>
              <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: 'text.secondary' }}>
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

        {/* TOP-RIGHT HUD: Live Ticking Counters */}
        <Paper
          elevation={4}
          sx={{
            position: 'absolute',
            top: 14,
            right: 14,
            zIndex: 500,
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
              variant="overline"
              color="text.secondary"
              sx={{ fontSize: 10, lineHeight: 1.2, display: 'block' }}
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
              variant="overline"
              color="text.secondary"
              sx={{ fontSize: 10, lineHeight: 1.2, display: 'block' }}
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
              variant="overline"
              color="text.secondary"
              sx={{ fontSize: 10, lineHeight: 1.2, display: 'block' }}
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
              variant="overline"
              color="text.secondary"
              sx={{ fontSize: 10, lineHeight: 1.2, display: 'block' }}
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
              bottom: 14,
              left: 14,
              right: { xs: 56, sm: 'auto' },
              maxWidth: { sm: 420 },
              zIndex: 500,
              px: 2,
              py: 1.5,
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
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography variant="caption" className="font-mono-num" sx={{ fontWeight: 700 }}>
                  {formatDateFR(focusedFlight.date)}
                </Typography>
                {selectedFlightId && (
                  <Chip
                    label="Vol sélectionné"
                    size="small"
                    color="warning"
                    sx={{ height: 18, fontSize: 10 }}
                  />
                )}
              </Stack>

              {focusedFlight.isUltraShort && (
                <Chip
                  icon={<WarningAmberIcon sx={{ fontSize: 13 }} />}
                  label="Vol ultra-court"
                  size="small"
                  color="error"
                  variant="outlined"
                  sx={{ height: 20, fontSize: 10 }}
                />
              )}
            </Stack>

            <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 0.5 }}>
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
              sx={{ display: 'block', mt: 0.25 }}
            >
              {focusedFlight.note}
            </Typography>

            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              className="font-mono-num"
              sx={{ flexWrap: 'wrap', mt: 0.75 }}
            >
              <Typography variant="caption" color="text.secondary">
                {formatNumberFR(focusedFlight.distanceKm)} km
              </Typography>
              <Typography variant="caption" color="text.secondary">
                · {formatDuration(focusedFlight.durationMin)}
              </Typography>
              <Typography variant="caption" color="warning.main" sx={{ fontWeight: 700 }}>
                · {formatNumberFR(getFlightCo2(focusedFlight, includeNonCo2), 1)} t CO₂
              </Typography>
              <Typography variant="caption" color="error.main" sx={{ fontWeight: 600 }}>
                · ≈ {formatFrenchEquivalent(getFlightCo2(focusedFlight, includeNonCo2))} d’un
                Français
              </Typography>
            </Stack>
          </Paper>
        )}
      </Box>

      <Divider />

      {/* PLAYBACK CONTROL BAR */}
      <Box sx={{ px: 2.5, py: 1.5, bgcolor: 'background.paper' }}>
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            size="small"
            startIcon={isPlaying ? <PauseIcon /> : <PlayArrowIcon />}
            onClick={handleTogglePlay}
          >
            {isPlaying ? 'Pause' : isFinished ? 'Relancer' : 'Lecture'}
          </Button>

          <Button
            variant="outlined"
            size="small"
            startIcon={<ReplayIcon />}
            onClick={handleRestart}
          >
            Rejouer
          </Button>

          <Tooltip title="Changer la vitesse d'animation">
            <Button
              variant="outlined"
              size="small"
              startIcon={<FastForwardIcon />}
              onClick={cycleSpeed}
              className="font-mono-num"
            >
              {speed}×
            </Button>
          </Tooltip>

          {/* MUI Slider for timeline */}
          <Stack
            direction="row"
            spacing={2}
            sx={{ alignItems: 'center', flex: 1, minWidth: 180, px: 1 }}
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
              sx={{ minWidth: 46, textAlign: 'right' }}
            >
              {Math.min(flights.length, Math.floor(progress))}/{flights.length}
            </Typography>
          </Stack>

          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<VisibilityIcon />}
              onClick={handleShowAll}
            >
              Tout voir
            </Button>

            <Button
              variant={followPlane ? 'contained' : 'outlined'}
              size="small"
              color={followPlane ? 'primary' : 'inherit'}
              startIcon={<MyLocationIcon />}
              onClick={() => setFollowPlane((v) => !v)}
            >
              Suivre
            </Button>

            <Tooltip title="Recentrer sur tous les trajets">
              <IconButton
                size="small"
                onClick={() => {
                  setFollowPlane(false);
                  fitMapToFlights();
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
          spacing={1.5}
          useFlexGap
          sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
        >
          <Stack direction="row" spacing={2.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
              <Box sx={{ width: 16, height: 3, borderRadius: 1, bgcolor: celebrity.accentColor }} />
              <Typography variant="caption" color="text.secondary">
                Trajet moyen / long-courrier
              </Typography>
            </Stack>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
              <Box sx={{ width: 16, height: 0, borderTop: '2px dashed #d32f2f' }} />
              <Typography variant="caption" color="text.secondary">
                Vol ultra-court (&lt; 500 km)
              </Typography>
            </Stack>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'warning.main' }} />
              <Typography variant="caption" color="text.secondary">
                Trajet sélectionné (cliquez sur une courbe ou ligne du tableau)
              </Typography>
            </Stack>
          </Stack>
          <Typography variant="caption" color="text.disabled">
            Astuce : survolez ou cliquez un trajet sur la carte pour ses détails
          </Typography>
        </Stack>
      </Box>
    </Paper>
  );
};
