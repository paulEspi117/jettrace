import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, GeoJsonObject } from 'geojson';
import worldAtlas from 'world-atlas/countries-110m.json';
import {
  Play,
  Pause,
  RotateCcw,
  FastForward,
  Crosshair,
  Eye,
  Plane,
  AlertTriangle,
  Maximize2,
} from 'lucide-react';
import type { Celebrity, Flight, YearFilter } from '../types';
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
  selectedFlightId: string | null;
  onSelectFlight: (flightId: string | null) => void;
  animationKey: number;
}

const SPEEDS = [1, 2, 4, 8];

function createPlaneDivIcon(color: string, bearing: number): L.DivIcon {
  const html = `
    <div style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;--jet-color:${color};">
      <svg
        class="jet-icon-svg"
        width="26"
        height="26"
        viewBox="0 0 24 24"
        fill="#ffffff"
        style="transform: rotate(${bearing.toFixed(1)}deg);"
      >
        <path d="M12 2L14.2 9.2L21 12.2V14.2L14.2 12.6L13.8 18.2L16.5 20V21.5L12 20.3L7.5 21.5V20L10.2 18.2L9.8 12.6L3 14.2V12.2L9.8 9.2L12 2Z" stroke="${color}" stroke-width="0.7"/>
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
  selectedFlightId,
  onSelectFlight,
  animationKey,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const completedGroupRef = useRef<L.LayerGroup | null>(null);
  const activeTrailGroupRef = useRef<L.LayerGroup | null>(null);
  const highlightGroupRef = useRef<L.LayerGroup | null>(null);
  const airportsGroupRef = useRef<L.LayerGroup | null>(null);
  const planeMarkerRef = useRef<L.Marker | null>(null);

  // Animation state
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(2);
  const [followPlane, setFollowPlane] = useState(false);
  const [progress, setProgress] = useState(0); // [0, flights.length]

  const progressRef = useRef(0);
  const isPlayingRef = useRef(true);
  const speedRef = useRef(speed);
  const followPlaneRef = useRef(followPlane);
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

  // Precompute full geodesic arcs for all flights
  const flightArcs = useMemo(() => {
    return flights.map((f) => getGreatCircleSegments(f.from, f.to, 56, 1));
  }, [flights]);

  // Initialize Leaflet map once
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

    // Dedicated bottom pane for vector continents & radar graticule
    const basemapPane = map.createPane('basemapPane');
    basemapPane.style.zIndex = '200';
    basemapPane.style.pointerEvents = 'none';

    // Subtle aviation radar graticule (lat/lng grid lines)
    const graticuleGroup = L.layerGroup().addTo(map);
    for (let lat = -60; lat <= 60; lat += 30) {
      L.polyline(
        [
          [lat, -180],
          [lat, 180],
        ],
        {
          pane: 'basemapPane',
          color: lat === 0 ? '#38bdf8' : '#64748b',
          weight: lat === 0 ? 0.9 : 0.55,
          opacity: lat === 0 ? 0.16 : 0.1,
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
          color: '#64748b',
          weight: 0.55,
          opacity: 0.1,
          interactive: false,
        }
      ).addTo(graticuleGroup);
    }

    // Crisp vector world landmasses from Natural Earth (100% offline / zero API key)
    const topology = worldAtlas as unknown as Topology<{
      countries: GeometryCollection;
    }>;
    const countriesGeo = feature(
      topology,
      topology.objects.countries
    ) as unknown as FeatureCollection;

    L.geoJSON(countriesGeo as GeoJsonObject, {
      pane: 'basemapPane',
      interactive: false,
      style: {
        fillColor: '#121f38',
        fillOpacity: 0.95,
        color: '#283e66',
        weight: 0.85,
        opacity: 0.9,
      },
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

  // Helper to fit map bounds nicely around current flights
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

  // Reset & auto-launch animation whenever star, year, or animationKey changes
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

  // Render completed arcs + airport beacons whenever completed count changes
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
      const strokeColor = f.isUltraShort ? '#fb7185' : celebrity.accentColor;

      segments.forEach((seg) => {
        // Subtle glow under-stroke
        L.polyline(seg, {
          color: strokeColor,
          weight: isSelected ? 6 : 4,
          opacity: isSelected ? 0.45 : 0.16,
          interactive: false,
        }).addTo(completedGroup);

        // Crisp core arc
        const line = L.polyline(seg, {
          color: isSelected ? '#fde047' : strokeColor,
          weight: isSelected ? 3 : 1.75,
          opacity: isSelected ? 1 : 0.72,
          dashArray: f.isUltraShort ? '4 5' : undefined,
        });

        const co2Val = getFlightCo2(f, includeNonCo2);
        line.bindTooltip(
          `<div class="space-y-0.5">
            <div class="font-semibold text-white">${f.from.code} → ${f.to.code} <span class="text-slate-400 font-normal">(${formatDateFR(f.date)})</span></div>
            <div class="text-slate-300">${f.from.city} → ${f.to.city}</div>
            <div class="text-xs text-sky-300 font-mono">${formatNumberFR(f.distanceKm)} km · ${formatDuration(f.durationMin)} · ${formatNumberFR(co2Val, 1)} t CO₂</div>
            <div class="text-[11px] text-slate-400 italic">${f.note}</div>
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

    // Also show departure airport of currently flying leg
    if (completedCount < flights.length) {
      const activeFlight = flights[completedCount];
      if (!airportVisits.has(activeFlight.from.code)) {
        airportVisits.set(activeFlight.from.code, { airport: activeFlight.from, count: 1 });
      }
    }

    airportVisits.forEach(({ airport, count }) => {
      const radius = Math.min(7.5, 3 + Math.sqrt(count) * 1.4);
      const marker = L.circleMarker([airport.lat, airport.lng], {
        radius,
        color: '#ffffff',
        weight: 1.2,
        fillColor: celebrity.accentColor,
        fillOpacity: 0.9,
      });

      marker.bindTooltip(
        `<div>
          <div class="font-semibold text-white">${airport.code} — ${airport.city}</div>
          <div class="text-[11px] text-slate-400">${airport.name} (${airport.country})</div>
          <div class="text-[11px] text-sky-300 mt-0.5">${count} mouvement${count > 1 ? 's' : ''} observé${count > 1 ? 's' : ''}</div>
        </div>`,
        { className: 'jettrace-tooltip', direction: 'top', offset: [0, -6] }
      );
      marker.addTo(airportsGroup);
    });
  };

  // Re-render completed layer if includeNonCo2 or selectedFlightId changes
  useEffect(() => {
    const completedCount = Math.min(flights.length, Math.floor(progressRef.current));
    renderCompletedAndAirports(completedCount);
    lastRenderedCompletedCountRef.current = completedCount;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [includeNonCo2, selectedFlightId, flights, celebrity.accentColor]);

  // Highlight selected flight explicitly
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
        color: '#fde047',
        weight: 7,
        opacity: 0.35,
        interactive: false,
      }).addTo(hlGroup);
      L.polyline(seg, {
        color: '#fef08a',
        weight: 3,
        opacity: 1,
        interactive: false,
      }).addTo(hlGroup);
    });

    [f.from, f.to].forEach((ap) => {
      L.circleMarker([ap.lat, ap.lng], {
        radius: 9,
        color: '#fde047',
        weight: 2,
        fillColor: '#fde047',
        fillOpacity: 0.35,
        interactive: false,
      }).addTo(hlGroup);
    });
  }, [selectedFlightId, flights, flightArcs]);

  // Helper to paint the current frame for any progress value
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
      // Finished all flights — remove flying plane
      if (planeMarkerRef.current) {
        map.removeLayer(planeMarkerRef.current);
        planeMarkerRef.current = null;
      }
      return;
    }

    const activeFlight = flights[completedCount];
    const legT = clamped - completedCount;

    // Draw partial active glowing trail
    const trailSegments = getGreatCircleSegments(
      activeFlight.from,
      activeFlight.to,
      44,
      Math.max(0.01, legT)
    );
    const activeColor = activeFlight.isUltraShort ? '#fb7185' : '#38bdf8';

    trailSegments.forEach((seg) => {
      L.polyline(seg, {
        color: activeColor,
        weight: 6,
        opacity: 0.32,
        interactive: false,
      }).addTo(activeTrailGroup);
      L.polyline(seg, {
        color: '#ffffff',
        weight: 2.2,
        opacity: 0.95,
        interactive: false,
      }).addTo(activeTrailGroup);
    });

    // Update animated jet icon
    const { lat, lng, bearing } = getPlaneStateOnArc(activeFlight.from, activeFlight.to, legT);
    const icon = createPlaneDivIcon(activeColor, bearing);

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

  // Main requestAnimationFrame loop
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
          // Scale leg duration naturally with distance, slightly faster when viewing 5-year span
          const multiYearFactor = yearFilter === 'all' ? 0.58 : 1;
          const legDurationSec =
            (0.95 + Math.min(1.4, activeFlight.distanceKm / 9000)) * multiYearFactor;
          const deltaProgress = (dt * speedRef.current) / legDurationSec;

          progressRef.current = Math.max(
            0,
            Math.min(flights.length, clampedProg + deltaProgress)
          );
          paintFrame(progressRef.current);

          // Sync React HUD state at ~24fps to avoid excessive React re-renders while map stays 60fps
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

  // Derived HUD metrics computed smoothly from `progress`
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
    <section className="relative rounded-2xl border border-slate-800/90 bg-[#080d19] shadow-2xl shadow-black/50 overflow-hidden">
      {/* Map Canvas Container */}
      <div className="relative h-[500px] sm:h-[560px] lg:h-[600px] w-full">
        <div ref={mapContainerRef} className="h-full w-full z-0" />

        {/* Subtle radial edge vignette */}
        <div className="pointer-events-none absolute inset-0 z-[400] shadow-[inset_0_0_90px_rgba(6,10,19,0.7)]" />

        {/* TOP-LEFT HUD: Star & Aircraft Info */}
        <div className="pointer-events-auto absolute top-3.5 left-3.5 z-[500] max-w-[calc(100%-28px)] sm:max-w-sm">
          <div className="rounded-xl border border-slate-700/60 bg-[#080d1a]/88 px-3.5 py-2.5 backdrop-blur-md shadow-xl">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white shadow-inner"
                style={{
                  background: `linear-gradient(135deg, ${celebrity.accentColor}, #0f172a)`,
                }}
              >
                {celebrity.initials}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate font-display text-sm sm:text-base font-bold text-white">
                    {celebrity.name}
                  </h2>
                  <span className="rounded-full bg-slate-800/90 px-2 py-0.5 font-mono-num text-[11px] font-semibold text-sky-300 border border-sky-500/30">
                    {yearFilter === 'all' ? '2022–2026' : yearFilter}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                  <Plane className="h-3 w-3 text-slate-400 shrink-0" />
                  <span className="truncate">{celebrity.aircraft.model}</span>
                  <span className="text-slate-600">·</span>
                  <span className="font-mono-num text-slate-300">{celebrity.aircraft.tailNumber}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* TOP-RIGHT HUD: Live Ticking Counters */}
        <div className="pointer-events-auto absolute top-3.5 right-3.5 z-[500] hidden md:flex items-center gap-2">
          <div className="rounded-xl border border-slate-700/60 bg-[#080d1a]/88 px-3.5 py-2 backdrop-blur-md shadow-xl flex items-center gap-4">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Vols</div>
              <div className="font-mono-num text-sm font-bold text-white">
                {Math.min(flights.length, Math.ceil(progress))}
                <span className="text-slate-500 font-normal"> / {flights.length}</span>
              </div>
            </div>
            <div className="h-7 w-px bg-slate-800" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Distance</div>
              <div className="font-mono-num text-sm font-bold text-sky-300">
                {formatNumberFR(liveStats.distanceKm)} km
              </div>
            </div>
            <div className="h-7 w-px bg-slate-800" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                CO₂ {includeNonCo2 ? 'éq.' : 'direct'}
              </div>
              <div className="font-mono-num text-sm font-bold text-amber-400">
                {formatNumberFR(liveStats.co2Tonnes, 1)} t
              </div>
            </div>
            <div className="h-7 w-px bg-slate-800" />
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Éq. Français</div>
              <div className="font-mono-num text-sm font-bold text-rose-400">
                {formatNumberFR(liveStats.frenchYears, 1)} ans
              </div>
            </div>
          </div>
        </div>

        {/* EMPTY STATE OVERLAY when a custom star has 0 flights for a specific year */}
        {flights.length === 0 && (
          <div className="pointer-events-none absolute inset-0 z-[480] flex items-center justify-center p-4">
            <div className="rounded-2xl border border-slate-700/70 bg-[#080d1a]/92 px-5 py-4 text-center backdrop-blur-md shadow-2xl max-w-sm">
              <p className="font-display text-sm font-bold text-white">
                Aucun vol enregistré pour {celebrity.name} en {yearFilter}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Sélectionnez une autre année, cliquez sur « 2022–2026 (Tout) », ou modifiez cette
                personnalité pour ajouter des trajets.
              </p>
            </div>
          </div>
        )}

        {/* BOTTOM-LEFT FLOATING CARD: Active or Selected Flight Leg */}
        {focusedFlight && (
          <div className="pointer-events-auto absolute bottom-4 left-3.5 right-14 sm:right-auto sm:max-w-md z-[500]">
            <div
              className={`rounded-xl border px-3.5 py-2.5 backdrop-blur-md shadow-2xl transition-colors ${
                selectedFlightId
                  ? 'border-yellow-400/60 bg-[#0b1020]/95'
                  : 'border-slate-700/60 bg-[#080d1a]/90'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${
                      selectedFlightId
                        ? 'bg-yellow-400'
                        : isFinished
                        ? 'bg-emerald-400'
                        : 'bg-sky-400 animate-pulse'
                    }`}
                  />
                  <span className="font-mono-num font-semibold text-slate-200">
                    {formatDateFR(focusedFlight.date)}
                  </span>
                  {selectedFlightId && (
                    <span className="rounded bg-yellow-400/15 px-1.5 py-0.5 text-[10px] font-medium text-yellow-300">
                      Vol sélectionné
                    </span>
                  )}
                </div>

                {focusedFlight.isUltraShort && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 border border-rose-500/40 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                    <AlertTriangle className="h-2.5 w-2.5" />
                    Vol ultra-court
                  </span>
                )}
              </div>

              <div className="mt-1 flex items-center gap-2 text-sm font-bold text-white">
                <span className="font-mono-num text-sky-300">{focusedFlight.from.code}</span>
                <span className="text-slate-400 font-normal text-xs truncate">
                  {focusedFlight.from.city}
                </span>
                <span className="text-slate-500">→</span>
                <span className="font-mono-num text-amber-300">{focusedFlight.to.code}</span>
                <span className="text-slate-400 font-normal text-xs truncate">
                  {focusedFlight.to.city}
                </span>
              </div>

              <div className="mt-1 text-xs text-slate-300/90 line-clamp-1">{focusedFlight.note}</div>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-num text-slate-400">
                <span>{formatNumberFR(focusedFlight.distanceKm)} km</span>
                <span>·</span>
                <span>{formatDuration(focusedFlight.durationMin)}</span>
                <span>·</span>
                <span className="text-amber-300 font-semibold">
                  {formatNumberFR(getFlightCo2(focusedFlight, includeNonCo2), 1)} t CO₂
                </span>
                <span>·</span>
                <span className="text-rose-300">
                  ≈ {formatFrenchEquivalent(getFlightCo2(focusedFlight, includeNonCo2))} d’un Français
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* PLAYBACK CONTROL BAR */}
      <div className="border-t border-slate-800/90 bg-[#0a101f] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Play / Pause */}
          <button
            onClick={handleTogglePlay}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition cursor-pointer shadow-lg shadow-sky-500/20"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5 fill-current" />
                Pause
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                {isFinished ? 'Relancer' : 'Lecture'}
              </>
            )}
          </button>

          {/* Restart */}
          <button
            onClick={handleRestart}
            title="Rejouer l'animation depuis le début"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Rejouer</span>
          </button>

          {/* Speed Selector */}
          <button
            onClick={cycleSpeed}
            title="Changer la vitesse d'animation"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 px-2.5 py-2 font-mono-num text-xs font-semibold text-sky-300 hover:bg-slate-800 transition cursor-pointer"
          >
            <FastForward className="h-3.5 w-3.5" />
            {speed}×
          </button>

          {/* Timeline Scrubber */}
          <div className="flex flex-1 items-center gap-3 min-w-[180px]">
            <input
              type="range"
              min={0}
              max={Math.max(1, flights.length)}
              step={0.02}
              value={progress}
              onChange={(e) => handleScrub(parseFloat(e.target.value))}
              className="timeline-slider w-full"
              aria-label="Chronologie des vols"
            />
            <span className="shrink-0 font-mono-num text-xs text-slate-400 w-16 text-right">
              {Math.min(flights.length, Math.floor(progress))}/{flights.length}
            </span>
          </div>

          {/* Action Toggles */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleShowAll}
              title="Afficher tous les trajets instantanément"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Tout voir</span>
            </button>

            <button
              onClick={() => setFollowPlane((v) => !v)}
              title="Suivre automatiquement le jet avec la caméra"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition cursor-pointer ${
                followPlane
                  ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
                  : 'border-slate-700/80 bg-slate-800/60 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Suivre</span>
            </button>

            <button
              onClick={() => {
                setFollowPlane(false);
                fitMapToFlights();
              }}
              title="Recentrer sur l'ensemble des trajets"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/60 px-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Legend Row */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2 text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-0.5 w-4 rounded"
                style={{ backgroundColor: celebrity.accentColor }}
              />
              Trajet moyen / long-courrier
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-rose-400" />
              Vol ultra-court (&lt; 500 km)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-yellow-300" />
              Trajet sélectionné (cliquez sur une courbe ou ligne du tableau)
            </span>
          </div>
          <div className="text-slate-500">
            Astuce : survolez ou cliquez un trajet sur la carte pour ses détails
          </div>
        </div>
      </div>
    </section>
  );
};
