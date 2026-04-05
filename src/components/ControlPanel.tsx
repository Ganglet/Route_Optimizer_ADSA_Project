import { SimState, MapScenario } from '../types';

interface Props {
  simState: SimState;
  speedMultiplier: number;
  hasObstacles: boolean;
  clickMode: 'A' | 'B' | null;
  scenarios: MapScenario[];
  currentScenarioId: string;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onRoadblock: () => void;
  onTraffic: () => void;
  onAccident: () => void;
  onClearObstacles: () => void;
  onNextCity: () => void;
  onSelectScenario: (s: MapScenario) => void;
  onSetClickMode: (mode: 'A' | 'B') => void;
  onSetSpeed: (m: number) => void;
}

function Btn({
  onClick, disabled, active, color, children, title,
}: {
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  color: string;
  children: React.ReactNode;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`w-full px-3 py-2 rounded-lg text-sm font-semibold transition-colors
        disabled:opacity-25 disabled:cursor-not-allowed
        ${active ? 'ring-2 ring-white/40' : ''}
        ${color}`}
    >
      {children}
    </button>
  );
}

const SPEEDS = [
  { label: '1x', value: 1 },
  { label: '2x', value: 2 },
  { label: '5x', value: 5 },
  { label: '10x', value: 10 },
];

