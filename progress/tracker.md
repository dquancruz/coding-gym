# Tracker

**Chosen path:** Path 1 — Full-stack Web
**Active phase:** 🟦 Junior→Mid (Path 1)
**Current streak:** 9 days
**Current exercise:** [TypeScript] 0011 conciliacion-movimientos-inventario (`01-typescript/exercises/0011-conciliacion-movimientos-inventario/`) — assigned 2026-07-27, target 🟩, no hints. Reviewed same day as 🟩/complete. Zod now 2/3 toward `level up` (0007, 0011) — 1 more clean 🟩 needed.
**Previous exercise:** [Node] 0002 reservas-stock (`03-node-backend/exercises/0002-reservas-stock/`) — assigned 2026-07-15, target 🟩, no hints. Reviewed 2026-07-16 as 🟨, then fixed same day (by Claude Code, not the learner — see note below) and now 🟩/complete/merged via PR.
**Last reviewed:** TypeScript 0011 conciliacion-movimientos-inventario — 🟩 (2026-07-27). Second Zod rep, no hints: `MovimientoInventario` correctly modeled as `z.discriminatedUnion` with `.superRefine` applied at the UNION level (not per-member) specifically because `discriminatedUnion` requires plain-object members — genuinely non-trivial Zod knowledge, and the comment explaining why is accurate. Cross-field rule (salida `cantidad` vs. `stockDisponibleAlMomento`) correctly attributes the error to the `cantidad` field via `ctx.addIssue({ path: ["cantidad"] })`, independently verified it does NOT double-fire alongside a base `.positive()` failure (Zod skips effects when the base object already has issues — confirmed by direct probe, not just trusting the tests). Mixed-batch decision (process valid, report invalid separately) is genuinely justified against the incident that motivated the exercise, and explicitly guarantees the over-stock `salida` is never smuggled into `movimientosValidos` even in partial-success mode — verified directly. 27/27 tests pass, `tsc --strict --noImplicitAny --noUncheckedIndexedAccess --exactOptionalPropertyTypes` clean, zero `any`. Stretch goal (strict numeric coercion via a hand-rolled regex, rejecting `z.coerce.number()`'s silent `"" → 0`) done correctly and tested both ways (with/without coercion, valid/garbage strings). **Recurring, unaddressed feedback:** ASCII banner-style section dividers (`// ---...---`) are still present — this is the 4th exercise in a row with this exact note (0006, 0009, 0010, now 0011); the WHY-content underneath continues to be genuine and well-reasoned, but the note itself hasn't been acted on despite being repeated three times already. Minor: test file is named `intentario.test.ts` (typo, should be `inventario.test.ts`).

## This phase's distribution
- 🔵 Primary: TypeScript (rotates to React/Next once TS reaches a stable 🟨)
- 🟢 Secondary: Node backend
- ⚪ Maintenance (rotating 1/week): SQL, Python, Fundamentals, Java, .NET, Ruby on Rails

## Levels per skill

| Track | Skill | Level | Last practice | Exercises at target level |
|---|---|---|---|---|
| TypeScript | basic types (interfaces, unions) | 🟥 | 2026-07-12 (0008 tarifas-alquiler-vehiculos, 🟩 — see `log.md`) | 2/3 at 🟩 (0001 🟥, 0002 🟨, 0003 🟩, 0004 🟨, 0004-fix 🟨, 0004-fix-corrected 🟩, 0008 🟩 — need 1 more consecutive 🟩 to qualify for `level up`) |
| TypeScript | generics and utility types | 🟥 | 2026-07-13 (0009 bus-eventos-tipado, 🟩 — see `log.md`) | 2/3 at 🟩 (0005 🟨, 0005-fix 🟩, 0009 🟩 — need 1 more consecutive 🟩 to qualify for `level up`) |
| TypeScript | discriminated unions / type guards | 🟥 | 2026-07-14 (0010 transiciones-pago-webhooks, 🟩 — see `log.md`) | 2/3 at 🟩 (0006 🟩, 0010 🟩 — need 1 more consecutive 🟩 to qualify for `level up`) |
| TypeScript | runtime validation (Zod) | 🟥 | 2026-07-27 (0011 conciliacion-movimientos-inventario, 🟩 — see `log.md`) | 2/3 at 🟩 (0007 🟩, 0011 🟩 — need 1 more consecutive 🟩 to qualify for `level up`) |
| React/Next | components + basic hooks | 🟥 | — | 0/3 |
| React/Next | App Router (server/client components) | 🟥 | — | 0/3 |
| React/Next | data fetching + Server Actions | 🟥 | — | 0/3 |
| Node | basic REST + layered structure | 🟥 | 2026-07-16 (0002 reservas-stock, layering/business-logic dimensions all 🟩-quality, but overall exercise verdict 🟨 — see `log.md`) | 1/3 at 🟩 (0001 🟩, 0001-fix 🟩 — need 2 more consecutive 🟩 on a NEW exercise; 0002 doesn't count toward this since its overall verdict is 🟨) |
| Node | auth (JWT) | 🟥 | — | 0/3 |
| Node | centralized error handling | 🟥 | 2026-07-16 (0002 reservas-stock — hierarchy/design solid, but implementation regressed the malformed-body→500 bug already fixed on 0001; Claude Code applied the fix same day at the user's request, not the learner — see `log.md`) | 0/3 (still no learner-authored 🟩 on this skill; the code is now correct, but that was Claude's fix, not a demonstration by the learner — assign a fresh exercise targeting this) |
| SQL | SELECT/JOIN/aggregations | 🟥 | — | 0/3 |
| Python | syntax + basic typing | 🟥 | — | 0/3 |
| Fundamentals | Git (branches, rebase) | 🟥 | 2026-07-10 (0001 rebase-sin-panico, 🟩 — see `log.md`) | 1/3 at 🟩 (0001 🟩 — need 2 more consecutive 🟩 to qualify for `level up`) |
| Fundamentals | basic Docker | 🟥 | — | 0/3 |
| Java | syntax + collections | 🟥 | — | 0/3 |
| .NET | syntax + basic LINQ | 🟥 | — | 0/3 |
| Ruby/Rails | syntax + basic ActiveRecord | 🟥 | — | 0/3 |

> Claude Code: update this table after every `review`. Add new skill rows as
> they become needed (follow the checklist in each track's `README.md`).
> Level can go up to 🟦 (Senior) — see the Mid→Senior Rubric in `CLAUDE.md`.
> If `assess level` confirmed an entry level without starting from 0/3,
> note it in the corresponding column (e.g. "confirmed by assessment,
> 2026-07-03" instead of "0/3").
