<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## PitWall AI
- All strategy maths lives in src/lib/strategy.ts as pure, deterministic functions (seeded RNG for Monte Carlo) — keeps SSR/hydration stable and unit-testable.
- Frontend-only with mock data; no backend, auth or external APIs by user request.
- Tyre compound colors use --tyre-soft/medium/hard tokens in src/styles.css; app is dark-only (html.dark).
- One race model for every page: strategy.ts (tyres, lap times, optimiser) + field.ts simulateField (seeded 20-car outcomes with mock driver skill/team ratings). Dashboard runs it with REFERENCE_DRIVER + car-pace offset; never add a second outcome model so pages stay consistent.
- optimise(cond, profile) ranks by effectiveTime (driver-specific tyre wear + traffic) plus front-runner risk aversion; every page passes the driver's profileFor(...) so recommendations and simulated outcomes use the same costs.
