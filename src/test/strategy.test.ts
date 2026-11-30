import { describe, it, expect } from "vitest";
import { TRACKS, WEATHER, optimise, raceTime } from "../lib/strategy";

const cond = { track: TRACKS.monza, weather: WEATHER.dry, scLap: null, scLength: 4 };

describe("strategy engine", () => {
  it("every optimal strategy uses at least two compounds", () => {
    for (const r of optimise(cond)) expect(new Set(r.strategy.stints.map((s) => s.compound)).size).toBeGreaterThan(1);
  });
  it("pitting under a Safety Car is cheaper than under green", () => {
    const s = optimise(cond)[0]!.strategy;
    const pit = s.stints[0]!.end;
    const green = raceTime(s, { ...cond, scLap: pit + 10 > 50 ? 2 : pit + 10, scLength: 4 });
    const sc = raceTime(s, { ...cond, scLap: pit, scLength: 4 });
    expect(sc).toBeLessThan(green);
  });
});

describe("profile-aware optimiser", () => {
  const stops = (r: ReturnType<typeof optimise>) => r[0]!.strategy.stints.length - 1;
  const firstStop = (r: ReturnType<typeof optimise>) => r[0]!.strategy.stints[0]!.end;
  const monaco = { track: TRACKS.monaco, weather: WEATHER.dry, scLap: null, scLength: 4 };
  it("a pole-sitter takes fewer stops than a backmarker starting deep", () => {
    expect(stops(optimise(monaco, { pace: -0.5, skill: 98, start: 1 }))).toBeLessThan(stops(optimise(monaco, { pace: 0.3, skill: 74, start: 18 })));
  });
  it("starting deep brings the first stop forward (undercut)", () => {
    expect(firstStop(optimise(cond, { pace: 0, skill: 80, start: 18 }))).toBeLessThan(firstStop(optimise(cond, { pace: 0, skill: 80, start: 1 })));
  });
  it("a faster car runs a longer first stint than a slower one", () => {
    expect(firstStop(optimise(cond, { pace: -0.5, skill: 80, start: 5 }))).toBeGreaterThan(firstStop(optimise(cond, { pace: 0.4, skill: 80, start: 5 })));
  });
});
