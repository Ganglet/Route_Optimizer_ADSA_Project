import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { LatLng, MapScenario, GraphData } from '../types';

interface Props {
  scenario: MapScenario;
  pointA: LatLng | null;
  pointB: LatLng | null;
  routes: LatLng[][];          // All OSRM alternatives — drawn grey
  activePath: LatLng[];        // A* optimal path — drawn blue (empty until Start clicked)
  vehiclePosition: LatLng | null;
  graphData: GraphData | null;
  blockedEdgeKey: string | null;
  trafficEdgeKeys: string[];
  exploredNodes: LatLng[];
  clickMode: 'A' | 'B' | null;
  onMapClick: (pos: LatLng) => void;
}

function toLL(p: LatLng): L.LatLngExpression {
  return [p.lat, p.lng];
}

function pinIcon(label: string, color: string): L.DivIcon {
  return L.divIcon({
    html: `<div style="
      width:32px;height:32px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);
      background:${color};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4);
      display:flex;align-items:center;justify-content:center;">
      <span style="transform:rotate(45deg);color:#fff;font-weight:700;font-size:13px;line-height:1;">${label}</span>
    </div>`,
    className: '',
    iconSize:   [32, 32],
    iconAnchor: [16, 32],
  });
}

const vehicleIcon = L.divIcon({
  html: `<div style="font-size:22px;line-height:1;transform:translate(-50%,-50%);
    filter:drop-shadow(0 1px 4px rgba(0,0,0,.6));">&#128663;</div>`,
  className: '',
  iconSize:   [32, 32],
  iconAnchor: [16, 16],
});

export default function MapView({
  scenario,
  pointA,
  pointB,
  routes,
  activePath,
  vehiclePosition,
  graphData,
  blockedEdgeKey,
  trafficEdgeKeys,
  exploredNodes,
  clickMode,
  onMapClick,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef       = useRef<L.Map | null>(null);

  // Layer refs
  const routeLayersRef    = useRef<L.Polyline[]>([]);
  const activeLayerRef    = useRef<L.Polyline | null>(null);
  const blockedLayerRef   = useRef<L.Polyline | null>(null);
  const trafficLayersRef  = useRef<L.Polyline[]>([]);
  const exploredLayersRef = useRef<L.CircleMarker[]>([]);
  const vehicleRef        = useRef<L.Marker | null>(null);
  const markerARef        = useRef<L.Marker | null>(null);
  const markerBRef        = useRef<L.Marker | null>(null);

  // Stable ref for click callback (avoids re-registering on every render)
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;
  const clickModeRef = useRef(clickMode);
  clickModeRef.current = clickMode;

  // ── Map init ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [scenario.center.lat, scenario.center.lng],
      zoom: scenario.zoom,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (clickModeRef.current) {
        onMapClickRef.current({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    });

    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Pan/zoom on scenario change ──────────────────────────────────────────
  useEffect(() => {
    mapRef.current?.setView(
      [scenario.center.lat, scenario.center.lng],
      scenario.zoom,
      { animate: true },
    );
  }, [scenario]);

  // ── Crosshair cursor when in click mode ──────────────────────────────────
  useEffect(() => {
    const container = mapRef.current?.getContainer();
    if (!container) return;
    container.style.cursor = clickMode ? 'crosshair' : '';
  }, [clickMode]);

  // ── Point A marker ───────────────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markerARef.current?.remove();
    markerARef.current = null;
    if (!pointA) return;
    markerARef.current = L.marker(toLL(pointA), {
      icon: pinIcon('A', '#22c55e'),
      zIndexOffset: 1000,
    }).addTo(map).bindTooltip('Start', { permanent: false, direction: 'top' });
  }, [pointA]);

  // ── Point B marker ───────────────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markerBRef.current?.remove();
    markerBRef.current = null;
    if (!pointB) return;
    markerBRef.current = L.marker(toLL(pointB), {
      icon: pinIcon('B', '#ef4444'),
      zIndexOffset: 1000,
    }).addTo(map).bindTooltip('Destination', { permanent: false, direction: 'top' });
  }, [pointB]);

  // ── OSRM alternative routes (grey dashed) ────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    routeLayersRef.current.forEach(l => l.remove());
    routeLayersRef.current = [];
    routes.forEach(route => {
      const line = L.polyline(route.map(toLL), {
        color: '#6b7280',
        weight: 4,
        opacity: 0.45,
        dashArray: '8 6',
      }).addTo(map);
      routeLayersRef.current.push(line);
    });
  }, [routes]);

  // ── Active A* path (blue) — empty until Start is clicked ─────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    activeLayerRef.current?.remove();
    activeLayerRef.current = null;
    if (!activePath.length) return;
    activeLayerRef.current = L.polyline(activePath.map(toLL), {
      color: '#3b82f6',
      weight: 6,
      opacity: 0.9,
    }).addTo(map);
  }, [activePath]);

  // ── Blocked segment (red) ────────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    blockedLayerRef.current?.remove();
    blockedLayerRef.current = null;
    if (!blockedEdgeKey || !graphData) return;
    const [fromId, toId] = blockedEdgeKey.split('__');
    const fromPos = graphData.nodes.get(fromId)?.position;
    const toPos   = graphData.nodes.get(toId)?.position;
    if (!fromPos || !toPos) return;
    blockedLayerRef.current = L.polyline([toLL(fromPos), toLL(toPos)], {
      color: '#ef4444',
      weight: 8,
      opacity: 0.9,
      dashArray: '6 4',
    }).addTo(map);
  }, [blockedEdgeKey, graphData]);

  // ── Traffic segments (amber) ─────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    trafficLayersRef.current.forEach(l => l.remove());
    trafficLayersRef.current = [];
    if (!trafficEdgeKeys.length || !graphData) return;

    const seen = new Set<string>();
    for (const key of trafficEdgeKeys) {
      if (seen.has(key)) continue;
      seen.add(key);
      const parts = key.split('__');
      if (parts.length !== 2) continue;
      const fromPos = graphData.nodes.get(parts[0])?.position;
      const toPos   = graphData.nodes.get(parts[1])?.position;
      if (!fromPos || !toPos) continue;
      trafficLayersRef.current.push(
        L.polyline([toLL(fromPos), toLL(toPos)], {
          color: '#f59e0b',
          weight: 7,
          opacity: 0.85,
        }).addTo(map),
      );
    }
  }, [trafficEdgeKeys, graphData]);

  // ── A* explored nodes (green dots, shown briefly after reroute) ──────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    exploredLayersRef.current.forEach(c => c.remove());
    exploredLayersRef.current = [];
    if (!exploredNodes.length) return;
    exploredNodes.forEach(pos => {
      exploredLayersRef.current.push(
        L.circleMarker(toLL(pos), {
          radius: 4,
          color: '#10b981',
          fillColor: '#10b981',
          fillOpacity: 0.75,
          weight: 1,
        }).addTo(map!),
      );
    });
  }, [exploredNodes]);

  // ── Vehicle marker ───────────────────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!vehiclePosition) {
      vehicleRef.current?.remove();
      vehicleRef.current = null;
      return;
    }
    if (!vehicleRef.current) {
      vehicleRef.current = L.marker(toLL(vehiclePosition), {
        icon: vehicleIcon,
        zIndexOffset: 2000,
      }).addTo(map);
    } else {
      vehicleRef.current.setLatLng(toLL(vehiclePosition));
    }
  }, [vehiclePosition]);

  return <div ref={containerRef} className="w-full h-full" />;
}
