import { MinHeap } from './MinHeap';
import { haversine, countEdges } from './Graph';
import { GraphData, AStarResult, LatLng } from '../types';

/**
 * A* Search — f(n) = g(n) + h(n)
 *   g(n): exact cost (km, with dynamic multipliers applied)
 *   h(n): Haversine distance to goal (admissible, consistent)
 *
 * Uses MinHeap as the open set for O(log V) extraction.
 * Blocked edges (multiplier = Infinity) are skipped entirely.
 */
export function runAStar(
  graph: GraphData,
  startId: string,
  endId: string,
): AStarResult {
  const t0 = performance.now();

  const endNode = graph.nodes.get(endId);
  if (!endNode) return emptyResult(graph, t0);

  const h = (id: string): number => {
    const pos = graph.nodes.get(id)?.position;
    return pos ? haversine(pos, endNode.position) : Infinity;
  };

  const openSet = new MinHeap();
  const gScore  = new Map<string, number>([[startId, 0]]);
  const cameFrom = new Map<string, string>();
  const visited  = new Set<string>();
  const exploredPositions: LatLng[] = [];

  openSet.push({ id: startId, priority: h(startId) });

  while (!openSet.isEmpty) {
    const { id: cur } = openSet.pop()!;
    if (visited.has(cur)) continue;
    visited.add(cur);

    const pos = graph.nodes.get(cur)?.position;
    if (pos) exploredPositions.push(pos);

    if (cur === endId) {
      const path = reconstruct(cameFrom, endId);
      let pathLength = 0;
      for (let i = 0; i < path.length - 1; i++) {
        pathLength += haversine(
          graph.nodes.get(path[i])!.position,
          graph.nodes.get(path[i + 1])!.position,
        );
      }
      return {
        path,
        exploredPositions,
        stats: {
          nodesExplored: visited.size,
          pathLength,
          computationTime: performance.now() - t0,
          pathCost: gScore.get(endId) ?? pathLength,
          nodeCount: graph.nodes.size,
          edgeCount: countEdges(graph),
        },
      };
    }

    for (const edge of graph.adjacency[cur] ?? []) {
      if (edge.dynamicMultiplier === Infinity) continue;
      const tentG = (gScore.get(cur) ?? Infinity) + edge.baseWeight * edge.dynamicMultiplier;
      if (tentG < (gScore.get(edge.to) ?? Infinity)) {
        cameFrom.set(edge.to, cur);
        gScore.set(edge.to, tentG);
        openSet.push({ id: edge.to, priority: tentG + h(edge.to) });
      }
    }
  }

  return emptyResult(graph, t0, visited.size, exploredPositions);
}

function reconstruct(cameFrom: Map<string, string>, end: string): string[] {
  const path: string[] = [];
  let cur: string | undefined = end;
  while (cur !== undefined) {
    path.unshift(cur);
    cur = cameFrom.get(cur);
  }
  return path;
}

function emptyResult(
  graph: GraphData,
  t0: number,
  nodesExplored = 0,
  exploredPositions: LatLng[] = [],
): AStarResult {
  return {
    path: [],
    exploredPositions,
    stats: {
      nodesExplored,
      pathLength: 0,
      computationTime: performance.now() - t0,
      pathCost: Infinity,
      nodeCount: graph.nodes.size,
      edgeCount: countEdges(graph),
    },
  };
}
