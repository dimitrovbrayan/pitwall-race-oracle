import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { DRIVERS, TEAMS } from "@/lib/field";
import { COMPOUNDS, TRACKS, WEATHER } from "@/lib/strategy";

export const Route = createFileRoute("/methodology")({
  head: () => ({
    meta: [
      { title: "Methodology — PitWall AI" },
      { name: "description", content: "Technical documentation of the PitWall AI race model: Monte Carlo simulation, driver and team ratings, tyre degradation, weather, strategy optimisation and Safety Car assumptions." },
      { property: "og:title", content: "Methodology — PitWall AI" },
      { property: "og:description", content: "How the PitWall AI race strategy model works, and where it falls short." },
    ],
  }),
  component: Methodology,
});

const SECTIONS = [
  ["overview", "Project overview"],
  ["monte-carlo", "Monte Carlo simulation"],
  ["drivers", "Driver ratings model"],
  ["teams", "Team performance model"],
  ["tyres", "Tyre degradation model"],
  ["weather", "Weather model"],
  ["strategy", "Strategy optimisation"],
  ["safety-car", "Safety Car assumptions"],
  ["limitations", "Limitations"],
] as const;

function Section({ id, n, title, children }: { id: string; n: number; title: string; children: ReactNode }) {
  return (
    <section id={id} className="glass rise scroll-mt-24 rounded-xl p-6 md:p-8">
      <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">§{String(n).padStart(2, "0")}</div>
      <h2 className="mt-1 text-2xl font-bold tracking-tight">{title}</h2>
      <div className="mt-4 space-y-4 text-[15px] leading-relaxed text-foreground/85">{children}</div>
    </section>
  );
}

