import { useState, useRef, useCallback } from 'react';
import { MapScenario, LatLng, SimState, AlgorithmStats, GraphData } from '../types';
import { buildGraph, setEdgeMultiplier, resetAllMultipliers, haversine, edgeKey } from '../algorithms/Graph';
import { runAStar } from '../algorithms/AStar';

const TICK_MS = 50;
const BASE_KM_PER_TICK = 0.004; // km per tick at 1x speed
const TRAFFIC_MULTIPLIER = 3.5;
const TRAFFIC_LOOKAHEAD = 6;

async function fetchOSRM(a: LatLng, b: LatLng): Promise<LatLng[][]> {
  const url =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${a.lng},${a.lat};${b.lng},${b.lat}` +
    `?alternatives=3&overview=full&geometries=geojson`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`OSRM error: ${res.status}`);
  const data = await res.json();
  if (!data.routes?.length) throw new Error('No routes returned by OSRM.');
  return (data.routes as { geometry: { coordinates: [number, number][] } }[]).map(r =>
    r.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
  );
}

export interface SimulationHook {
  simState: SimState;
  pointA: LatLng | null;
  pointB: LatLng | null;
  routes: LatLng[][];
  graphData: GraphData | null;
  currentPath: string[];
  vehiclePosition: LatLng | null;
  stats: AlgorithmStats | null;
  exploredNodes: LatLng[];
  blockedEdgeKey: string | null;
  trafficEdgeKeys: string[];
  speedMultiplier: number;
  error: string | null;

  initializePoints: (a: LatLng, b: LatLng) => Promise<void>;
  loadScenario: (scenario: MapScenario) => Promise<void>;
  startSimulation: () => void;
  pauseSimulation: () => void;
  resetSimulation: () => void;
  applyRoadblock: () => boolean;
  applyTrafficWeights: () => void;
  rerouteFromTraffic: () => boolean;
  applyAccident: () => boolean;
  clearObstacles: () => void;
  setSpeedMultiplier: (m: number) => void;
}

export function useSimulation(): SimulationHook {
  // ── UI state ──────────────────────────────────────────────────────────────
  const [simState,        setSimState]        = useState<SimState>('idle');
  const [pointA,          setPointA]          = useState<LatLng | null>(null);
  const [pointB,          setPointB]          = useState<LatLng | null>(null);
  const [routes,          setRoutes]          = useState<LatLng[][]>([]);
  const [graphData,       setGraphData]       = useState<GraphData | null>(null);
  const [currentPath,     setCurrentPath]     = useState<string[]>([]);
  const [vehiclePosition, setVehiclePos]      = useState<LatLng | null>(null);
  const [stats,           setStats]           = useState<AlgorithmStats | null>(null);
  const [exploredNodes,   setExploredNodes]   = useState<LatLng[]>([]);
  const [blockedEdgeKey,  setBlockedEdgeKey]  = useState<string | null>(null);
  const [trafficEdgeKeys, setTrafficEdgeKeys] = useState<string[]>([]);
  const [speedMultiplier, setSpeedState]      = useState(2);
  const [error,           setError]           = useState<string | null>(null);

  // ── Animation refs — accessed directly in setInterval callback ────────────
  const intervalRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  const graphRef       = useRef<GraphData | null>(null);
  const pathRef        = useRef<string[]>([]);
  const nodeIdxRef     = useRef(0);
  const segProgRef     = useRef(0); // km traveled on current edge
  const speedRef       = useRef(2);
  const runningRef     = useRef(false);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const stopInterval = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // ── Tick (called every TICK_MS while simulation is running) ───────────────
  const tick = useCallback(() => {
    if (!runningRef.current) return;
    const graph = graphRef.current;
    const path  = pathRef.current;
    if (!graph || path.length < 2) return;

    const idx = nodeIdxRef.current;

    // Check if we've reached the end
    if (idx >= path.length - 1) {
      runningRef.current = false;
      stopInterval();
      setSimState('finished');
      const endPos = graph.nodes.get(path[path.length - 1])?.position ?? null;
      setVehiclePos(endPos);
      return;
    }

    const fromId  = path[idx];
    const toId    = path[idx + 1];
    const fromPos = graph.nodes.get(fromId)?.position;
    const toPos   = graph.nodes.get(toId)?.position;
    if (!fromPos || !toPos) return;

    const edgeLen = Math.max(haversine(fromPos, toPos), 0.0001);
    segProgRef.current += BASE_KM_PER_TICK * speedRef.current;

    // Advance through multiple edges if needed (high speed)
    while (segProgRef.current >= edgeLen && nodeIdxRef.current < path.length - 1) {
      segProgRef.current -= edgeLen;
      nodeIdxRef.current += 1;
      const nIdx = nodeIdxRef.current;
      if (nIdx >= path.length - 1) {
        runningRef.current = false;
        stopInterval();
        setSimState('finished');
        setVehiclePos(graph.nodes.get(path[path.length - 1])?.position ?? null);
        return;
      }
      const nFrom = graph.nodes.get(path[nIdx])?.position;
      const nTo   = graph.nodes.get(path[nIdx + 1])?.position;
      if (!nFrom || !nTo) break;
    }

    // Interpolate within current edge
    const curIdx  = nodeIdxRef.current;
    const curFrom = graph.nodes.get(path[curIdx])?.position;
    const curTo   = graph.nodes.get(path[curIdx + 1])?.position;
    if (!curFrom || !curTo) return;

    const curEdgeLen = Math.max(haversine(curFrom, curTo), 0.0001);
    const t = Math.min(segProgRef.current / curEdgeLen, 1);
    setVehiclePos({
      lat: curFrom.lat + (curTo.lat - curFrom.lat) * t,
      lng: curFrom.lng + (curTo.lng - curFrom.lng) * t,
    });
  }, [stopInterval]);

  // ── Core reroute helper — re-runs A* from a given node ───────────────────
  const rerouteFrom = useCallback((fromId: string): boolean => {
    const graph = graphRef.current;
    if (!graph) return false;

    const result = runAStar(graph, fromId, 'end');
    if (!result.path.length) return false;

    // Splice new path: keep everything up to and including current node,
    // then append the new A* path from there.
    const prefixEnd = nodeIdxRef.current;
    const prefix    = pathRef.current.slice(0, prefixEnd + 1);
    // result.path[0] === fromId, so slice(1) avoids duplication
    const newPath   = [...prefix, ...result.path.slice(1)];

    pathRef.current    = newPath;
    nodeIdxRef.current = prefixEnd;
    segProgRef.current = 0;

    setCurrentPath([...newPath]);
    setStats(result.stats);
    setExploredNodes(result.exploredPositions);
    setTimeout(() => setExploredNodes([]), 2000);
    return true;
  }, []);

  // ── Public API ────────────────────────────────────────────────────────────

  const initializePoints = useCallback(async (a: LatLng, b: LatLng) => {
    stopInterval();
    runningRef.current = false;

    setSimState('loading');
    setError(null);
    setPointA(a);
    setPointB(b);
    setRoutes([]);
    setGraphData(null);
    setCurrentPath([]);
    setVehiclePos(null);
    setStats(null);
    setBlockedEdgeKey(null);
    setTrafficEdgeKeys([]);
    setExploredNodes([]);

    pathRef.current    = [];
    nodeIdxRef.current = 0;
    segProgRef.current = 0;

    try {
      const rawRoutes = await fetchOSRM(a, b);
      const graph = buildGraph(rawRoutes, a, b);
      graphRef.current = graph;
      setRoutes(rawRoutes);
      setGraphData(graph);
      setSimState('ready');
    } catch (e) {
      setError((e as Error).message);
      setSimState('idle');
    }
  }, [stopInterval]);

  const loadScenario = useCallback(async (scenario: MapScenario) => {
    await initializePoints(scenario.start.position, scenario.end.position);
  }, [initializePoints]);

  const startSimulation = useCallback(() => {
    const graph = graphRef.current;
    if (!graph) return;

    if (pathRef.current.length === 0) {
      // First start: run A* now
      const result = runAStar(graph, 'start', 'end');
      if (!result.path.length) {
        setError('A* found no path between the selected points.');
        return;
      }
      pathRef.current    = result.path;
      nodeIdxRef.current = 0;
      segProgRef.current = 0;
      setCurrentPath([...result.path]);
      setStats(result.stats);
      setVehiclePos(graph.nodes.get('start')?.position ?? null);
    }

    // Start or resume animation
    runningRef.current = true;
    setSimState('running');
    stopInterval();
    intervalRef.current = setInterval(tick, TICK_MS);
  }, [tick, stopInterval]);

  const pauseSimulation = useCallback(() => {
    runningRef.current = false;
    stopInterval();
    setSimState('paused');
  }, [stopInterval]);

  const resetSimulation = useCallback(() => {
    stopInterval();
    runningRef.current = false;

    const graph = graphRef.current;
    if (graph) resetAllMultipliers(graph);

    pathRef.current    = [];
    nodeIdxRef.current = 0;
    segProgRef.current = 0;

    setCurrentPath([]);
    setStats(null);
    setBlockedEdgeKey(null);
    setTrafficEdgeKeys([]);
    setExploredNodes([]);
    setVehiclePos(null);
    setSimState('ready');
  }, [stopInterval]);

  const applyRoadblock = useCallback((): boolean => {
    const graph = graphRef.current;
    const path  = pathRef.current;
    const idx   = nodeIdxRef.current;
    if (!graph || path.length < idx + 2) return false;

    const fromId = path[idx];
    const toId   = path[idx + 1];

    // Block this edge in both directions
    setEdgeMultiplier(graph, fromId, toId, Infinity);
    setBlockedEdgeKey(edgeKey(fromId, toId));

    const found = rerouteFrom(fromId);
    return found;
  }, [rerouteFrom]);

  const applyTrafficWeights = useCallback((): void => {
    const graph = graphRef.current;
    const path  = pathRef.current;
    const idx   = nodeIdxRef.current;
    if (!graph || !path.length) return;

    const newKeys: string[] = [];
    const end = Math.min(idx + 1 + TRAFFIC_LOOKAHEAD, path.length - 1);
    for (let i = idx + 1; i < end; i++) {
      setEdgeMultiplier(graph, path[i], path[i + 1], TRAFFIC_MULTIPLIER);
      newKeys.push(edgeKey(path[i], path[i + 1]));
      newKeys.push(edgeKey(path[i + 1], path[i]));
    }
    setTrafficEdgeKeys(newKeys);
  }, []);

  const rerouteFromTraffic = useCallback((): boolean => {
    const idx    = nodeIdxRef.current;
    const fromId = pathRef.current[idx];
    if (!fromId) return false;
    return rerouteFrom(fromId);
  }, [rerouteFrom]);

  const applyAccident = useCallback((): boolean => {
    const graph = graphRef.current;
    const path  = pathRef.current;
    const idx   = nodeIdxRef.current;
    if (!graph || path.length < idx + 2) return false;

    // Block the next 2 nodes entirely (all their edges)
    const targets = [path[idx + 1]];
    if (idx + 2 < path.length) targets.push(path[idx + 2]);

    for (const nodeId of targets) {
      // Block all edges pointing TO this node
      for (const edges of Object.values(graph.adjacency)) {
        for (const edge of edges) {
          if (edge.to === nodeId) edge.dynamicMultiplier = Infinity;
        }
      }
      // Block all edges FROM this node
      for (const edge of graph.adjacency[nodeId] ?? []) {
        edge.dynamicMultiplier = Infinity;
      }
    }
    setBlockedEdgeKey(edgeKey(path[idx], path[idx + 1]));

    const fromId = path[idx];
    return rerouteFrom(fromId);
  }, [rerouteFrom]);

  const clearObstacles = useCallback(() => {
    const graph = graphRef.current;
    if (!graph) return;
    resetAllMultipliers(graph);
    setBlockedEdgeKey(null);
    setTrafficEdgeKeys([]);

    // Recompute from current position with cleared weights
    const fromId = pathRef.current[nodeIdxRef.current] ?? 'start';
    rerouteFrom(fromId);
  }, [rerouteFrom]);

  const setSpeedMultiplier = useCallback((m: number) => {
    speedRef.current = m;
    setSpeedState(m);
  }, []);

  return {
    simState,
    pointA,
    pointB,
    routes,
    graphData,
    currentPath,
    vehiclePosition,
    stats,
    exploredNodes,
    blockedEdgeKey,
    trafficEdgeKeys,
    speedMultiplier,
    error,
    initializePoints,
    loadScenario,
    startSimulation,
    pauseSimulation,
    resetSimulation,
    applyRoadblock,
    applyTrafficWeights,
    rerouteFromTraffic,
    applyAccident,
    clearObstacles,
    setSpeedMultiplier,
  };
}
