import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { BarChart3, Flag, Swords, Target } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DRIVERS, TEAMS, findDriver, profileFor, simulateField } from "@/lib/field";
import { TRACKS, WEATHER, fmtTime, optimise, pitLaps, type TrackId, type WeatherId } from "@/lib/strategy";

export const Route = createFileRoute("/head-to-head")({
  head: () => ({
    meta: [
      { title: "Head-to-Head — PitWall AI" },
      { name: "description", content: "Compare two F1 drivers on any track and weather: win, podium and finishing-position odds side by side." },
      { property: "og:title", content: "Head-to-Head — PitWall AI" },
      { property: "og:description", content: "Side-by-side Monte Carlo comparison of two F1 drivers." },
    ],
  }),
  component: HeadToHead,
});

const label = "font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground";
const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontFamily: "var(--font-mono)", fontSize: 12 };
const axis = { stroke: "var(--muted-foreground)", fontSize: 11, fontFamily: "var(--font-mono)" };
const A_COL = "var(--primary)";
const B_COL = "var(--chart-2)";
const field = "h-11 w-full rounded-lg border border-input bg-background/50 px-3 text-sm outline-hidden focus:border-primary";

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

function Versus({ k, a, b, fmt, lowerWins }: { k: string; a: number; b: number; fmt: (v: number) => string; lowerWins?: boolean }) {
  const aWins = lowerWins ? a < b : a > b;
  const tie = a === b;
  const total = lowerWins ? 1 / a + 1 / b : a + b;
  const share = total > 0 ? ((lowerWins ? 1 / a : a) / total) * 100 : 50;
  return (
    <div className="glass rise rounded-xl px-5 py-4">
      <div className={label}>{k}</div>
      <div className="mt-2 flex items-end justify-between gap-2 font-mono tabular-nums">
        <span className={`text-3xl font-bold ${!tie && aWins ? "text-primary" : "text-foreground/70"}`}>{fmt(a)}</span>
        <span className={`text-3xl font-bold ${!tie && !aWins ? "text-info" : "text-foreground/70"}`}>{fmt(b)}</span>
      </div>
      <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary transition-all duration-700" style={{ width: `${share}%` }} />
        <div className="h-full flex-1 bg-info" />
      </div>
    </div>
  );
}

