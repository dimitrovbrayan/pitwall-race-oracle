# 🏎️ PitWall AI

> An interactive Formula 1 strategy board and race simulator running entirely in the browser.

Ever watched an F1 Grand Prix and wondered why a team pitted on lap 18 instead of waiting for a safety car, or whether an undercut would actually work? 

I built **PitWall AI** to play out those exact tactical dilemmas. It’s designed to look and feel like telemetry and strategy software used on an actual F1 pit wall, backed by mathematical models for tyre deg, traffic windows, and 20-car race simulations.

👉 **[Try the live dashboard here](https://pitwall-race-oracle.lovable.app)**

---

## What can it do?

### 1. Strategy Dashboard
Pick a circuit (Monza, Monaco, Silverstone, Spa, Suzuka), set track and weather conditions, and choose your starting grid slot. The optimiser calculates stint lengths across Soft, Medium, and Hard compounds, accounts for tyre cliff falloff, and lets you test how an unexpected Safety Car shakes up the pit window.

### 2. 20-Car Race Simulator
Drop any driver onto the grid and run a Monte Carlo simulation against the entire 2024 field. The engine weights driver form, team car pace, starting position, and weather to output realistic win chances, podium odds, and finishing position distributions.

### 3. Head-to-Head Duels
Put two drivers in the exact same simulated race to see who comes out on top under different tyre strategies and starting spots.

### 4. AI Race Engineer
A simulated race engineer radio console in the corner that provides tactical reads and pit recommendations based on your current setup.

### 5. Open Methodology
Every equation and assumption used in the app — from tyre wear curves to traffic penalties and front-runner risk management — is documented on the `/methodology` page inside the app.

---

## How it works under the hood

- **No backend required**: All tyre wear curves, stint rankings, and Monte Carlo runs are pure TypeScript functions executed client-side. The simulations use seeded random number generators so results are stable and reproducible.
- **Unified race model**: The main strategy board, simulator, and head-to-head comparison all share the exact same underlying race model (`src/lib/strategy.ts` and `src/lib/field.ts`).
- **Tech Stack**: TanStack Start v1 (React 19), Tailwind CSS, Recharts for telemetry plots, and Lucide for icons.

---

## Running it locally

If you want to clone this and tweak tyre wear rates or driver ratings yourself:

```bash
# 1. Clone this repo
git clone <your-repo-url>
cd pitwall-race-oracle

# 2. Install dependencies (Bun or npm)
bun install
# or: npm install

# 3. Start the dev server
bun dev
# or: npm run dev
