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
export interface Conditions { track: Track; weather: Weather; scLap: number | null; scLength: number; degScale?: number }

export function tyreLapDelta(track: Track, w: Weather, c: Compound, age: number, degScale = 1): number {
  const comp = COMPOUNDS[c];
  const k = track.degFactor * w.degMult * degScale;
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
      let t = track.baseLap + weather.lapAdd + (track.laps - lap) * 0.032 + tyreLapDelta(track, weather, st.compound, age, cond.degScale ?? 1);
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

/** Who runs the strategy: pace in s/lap vs the field (negative = faster), skill 0–100, grid slot. */
export interface RaceProfile { pace: number; skill: number; start: number }
export const NEUTRAL_PROFILE: RaceProfile = { pace: 0, skill: 80, start: 10 };

/** Faster cars and better tyre managers wear tyres more slowly. */
export function profileDegScale(p: RaceProfile): number {
  return Math.min(1.25, Math.max(0.7, (1 + p.pace * 0.35) * (1 - (p.skill - 80) * 0.006)));
}

/**
 * Seconds lost in traffic: until the first stop a car stuck in the pack loses time in dirty air
 * (more from deeper grid slots, more where passing is hard, less for a faster car). Each stop
 * also drops you back into traffic, which costs more for a car that cannot pass easily.
 */
export function trafficCost(s: Strategy, cond: Conditions, p: RaceProfile): number {
  const { track } = cond;
  const pack = Math.min(1, (p.start - 1) / 12) * Math.max(0, 1 + p.pace * 1.2);
  const dirtyAir = 0.35 * pack * (0.4 + track.overtake);
  const firstStop = s.stints[0]!.end;
  const rejoin = (s.stints.length - 1) * (1.2 + track.overtake * 2) * Math.max(0.2, 1 + p.pace * 1.5);
  return dirtyAir * firstStop + rejoin;
}

/** Expected race time for this car and driver: tyre model with their wear rate, plus traffic. */
export function effectiveTime(s: Strategy, cond: Conditions, p: RaceProfile): number {
  return raceTime(s, { ...cond, degScale: (cond.degScale ?? 1) * profileDegScale(p) }) + trafficCost(s, cond, p);
}

/** Risk aversion: front-runners pay for every extra stop and for ending on a tyre near its cliff. */
function riskCost(s: Strategy, cond: Conditions, p: RaceProfile): number {
  const front = Math.max(0, (11 - p.start) / 10);
  const last = s.stints[s.stints.length - 1]!;
  const len = last.end - last.start + 1;
  const cliff = COMPOUNDS[last.compound].life / (cond.track.degFactor * cond.weather.degMult * profileDegScale(p));
  const cliffRisk = Math.max(0, len - cliff * 0.85) * 0.6;
  return front * ((s.stints.length - 1) * (4 + cond.track.overtake * 8) + cliffRisk * 2);
}

export function optimise(cond: Conditions, profile: RaceProfile = NEUTRAL_PROFILE): RankedStrategy[] {
  const N = cond.track.laps;
  const cost = (st: Strategy) => effectiveTime(st, cond, profile) + riskCost(st, cond, profile);
  const cs: Compound[] = ["S", "M", "H"];
  const best: RankedStrategy[] = [];
  const minStint = 7;
  for (const a of cs) for (const b of cs) {
    if (a === b) continue;
    let top: RankedStrategy | null = null;
    for (let p = minStint; p <= N - minStint; p++) {
      const s = build([a, b], [p], N);
      const t = cost(s);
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
        const t = cost(s);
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
  mean: number; pWin: number; pPodium: number; pPoints: number; scRate: number; p10: number; p50: number; p90: number;
}


export function fmtTime(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${s.toFixed(3).padStart(6, "0")}`;
}
export function fmtLap(sec: number): string {
  const m = Math.floor(sec / 60);
  return `${m}:${(sec - m * 60).toFixed(3).padStart(6, "0")}`;
}
