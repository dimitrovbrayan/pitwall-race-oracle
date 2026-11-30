import { useEffect, useRef, useState } from "react";
import { Radio, Send } from "lucide-react";

export interface ChatContext {
  trackName: string; laps: number; start: number; predicted: number; weather: string;
  bestLabel: string; pitLaps: number[]; scLap: number | null; scAdvice: string; pPodium: number; pPoints: number;
}

interface Msg { from: "eng" | "me"; text: string; at: string }

function reply(q: string, c: ChatContext): string {
  const s = q.toLowerCase();
  const box = c.pitLaps.length ? c.pitLaps.map((l) => `L${l}`).join(" and ") : "no stop";
  if (/(safety|sc|vsc|yellow)/.test(s))
    return c.scLap !== null ? `Safety Car modelled from lap ${c.scLap}. ${c.scAdvice}` : `No Safety Car in the base case. If one comes inside 12 laps of our window, we box, box. Half the pit loss under SC.`;
  if (/(rain|weather|wet|temp)/.test(s))
    return `Conditions: ${c.weather}. Tyre model is already corrected for track temp. Watch for graining in the first stint; we'll re-evaluate if the radar changes.`;
  if (/(position|finish|result|points|podium)/.test(s))
    return `Starting P${c.start}, predicted P${c.predicted}. Monte Carlo gives ${(c.pPodium * 100).toFixed(0)}% podium, ${(c.pPoints * 100).toFixed(0)}% points.`;
  if (/(tyre|tire|deg|soft|medium|hard|compound)/.test(s))
    return `Plan is ${c.bestLabel}. Manage the fronts through the high-energy corners; deltas look good. Don't chase the car ahead in the first 5 laps of a stint.`;
  if (/(pit|box|stop|window|undercut|overcut)/.test(s))
    return `Plan A: ${c.bestLabel}, box on ${box}. Undercut threat window opens 2 laps before. We'll call it on the radio.`;
  if (/(pace|push|faster|gap|lap time)/.test(s))
    return `Target lap is on the projection chart. You're good to push for 3 laps, then back to target delta. Gap management is key at ${c.trackName}.`;
  return `Copy. ${c.trackName}, ${c.laps} laps. Plan A is ${c.bestLabel}, box ${box}. Ask me about tyres, pit windows, Safety Car or finishing position.`;
}

const now = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export function EngineerChat({ ctx }: { ctx: ChatContext }) {
  const [msgs, setMsgs] = useState<Msg[]>([
    { from: "eng", text: "Radio check. PitWall AI online. Strategy models are loaded, ask me anything.", at: "--:--:--" },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight }); }, [msgs, typing]);

  const send = (text: string) => {
    const t = text.trim();
    if (!t || typing) return;
    setMsgs((m) => [...m, { from: "me", text: t, at: now() }]);
    setInput("");
    setTyping(true);
    setTimeout(() => {
      setMsgs((m) => [...m, { from: "eng", text: reply(t, ctx), at: now() }]);
      setTyping(false);
    }, 900);
  };

  const quick = ["When do we box?", "Safety Car plan?", "Tyre status?", "Predicted finish?"];

  return (
    <div className="flex h-full flex-col">
      <div ref={scroller} className="h-96 space-y-3 overflow-y-auto pr-1">
        {msgs.map((m, i) => (
          <div key={i} className={m.from === "me" ? "flex justify-end" : "flex"}>
            <div className={`rise max-w-[85%] rounded-lg border px-3.5 py-2.5 text-sm ${m.from === "me" ? "border-primary/40 bg-primary/15" : "border-border/60 bg-secondary/60"}`}>
              <div className="mb-1 flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {m.from === "eng" && <Radio className="h-3 w-3 text-primary" />}
                {m.from === "eng" ? "Race Engineer" : "Strategist"} · {m.at}
              </div>
              {m.text}
            </div>
          </div>
        ))}
        {typing && <div className="font-mono text-xs text-muted-foreground animate-pulse">Engineer is transmitting…</div>}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {quick.map((q) => (
          <button key={q} onClick={() => send(q)} className="rounded-md border border-border px-2.5 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:border-primary hover:text-foreground">{q}</button>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="mt-3 flex gap-2">
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Message the pit wall…" aria-label="Message the race engineer"
          className="min-w-0 flex-1 rounded-lg border border-input bg-background/50 px-3 py-2 text-sm outline-hidden focus:border-primary" />
        <button type="submit" aria-label="Send" className="rounded-lg bg-primary px-3.5 transition-colors text-primary-foreground hover:bg-primary/90"><Send className="h-4 w-4" /></button>
      </form>
    </div>
  );
}
