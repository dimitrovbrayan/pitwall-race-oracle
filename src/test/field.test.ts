import { describe, expect, it } from "vitest";
import { REFERENCE_DRIVER, findDriver, simulateField } from "@/lib/field";
import { TRACKS, WEATHER, optimise } from "@/lib/strategy";

const cond = { track: TRACKS.monza, weather: WEATHER.dry, scLap: null, scLength: 4 };
const ranked = optimise(cond);
const run = (name: string, start: number, c = cond) =>
  simulateField({ driver: findDriver(name), start, strategy: ranked[0]!.strategy, reference: ranked[2]!.strategy, cond: c, runs: 600, seed: 1 });

describe("race simulator realism", () => {
  it("Verstappen out-scores a backmarker from the same grid slot", () => {
    expect(run("Verstappen", 5).pWin).toBeGreaterThan(run("Colapinto", 5).pWin);
    expect(run("Verstappen", 5).mean).toBeLessThan(run("Colapinto", 5).mean);
  });
  it("starting further back lowers podium chances", () => {
    expect(run("Norris", 2).pPodium).toBeGreaterThan(run("Norris", 15).pPodium);
  });
  it("is deterministic for a seed", () => {
    expect(run("Leclerc", 4)).toEqual(run("Leclerc", 4));
  });
  it("a deployed Safety Car is applied in every run", () => {
    const m = simulateField({ driver: REFERENCE_DRIVER, start: 6, strategy: ranked[0]!.strategy, reference: ranked[2]!.strategy, cond: { ...cond, scLap: 20 }, runs: 200, seed: 2 });
    expect(m.scRate).toBe(1);
  });
  it("a faster car pace improves the expected finish", () => {
    const at = (paceOffset: number) => simulateField({ driver: REFERENCE_DRIVER, start: 10, strategy: ranked[0]!.strategy, reference: ranked[2]!.strategy, cond, runs: 400, seed: 2, paceOffset }).mean;
    expect(at(-0.4)).toBeLessThan(at(0.4));
  });
  it("head-to-head drivers share one race, so their win chances never exceed 100% combined", () => {
    const m = simulateField({ driver: findDriver("Verstappen"), start: 2, rival: { driver: findDriver("Norris"), start: 1 }, strategy: ranked[0]!.strategy, reference: ranked[2]!.strategy, cond, runs: 500, seed: 4 });
    expect(m.pWin + m.rival!.pWin).toBeLessThanOrEqual(1);
    expect(m.pPodium + m.rival!.pPodium).toBeLessThanOrEqual(2);
  });
});