function DriverInput({ id, side, name, setName, start, setStart }: { id: string; side: string; name: string; setName: (v: string) => void; start: number; setStart: (v: number) => void }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
      <div>
        <label htmlFor={`${id}-name`} className={`${label} mb-2 block`}>{side}</label>
        <select id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} className={field}>
          {DRIVERS.map((d) => <option key={d.name} value={d.name}>{d.name} · {TEAMS[d.team].name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-start`} className={`${label} mb-2 block`}>Grid</label>
        <select id={`${id}-start`} value={start} onChange={(e) => setStart(Number(e.target.value))} className={`${field} font-mono`}>
          {Array.from({ length: 20 }, (_, i) => <option key={i} value={i + 1}>P{i + 1}</option>)}
        </select>
      </div>
    </div>
  );
}

function HeadToHead() {
  const [aName, setAName] = useState("Max Verstappen");
  const [bName, setBName] = useState("Lando Norris");
  const [aStart, setAStart] = useState(2);
  const [bStart, setBStart] = useState(1);
  const [trackId, setTrackId] = useState<TrackId>("silverstone");
  const [weatherId, setWeatherId] = useState<WeatherId>("dry");

  const track = TRACKS[trackId];
  const weather = WEATHER[weatherId];
  const cond = { track, weather, scLap: null, scLength: 4 };
  const A = findDriver(aName), B = findDriver(bName);
  const wet = weatherId === "rain";
  const neutral = useMemo(() => optimise(cond), [trackId, weatherId]);
  const reference = neutral[Math.min(2, neutral.length - 1)]!.strategy;
  // Each driver gets the plan optimised for their car, skill and grid slot.
  const ranked = useMemo(() => optimise(cond, profileFor(A, aStart, wet)), [trackId, weatherId, aName, aStart]);
  const rankedB = useMemo(() => optimise(cond, profileFor(B, bStart, wet)), [trackId, weatherId, bName, bStart]);
  const best = ranked[0]!;
  const bestB = rankedB[0]!;
  // Both drivers race in the same simulated field, so their odds are directly comparable.
  const sameSlot = aStart === bStart;
  const sameDriver = A.name === B.name;
  const pairRun = useMemo(() => simulateField({ driver: A, start: aStart, rival: { driver: B, start: bStart, strategy: bestB.strategy }, strategy: best.strategy, reference, cond, runs: 1000, seed: 11 }), [aName, bName, aStart, bStart, best, bestB, reference, trackId, weatherId]);
  const ma = pairRun;
  const mb = pairRun.rival ?? pairRun;
  const dist = ma.histogram.map((h, i) => ({ pos: h.pos, A: +((h.count / ma.runs) * 100).toFixed(1), B: +(((mb.histogram[i]?.count ?? 0) / mb.runs) * 100).toFixed(1) }));
  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  const short = (n: string) => n.split(" ").slice(-1)[0]!;
  const edge = ma.mean === mb.mean ? null : ma.mean < mb.mean ? A : B;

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
            <Link to="/simulator" className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Race Simulator</Link>
            <Link to="/head-to-head" className="rounded-md bg-primary/15 px-3 py-1.5 text-primary">Head-to-Head</Link>
            <Link to="/methodology" className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Methodology</Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-6 px-4 py-6 md:px-8 md:py-8">
        <Card title="Matchup Setup" icon={<Flag className="h-3.5 w-3.5" />}>
          <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-[1fr_1fr_1.4fr_1.2fr]">
            <DriverInput id="a" side="Driver A" name={aName} setName={setAName} start={aStart} setStart={setAStart} />
            <DriverInput id="b" side="Driver B" name={bName} setName={setBName} start={bStart} setStart={setBStart} />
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

        <div className="glass rise grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 rounded-xl px-6 py-5">
          <div className="min-w-0">
            <div className="truncate text-2xl font-black uppercase italic text-primary">{A.name}</div>
            <div className="font-mono text-xs text-muted-foreground">{TEAMS[A.team].name} · Skill {A.skill} · Car {TEAMS[A.team].perf} · P{aStart}</div>
          </div>
          <Swords className="h-7 w-7 text-muted-foreground" />
          <div className="min-w-0 text-right">
            <div className="truncate text-2xl font-black uppercase italic text-info">{B.name}</div>
            <div className="font-mono text-xs text-muted-foreground">{TEAMS[B.team].name} · Skill {B.skill} · Car {TEAMS[B.team].perf} · P{bStart}</div>
          </div>
        </div>

        {(sameSlot || sameDriver) && (
          <div className="rounded-lg border-l-2 border-warning bg-warning/10 px-4 py-2 text-sm">
            {sameDriver ? "Pick two different drivers to compare them in the same race." : "Both drivers can't share a grid slot. Give them different starting positions."}
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-3">
          <Versus k="Win probability" a={ma.pWin} b={mb.pWin} fmt={pct} />
          <Versus k="Podium probability" a={ma.pPodium} b={mb.pPodium} fmt={pct} />
          <Versus k="Expected finish" a={ma.mean} b={mb.mean} fmt={(v) => `P${v.toFixed(1)}`} lowerWins />
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
          <Card title="Position Distribution · % of 1,000 Races" icon={<BarChart3 className="h-3.5 w-3.5" />}>
            <div className="h-96">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dist} margin={{ top: 10, right: 5, left: -15, bottom: 0 }} barGap={1}>
                  <CartesianGrid stroke="var(--grid-line)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="pos" {...axis} tickFormatter={(v: number) => `P${v}`} />
                  <YAxis {...axis} tickFormatter={(v: number) => `${v}%`} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--accent)" }} labelFormatter={(l) => `Finish P${l}`} formatter={(v: number) => `${v}%`} />
                  <Legend wrapperStyle={{ fontFamily: "var(--font-mono)", fontSize: 11 }} />
                  <Bar dataKey="A" name={A.name} fill={A_COL} radius={[3, 3, 0, 0]} animationDuration={900} />
                  <Bar dataKey="B" name={B.name} fill={B_COL} radius={[3, 3, 0, 0]} animationDuration={900} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card title="Recommended Strategy" icon={<Target className="h-3.5 w-3.5" />}>
            <div className="grid grid-cols-2 gap-3">
              {[{ d: A, m: ma, s: aStart, st: best.strategy, c: "border-primary/50 bg-primary/10" }, { d: B, m: mb, s: bStart, st: bestB.strategy, c: "border-info/50 bg-info/10" }].map(({ d, m, s, st, c }) => (
                <div key={d.name} className={`min-w-0 rounded-lg border p-3 ${c}`}>
                  <div className="truncate text-sm font-bold">{short(d.name)}</div>
                  <div className="mt-1 font-mono text-xl font-bold">{st.label.split(" ")[1]}</div>
                  <div className="font-mono text-[11px] text-muted-foreground">Box {pitLaps(st).map((l) => `L${l}`).join(" / ")}</div>
                  <div className="mt-2 space-y-1 font-mono text-[11px]">
                    <div className="flex justify-between"><span className="text-muted-foreground">Grid</span><b>P{s}</b></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">80% range</span><b>P{m.p10}–P{m.p90}</b></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Points</span><b>{pct(m.pPoints)}</b></div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2">
              {ranked.slice(1, 4).map((r) => (
                <div key={r.strategy.label} className="flex justify-between gap-2 rounded-lg border border-border/60 bg-background/30 px-3 py-2 font-mono text-xs">
                  <span className="truncate">Alt · {r.strategy.label}</span><span className="text-muted-foreground">+{(r.time - best.time).toFixed(1)}s</span>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-lg border-l-2 border-primary bg-primary/10 px-3 py-2 text-sm">
              {edge ? <><b>{edge.name}</b> has the edge at {track.name}: expected P{Math.min(ma.mean, mb.mean).toFixed(1)} vs P{Math.max(ma.mean, mb.mean).toFixed(1)}.</> : "Dead heat on expected finish."}
              {" "}Race time on plan: {fmtTime(best.time)}.
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
