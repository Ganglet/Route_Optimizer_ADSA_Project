# Real-Time Route Optimization System

**Course:** Advanced Data Structures & Algorithms  
**Tech:** React · TypeScript · Leaflet.js · OpenStreetMap · OSRM

---

## What It Is

A browser-based simulator that finds the shortest route between two real-world landmarks using **A\* Search** on a dynamically-weighted directed graph. While the simulation is running, you can trigger events (roadblocks, traffic jams, accidents) and watch the algorithm reroute in real time.

---

## DSA Concepts Implemented

| Component | Data Structure / Algorithm |
|---|---|
| Road network | Weighted Directed Graph — Adjacency List `O(V+E)` space |
| Pathfinding | A\* Search — `f(n) = g(n) + h(n)` |
| Heuristic | Haversine Formula (great-circle distance) |
| Open set | Min Binary Heap — `O(log V)` extraction |
| Dynamic weights | Event-driven edge multipliers (1× → 3.5× → ∞) |
| Cross-route switching | Bidirectional cross-edges between nearby nodes of different routes |

---

## Features

### Map
- 5 real city scenarios pulled live from **OSRM + OpenStreetMap** (no API key needed):
  - 🇮🇳 New Delhi — Connaught Place → India Gate
  - 🇮🇳 Mumbai — CST Station → Gateway of India
  - 🇬🇧 London — Trafalgar Square → Tower Bridge
  - 🇺🇸 New York — Times Square → Brooklyn Bridge
  - 🇫🇷 Paris — Eiffel Tower → The Louvre
- Up to 3 alternative OSRM routes displayed as dashed grey lines
- A\* optimal path highlighted in blue

### Simulation Controls
| Button | What it does |
|---|---|
| ▶ Start / ⏸ Pause | Run or pause the vehicle animation |
| ↩ Reset | Resets vehicle to start, clears all obstacles, re-runs A\* |
| 1× / 2× / 5× / 10× | Simulation speed multiplier |

### Dynamic Events (active while simulation is running)
| Button | DSA Effect |
|---|---|
| 🚧 **Roadblock** | Sets current edge weight → `∞`, re-runs A\* from current node |
| 🚦 **Traffic Jam** | Sets next 6 edges to `3.5×` weight; prompts user to shift route |
| 🚨 **Accident** | Blocks next 2 nodes entirely (all incident edges → `∞`), auto-reroutes |
| 🧹 **Clear Obstacles** | Resets all dynamic multipliers to `1`, re-runs A\* |
| 🗺 **Next City** | Cycles to the next city scenario |

### Info Panel
- Live algorithm stats: nodes explored, path length (km), effective cost, computation time (µs/ms)
- Graph size (node count, edge count)
- Current simulation state
- A\* explored-node visualization (green dots, 2 s flash on reroute)

---

## Project Structure

```
route-optimizer/
├── src/
│   ├── algorithms/
│   │   ├── MinHeap.ts       # Min Binary Heap priority queue
│   │   ├── Graph.ts         # Graph builder, Haversine, edge utilities
│   │   └── AStar.ts         # A* search implementation
│   ├── components/
│   │   ├── MapView.tsx      # Leaflet map, polylines, vehicle marker
│   │   ├── ControlPanel.tsx # All interactive buttons
│   │   ├── StatsPanel.tsx   # Algorithm stats display
│   │   └── Toast.tsx        # Toast notification system
│   ├── data/
│   │   └── maps.ts          # 5 city scenarios with coordinates
│   ├── hooks/
│   │   └── useSimulation.ts # Core simulation state & animation loop
│   ├── types/
│   │   └── index.ts         # Shared TypeScript interfaces
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── package.json
├── vite.config.ts
└── tsconfig.json
```

---

## How to Run

**Requirements:** Node.js 18+ and an internet connection (for OSRM route fetching).

```bash
# 1. Navigate to the project folder
cd route-optimizer

# 2. Install dependencies (first time only)
npm install

# 3. Start the dev server
npm run dev
```

Then open **http://localhost:5173** in your browser.

### Production build
```bash
npm run build
npm run preview   # serve the built files locally
```

---

## How It Works

1. On map load, the app calls the **OSRM public API** to fetch up to 3 real driving routes between the scenario's A and B points.
2. All route coordinates are sampled (~20 nodes per route) and merged into a single **weighted directed graph** stored as an adjacency list.
3. Nodes from different routes that are within 250 m of each other get **cross-edges**, letting A\* switch routes mid-path.
4. **A\*** runs on the graph using **Haversine distance to the goal** as the admissible heuristic, extracting the minimum-cost node from a **Min Binary Heap** at each step.
5. The vehicle animates along the path. When an event fires:
   - The affected edges' `dynamicMultiplier` is updated in the graph.
   - A\* re-runs from the vehicle's current node — instant, since the graph is small (~60–90 nodes).
   - The new path replaces the active path and the vehicle continues.
