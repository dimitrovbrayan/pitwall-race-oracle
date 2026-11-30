# 🏎️ PitWall AI — Formula 1 Strategy Engineering Platform

A professional-grade Formula 1 race strategy and simulation dashboard built with React 19, TanStack Start, Tailwind CSS, and Recharts. PitWall AI models tyre degradation, pit windows, Safety Car probabilities, and 20-car grid dynamics using deterministic Monte Carlo simulations.

Live Demo: [pitwall-race-oracle.lovable.app](https://pitwall-race-oracle.lovable.app)

---

## ⚡ Core Features

- **Race Strategy Dashboard (`/`)**:
  - Real-time optimal stint planning (Soft, Medium, Hard compounds).
  - Non-linear tyre thermal and structural degradation curves.
  - Interactive Safety Car deployer with delta-time calculations.
  - Virtual Race Engineer radio assistant with context-aware debriefs.

- **Race Simulator (`/simulator`)**:
  - Full 20-car field Monte Carlo simulation (seeded for consistency).
  - Calibrated driver skill ratings and constructor car-pace indexes.
  - Win probability, podium odds, and finish-position distribution charts.

- **Head-to-Head Comparison (`/head-to-head`)**:
  - Direct dual-driver race duel within the exact same simulated field.
  - Comparative strategy splits, undercut windows, and finishing delta distributions.

- **Technical Documentation & Methodology (`/methodology`)**:
  - Formal write-up covering tyre wear equations, traffic penalty factors, risk-averse weighting for front-runners, and model limitations.

---

## 🛠️ Architecture & Tech Stack

- **Framework**: TanStack Start v1 (React 19, Vite, Edge-ready SSR)
- **Styling**: Tailwind CSS v4 with custom telemetry tokens (`--tyre-soft`, `--tyre-medium`, `--tyre-hard`)
- **Data Visualizations**: Recharts
- **Icons**: Lucide React
- **Simulation Engine**: Client-side pure deterministic TypeScript models (`src/lib/strategy.ts` and `src/lib/field.ts`) — zero external backend required

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+) or [Bun](https://bun.sh/)
- npm / pnpm / bun

### Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd pitwall-race-oracle

# Install dependencies
bun install
# or: npm install

# Start local development server
bun dev
# or: npm run dev
