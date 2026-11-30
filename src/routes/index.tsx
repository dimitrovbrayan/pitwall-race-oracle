import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { Activity, CloudRain, Dices, Flag, Gauge, Siren, Timer, Trophy } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { REFERENCE_DRIVER, profileFor, simulateField } from "@/lib/field";
import { EngineerChat } from "@/components/pitwall/EngineerChat";
import {
  COMPOUNDS, TRACKS, WEATHER, fmtLap, fmtTime, lapTimes, optimise, pitLaps, raceTime, reactToSC, tyreLapDelta,
  type Compound, type Conditions, type TrackId, type WeatherId,
} from "@/lib/strategy";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PitWall AI — Race Strategy Dashboard" },
      { name: "description", content: "Plan F1 race strategy: tyre degradation, pit windows, Safety Car scenarios and Monte Carlo finishing predictions." },
      { property: "og:title", content: "PitWall AI — Race Strategy Dashboard" },
      { property: "og:description", content: "F1 strategy engineering dashboard with tyre models and Monte Carlo race simulation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

const TYRE_VAR: Record<Compound, string> = { S: "var(--tyre-soft)", M: "var(--tyre-medium)", H: "var(--tyre-hard)" };
const SERIES = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)"];
const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, backdropFilter: "blur(12px)", boxShadow: "0 10px 30px -10px rgb(0 0 0 / 0.6)", fontFamily: "var(--font-mono)", fontSize: 12 };
const axis = { stroke: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" };

function Panel({ title, icon, children, right, className = "" }: { title: string; icon: ReactNode; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={`glass rise relative overflow-hidden rounded-xl transition-colors duration-300 hover:border-primary/25 ${className}`}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-primary/60 to-transparent" />
      <header className="flex items-center justify-between gap-2 border-b border-border/60 px-5 py-3.5">
        <h2 className="flex min-w-0 items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-foreground/80">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary">{icon}</span><span className="truncate">{title}</span>
        </h2>
        {right}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

function TyreBadge({ c }: { c: Compound }) {
  return (
    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 bg-background font-mono text-[10px] font-bold" style={{ borderColor: TYRE_VAR[c], color: TYRE_VAR[c] }}>{c}</span>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "primary" | "success" }) {
  return (
    <div className="glass rise relative overflow-hidden rounded-xl px-5 py-4 transition-transform duration-300 hover:-translate-y-0.5">
      <div className={`absolute inset-y-3 left-0 w-0.5 rounded-full ${tone === "primary" ? "bg-primary" : tone === "success" ? "bg-success" : "bg-border"}`} />
      <div className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">{label}</div>
      <div className={`mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums ${tone === "primary" ? "text-primary" : tone === "success" ? "text-success" : ""}`}>{value}</div>
      {sub && <div className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

function Dashboard() {
  const [trackId, setTrackId] = useState<TrackId>("monza");
  const [weatherId, setWeatherId] = useState<WeatherId>("dry");
  const [start, setStart] = useState(6);
  const [carPace, setCarPace] = useState(-0.1);
  const [scOn, setScOn] = useState(false);
  const [scLap, setScLap] = useState(20);
  const [selected, setSelected] = useState(0);
  const [seed, setSeed] = useState(2026);

  const track = TRACKS[trackId];
  const weather = WEATHER[weatherId];
  const safeScLap = Math.min(scLap, track.laps - 5);
  const base: Conditions = { track, weather, scLap: null, scLength: 4 };
  const withSc: Conditions = { ...base, scLap: scOn ? safeScLap : null };

  const profile = profileFor(REFERENCE_DRIVER, start, weatherId === "rain", carPace);
  const ranked = useMemo(() => optimise(base, profile).slice(0, 5), [trackId, weatherId, start, carPace]);
  const choice = ranked[Math.min(selected, ranked.length - 1)]!;
  const optimal = ranked[0]!;
  const reference = ranked[Math.min(2, ranked.length - 1)]!.strategy;

  const scOptimal = useMemo(() => (scOn ? optimise(withSc, profile)[0]! : null), [trackId, weatherId, scOn, safeScLap, start, carPace]);
  const reactive = scOn ? reactToSC(choice.strategy, safeScLap) : choice.strategy;
  const planTimeSc = raceTime(choice.strategy, withSc);
  const reactTimeSc = raceTime(reactive, withSc);
  const scGain = planTimeSc - reactTimeSc;
  const active = scOn ? reactive : choice.strategy;
  const activeTime = scOn ? reactTimeSc : choice.time;

  // Same full-field race model as the Race Simulator; a deployed Safety Car is applied in every run.
  const mc = useMemo(
    () => simulateField({ driver: REFERENCE_DRIVER, start, strategy: choice.strategy, reference, cond: withSc, runs: 1000, seed, paceOffset: carPace }),
    [choice, reference, start, carPace, seed, trackId, weatherId, scOn, safeScLap],
  );
  const predicted = mc.p50;

  const degData = useMemo(() => Array.from({ length: 46 }, (_, age) => ({
    age, S: +tyreLapDelta(track, weather, "S", age).toFixed(3), M: +tyreLapDelta(track, weather, "M", age).toFixed(3), H: +tyreLapDelta(track, weather, "H", age).toFixed(3),
  })), [trackId, weatherId]);

  const paceData = useMemo(() => {
    const top = ranked.slice(0, 3).map((r) => lapTimes(r.strategy, withSc));
    const pits = ranked.slice(0, 3).map((r) => pitLaps(r.strategy));
    return Array.from({ length: track.laps }, (_, i) => {
      const row: Record<string, number> = { lap: i + 1 };
      top.forEach((lt, k) => { row[`s${k}`] = +(((lt[i] ?? 0) + (pits[k]!.includes(i + 1) ? track.pitLoss : 0))).toFixed(3); });
      return row;
    });
  }, [ranked, scOn, safeScLap]);

  const scAdvice = !scOn ? "" : scGain > 0.5
    ? `Box under SC on L${safeScLap}: gains ${scGain.toFixed(1)}s vs staying out.`
    : "Stay out: the stop is too far from our planned window to pay off.";

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-4 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-7 w-1.5 shrink-0 bg-primary" />
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-black uppercase italic tracking-tight">PitWall<span className="text-primary"> AI</span></h1>
              <p className="truncate font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Race Strategy Engineering Suite</p>
            </div>
          </div>
          <nav className="flex flex-wrap justify-end gap-1 font-mono text-xs uppercase">
            <Link to="/" className="rounded-md bg-primary/15 px-3 py-1.5 text-primary">Strategy</Link>
            <Link to="/simulator" className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Race Simulator</Link>
            <Link to="/head-to-head" className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Head-to-Head</Link>
            <Link to="/methodology" className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Methodology</Link>
          </nav>
          <div className="hidden items-center gap-5 font-mono text-xs text-muted-foreground xl:flex">
            <span>{track.name.toUpperCase()} · {track.laps} LAPS · {track.lengthKm} KM</span>
            <span>TRACK {weather.trackTemp}°C</span>
            <span className="flex items-center gap-1.5 text-success"><span className="h-2 w-2 animate-pulse rounded-full bg-success" />LIVE MODEL</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-6 px-4 py-6 md:px-8 md:py-8">
        {/* Session setup */}
        <Panel title="Session Setup" icon={<Flag className="h-3.5 w-3.5" />}>
          <div className="grid gap-5 lg:grid-cols-[2fr_1.4fr_1fr_1fr]">
            <div>
              <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Circuit</div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                {Object.values(TRACKS).map((t) => (
                  <button key={t.id} onClick={() => { setTrackId(t.id); setSelected(0); }}
                    className={`rounded-lg border px-3 py-2.5 text-left transition-all duration-200 ${t.id === trackId ? "border-primary bg-primary/15 shadow-[0_0_20px_-6px_var(--primary)]" : "border-border hover:border-muted-foreground"}`}>
                    <div className="truncate text-sm font-bold">{t.name.split("-")[0]}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">{t.laps} laps</div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Weather</div>
              <div className="grid grid-cols-2 gap-1.5">
                {Object.values(WEATHER).map((w) => (
                  <button key={w.id} onClick={() => { setWeatherId(w.id); setSelected(0); }}
                    className={`rounded-lg border px-3 py-2.5 text-left text-xs transition-all duration-200 ${w.id === weatherId ? "border-primary bg-primary/15 shadow-[0_0_20px_-6px_var(--primary)]" : "border-border hover:border-muted-foreground"}`}>
                    <div className="truncate font-semibold">{w.label}</div>
                    <div className="font-mono text-[10px] text-muted-foreground">{w.trackTemp}°C track</div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="grid" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Starting position</label>
              <div className="flex items-center gap-2">
                <button aria-label="Move up the grid" onClick={() => setStart((s) => Math.max(1, s - 1))} className="h-10 w-10 rounded-sm border border-border font-mono hover:border-primary">−</button>
                <input id="grid" type="number" min={1} max={20} value={start}
                  onChange={(e) => setStart(Math.min(20, Math.max(1, Number(e.target.value) || 1)))}
                  className="h-10 w-16 rounded-sm border border-input bg-background text-center font-mono text-xl font-bold outline-hidden focus:border-primary" />
                <button aria-label="Move down the grid" onClick={() => setStart((s) => Math.min(20, s + 1))} className="h-10 w-10 rounded-sm border border-border font-mono hover:border-primary">+</button>
              </div>
              <div className="mt-2 font-mono text-[10px] text-muted-foreground">Grid slot P{start}</div>
            </div>
            <div>
              <div className="mb-2 flex justify-between font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                <span>Car pace vs field</span><span className="text-foreground">{carPace > 0 ? "+" : ""}{carPace.toFixed(2)}s</span>
              </div>
              <Slider value={[carPace]} min={-0.6} max={0.6} step={0.05} onValueChange={(v) => setCarPace(v[0] ?? 0)} aria-label="Car pace vs field" />
              <div className="mt-3 flex justify-between font-mono text-[10px] text-muted-foreground"><span>Faster</span><span>Slower</span></div>
            </div>
          </div>
        </Panel>

        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Stat label="Optimal strategy" value={optimal.strategy.label.split(" ")[1] ?? ""} sub={optimal.strategy.label.split(" ")[0] ?? ""} tone="primary" />
          <Stat label="Pit window" value={pitLaps(active).map((l) => `L${l}`).join(" / ")} sub={`Pit loss ${track.pitLoss}s`} />
          <Stat label="Race time (plan)" value={fmtTime(activeTime)} sub={scOn ? "Incl. Safety Car" : "Green-flag race"} />
          <Stat label="Predicted finish" value={`P${predicted}`} sub={`From P${start} · ${predicted < start ? `+${start - predicted}` : predicted > start ? `−${predicted - start}` : "±0"} places`} tone="success" />
          <Stat label="Podium probability" value={`${(mc.pPodium * 100).toFixed(1)}%`} sub={`Points ${(mc.pPoints * 100).toFixed(0)}% · Win ${(mc.pWin * 100).toFixed(1)}%`} />
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
          {/* Strategy timeline */}
          <Panel title="Strategy Timeline · Ranked Options" icon={<Timer className="h-3.5 w-3.5" />}
            right={<div className="flex items-center gap-3 font-mono text-[10px] text-muted-foreground">{(["S", "M", "H"] as Compound[]).map((c) => <span key={c} className="flex items-center gap-1"><TyreBadge c={c} />{COMPOUNDS[c].name}</span>)}</div>}>
            <div className="space-y-2">
              {ranked.map((r, i) => {
                const strat = i === selected && scOn ? reactive : r.strategy;
                return (
                  <button key={r.strategy.label} onClick={() => setSelected(i)}
                    className={`grid w-full grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-3 rounded-lg border p-2.5 text-left transition-all duration-200 sm:grid-cols-[2.5rem_10rem_minmax(0,1fr)_6rem] ${i === selected ? "border-primary bg-primary/10" : "border-border hover:border-muted-foreground"}`}>
                    <span className={`font-mono text-sm font-bold ${i === 0 ? "text-primary" : "text-muted-foreground"}`}>#{i + 1}</span>
                    <span className="min-w-0 truncate text-sm font-semibold">{r.strategy.label}</span>
                    <div className="relative col-span-2 flex h-8 overflow-hidden rounded-md bg-muted sm:col-span-1">
                      {strat.stints.map((st, k) => (
                        <div key={k} className="flex h-full items-center justify-center border-r-2 border-background font-mono text-[10px] font-bold text-background"
                          style={{ width: `${((st.end - st.start + 1) / track.laps) * 100}%`, background: TYRE_VAR[st.compound] }}>
                          {st.end - st.start + 1 > 5 && `${COMPOUNDS[st.compound].name.toUpperCase()} ${st.end - st.start + 1}L`}
                        </div>
                      ))}
                      {scOn && <div className="absolute inset-y-0 border-x-2 border-warning bg-warning/30" style={{ left: `${((safeScLap - 1) / track.laps) * 100}%`, width: `${(4 / track.laps) * 100}%` }} />}
                    </div>
                    <span className="hidden text-right font-mono text-xs text-muted-foreground sm:block">{i === 0 ? "BASELINE" : `+${(r.time - optimal.time).toFixed(1)}s`}</span>
                  </button>
                );
              })}
              <div className="flex justify-between px-1 pt-1 font-mono text-[10px] text-muted-foreground sm:ml-[13.5rem] sm:mr-[6.75rem]">
                <span>L1</span><span>L{Math.round(track.laps / 2)}</span><span>L{track.laps}</span>
              </div>
            </div>
            <div className="mt-5 rounded-lg border-l-2 border-primary bg-primary/10 px-3 py-2 text-sm">
              <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-primary">Recommendation · </span>
              Run <b>{optimal.strategy.label}</b>. Box on {pitLaps(optimal.strategy).map((l) => `lap ${l}`).join(" and ")}{" "}
              (window ±2 laps). Expected advantage over next-best: {((ranked[1]?.time ?? optimal.time) - optimal.time).toFixed(1)}s.
            </div>
          </Panel>

          {/* Safety car */}
          <Panel title="Safety Car Simulation" icon={<Siren className="h-3.5 w-3.5" />}
            right={<div className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground"><label htmlFor="sc">DEPLOY SC</label><Switch id="sc" checked={scOn} onCheckedChange={setScOn} /></div>}>
            <div className={scOn ? "" : "opacity-50"}>
              <div className="mb-2 flex justify-between font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                <span>Deployment lap</span><span className="text-foreground">L{safeScLap} – L{safeScLap + 3}</span>
              </div>
              <Slider disabled={!scOn} value={[safeScLap]} min={2} max={track.laps - 5} step={1} onValueChange={(v) => setScLap(v[0] ?? 2)} aria-label="Safety Car lap" />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2 font-mono text-xs">
              <div className="rounded-lg border border-border/60 bg-background/30 p-3"><div className="text-[10px] text-muted-foreground">HISTORIC SC PROB.</div><div className="text-lg font-bold">{Math.round(Math.min(0.95, track.scProb + weather.scAdd) * 100)}%</div></div>
              <div className="rounded-lg border border-border/60 bg-background/30 p-3"><div className="text-[10px] text-muted-foreground">PIT LOSS UNDER SC</div><div className="text-lg font-bold">{(track.pitLoss * 0.45).toFixed(1)}s</div></div>
              <div className="rounded-lg border border-border/60 bg-background/30 p-3"><div className="text-[10px] text-muted-foreground">STAY OUT</div><div className="text-lg font-bold">{scOn ? fmtTime(planTimeSc) : "—"}</div></div>
              <div className="rounded-lg border border-border/60 bg-background/30 p-3"><div className="text-[10px] text-muted-foreground">REACT &amp; BOX</div><div className="text-lg font-bold text-success">{scOn ? fmtTime(reactTimeSc) : "—"}</div></div>
            </div>
            <div className={`mt-5 rounded-lg border-l-2 px-3 py-2 text-sm ${scOn ? (scGain > 0.5 ? "border-success bg-success/10" : "border-warning bg-warning/10") : "border-border bg-muted"}`}>
              {scOn ? (
                <>
                  <b className="font-mono">{scGain > 0.5 ? "BOX, BOX, BOX" : "STAY OUT"}</b> · {scAdvice}
                  {scOptimal && <div className="mt-1 text-xs text-muted-foreground">Re-optimised for this SC: {scOptimal.strategy.label}, stops {pitLaps(scOptimal.strategy).map((l) => `L${l}`).join(" / ")}.</div>}
                </>
              ) : "Switch on Safety Car to simulate a neutralisation and see whether we should react."}
            </div>
          </Panel>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Panel title="Tyre Degradation Model" icon={<Gauge className="h-3.5 w-3.5" />} right={<span className="font-mono text-[10px] text-muted-foreground">Δ LAP TIME (s) vs TYRE AGE</span>}>
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={degData} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid stroke="var(--grid-line)" strokeDasharray="3 3" />
                  <XAxis dataKey="age" {...axis} />
                  <YAxis {...axis} domain={[-1, 4]} allowDataOverflow />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => `Tyre age ${l} laps`} formatter={(v: number) => `${v > 0 ? "+" : ""}${v.toFixed(3)}s`} />
                  <Legend wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
                  {(["S", "M", "H"] as Compound[]).map((c) => <Line key={c} type="monotone" dataKey={c} name={COMPOUNDS[c].name} stroke={TYRE_VAR[c]} strokeWidth={2.5} dot={false} animationDuration={900} />)}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[11px]">
              {(["S", "M", "H"] as Compound[]).map((c) => (
                <div key={c} className="flex items-center gap-2 rounded-lg border border-border/60 bg-background/30 p-3">
                  <TyreBadge c={c} />
                  <div className="min-w-0"><div className="truncate text-muted-foreground">Cliff ≈ L{Math.round(COMPOUNDS[c].life / (track.degFactor * weather.degMult))}</div><div>{COMPOUNDS[c].offset > 0 ? "+" : ""}{COMPOUNDS[c].offset.toFixed(2)}s pace</div></div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Race Pace Projection · Top 3" icon={<Activity className="h-3.5 w-3.5" />} right={<span className="font-mono text-[10px] text-muted-foreground">LAP TIME (s) incl. PIT</span>}>
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={paceData} margin={{ top: 5, right: 10, left: -5, bottom: 0 }}>
                  <CartesianGrid stroke="var(--grid-line)" strokeDasharray="3 3" />
                  <XAxis dataKey="lap" {...axis} />
                  <YAxis {...axis} domain={[Math.floor(track.baseLap - 1), Math.ceil(track.baseLap + weather.lapAdd + 4)]} allowDataOverflow tickFormatter={(v: number) => v.toFixed(0)} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => `Lap ${l}`} formatter={(v: number) => fmtLap(v)} />
                  <Legend wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
                  {scOn && <ReferenceArea x1={safeScLap} x2={safeScLap + 3} fill="var(--warning)" fillOpacity={0.15} label={{ value: "SC", fill: "var(--warning)", fontSize: 11 }} />}
                  {ranked.slice(0, 3).map((r, k) => <Line key={k} type="linear" dataKey={`s${k}`} name={r.strategy.label} stroke={SERIES[k]} strokeWidth={k === 0 ? 2.5 : 1.5} dot={false} animationDuration={900} />)}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
          <Panel title={`Monte Carlo · ${mc.runs.toLocaleString()} Race Simulations`} icon={<Dices className="h-3.5 w-3.5" />}
            right={<button onClick={() => setSeed((s) => s + 1)} className="rounded-md border border-border px-3 py-1.5 font-mono text-[10px] uppercase transition-colors hover:border-primary hover:bg-primary/10">Re-run</button>}>
            <div className="mb-3 text-xs text-muted-foreground">Strategy: <span className="text-foreground">{choice.strategy.label}</span> · random Safety Cars, pit stop variance and lap noise</div>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_14rem]">
              <div className="h-96">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={mc.histogram} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
                    <CartesianGrid stroke="var(--grid-line)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="pos" {...axis} tickFormatter={(v: number) => `P${v}`} />
                    <YAxis {...axis} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--accent)" }} labelFormatter={(l) => `Finish P${l}`} formatter={(v: number) => [`${v} runs (${((v / mc.runs) * 100).toFixed(1)}%)`, "Frequency"]} />
                    <ReferenceLine x={start} stroke="var(--muted-foreground)" strokeDasharray="4 4" label={{ value: "GRID", fill: "var(--muted-foreground)", fontSize: 10, position: "top" }} />
                    <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                      {mc.histogram.map((h) => <Cell key={h.pos} fill={h.pos <= 3 ? "var(--primary)" : h.pos <= 10 ? "var(--chart-2)" : "var(--muted-foreground)"} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono text-xs lg:grid-cols-1">
                {[
                  ["Mean finish", `P${mc.mean.toFixed(2)}`],
                  ["80% interval", `P${mc.p10} – P${mc.p90}`],
                  ["Win", `${(mc.pWin * 100).toFixed(1)}%`],
                  ["Podium", `${(mc.pPodium * 100).toFixed(1)}%`],
                  ["Points (top 10)", `${(mc.pPoints * 100).toFixed(1)}%`],
                  ["Runs with SC", `${(mc.scRate * 100).toFixed(0)}%`],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/30 px-3 py-2.5"><span className="text-muted-foreground">{k}</span><span className="font-bold">{v}</span></div>
                ))}
              </div>
            </div>
          </Panel>

          <Panel title="AI Race Engineer" icon={<Trophy className="h-3.5 w-3.5" />} right={<span className="flex items-center gap-1 font-mono text-[10px] text-success"><span className="h-1.5 w-1.5 rounded-full bg-success" />CH 1</span>}>
            <EngineerChat ctx={{
              trackName: track.name, laps: track.laps, start, predicted, weather: weather.label,
              bestLabel: choice.strategy.label, pitLaps: pitLaps(active), scLap: scOn ? safeScLap : null, scAdvice, pPodium: mc.pPodium, pPoints: mc.pPoints,
            }} />
          </Panel>
        </div>

        <footer className="flex items-center gap-2 py-4 font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
          <CloudRain className="h-3 w-3" /> Simulated data · models for demonstration only
        </footer>
      </main>
    </div>
  );
}
