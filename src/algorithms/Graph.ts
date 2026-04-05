import { LatLng, GraphData, GraphNode, GraphEdge } from '../types';

/** Haversine formula — great-circle distance in km. Used as A* heuristic h(n). */
export function haversine(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function addBiEdge(
  adjacency: Record<string, GraphEdge[]>,
  from: string,
  to: string,
  weight: number,
  isCrossEdge = false,
): void {
  adjacency[from].push({ to, baseWeight: weight, dynamicMultiplier: 1, isCrossEdge });
  adjacency[to].push({ to: from, baseWeight: weight, dynamicMultiplier: 1, isCrossEdge });
}

/**
 * Build a weighted directed graph from OSRM route coordinate arrays.
 *
 * Strategy:
 *  - All routes share a single "start" and "end" node.
 *  - Each route contributes ~20 sampled intermediate nodes.
 *  - Cross-route edges connect nodes from different routes that are within
 *    CROSS_THRESHOLD km of each other, allowing A* to switch routes mid-path.
 */
export function buildGraph(
  routes: LatLng[][],
  startPos: LatLng,
  endPos: LatLng,
): GraphData {
  const nodes = new Map<string, GraphNode>();
  const adjacency: Record<string, GraphEdge[]> = {};

  const addNode = (n: GraphNode) => {
    nodes.set(n.id, n);
    adjacency[n.id] = [];
  };

  addNode({ id: 'start', position: startPos, routeIndex: -1 });
  addNode({ id: 'end',   position: endPos,   routeIndex: -1 });

  for (let ri = 0; ri < routes.length; ri++) {
    const route = routes[ri];
    if (route.length < 2) continue;

    const STEP = Math.max(1, Math.floor(route.length / 20));
    const groupIds: string[] = ['start'];

    // Sample intermediate points (skip very first and last — they're snapped to start/end)
    for (let i = STEP; i < route.length - STEP; i += STEP) {
      const id = `r${ri}_${i}`;
      addNode({ id, position: route[i], routeIndex: ri });
      groupIds.push(id);
    }

    groupIds.push('end');

    // Sequential edges along this route
    for (let i = 0; i < groupIds.length - 1; i++) {
      const fromPos = nodes.get(groupIds[i])!.position;
      const toPos   = nodes.get(groupIds[i + 1])!.position;
      addBiEdge(adjacency, groupIds[i], groupIds[i + 1], haversine(fromPos, toPos));
    }
  }

  // Cross-route edges — allow A* to switch between routes mid-path
  const CROSS_THRESHOLD = 0.25; // km
  const intermediates = [...nodes.keys()].filter(id => id !== 'start' && id !== 'end');

  for (let i = 0; i < intermediates.length; i++) {
    for (let j = i + 1; j < intermediates.length; j++) {
      const n1 = nodes.get(intermediates[i])!;
      const n2 = nodes.get(intermediates[j])!;
      if (n1.routeIndex === n2.routeIndex) continue;
      const d = haversine(n1.position, n2.position);
      if (d < CROSS_THRESHOLD) {
        addBiEdge(adjacency, n1.id, n2.id, d, true);
      }
    }
  }

  return { nodes, adjacency };
}

export function setEdgeMultiplier(
  graph: GraphData,
  fromId: string,
  toId: string,
  multiplier: number,
): void {
  const setOne = (a: string, b: string) => {
    const edge = graph.adjacency[a]?.find(e => e.to === b);
    if (edge) edge.dynamicMultiplier = multiplier;
  };
  setOne(fromId, toId);
  setOne(toId, fromId);
}

/** Reset all dynamic multipliers to 1 (clear all obstacles). */
export function resetAllMultipliers(graph: GraphData): void {
  for (const edges of Object.values(graph.adjacency)) {
    for (const edge of edges) {
      edge.dynamicMultiplier = 1;
    }
  }
}

export function edgeKey(from: string, to: string): string {
  return `${from}__${to}`;
}

export function countEdges(graph: GraphData): number {
  return Object.values(graph.adjacency).reduce((s, e) => s + e.length, 0) / 2;
}
