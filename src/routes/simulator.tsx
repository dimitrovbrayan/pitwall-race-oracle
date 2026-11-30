import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { BarChart3, Dices, Flag, Target, Trophy, User } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { findDriver, profileFor, simulateField } from "@/lib/field";
import { TRACKS, WEATHER, fmtTime, optimise, pitLaps, type TrackId, type WeatherId } from "@/lib/strategy";

export const Route = createFileRoute("/simulator")({
  head: () => ({
    meta: [
      { title: "Race Simulator — PitWall AI" },
      { name: "description", content: "Simulate a race for any driver, grid slot, track and weather: win and podium odds, expected finish and recommended strategy." },
      { property: "og:title", content: "Race Simulator — PitWall AI" },
      { property: "og:description", content: "Monte Carlo race simulator with win, podium and finishing-position predictions." },
    ],
  }),
  component: Simulator,
});

const label = "font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground";
const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontFamily: "var(--font-mono)", fontSize: 12 };
const axis = { stroke: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" };

function Card({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="glass rise relative overflow-hidden rounded-xl">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-primary/60 to-transparent" />
      <header className="flex items-center gap-2 border-b border-border/60 px-5 py-3.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary">{icon}</span>
        <h2 className="truncate font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-foreground/80">{title}</h2>
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Kpi({ k, v, sub, tone }: { k: string; v: string; sub: string; tone?: string }) {
  return (
    <div className="glass rise rounded-xl px-5 py-4">
      <div className={label}>{k}</div>
      <div className={`mt-2 font-mono text-3xl font-bold tabular-nums ${tone ?? ""}`}>{v}</div>
      <div className="mt-1 truncate text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}

function Simulator() {
  const [driver, setDriver] = useState("Lewis Hamilton");
  const [start, setStart] = useState(5);
  const [trackId, setTrackId] = useState<TrackId>("monza");
  const [weatherId, setWeatherId] = useState<WeatherId>("dry");
  const [seed, setSeed] = useState(7);

  const track = TRACKS[trackId];
  const weather = WEATHER[weatherId];
  const cond = { track, weather, scLap: null, scLength: 4 };
  const profile = useMemo(() => findDriver(driver), [driver]);
  const ranked = useMemo(() => optimise(cond, profileFor(profile, start, weatherId === "rain")), [trackId, weatherId, profile, start]);
  const best = ranked[0]!;
  const reference = ranked[Math.min(2, ranked.length - 1)]!.strategy;
  const mc = useMemo(() => simulateField({ driver: profile, start, strategy: best.strategy, reference, cond, runs: 1000, seed }), [profile, best, reference, start, seed, trackId, weatherId]);
  const name = driver.trim() || "Driver";
  const gainPlaces = start - mc.mean;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-border bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-4 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-7 w-1.5 shrink-0 bg-primary" />
            <h1 className="truncate text-2xl font-black uppercase italic tracking-tight">PitWall<span className="text-primary"> AI</span></h1>
          </div>
          <nav className="flex flex-wrap justify-end gap-1 font-mono text-xs uppercase">
            <Link to="/" className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Strategy</Link>
            <Link to="/simulator" className="rounded-md bg-primary/15 px-3 py-1.5 text-primary">Race Simulator</Link>
            <Link to="/head-to-head" className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Head-to-Head</Link>
            <Link to="/methodology" className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Methodology</Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-6 px-4 py-6 md:px-8 md:py-8">
        <Card title="Simulation Inputs" icon={<Flag className="h-3.5 w-3.5" />}>
          <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr_2fr_1.6fr]">
            <div>
              <label htmlFor="driver" className={`${label} mb-2 block`}>Driver name</label>
              <input id="driver" value={driver} onChange={(e) => setDriver(e.target.value)} maxLength={40}
                className="h-11 w-full rounded-lg border border-input bg-background/50 px-3 text-sm outline-hidden focus:border-primary" />
            </div>
            <div>
              <label htmlFor="start" className={`${label} mb-2 block`}>Starting position</label>
              <select id="start" value={start} onChange={(e) => setStart(Number(e.target.value))}
                className="h-11 w-full rounded-lg border border-input bg-background/50 px-3 font-mono text-sm outline-hidden focus:border-primary">
                {Array.from({ length: 20 }, (_, i) => <option key={i} value={i + 1}>P{i + 1}</option>)}
              </select>
            </div>
            <div>
              <div className={`${label} mb-2`}>Track</div>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {Object.values(TRACKS).map((t) => (
                  <button key={t.id} onClick={() => setTrackId(t.id)} aria-pressed={t.id === trackId}
                    className={`truncate rounded-lg border px-2 py-2.5 text-sm font-bold transition-all ${t.id === trackId ? "border-primary bg-primary/15" : "border-border hover:border-muted-foreground"}`}>{t.name.split("-")[0]}</button>
                ))}
              </div>
            </div>
            <div>
              <div className={`${label} mb-2`}>Weather</div>
              <div className="grid grid-cols-2 gap-1.5">
                {Object.values(WEATHER).map((w) => (
                  <button key={w.id} onClick={() => setWeatherId(w.id)} aria-pressed={w.id === weatherId}
                    className={`truncate rounded-lg border px-2 py-2 text-xs font-semibold transition-all ${w.id === weatherId ? "border-primary bg-primary/15" : "border-border hover:border-muted-foreground"}`}>{w.label}</button>
                ))}
              </div>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi k="Win probability" v={`${(mc.pWin * 100).toFixed(1)}%`} sub={`${name} · ${track.name}`} tone="text-primary" />
          <Kpi k="Podium probability" v={`${(mc.pPodium * 100).toFixed(1)}%`} sub={`Points ${(mc.pPoints * 100).toFixed(0)}%`} />
          <Kpi k="Expected finish" v={`P${mc.mean.toFixed(1)}`} sub={`80% range P${mc.p10} – P${mc.p90}`} tone="text-success" />
          <Kpi k="Recommended strategy" v={best.strategy.label.split(" ")[1] ?? best.strategy.label} sub={`Box ${pitLaps(best.strategy).map((l) => `L${l}`).join(" / ")}`} />
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
          <Card title="Finishing Position Distribution" icon={<BarChart3 className="h-3.5 w-3.5" />}>
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mc.histogram} margin={{ top: 10, right: 5, left: -15, bottom: 0 }}>
                  <CartesianGrid stroke="var(--grid-line)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="pos" {...axis} tickFormatter={(v: number) => `P${v}`} />
                  <YAxis {...axis} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--accent)" }} labelFormatter={(l) => `Finish P${l}`} formatter={(v: number) => [`${v} runs (${((v / mc.runs) * 100).toFixed(1)}%)`, "Frequency"]} />
                  <ReferenceLine x={start} stroke="var(--muted-foreground)" strokeDasharray="4 4" label={{ value: "GRID", fill: "var(--muted-foreground)", fontSize: 10, position: "top" }} />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} animationDuration={900}>
                    {mc.histogram.map((h) => <Cell key={h.pos} fill={h.pos === 1 ? "var(--warning)" : h.pos <= 3 ? "var(--primary)" : h.pos <= 10 ? "var(--chart-2)" : "var(--muted-foreground)"} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="space-y-6">
            <Card title="Strategy Ranking" icon={<Target className="h-3.5 w-3.5" />}>
              <div className="space-y-2">
                {ranked.slice(0, 4).map((r, i) => (
                  <div key={r.strategy.label} className={`grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border px-3 py-2.5 ${i === 0 ? "border-primary bg-primary/10" : "border-border/60 bg-background/30"}`}>
                    <span className={`font-mono text-sm font-bold ${i === 0 ? "text-primary" : "text-muted-foreground"}`}>#{i + 1}</span>
                    <span className="truncate text-sm font-semibold">{r.strategy.label}</span>
                    <span className="font-mono text-xs text-muted-foreground">{i === 0 ? fmtTime(r.time) : `+${(r.time - best.time).toFixed(1)}s`}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card title="Simulation Summary" icon={<Dices className="h-3.5 w-3.5" />}>
              <p className="text-sm leading-relaxed">
                <User className="mr-1 inline h-4 w-4 text-primary" />
                <b>{name}</b> starts <b>P{start}</b> at {track.name} in {weather.label.toLowerCase()} conditions. Across {mc.runs.toLocaleString()} simulated races
                on a <b>{best.strategy.label}</b>, the expected result is <b>P{mc.mean.toFixed(1)}</b>
                {" "}({gainPlaces >= 0 ? `+${gainPlaces.toFixed(1)}` : gainPlaces.toFixed(1)} places). A Safety Car appeared in {(mc.scRate * 100).toFixed(0)}% of runs.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2 font-mono text-xs">
                {[["Runs", mc.runs.toLocaleString()], ["Best case", `P${mc.p10}`], ["Worst case", `P${mc.p90}`], ["Track temp", `${weather.trackTemp}°C`]].map(([k, v]) => (
                  <div key={k} className="flex justify-between rounded-lg border border-border/60 bg-background/30 px-3 py-2"><span className="text-muted-foreground">{k}</span><b>{v}</b></div>
                ))}
              </div>
              <button onClick={() => setSeed((s) => s + 1)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-2.5 font-mono text-xs font-bold uppercase text-primary-foreground transition-colors hover:bg-primary/90">
                <Trophy className="h-4 w-4" /> Re-run simulation
              </button>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