export default function ControlPanel({
  simState, speedMultiplier, hasObstacles, clickMode,
  scenarios, currentScenarioId,
  onStart, onPause, onReset,
  onRoadblock, onTraffic, onAccident, onClearObstacles,
  onNextCity, onSelectScenario, onSetClickMode, onSetSpeed,
}: Props) {
  const isRunning  = simState === 'running';
  const isPaused   = simState === 'paused';
  const isReady    = simState === 'ready';
  const isFinished = simState === 'finished';
  const canStart   = isReady || isPaused;
  const canReset   = isReady || isPaused || isRunning || isFinished;
  const canEvent   = isRunning;
  const canSetPoints = simState === 'idle' || simState === 'ready';

  return (
    <div className="flex flex-col gap-3">

      {/* Set Route Points */}
      <div className="bg-gray-800/50 rounded-xl border border-gray-700 p-4">
        <h2 className="text-xs font-bold text-gray-300 uppercase tracking-widest mb-3">
          Route Points
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <Btn
            onClick={() => onSetClickMode('A')}
            disabled={!canSetPoints}
            active={clickMode === 'A'}
            color={clickMode === 'A'
              ? 'bg-green-600 text-white'
              : 'bg-gray-700 hover:bg-gray-600 text-gray-200'}
          >
            Set Start (A)
          </Btn>
          <Btn
            onClick={() => onSetClickMode('B')}
            disabled={!canSetPoints}
            active={clickMode === 'B'}
            color={clickMode === 'B'
              ? 'bg-red-600 text-white'
              : 'bg-gray-700 hover:bg-gray-600 text-gray-200'}
          >
            Set End (B)
          </Btn>
        </div>
        <p className="text-[11px] text-gray-500 mt-2 leading-snug">
          {clickMode === 'A'
            ? 'Click on the map to place the start point (A)'
            : clickMode === 'B'
            ? 'Click on the map to place the destination (B)'
            : 'Click a city below or set custom points above'}
        </p>
      </div>

      {/* Simulation Controls */}
      <div className="bg-gray-800/50 rounded-xl border border-gray-700 p-4">
        <h2 className="text-xs font-bold text-gray-300 uppercase tracking-widest mb-3">
          Simulation
        </h2>
        <div className="flex flex-col gap-2">
          {!isRunning ? (
            <Btn
              onClick={onStart}
              disabled={!canStart}
              color="bg-green-700 hover:bg-green-600 text-white"
            >
              {isPaused ? 'Resume' : 'Start'}
            </Btn>
          ) : (
            <Btn onClick={onPause} color="bg-amber-700 hover:bg-amber-600 text-white">
              Pause
            </Btn>
          )}
          <Btn onClick={onReset} disabled={!canReset} color="bg-gray-700 hover:bg-gray-600 text-white">
            Reset
          </Btn>
        </div>

        <div className="mt-3 pt-3 border-t border-gray-700">
          <p className="text-xs text-gray-400 mb-2">Speed</p>
          <div className="grid grid-cols-4 gap-1">
            {SPEEDS.map(s => (
              <button
                key={s.value}
                onClick={() => onSetSpeed(s.value)}
                className={`py-1.5 rounded text-xs font-bold transition-colors
                  ${speedMultiplier === s.value
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                  }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Dynamic Events */}
      <div className="bg-gray-800/50 rounded-xl border border-gray-700 p-4">
        <h2 className="text-xs font-bold text-gray-300 uppercase tracking-widest mb-3">
          Dynamic Events
        </h2>
        <div className="flex flex-col gap-2">
          <Btn
            onClick={onRoadblock}
            disabled={!canEvent}
            color="bg-red-800 hover:bg-red-700 text-white"
            title="Block current road — A* reroutes with edge weight set to infinity"
          >
            Roadblock
          </Btn>
          <Btn
            onClick={onTraffic}
            disabled={!canEvent}
            color="bg-amber-800 hover:bg-amber-700 text-white"
            title="Apply heavy traffic ahead — edge weights x3.5"
          >
            Traffic Jam
          </Btn>
          <Btn
            onClick={onAccident}
            disabled={!canEvent}
            color="bg-orange-800 hover:bg-orange-700 text-white"
            title="Block next nodes entirely — auto re-routes"
          >
            Accident
          </Btn>
          <Btn
            onClick={onClearObstacles}
            disabled={!hasObstacles}
            color="bg-teal-800 hover:bg-teal-700 text-white"
            title="Reset all edge weights to 1"
          >
            Clear Obstacles
          </Btn>
        </div>
      </div>

      {/* City Scenarios */}
      <div className="bg-gray-800/50 rounded-xl border border-gray-700 p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold text-gray-300 uppercase tracking-widest">
            Cities
          </h2>
          <button
            onClick={onNextCity}
            className="text-xs px-2 py-1 bg-gray-700 hover:bg-gray-600 text-gray-200
              rounded font-semibold transition-colors"
          >
            Next City
          </button>
        </div>
        <div className="flex flex-col gap-1">
          {scenarios.map(s => (
            <button
              key={s.id}
              onClick={() => onSelectScenario(s)}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium
                transition-colors flex items-center gap-2
                ${s.id === currentScenarioId
                  ? 'bg-blue-700/50 text-white border border-blue-500/40'
                  : 'text-gray-400 hover:bg-gray-700 hover:text-white'
                }`}
            >
              <span className="font-semibold">{s.name}</span>
              <span className="ml-auto text-gray-500 text-[11px] truncate max-w-[100px]">
                {s.start.label.split(' ')[0]} → {s.end.label.split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="bg-gray-800/50 rounded-xl border border-gray-700 p-4">
        <h2 className="text-xs font-bold text-gray-300 uppercase tracking-widest mb-3">Legend</h2>
        <div className="flex flex-col gap-2 text-xs">
          {[
            { color: 'bg-gray-500 opacity-50', label: 'Alternative routes (OSRM)' },
            { color: 'bg-blue-500',   label: 'Optimal A* path' },
            { color: 'bg-red-500',    label: 'Blocked segment' },
            { color: 'bg-amber-400',  label: 'Traffic congestion' },
            { color: 'bg-emerald-500',label: 'A* explored nodes' },
          ].map(({ color, label }) => (
            <div key={label} className="flex items-center gap-2">
              <span className={`w-3 h-2.5 rounded-sm shrink-0 ${color}`} />
              <span className="text-gray-400">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
