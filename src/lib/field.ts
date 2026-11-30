import { effectiveTime, mulberry32 as rng, reactToSC, type Conditions, type MonteCarloResult, type RaceProfile, type Strategy } from "./strategy";

/** Team performance (car) and driver skill ratings, 0–100. Mock values for the demo. */
export const TEAMS = {
  mclaren: { name: "McLaren", perf: 96 },
  redbull: { name: "Red Bull", perf: 92 },
  ferrari: { name: "Ferrari", perf: 91 },
  mercedes: { name: "Mercedes", perf: 90 },
  aston: { name: "Aston Martin", perf: 82 },
  williams: { name: "Williams", perf: 83 },
  rb: { name: "Racing Bulls", perf: 81 },
  haas: { name: "Haas", perf: 79 },
  alpine: { name: "Alpine", perf: 76 },
  sauber: { name: "Sauber", perf: 75 },
  independent: { name: "Independent", perf: 82 },
} as const;
export type TeamId = keyof typeof TEAMS;

export interface Driver { name: string; team: TeamId; skill: number }
export const DRIVERS: Driver[] = [
  { name: "Max Verstappen", team: "redbull", skill: 98 },
  { name: "Lando Norris", team: "mclaren", skill: 92 },
  { name: "Oscar Piastri", team: "mclaren", skill: 91 },
  { name: "Charles Leclerc", team: "ferrari", skill: 92 },
  { name: "George Russell", team: "mercedes", skill: 91 },
  { name: "Lewis Hamilton", team: "ferrari", skill: 90 },
  { name: "Fernando Alonso", team: "aston", skill: 88 },
  { name: "Carlos Sainz", team: "williams", skill: 87 },
  { name: "Kimi Antonelli", team: "mercedes", skill: 83 },
  { name: "Alexander Albon", team: "williams", skill: 84 },
  { name: "Pierre Gasly", team: "alpine", skill: 83 },
  { name: "Yuki Tsunoda", team: "redbull", skill: 80 },
  { name: "Isack Hadjar", team: "rb", skill: 81 },
  { name: "Liam Lawson", team: "rb", skill: 78 },
  { name: "Nico Hulkenberg", team: "sauber", skill: 82 },
  { name: "Esteban Ocon", team: "haas", skill: 80 },
  { name: "Oliver Bearman", team: "haas", skill: 79 },
  { name: "Lance Stroll", team: "aston", skill: 75 },
  { name: "Gabriel Bortoleto", team: "sauber", skill: 77 },
  { name: "Franco Colapinto", team: "alpine", skill: 74 },
];

/** Reference car/driver used by the Strategy dashboard (its car-pace slider shifts it). */
export const REFERENCE_DRIVER: Driver = { name: "Our driver", team: "independent", skill: 80 };

/** Match a typed name to a known driver by full name or surname; unknown names get a midfield profile. */
export function findDriver(input: string): Driver {
  const q = input.trim().toLowerCase();
  const hit = q && DRIVERS.find((d) => d.name.toLowerCase() === q || q.split(/\s+/).includes(d.name.split(" ").slice(-1)[0]!.toLowerCase()));
  return hit || { name: input.trim() || "Driver", team: "independent", skill: 80 };
}

/** Seconds per lap vs a 80/80 reference car-driver (negative = faster). */
export function basePace(d: Driver, wet: boolean): number {
  const skillW = wet ? 0.022 : 0.012;
  return -(TEAMS[d.team].perf - 80) * 0.017 - (d.skill - 80) * skillW;
}

/** Strategy-optimiser profile for a driver in their car from a grid slot. */
export function profileFor(d: Driver, start: number, wet: boolean, paceOffset = 0): RaceProfile {
  return { pace: basePace(d, wet) + paceOffset, skill: d.skill, start };
}

