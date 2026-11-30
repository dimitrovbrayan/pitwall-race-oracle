export type Compound = "S" | "M" | "H";
export type TrackId = "monza" | "spa" | "monaco" | "silverstone" | "suzuka";
export type WeatherId = "dry" | "hot" | "overcast" | "rain";

export interface Track {
  id: TrackId; name: string; country: string; laps: number; lengthKm: number;
  baseLap: number; pitLoss: number; degFactor: number; overtake: number; scProb: number;
}
export const TRACKS: Record<TrackId, Track> = {
  monza: { id: "monza", name: "Monza", country: "Italy", laps: 53, lengthKm: 5.793, baseLap: 81.4, pitLoss: 23.5, degFactor: 0.85, overtake: 0.2, scProb: 0.45 },
  spa: { id: "spa", name: "Spa-Francorchamps", country: "Belgium", laps: 44, lengthKm: 7.004, baseLap: 106.2, pitLoss: 21.0, degFactor: 1.05, overtake: 0.3, scProb: 0.55 },
  monaco: { id: "monaco", name: "Monaco", country: "Monaco", laps: 78, lengthKm: 3.337, baseLap: 74.1, pitLoss: 19.5, degFactor: 0.55, overtake: 0.95, scProb: 0.7 },
  silverstone: { id: "silverstone", name: "Silverstone", country: "Great Britain", laps: 52, lengthKm: 5.891, baseLap: 88.9, pitLoss: 20.5, degFactor: 1.25, overtake: 0.35, scProb: 0.4 },
  suzuka: { id: "suzuka", name: "Suzuka", country: "Japan", laps: 53, lengthKm: 5.807, baseLap: 92.6, pitLoss: 22.5, degFactor: 1.3, overtake: 0.55, scProb: 0.35 },
};

export interface Weather { id: WeatherId; label: string; trackTemp: number; degMult: number; lapAdd: number; scAdd: number }
export const WEATHER: Record<WeatherId, Weather> = {
  dry: { id: "dry", label: "Dry · Nominal", trackTemp: 38, degMult: 1, lapAdd: 0, scAdd: 0 },
  hot: { id: "hot", label: "Dry · Hot", trackTemp: 52, degMult: 1.3, lapAdd: 0.3, scAdd: 0 },
  overcast: { id: "overcast", label: "Overcast · Cool", trackTemp: 26, degMult: 0.82, lapAdd: 0.15, scAdd: 0.05 },
  rain: { id: "rain", label: "Light Rain Risk", trackTemp: 21, degMult: 0.7, lapAdd: 1.6, scAdd: 0.25 },
};

export const COMPOUNDS: Record<Compound, { name: string; offset: number; deg: number; life: number }> = {
  S: { name: "Soft", offset: -0.65, deg: 0.085, life: 17 },
  M: { name: "Medium", offset: 0, deg: 0.05, life: 28 },
  H: { name: "Hard", offset: 0.5, deg: 0.03, life: 40 },
};

export interface Stint { compound: Compound; start: number; end: number }
export interface Strategy { stints: Stint[]; label: string }
export interface Conditions { track: Track; weather: Weather; scLap: number | null; scLength: number }

export function tyreLapDelta(track: Track, w: Weather, c: Compound, age: number): number {
  const comp = COMPOUNDS[c];
  const k = track.degFactor * w.degMult;
  let t = comp.offset + comp.deg * k * age + 0.0012 * k * age * age;
  const cliff = comp.life / k;
  if (age > cliff) t += 0.22 * Math.pow(age - cliff, 1.4);
  return t;
}

export function lapTimes(s: Strategy, cond: Conditions): number[] {
  const { track, weather, scLap, scLength } = cond;
  const out: number[] = [];
  for (const st of s.stints) {
    for (let lap = st.start; lap <= st.end; lap++) {
      const age = lap - st.start;
      let t = track.baseLap + weather.lapAdd + (track.laps - lap) * 0.032 + tyreLapDelta(track, weather, st.compound, age);
      if (scLap !== null && lap >= scLap && lap < scLap + scLength) t = Math.max(t, track.baseLap * 1.4);
      out.push(t);
    }
  }
  return out;
}

export function pitLaps(s: Strategy): number[] {
  return s.stints.slice(0, -1).map((st) => st.end);
}

export function underSC(lap: number, cond: Conditions): boolean {
  return cond.scLap !== null && lap >= cond.scLap && lap < cond.scLap + cond.scLength;
}

export function raceTime(s: Strategy, cond: Conditions): number {
  let total = 0;
  for (const t of lapTimes(s, cond)) total += t;
  for (const p of pitLaps(s)) total += cond.track.pitLoss * (underSC(p, cond) ? 0.45 : 1);
  return total;
}

function label(seq: Compound[]) { return seq.join("–"); }

function build(seq: Compound[], ends: number[], laps: number): Strategy {
  const stints: Stint[] = [];
  let start = 1;
  seq.forEach((c, i) => {
    const end = i < ends.length ? ends[i]! : laps;
    stints.push({ compound: c, start, end });
    start = end + 1;
  });
  return { stints, label: `${seq.length - 1}-Stop ${label(seq)}` };
}

