import { describe, it, expect } from "vitest";
import { TRACKS, WEATHER, optimise, raceTime, predictPosition } from "../lib/strategy";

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
  it("predicted position stays within P1–P20", () => {
    expect(predictPosition(1, 999, TRACKS.monza)).toBe(1);
    expect(predictPosition(20, -999, TRACKS.monza)).toBe(20);
  });
});
