export interface LatLng {
  lat: number;
  lng: number;
}

export interface GraphNode {
  id: string;
  position: LatLng;
  routeIndex: number;
}

export interface GraphEdge {
  to: string;
  baseWeight: number;
  dynamicMultiplier: number;
  isCrossEdge: boolean;
}

export interface GraphData {
  nodes: Map<string, GraphNode>;
  adjacency: Record<string, GraphEdge[]>;
}

export interface AStarResult {
  path: string[];
  stats: AlgorithmStats;
  exploredPositions: LatLng[];
}

export interface AlgorithmStats {
  nodesExplored: number;
  pathLength: number;
  computationTime: number;
  pathCost: number;
  nodeCount: number;
  edgeCount: number;
}

export type SimState =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'running'
  | 'paused'
  | 'finished'
  | 'rerouting';

export interface MapScenario {
  id: string;
  name: string;
  center: LatLng;
  zoom: number;
  start: { position: LatLng; label: string };
  end: { position: LatLng; label: string };
}

export interface ToastItem {
  id: string;
  type: 'info' | 'warning' | 'error' | 'success';
  title: string;
  message: string;
  action?: { label: string; onClick: () => void };
  persistent?: boolean;
}
