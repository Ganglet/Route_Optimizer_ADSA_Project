import { AlgorithmStats, GraphData, SimState } from '../types';

interface Props {
  stats: AlgorithmStats | null;
  graphData: GraphData | null;
  simState: SimState;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center py-1.5 border-b border-gray-800 last:border-0">
      <span className="text-gray-400 text-xs">{label}</span>
      <span className="text-white text-xs font-mono font-semibold">{value}</span>
    </div>
  );
}

const STATE_LABELS: Record<SimState, string> = {
  idle:      'Idle',
  loading:   'Loading...',
  ready:     'Ready',
  running:   'Running',
  paused:    'Paused',
  finished:  'Finished',
  rerouting: 'Rerouting...',
};

const STATE_COLORS: Record<SimState, string> = {
  idle:      'text-gray-400',
  loading:   'text-yellow-400',
  ready:     'text-green-400',
  running:   'text-blue-400',
  paused:    'text-amber-400',
  finished:  'text-green-400',
  rerouting: 'text-purple-400',
};

export default function StatsPanel({ stats, graphData, simState }: Props) {
  return (
    <div className="bg-gray-800/50 rounded-xl border border-gray-700 p-4">
      <h2 className="text-xs font-bold text-gray-300 uppercase tracking-widest mb-3">
        Algorithm Stats
      </h2>

      <div className="flex justify-between items-center py-1.5 border-b border-gray-800">
        <span className="text-gray-400 text-xs">Status</span>
        <span className={`text-xs font-semibold ${STATE_COLORS[simState]}`}>
          {STATE_LABELS[simState]}
        </span>
      </div>

      {graphData && (
        <>
          <Row label="Graph Nodes" value={graphData.nodes.size.toString()} />
          <Row
            label="Graph Edges"
            value={Math.round(
              Object.values(graphData.adjacency).reduce((s, e) => s + e.length, 0) / 2,
            ).toString()}
          />
        </>
      )}

      {stats && (
        <>
          <Row label="Algorithm"    value="A* Search" />
          <Row label="Heuristic"    value="Haversine" />
          <Row label="Priority Q"   value="Min Binary Heap" />
          <Row label="Nodes Explored" value={stats.nodesExplored.toString()} />
          <Row label="Path Length"  value={`${stats.pathLength.toFixed(2)} km`} />
          <Row label="Effective Cost" value={stats.pathCost.toFixed(3)} />
          <Row
            label="Compute Time"
            value={
              stats.computationTime < 1
                ? `${(stats.computationTime * 1000).toFixed(0)} us`
                : `${stats.computationTime.toFixed(2)} ms`
            }
          />
        </>
      )}

      {!stats && simState === 'ready' && (
        <p className="text-gray-500 text-xs text-center py-3">
          Press Start to compute optimal path
        </p>
      )}

      {!stats && simState === 'idle' && (
        <p className="text-gray-500 text-xs text-center py-3">
          Set start and destination to begin
        </p>
      )}

      <div className="mt-3 pt-3 border-t border-gray-700">
        <p className="text-gray-600 text-[11px] leading-relaxed">
          Graph: Weighted Directed (Adjacency List) · Space O(V+E)
        </p>
      </div>
    </div>
  );
}