export interface RankedStrategy { strategy: Strategy; time: number }

export function optimise(cond: Conditions): RankedStrategy[] {
  const N = cond.track.laps;
  const cs: Compound[] = ["S", "M", "H"];
  const best: RankedStrategy[] = [];
  const minStint = 7;
  for (const a of cs) for (const b of cs) {
    if (a === b) continue;
    let top: RankedStrategy | null = null;
    for (let p = minStint; p <= N - minStint; p++) {
      const s = build([a, b], [p], N);
      const t = raceTime(s, cond);
      if (!top || t < top.time) top = { strategy: s, time: t };
    }
    if (top) best.push(top);
  }
  for (const a of cs) for (const b of cs) for (const c of cs) {
    if (a === b && b === c) continue;
    let top: RankedStrategy | null = null;
    for (let p1 = minStint; p1 <= N - 2 * minStint; p1 += 1)
      for (let p2 = p1 + minStint; p2 <= N - minStint; p2 += 1) {
        const s = build([a, b, c], [p1, p2], N);
        const t = raceTime(s, cond);
        if (!top || t < top.time) top = { strategy: s, time: t };
      }
    if (top) best.push(top);
  }
  best.sort((x, y) => x.time - y.time);
  // Drop permutations of the same tyre set that finish within 0.1s: they are the same plan to a strategist.
  const out: RankedStrategy[] = [];
  for (const b of best) {
    const key = b.strategy.stints.map((x) => x.compound).sort().join("");
    if (!out.some((o) => o.strategy.stints.map((x) => x.compound).sort().join("") === key && Math.abs(o.time - b.time) < 0.1)) out.push(b);
  }
  return out;
}

export function gapPerPosition(track: Track) { return 1.4 * (1 + track.overtake * 3); }

export function predictPosition(start: number, gain: number, track: Track): number {
  return Math.min(20, Math.max(1, Math.round(start - gain / gapPerPosition(track))));
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r: () => number) {
  const u = Math.max(r(), 1e-9), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Reactive rule: on a Safety Car, bring forward the next stop if it is within 12 laps and the tyre is 8+ laps old. */
export function reactToSC(s: Strategy, scLap: number): Strategy {
  const stints = s.stints.map((x) => ({ ...x }));
  for (let i = 0; i < stints.length - 1; i++) {
    const st = stints[i]!;
    if (st.end >= scLap && st.end - scLap <= 12 && scLap - st.start >= 8) {
      st.end = scLap;
      stints[i + 1]!.start = scLap + 1;
      break;
    }
  }
  return { ...s, stints };
}

export interface MonteCarloResult {
  runs: number; histogram: { pos: number; count: number }[];
  mean: number; pWin: number; pPodium: number; pPoints: number; scRate: number; p10: number; p90: number;
}

export function monteCarlo(opts: {
  strategy: Strategy; reference: Strategy; cond: Conditions; start: number; carPace: number; runs: number; seed: number;
}): MonteCarloResult {
  const { strategy, reference, cond, start, carPace, runs, seed } = opts;
  const r = mulberry32(seed);
  const N = cond.track.laps;
  const scP = Math.min(0.95, cond.track.scProb + cond.weather.scAdd);
  const counts = new Array<number>(20).fill(0);
  const positions: number[] = [];
  let scCount = 0;
  for (let i = 0; i < runs; i++) {
    const sc = r() < scP;
    const scLap = sc ? 2 + Math.floor(r() * (N - 6)) : null;
    if (sc) scCount++;
    const c: Conditions = { ...cond, scLap, scLength: 3 + Math.floor(r() * 3) };
    const ours = scLap !== null ? reactToSC(strategy, scLap) : strategy;
    const ref = scLap !== null ? reactToSC(reference, scLap) : reference;
    let t = raceTime(ours, c) + carPace * N + gauss(r) * 3.5;
    for (let s = 0; s < ours.stints.length - 1; s++) t += Math.abs(gauss(r)) * 0.4 + (r() < 0.05 ? 3 : 0);
    const refT = raceTime(ref, c) + (ref.stints.length - 1) * 0.35;
    const p = predictPosition(start, refT - t, cond.track);
    counts[p - 1] = (counts[p - 1] ?? 0) + 1;
    positions.push(p);
  }
  positions.sort((a, b) => a - b);
  const mean = positions.reduce((a, b) => a + b, 0) / runs;
  return {
    runs, mean,
    histogram: counts.map((count, i) => ({ pos: i + 1, count })),
    pWin: (counts[0] ?? 0) / runs,
    pPodium: positions.filter((p) => p <= 3).length / runs,
    pPoints: positions.filter((p) => p <= 10).length / runs,
    scRate: scCount / runs,
    p10: positions[Math.floor(runs * 0.1)] ?? start,
    p90: positions[Math.floor(runs * 0.9)] ?? start,
  };
}

export function fmtTime(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${s.toFixed(3).padStart(6, "0")}`;
}
export function fmtLap(sec: number): string {
  const m = Math.floor(sec / 60);
  return `${m}:${(sec - m * 60).toFixed(3).padStart(6, "0")}`;
}
