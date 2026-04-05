import { useState, useCallback, useEffect, useRef } from 'react';
import MapView from './components/MapView';
import ControlPanel from './components/ControlPanel';
import StatsPanel from './components/StatsPanel';
import ToastContainer from './components/Toast';
import { MAP_SCENARIOS } from './data/maps';
import { useSimulation } from './hooks/useSimulation';
import { MapScenario, ToastItem, LatLng } from './types';

let toastId = 0;

export default function App() {
  const [scenarioIdx,  setScenarioIdx]  = useState(0);
  const [toasts,       setToasts]       = useState<ToastItem[]>([]);
  const [clickMode,    setClickMode]    = useState<'A' | 'B' | null>(null);
  const [pendingA,     setPendingA]     = useState<LatLng | null>(null);
  const initRef = useRef(false);

  const sim = useSimulation();

  // ── Toast helpers ─────────────────────────────────────────────────────────
  const addToast = useCallback((t: Omit<ToastItem, 'id'>): string => {
    const id = String(++toastId);
    setToasts(prev => [...prev, { ...t, id }]);
    if (!t.persistent) {
      setTimeout(() => setToasts(prev => prev.filter(x => x.id !== id)), 4500);
    }
    return id;
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // ── Scenario loading ──────────────────────────────────────────────────────
  const handleLoadScenario = useCallback(async (sc: MapScenario, idx: number) => {
    setScenarioIdx(idx);
    setClickMode(null);
    setPendingA(null);
    addToast({ type: 'info', title: 'Loading', message: `Fetching routes for ${sc.name}...` });
    try {
      await sim.loadScenario(sc);
      addToast({
        type: 'success',
        title: `${sc.name} Ready`,
        message: `${sc.start.label} to ${sc.end.label}. All grey routes are OSRM alternatives. Press Start to run A*.`,
      });
    } catch {
      addToast({ type: 'error', title: 'Load Failed', message: 'Could not fetch routes. Check connection.' });
    }
  }, [sim, addToast]);

  // Initial load
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    handleLoadScenario(MAP_SCENARIOS[0], 0);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Surface errors from simulation
  useEffect(() => {
    if (sim.error) {
      addToast({ type: 'error', title: 'Error', message: sim.error });
    }
  }, [sim.error, addToast]);

  // ── City navigation ───────────────────────────────────────────────────────
  const handleNextCity = useCallback(() => {
    const next = (scenarioIdx + 1) % MAP_SCENARIOS.length;
    handleLoadScenario(MAP_SCENARIOS[next], next);
  }, [scenarioIdx, handleLoadScenario]);

  const handleSelectScenario = useCallback((sc: MapScenario) => {
    const idx = MAP_SCENARIOS.findIndex(s => s.id === sc.id);
    handleLoadScenario(sc, idx);
  }, [handleLoadScenario]);

  // ── Map click for A/B selection ───────────────────────────────────────────
  const handleMapClick = useCallback(async (pos: LatLng) => {
    if (clickMode === 'A') {
      setPendingA(pos);
      setClickMode('B');
      addToast({ type: 'info', title: 'Start set', message: 'Now click the destination (B) on the map.' });
    } else if (clickMode === 'B' && pendingA) {
      setClickMode(null);
      setPendingA(null);
      addToast({ type: 'info', title: 'Loading', message: 'Fetching routes for custom points...' });
      try {
        await sim.initializePoints(pendingA, pos);
        addToast({ type: 'success', title: 'Routes Ready', message: 'Grey lines show OSRM alternatives. Press Start to begin A*.' });
      } catch {
        addToast({ type: 'error', title: 'Failed', message: 'Could not fetch routes for these points.' });
      }
    }
  }, [clickMode, pendingA, sim, addToast]);

  const handleSetClickMode = useCallback((mode: 'A' | 'B') => {
    setClickMode(mode);
    setPendingA(null);
    addToast({
      type: 'info',
      title: mode === 'A' ? 'Set Start Point' : 'Set Destination',
      message: `Click anywhere on the map to place point ${mode}.`,
    });
  }, [addToast]);

  // ── Dynamic event handlers ────────────────────────────────────────────────
  const handleStart = useCallback(() => {
    sim.startSimulation();
    addToast({
      type: 'info',
      title: 'A* Running',
      message: 'Optimal path computed. Vehicle is moving.',
    });
  }, [sim, addToast]);

  const handleRoadblock = useCallback(() => {
    const success = sim.applyRoadblock();
    if (success) {
      addToast({
        type: 'success',
        title: 'Road Blocked — Rerouted',
        message: 'Edge weight set to Infinity. A* found the next optimal path.',
      });
    } else {
      addToast({
        type: 'error',
        title: 'Road Blocked — No Alternative',
        message: 'A* found no valid path. All routes are blocked.',
      });
    }
  }, [sim, addToast]);

  const handleTraffic = useCallback(() => {
    sim.applyTrafficWeights();
    const id = addToast({
      type: 'warning',
      title: 'Heavy Traffic Detected',
      message: 'Edge weights x3.5 ahead (shown in amber). Reroute to a faster path?',
      persistent: true,
      action: {
        label: 'Shift Route',
        onClick: () => {
          removeToast(id);
          const success = sim.rerouteFromTraffic();
          if (success) {
            addToast({ type: 'success', title: 'Rerouted', message: 'A* found a less congested route.' });
          } else {
            addToast({ type: 'error', title: 'No Alternative', message: 'No faster route available. Continuing through traffic.' });
          }
        },
      },
    });
    setTimeout(() => removeToast(id), 10000);
  }, [sim, addToast, removeToast]);

  const handleAccident = useCallback(() => {
    const success = sim.applyAccident();
    if (success) {
      addToast({ type: 'success', title: 'Accident — Rerouted', message: 'Nearby nodes blocked. A* re-routed around the accident.' });
    } else {
      addToast({ type: 'error', title: 'Accident — No Route', message: 'Cannot find a route around the accident.' });
    }
  }, [sim, addToast]);

  // ── Derived display values ────────────────────────────────────────────────
  const scenario  = MAP_SCENARIOS[scenarioIdx];
  const hasObstacles = !!sim.blockedEdgeKey || sim.trafficEdgeKeys.length > 0;

  // Blue path is only shown once simulation has started (currentPath populated by startSimulation)
  const activePath: LatLng[] = sim.graphData && sim.currentPath.length
    ? sim.currentPath
        .map(id => sim.graphData!.nodes.get(id)?.position)
        .filter(Boolean) as LatLng[]
    : [];

  // Show pending A marker while user is setting B
  const displayPointA = sim.pointA ?? pendingA;

  return (
    <div className="w-screen h-screen flex flex-col bg-gray-950 text-white overflow-hidden">
      {/* Header */}
      <header className="bg-gray-900 border-b border-gray-800 px-5 py-2.5 flex items-center gap-4 z-10 shrink-0">
        <div>
          <h1 className="text-base font-bold text-white tracking-tight">
            Real-Time Route Optimizer
          </h1>
          <p className="text-[11px] text-gray-500">
            A* Search &middot; Weighted Directed Graph &middot; Min-Heap Priority Queue &middot; Haversine Heuristic
          </p>
        </div>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="font-semibold text-blue-400">{scenario.name}</span>
          {sim.pointA && sim.pointB && (
            <>
              <span className="text-gray-600">&middot;</span>
              <span className="text-gray-400 text-xs">
                {scenario.start.label} &rarr; {scenario.end.label}
              </span>
            </>
          )}
          {sim.simState === 'rerouting' && (
            <span className="px-2 py-0.5 bg-purple-800/60 text-purple-300 text-xs rounded-full font-semibold">
              Rerouting...
            </span>
          )}
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Map */}
        <div className="flex-1 relative">
          <MapView
            scenario={scenario}
            pointA={displayPointA}
            pointB={sim.pointB}
            routes={sim.routes}
            activePath={activePath}
            vehiclePosition={sim.vehiclePosition}
            graphData={sim.graphData}
            blockedEdgeKey={sim.blockedEdgeKey}
            trafficEdgeKeys={sim.trafficEdgeKeys}
            exploredNodes={sim.exploredNodes}
            clickMode={clickMode}
            onMapClick={handleMapClick}
          />

          {/* Click mode instruction banner */}
          {clickMode && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000]
              bg-gray-900/95 border border-gray-600 rounded-xl px-5 py-2.5
              shadow-2xl backdrop-blur-sm flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full shrink-0 ${clickMode === 'A' ? 'bg-green-500' : 'bg-red-500'}`} />
              <span className="text-white text-sm font-medium">
                {clickMode === 'A'
                  ? 'Click on the map to set the starting point (A)'
                  : 'Click on the map to set the destination (B)'}
              </span>
              <button
                onClick={() => { setClickMode(null); setPendingA(null); }}
                className="text-gray-400 hover:text-white text-sm ml-2"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Loading overlay */}
          {sim.simState === 'loading' && (
            <div className="absolute inset-0 bg-black/55 flex items-center justify-center z-[999]">
              <div className="bg-gray-900 rounded-2xl px-8 py-6 flex items-center gap-4
                border border-gray-700 shadow-2xl">
                <div className="w-6 h-6 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                <div>
                  <p className="text-white font-semibold">Fetching road network...</p>
                  <p className="text-gray-400 text-xs">OSRM · OpenStreetMap</p>
                </div>
              </div>
            </div>
          )}

          {/* Idle — no points yet */}
          {sim.simState === 'idle' && !clickMode && (
            <div className="absolute inset-0 flex items-center justify-center z-[500] pointer-events-none">
              <div className="bg-gray-900/90 border border-gray-700 rounded-2xl px-8 py-6
                text-center shadow-2xl backdrop-blur-sm pointer-events-auto">
                <p className="text-white font-semibold mb-1">Select a city or set custom points</p>
                <p className="text-gray-400 text-sm">
                  Choose a city from the panel, or use "Set Start (A)" then "Set End (B)"
                </p>
              </div>
            </div>
          )}

          {/* Finished banner */}
          {sim.simState === 'finished' && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000]
              bg-gray-900/95 border border-green-500/50 rounded-2xl px-6 py-3
              flex items-center gap-3 shadow-2xl backdrop-blur-sm">
              <div className="w-2 h-2 rounded-full bg-green-400 shrink-0" />
              <div>
                <p className="text-green-300 font-bold text-sm">Destination Reached</p>
                {sim.stats && (
                  <p className="text-green-600 text-xs">
                    {sim.stats.pathLength.toFixed(2)} km &middot; {sim.stats.nodesExplored} nodes explored
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <aside className="w-72 bg-gray-900 border-l border-gray-800 flex flex-col gap-3
          p-4 overflow-y-auto shrink-0">
          <StatsPanel
            stats={sim.stats}
            graphData={sim.graphData}
            simState={sim.simState}
          />
          <ControlPanel
            simState={sim.simState}
            speedMultiplier={sim.speedMultiplier}
            hasObstacles={hasObstacles}
            clickMode={clickMode}
            scenarios={MAP_SCENARIOS}
            currentScenarioId={scenario.id}
            onStart={handleStart}
            onPause={sim.pauseSimulation}
            onReset={sim.resetSimulation}
            onRoadblock={handleRoadblock}
            onTraffic={handleTraffic}
            onAccident={handleAccident}
            onClearObstacles={sim.clearObstacles}
            onNextCity={handleNextCity}
            onSelectScenario={handleSelectScenario}
            onSetClickMode={handleSetClickMode}
            onSetSpeed={sim.setSpeedMultiplier}
          />
        </aside>
      </div>

      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </div>
  );
}