function Eq({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <div className="rounded-lg border border-border/60 bg-background/50 px-4 py-3">
      <pre className="overflow-x-auto font-mono text-[13px] text-foreground">{children}</pre>
      {note && <div className="mt-2 font-mono text-[11px] text-muted-foreground">{note}</div>}
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border/60">
      <table className="w-full font-mono text-xs">
        <thead className="bg-secondary/60 text-left uppercase tracking-wider text-muted-foreground">
          <tr>{head.map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-border/50">{r.map((c, j) => <td key={j} className={`px-3 py-2 ${j === 0 ? "font-sans text-sm font-semibold" : "tabular-nums"}`}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const C = ({ children }: { children: ReactNode }) => <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[13px] text-foreground">{children}</code>;

function Methodology() {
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
            <Link to="/head-to-head" className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Head-to-Head</Link>
            <Link to="/methodology" className="rounded-md bg-primary/15 px-3 py-1.5 text-primary">Methodology</Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1600px] gap-8 px-4 py-8 md:px-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Contents</div>
            <ol className="space-y-1 border-l border-border">
              {SECTIONS.map(([id, t], i) => (
                <li key={id}><a href={`#${id}`} className="-ml-px block border-l border-transparent py-1 pl-4 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground">
                  <span className="mr-2 font-mono text-[11px] text-primary/70">{String(i + 1).padStart(2, "0")}</span>{t}</a></li>
              ))}
            </ol>
          </div>
        </aside>

        <main className="max-w-4xl space-y-6">
          <div className="rise">
            <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">Technical documentation · v1.0</div>
            <h1 className="mt-2 text-4xl font-black tracking-tight md:text-5xl">Race Model Methodology</h1>
            <p className="mt-3 max-w-2xl text-lg text-muted-foreground">How PitWall AI turns tyre physics, car and driver ratings, and stochastic race events into strategy calls and finishing-position probabilities.</p>
          </div>

          <Section id="overview" n={1} title="Project overview">
            <p>PitWall AI is a race-strategy decision-support tool modelled on the workflows of a Formula 1 strategy group. Every page (Strategy, Race Simulator, Head-to-Head) uses one shared, deterministic race model, so a given set of inputs always produces the same recommendation and the same probabilities wherever it is viewed.</p>
            <p>The model has two layers:</p>
            <ul className="list-disc space-y-1 pl-6">
              <li><b>Deterministic layer:</b> lap-time synthesis, tyre degradation, pit loss and an exhaustive strategy optimiser.</li>
              <li><b>Stochastic layer:</b> a 20-car Monte Carlo field simulation that samples Safety Cars, race-pace noise, pit-stop execution and reliability.</li>
            </ul>
            <p>All parameters are synthetic but calibrated to plausible orders of magnitude. The system runs entirely client-side and has no external data dependencies.</p>
          </Section>

          <Section id="monte-carlo" n={2} title="Monte Carlo simulation approach">
            <p>Each scenario is evaluated over <b>N = 1,000</b> independent race realisations. Draws come from a seeded <C>mulberry32</C> PRNG, so results reproduce exactly. That keeps server-rendered and client-rendered output identical, and lets the model be unit-tested. "Re-run" advances the seed.</p>
            <p>For each realisation <i>i</i>, every car <i>c</i> receives a total race time:</p>
            <Eq note="Lower T wins. Final classification = ascending sort of T over the 20-car field.">{`T_c = P_c·L·(1 − 0.55·o)          pace, damped by overtaking difficulty o
    + (g_c − 1)·(2.2 + 4·o)         grid-slot cost
    + ΔS_c                          strategy delta vs reference plan
    + ε_c·σ_c·w  +  ε'_c·2          race noise (skill-scaled) + lap-1 noise
    + DNF_c·10⁶                     reliability retirement`}</Eq>
            <p>Here <C>P_c</C> is pace in seconds per lap, <C>L</C> is race laps, <C>ε ~ N(0,1)</C>, consistency <C>σ_c = 5 + 0.15·(100 − skill)</C>, and <C>w</C> is the weather noise multiplier (§6). The rest of the grid is ordered by a qualifying draw, <C>P_c + N(0, 0.15)</C>, around the user-specified grid slot(s). Head-to-Head places both drivers in the <i>same</i> realisation, so their outcomes are jointly distributed and mutually exclusive.</p>
            <p>The model reports: P(win) = P(pos = 1), P(podium) = P(pos ≤ 3), P(points) = P(pos ≤ 10), the mean finishing position, the median (shown as "predicted finish"), and the 10th–90th percentile interval.</p>
          </Section>

          <Section id="drivers" n={3} title="Driver ratings model">
            <p>Each driver has a scalar skill rating <C>s ∈ [0, 100]</C>, centred on 80, which enters the model through three channels:</p>
            <ol className="list-decimal space-y-1 pl-6">
              <li><b>Pace:</b> <C>−(s − 80)·k_s</C> s/lap, with <C>k_s = 0.012</C> in the dry and <C>0.022</C> in the wet. Driver skill matters more in low grip.</li>
              <li><b>Consistency:</b> lower-rated drivers have wider race-time variance (σ above).</li>
              <li><b>Tyre management:</b> degradation rate is scaled by <C>1 − 0.006·(s − 80)</C> (§5).</li>
            </ol>
            <p>Free-text names are resolved to a known driver by surname. An unknown driver gets a neutral profile (skill 80, a car rated 82).</p>
            <Table head={["Driver", "Team", "Skill"]} rows={[...DRIVERS].sort((a, b) => b.skill - a.skill).map((d) => [d.name, TEAMS[d.team].name, d.skill])} />
          </Section>

          <Section id="teams" n={4} title="Team performance model">
            <p>Car performance is a scalar <C>p ∈ [0, 100]</C> per constructor. It contributes <C>−(p − 80)·0.017</C> s/lap to pace. That puts the spread between the fastest and slowest cars at roughly 0.35 s/lap, before driver effects.</p>
            <p>Car performance also drives reliability, through a per-race retirement probability:</p>
            <Eq>{`P(DNF) = 0.015 + 0.0012·(100 − p) + 𝟙_wet · 0.04·(1 − (s − 70)/40)`}</Eq>
            <p>A faster car also degrades its tyres less (<C>×(1 + 0.35·P)</C>), and spends less time in traffic after its stops (§7).</p>
            <Table head={["Team", "Performance", "Pace vs ref (s/lap)"]} rows={Object.values(TEAMS).filter((t) => t.name !== "Independent").sort((a, b) => b.perf - a.perf).map((t) => [t.name, t.perf, (-(t.perf - 80) * 0.017).toFixed(3)])} />
          </Section>

          <Section id="tyres" n={5} title="Tyre degradation model">
            <p>The lap-time delta for a compound of age <i>a</i> laps is a quadratic wear term plus a non-linear "cliff" once the effective stint life is exceeded:</p>
            <Eq note="k = track.degFactor × weather.degMult × driver/car degScale ∈ [0.70, 1.25]">{`Δ(a) = δ_c + β_c·k·a + 0.0012·k·a²  +  𝟙[a > a*]·0.22·(a − a*)^1.4
a*   = life_c / k`}</Eq>
            <p>Lap time is then <C>t = t_base + t_weather + 0.032·(L − lap) + Δ(a)</C>, where the third term models fuel burn-off.</p>
            <Table head={["Compound", "Offset δ (s)", "Linear β (s/lap)", "Nominal life (laps)"]} rows={Object.values(COMPOUNDS).map((c) => [c.name, c.offset.toFixed(2), c.deg.toFixed(3), c.life])} />
            <Table head={["Circuit", "Laps", "Deg factor", "Pit loss (s)", "Overtake difficulty", "SC prior"]} rows={Object.values(TRACKS).map((t) => [t.name, t.laps, t.degFactor, t.pitLoss, t.overtake, `${Math.round(t.scProb * 100)}%`])} />
          </Section>

          <Section id="weather" n={6} title="Weather model">
            <p>Weather is a discrete state with four parameters: a degradation multiplier (thermal wear), a lap-time offset (grip), an additive Safety Car hazard, and a race-noise multiplier <C>w</C>. In wet conditions, driver skill also gains weight in the pace model (§3) and the retirement probability rises (§4).</p>
            <Table head={["State", "Track °C", "Deg ×", "Lap + (s)", "SC hazard +", "Noise w"]} rows={Object.values(WEATHER).map((w) => [w.label, w.trackTemp, w.degMult, w.lapAdd, `${Math.round(w.scAdd * 100)}%`, w.id === "rain" ? "2.0" : w.id === "hot" ? "1.2" : "1.0"])} />
          </Section>

          <Section id="strategy" n={7} title="Strategy optimisation methodology">
            <p>The optimiser runs an exhaustive search over every one-stop and two-stop plan. Each plan uses at least two compounds, as the sporting regulations require, and every stint is at least 7 laps. Each candidate is scored by a <b>profile-specific</b> cost, where the profile is <C>(P, s, g)</C>: pace, skill and grid slot.</p>
            <Eq>{`J(plan) = Σ lap times(k_profile) + Σ pit loss        tyre & pit cost
        + 0.35·π·(0.4 + o)·lap_first_stop         dirty-air cost before first stop
        + n_stops·(1.2 + 2o)·max(0.2, 1 + 1.5P)    traffic on rejoin
        + f·[ n_stops·(4 + 8o) + 1.2·max(0, len_last − 0.85·a*) ]   risk aversion

π = min(1, (g − 1)/12)·max(0, 1 + 1.2P)      pack exposure
f = max(0, (11 − g)/10)                       front-runner weight`}</Eq>
            <p>The behaviours this produces:</p>
            <ul className="list-disc space-y-1 pl-6">
              <li><b>Front-runners</b> (high <i>f</i>) prefer fewer stops and conservative final stints, giving up a little expected time for lower variance.</li>
              <li><b>Cars starting deep</b> (high π) bring the first stop forward. This is an undercut into clean air.</li>
              <li><b>Faster cars</b> wear their tyres less and lose less time in traffic, so their optimal stints are longer.</li>
            </ul>
            <p>Plans that use the same set of compounds and finish within 0.1 s of each other are collapsed into one. The Monte Carlo layer evaluates the chosen plan with the same cost terms, plus pit-stop execution noise: <C>|N(0,1)|·0.8</C> s per stop, and a 4% chance of a +4 s slow stop. Recommendations and outcome probabilities therefore stay consistent. Rival cars are assumed to run a slightly sub-optimal plan, with an offset of <C>1 + |N(0,1)|·3</C> s.</p>
          </Section>

          <Section id="safety-car" n={8} title="Safety Car assumptions">
            <ul className="list-disc space-y-1 pl-6">
              <li>Deployment probability per race: <C>min(0.95, SC_prior_track + SC_hazard_weather)</C>.</li>
              <li>Deployment lap is uniform on <C>[2, L − 5]</C>. Duration is uniform on 3–5 laps.</li>
              <li>Under the Safety Car, lap time is <C>max(t, 1.4·t_base)</C> and pit loss is reduced to <b>45%</b> of its green-flag value.</li>
              <li><b>Reactive policy:</b> if the next planned stop falls within 12 laps of the deployment and the current tyre is at least 8 laps old, the stop is brought forward to the Safety Car lap.</li>
              <li>A Safety Car set manually on the Strategy dashboard is applied deterministically in every realisation.</li>
            </ul>
          </Section>

          <Section id="limitations" n={9} title="Limitations">
            <ul className="list-disc space-y-2 pl-6">
              <li><b>Synthetic parameters:</b> ratings and track and tyre coefficients are illustrative, not fitted to timing data. Outputs should not be read as real-world forecasts.</li>
              <li><b>No lap-by-lap interaction:</b> position changes come from aggregate race time, not from overtakes simulated lap by lap. Defensive driving, DRS trains and blue flags are folded into the overtaking-difficulty term.</li>
              <li><b>Static rivals:</b> other cars do not optimise against each other, so there is no game-theoretic undercut or overcut response.</li>
              <li><b>Discrete weather:</b> conditions are constant for the whole race. There are no crossover points to intermediate or wet tyres, and no evolving track temperature.</li>
              <li><b>Simplified Safety Car:</b> at most one Safety Car per race. There is no Virtual Safety Car or red flag, and no field compression.</li>
              <li><b>Independent noise:</b> race-time errors are i.i.d. Gaussian. Correlated effects, such as team-wide upgrades or strategy errors, are not modelled.</li>
              <li><b>Sampling error:</b> with N = 1,000, a probability near 50% has a standard error of about ±1.6 percentage points.</li>
            </ul>
          </Section>

          <footer className="py-4 font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">PitWall AI · simulated data · for demonstration only</footer>
        </main>
      </div>
    </div>
  );
}