function gauss(r: () => number) {
  const u = Math.max(r(), 1e-9), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Full 20-car Monte Carlo. Each run: our driver starts at `start`, the rest of the field fills the grid
 * by qualifying pace. Race time = pace (dampened where overtaking is hard) + grid-slot cost + strategy delta
 * + skill-scaled noise (amplified in rain) + reliability DNFs.
 */
export function simulateField(opts: { driver: Driver; start: number; strategy: Strategy; reference: Strategy; cond: Conditions; runs: number; seed: number; paceOffset?: number; rival?: { driver: Driver; start: number; strategy?: Strategy } }): MonteCarloResult & { rival?: MonteCarloResult } {
  const { driver, start, strategy, reference, cond, runs, seed, paceOffset = 0, rival } = opts;
  const r = rng(seed);
  const { track, weather } = cond;
  const wet = weather.id === "rain";
  const N = track.laps;
  const scP = Math.min(0.95, track.scProb + weather.scAdd);
  // A head-to-head rival gets a fixed grid slot and also runs the recommended strategy.
  const fixedRival = rival && rival.driver.name !== driver.name && rival.start !== start ? rival : undefined;
  const rivals = DRIVERS.filter((d) => d.name !== driver.name && d.name !== fixedRival?.driver.name).slice(0, fixedRival ? 18 : 19);
  const passDamp = 1 - track.overtake * 0.55;
  const slotCost = 2.2 + track.overtake * 4;
  const noiseMult = wet ? 2 : weather.id === "hot" ? 1.2 : 1;
  const ourProfile = profileFor(driver, start, wet, paceOffset);
  const rivalProfile = fixedRival ? profileFor(fixedRival.driver, fixedRival.start, wet) : undefined;
  const counts = new Array<number>(20).fill(0);
  const positions: number[] = [];
  const rCounts = new Array<number>(20).fill(0);
  const rPositions: number[] = [];
  let scCount = 0;

  for (let i = 0; i < runs; i++) {
    // A fixed Safety Car in `cond` is always applied; otherwise it is drawn per run.
    const randomSc = r() < scP;
    const scLap = cond.scLap ?? (randomSc ? 2 + Math.floor(r() * (N - 6)) : null);
    const scLen = 3 + Math.floor(r() * 3);
    if (scLap !== null) scCount++;
    const c: Conditions = { ...cond, scLap, scLength: cond.scLap !== null ? cond.scLength : scLen };
    // Strategy delta vs a neutral reference plan, for this car's tyre wear, traffic and stop risk.
    const stratDelta = (st: Strategy, prof: RaceProfile) => {
      const plan = scLap !== null ? reactToSC(st, scLap) : st;
      const ref = scLap !== null ? reactToSC(reference, scLap) : reference;
      let d = effectiveTime(plan, c, prof) - effectiveTime(ref, c, prof);
      for (let k = 0; k < plan.stints.length - 1; k++) d += Math.abs(gauss(r)) * 0.8 + (r() < 0.04 ? 4 : 0);
      return d;
    };
    const ourStrat = stratDelta(strategy, ourProfile);
    const rivalStrat = fixedRival ? stratDelta(fixedRival.strategy ?? strategy, rivalProfile!) : 0;

    // Qualifying order for rivals, then slot them around our grid position.
    const quali = rivals.map((d) => ({ d, q: basePace(d, wet) + gauss(r) * 0.15 })).sort((a, b) => a.q - b.q);
    const grid: { d: Driver; slot: number; ours: boolean; fixed?: boolean }[] = [];
    let slot = 1;
    const taken = (n: number) => n === start || n === fixedRival?.start;
    for (const q of quali) { while (taken(slot)) slot++; grid.push({ d: q.d, slot: slot++, ours: false }); }
    grid.push({ d: driver, slot: start, ours: true });
    if (fixedRival) grid.push({ d: fixedRival.driver, slot: fixedRival.start, ours: false, fixed: true });

    const results = grid.map((g) => {
      const pace = (basePace(g.d, wet) + (g.ours ? paceOffset : 0)) * N * passDamp;
      const consistency = 5 + (100 - g.d.skill) * 0.15;
      const strat = g.ours ? ourStrat : g.fixed ? rivalStrat : 1 + Math.abs(gauss(r)) * 3; // rivals rarely nail the optimal plan
      let t = pace + (g.slot - 1) * slotCost + strat + gauss(r) * consistency * noiseMult + gauss(r) * 2;
      const dnfP = 0.015 + (100 - TEAMS[g.d.team].perf) * 0.0012 + (wet ? 0.04 * (1 - (g.d.skill - 70) / 40) : 0);
      if (r() < dnfP) t += 1e6;
      return { ours: g.ours, fixed: g.fixed, t };
    }).sort((a, b) => a.t - b.t);

    const p = results.findIndex((x) => x.ours) + 1;
    counts[p - 1]! += 1;
    positions.push(p);
    if (fixedRival) { const q = results.findIndex((x) => x.fixed) + 1; rCounts[q - 1]! += 1; rPositions.push(q); }
  }
  const scRate = scCount / runs;
  const out = summarise(counts, positions, runs, start, scRate);
  return fixedRival ? { ...out, rival: summarise(rCounts, rPositions, runs, fixedRival.start, scRate) } : out;
}

function summarise(counts: number[], positions: number[], runs: number, start: number, scRate: number): MonteCarloResult {
  positions.sort((a, b) => a - b);
  return {
    runs,
    mean: positions.reduce((a, b) => a + b, 0) / runs,
    histogram: counts.map((count, i) => ({ pos: i + 1, count })),
    pWin: counts[0]! / runs,
    pPodium: positions.filter((p) => p <= 3).length / runs,
    pPoints: positions.filter((p) => p <= 10).length / runs,
    scRate,
    p10: positions[Math.floor(runs * 0.1)] ?? start,
    p50: positions[Math.floor(runs * 0.5)] ?? start,
    p90: positions[Math.floor(runs * 0.9)] ?? start,
  };
}
