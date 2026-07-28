# Log

> Entry format (Claude Code adds one after every `review`):
>
> ## YYYY-MM-DD — [Track] NNNN Title — verdict (🟥/🟨/🟩)
> **Score:** Correctness X · Readability X · Idiomatic X · Tests X · Errors X · Design X · Performance X · Explanation X
> **Learned:** ...
> **To improve:** ...
> **Suggested next refactor:** ...

---

## 2026-07-27 — [TypeScript] 0011 conciliacion-movimientos-inventario — verdict (🟩)
**Score:** Correctness 4 · Readability 4 · Idiomatic 4 · Tests 4 · Errors 4 · Design 4 · Performance 4 · Explanation 4
**Learned:** Second Zod rep, no hints, and it's a step up from 0007 in Zod sophistication: `MovimientoInventario` is a `z.discriminatedUnion("tipo", [entrada, salida, ajuste])` with `.superRefine` applied at the UNION level rather than on the individual `salida` member — the comment correctly explains why (`discriminatedUnion` requires its members to be plain `ZodObject`s; wrapping `salida` in its own `.superRefine`/`.refine` would turn it into a `ZodEffects` and break the union), which is real, non-obvious Zod API knowledge, not something copy-pasted. The cross-field rule (`cantidad` can't exceed `stockDisponibleAlMomento`) correctly uses `ctx.addIssue({ path: ["cantidad"] })` so the error lands on the specific field, not the object. I independently verified, via a standalone probe script (not just the test suite), that this `superRefine` does NOT double-fire when the base object already failed a plain validation (e.g. a negative `cantidad` that would also — hypothetically — exceed stock): only the base `.positive()` issue appears, confirming Zod skips effects once the wrapped schema already has issues, and confirming the code doesn't rely on this behavior for correctness (the `typeof` guards inside `superRefine` make it safe either way). The mixed-batch design decision (process the valid movimientos, report the invalid ones separately, never reject the whole batch) is justified specifically against the incident that motivated the exercise (an almalcén's inventory going stale is worse than a few flagged rows), and — verified directly — the over-stock `salida` that would drive inventory negative is *never* smuggled into `movimientosValidos`, even under the partial-success policy; only unrelated failures (e.g. a bad `justificacion` elsewhere in the same batch) get isolated. 27/27 tests pass (`vitest run`), and I ran `tsc --strict --noImplicitAny --noUncheckedIndexedAccess --exactOptionalPropertyTypes` clean independently — zero `any`, explicit or implicit. The stretch goal (optional numeric coercion) is done properly: a hand-rolled regex-based coercer deliberately rejects `""`/`"diez"`/`"10.5.3"` instead of using `z.coerce.number()`'s default behavior, which silently turns `""` into `0` — exactly the kind of silent-corruption bug this whole exercise is about — and this distinction is both correctly reasoned in a comment and covered by tests in both coercion modes.
**To improve:** ASCII banner-style comments (`// ---...---`) are still in the file — this is the **4th exercise in a row** with this exact note (0006, 0009, 0010, now 0011). The content underneath continues to be genuine, well-reasoned WHY-explanation (this isn't a case of decorative-comments-with-nothing-under-them), but the note about the banners themselves has now been repeated three times without being acted on. Time to just fix it once, permanently, rather than have it flagged a 5th time. Minor, non-blocking: the test file is named `intentario.test.ts` (typo — should be `inventario.test.ts`).
**Suggested next refactor:**
```ts
// Before — decorative divider, adds visual weight without adding information
// ---------------------------------------------------------------------------
// Coerción opcional de strings numéricos (stretch goal)
// ---------------------------------------------------------------------------
//
// Por qué coercionar acá es distinto a "ser permisivo con campos desconocidos":
// ...

// After — same WHY-reasoning, no banner scaffolding
// Coerción opcional de strings numéricos (stretch goal). Por qué coercionar acá
// es distinto a "ser permisivo con campos desconocidos": ...
```
Rename `intentario.test.ts` → `inventario.test.ts` whenever convenient.
**Next skill to rotate in:** Zod is now 2/3 toward `level up` (0007, 0011) — one more clean 🟩 on a new exercise qualifies it. TypeScript's other three skills (basic types, generics, discriminated unions) remain at the same 2/3 mark, so any of those four is equally close to promotion — whichever is staleest when next assigned. Node's `centralized error handling` is still 0/3 with a genuine learner attempt still pending (flagged since 0002's review on 2026-07-16). SQL, Python, Docker, Java, .NET, and Rails remain at 0/3 and are now the single biggest gap in the whole tracker — none touched since the repo started.

---

## 2026-07-16 — [Node] 0002 reservas-stock — verdict (🟨, fixed same day — see **Fix applied** below)
**Score:** Correctness 4 · Readability 4 · Idiomatic 4 · Tests 3 · Errors 2 · Design 4 · Performance 4 · Explanation 4 (original submission; see fix note for updated scores)
**Learned:** Second Node exercise and the layering is exemplary, not just repeated from 0001: `routes/` → `controller/` → `service/` → `repository/` is strictly one-directional (verified by reading every file — repositories never import Express types, services never import `req`/`res`), and the composition root (`createApp()`) correctly builds a fresh dependency graph per call so tests get isolated state (confirmed: `beforeEach(() => app = createApp())` in both test files, 22/22 passing via independent `vitest run`). `stockDisponible` is genuinely never stored, only derived in `toProductoView` — this structurally prevents the desync bug the README frames the whole design around. The `AppError` abstract-class hierarchy (`NotFoundError`/`ConflictError`, each owning its own `statusCode`/`code`) is a clean idiom, and the 409-vs-400-vs-422 write-up in the README is genuine, specific reasoning (not boilerplate) — same Mid→Senior-flavored tradeoff communication seen in the TS track. Idempotent-cancel is correctly implemented with an early `return` before the stock-release call, and independently verified via a dedicated test plus my own read of `ReservasService.cancelar`. `tsc --noEmit` compiles clean under a notably strict config (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noUnusedLocals` all on, not just bare `strict`). Boundary and cross-entity tests are present and meaningful: reserving exactly the disponible amount succeeds, one more fails; cancelling product A's reservation is verified to leave product B's identical-quantity reservation untouched — the "two related identities, validate the relationship" lesson from the TS track transferred here correctly.
**To improve:** The central error handler (`src/middleware/errorHandler.ts`) always returns `500` for anything that isn't an `AppError` — this is the **exact bug already flagged and fixed in 0001** (`log.md`, 2026-07-09), now reintroduced in a brand-new file. Verified directly: `POST /productos` with a malformed JSON body (`Content-Type: application/json`, unparseable payload) returns `500 {"error":{"code":"INTERNAL_ERROR",...}}`, even though the underlying error `body-parser` throws already carries `statusCode: 400, status: 400, expose: true` (confirmed by logging the raw caught error) — the handler never checks for it. None of the 22 tests exercise this path at all, so nothing caught it before I probed manually — same "did the failure path actually get run" gap noted on 0001 and 0005. This one matters more than usual: it's not new territory, it's a previously-corrected mistake recurring in the one skill this exercise was explicitly built to practice (`centralized error handling`, tracker row, still 0/3). Secondary, non-blocking: `ReservasRepository.buscarPorId`/`ReservasService.obtener` return the *actual internal object reference*, not a defensive copy — unlike `ProductosService.obtener`, which correctly builds a fresh object via `toProductoView`. Verified with a standalone script: calling `reservasService.obtener(id)` and mutating the returned object's `estado`/`cantidad` directly corrupts the repository's internal state with zero validation, and leaves `stockReservado` on the product silently unadjusted (i.e., the reserva now claims `cancelada`/`cantidad: 999` while the product still thinks 3 units are reserved — the exact kind of desync the whole exercise is designed to prevent structurally). Not reachable through the current HTTP surface (Express serializes to JSON before handing anything to the client), so it's a latent encapsulation gap, not a live bug — but it's the same bug species as 0005's `Date`-mutation leak, and it's inconsistent within this same file: `ProductosService` already defends against it, `ReservasService` doesn't.
**Suggested next refactor:**
```ts
// Before (errorHandler.ts) — every non-AppError becomes 500, even ones that already know their status
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
    return;
  }
  console.error('[error-inesperado]', err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Ocurrió un error interno inesperado' } });
}

// After — trust a statusCode the error already carries (body-parser, etc.); default to 500 only for genuinely unknown errors
function tieneStatusCode(err: unknown): err is { statusCode: number } {
  return typeof err === 'object' && err !== null &&
    'statusCode' in err && typeof (err as { statusCode: unknown }).statusCode === 'number';
}
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
    return;
  }
  const statusCode = tieneStatusCode(err) && err.statusCode < 500 ? err.statusCode : 500;
  if (statusCode >= 500) console.error('[error-inesperado]', err);
  res.status(statusCode).json({
    error: {
      code: statusCode < 500 ? 'BAD_REQUEST' : 'INTERNAL_ERROR',
      message: statusCode < 500 ? 'La petición no pudo procesarse' : 'Ocurrió un error interno inesperado',
    },
  });
}
```
Add the regression test that would've caught it (same shape as the one suggested — and skipped — on 0001): `.set('Content-Type', 'application/json').send('{nombre: bad json')` → assert `400`, not `500`. Lower priority: make `ReservasRepository.buscarPorId` and `ReservasService.obtener`/`listarActivasPorProducto` return `{ ...reserva }` copies, matching the defensive pattern `toProductoView` already establishes for products.
**Fix applied (2026-07-16, by Claude Code at the user's explicit request — not an independent learner resubmission):** `errorHandler.ts` now checks for an upstream `statusCode` in the 4xx range (`tieneStatusCodeDeCliente`) before defaulting to 500 — a malformed-JSON body now correctly returns `400 {"code":"BAD_REQUEST",...}`, verified directly against a live `createApp()` instance. `ReservasService.crear`/`obtener`/`cancelar`/`listarActivasPorProducto` now return `{ ...reserva }` copies instead of live internal references, matching `toProductoView`'s pattern. Added `tests/errorHandler.test.ts` (malformed-JSON → 400, unknown route → 404 JSON) and `tests/reservas.service.test.ts` (mutating a returned `Reserva` no longer corrupts repository state or `stockReservado`) — full suite now 25/25 (`vitest run`), `tsc --noEmit` clean. Re-scored: **Errors 4** (statusCode-aware, tested), **Tests 4** (both previously-missing failure paths now pinned down) — all dimensions ≥3, average 4.0, verdict **🟩**.
**Important bookkeeping note:** this fix was written by Claude Code, not re-attempted by the learner from the review feedback alone — the code is correct and the exercise is complete/mergeable, but it does **not** demonstrate the learner independently applying the "trust an upstream statusCode" pattern. Do not count this toward the 3-consecutive-🟩 promotion streak for `centralized error handling`; that skill still needs a genuine learner attempt. `basic REST + layered structure` legitimately earned this evidence point on the original submission regardless (architecture/tests/business-logic were the learner's own work and were clean).
**Next skill to rotate in:** `basic REST + layered structure` is now 2/3 toward `level up` (0001, 0001-fix, 0002 — all learner-authored and 🟩-quality on this skill's dimensions); one more clean 🟩 on a new exercise qualifies it. `centralized error handling` stays at 0/3 pending a real learner attempt — good next exercise to assign, ideally one that forces reasoning about which errors already carry a status vs. which are genuinely unknown. TypeScript's three skills sitting at 2/3 (basic types, generics, discriminated unions) remain the closest to `level up`. Zod is 1/3. SQL, Python, Docker, Java, .NET, and Rails remain at 0/3.

---

## 2026-07-14 — [TypeScript] 0010 transiciones-pago-webhooks — verdict (🟩)
**Score:** Correctness 3 · Readability 3 · Idiomatic 4 · Tests 4 · Errors 4 · Design 4 · Performance 4 · Explanation 4
**Learned:** Second discriminated-unions/type-guards exercise, and this one adds a dimension 0006 didn't test: narrowing an actually-`unknown` value (simulated `JSON.parse(webhookBody)`), not just switching over an already-typed value. `parsearEventoGateway` correctly rejects 12 garbage payloads (`null`, `{}`, `[]`, wrong-typed fields, unknown `type`, `NaN` via `Number.isFinite`, invalid dates via `new Date(x).getTime()` NaN-check) without throwing — independently verified via `tsc --strict --noImplicitAny` (0 errors) and `vitest run` (29/29 passing). The `never`-exhaustiveness check in `aplicarEvento`'s switch is real, not decorative — verified independently by adding a 6th event type (`contracargo_recibido`) in a scratch copy: compilation broke in two places, the `nunca(evento)` call *and* every object literal in `TABLA_TRANSICIONES` (a `Record<EstadoTag, Record<EventoTag, boolean>>`), so both the exhaustive switch and the stretch-goal `canTransition` table are genuinely forced to stay in sync with the union, not just claimed to be. The refund-accumulation invariant that motivated the exercise (never let `sum(reembolsos) > montoCapturado`) is correctly enforced across both a single oversized refund and an accumulated one, and the exact-equality boundary (`nuevoTotal === montoCapturado` → `reembolsado`, not `parcialmente_reembolsado`) is correct and tested from both a single full refund and two partials that sum to the total. The throw-vs-Result decision is justified with real webhook-specific reasoning (a thrown 500 makes the gateway retry the same rejected event forever; a `Result` lets the handler answer 200 and log the rejection) — this is Mid→Senior-flavored tradeoff communication, not just a Junior→Mid design note. The idempotency question was left deliberately open in the README, and the answer given (state-transition retries like `captura_exitosa` are treated as a no-op; refund retries are NOT, because two legitimate refunds can legitimately share an amount) is reasoned, not arbitrary, and backed by a dedicated test for each side of the asymmetry.
**To improve:** The idempotency no-op for `captura_exitosa` on an already-`capturado` payment checks only `estado.status === 'capturado'` — it never checks that `evento.monto` actually matches `estado.montoCapturado`. Verified directly: sending `captura_exitosa` with `monto: 1000` then a second `captura_exitosa` with `monto: 999` on the same payment returns `{ ok: true, valor: { status: 'capturado', montoCapturado: 1000, ... } }` — the mismatched amount is silently discarded, no error, no signal. This contradicts the stated rationale for treating it as a no-op ("el gateway solo captura una vez, el segundo webhook es su reintento") — that assumption is asserted but never checked against the actual event data. A capture retry that reports a *different* amount isn't a retry, it's either a corrupted webhook or a second real capture attempt, and it's exactly the same failure shape as the incident this exercise is built around (a mismatch between two things that should agree, caught only by chance, not by validation) — just moved from the refund path to the capture path. Not covered by any of the 29 tests, so nothing currently pins this down. Minor/non-blocking, recurring: the `// ====...` ASCII section-divider comments (`Types`, `Resultado de transición`, `Parsing de unknown`, etc.) are the same pattern flagged as a minor note on 0006 and 0009 — the WHY-comments underneath them earn their place, the banners themselves don't; this is the third exercise in a row with this exact note, worth actually fixing once rather than re-flagging.
**Suggested next refactor:**
```ts
// Before (aplicarEvento, case 'captura_exitosa') — any retry with any amount is a no-op
case 'captura_exitosa': {
  if (estado.status === 'capturado') return ok(estado);
  // ...
}

// After — only a matching amount is actually the same event retried
case 'captura_exitosa': {
  if (estado.status === 'capturado') {
    return evento.monto === estado.montoCapturado
      ? ok(estado)
      : err(
          `Reintento de captura con monto distinto: ya capturado ${estado.montoCapturado}, evento reporta ${evento.monto}`,
        );
  }
  // ...
}
```
Add the regression test that would've caught it: `capturar(1000)` on an authorized payment, then `capturar(999)` on the resulting `capturado` state → must be `{ ok: false }`, not a silent no-op.
**Next skill to rotate in:** discriminated unions/type guards now 2/3 consecutive 🟩 (0006, 0010) — one more clean 🟩 qualifies it for `level up`. Basic types and generics both already sit at the same 2/3 mark. Zod is at 1/3, still the least-practiced TS skill after this one closes the gap. Node's basic REST is 1/3 and hasn't been touched since 2026-07-09 (5 days) — due for rotation soon since it's the phase's secondary track. SQL, Python, Docker, Java, .NET, and Rails remain at 0/3, still the biggest gap in the maintenance rotation.

---

## 2026-07-13 — [TypeScript] 0009 bus-eventos-tipado — verdict (🟩)
**Score:** Correctness 3 · Readability 4 · Idiomatic 4 · Tests 4 · Errors 4 · Design 4 · Performance 4 · Explanation 4
**Learned:** Strongest generics submission in the track. `EventMap` (an `interface`, deliberately, to allow declaration merging) drives inference through `on`/`off`/`emit` via `keyof`/indexed access — independently verified the compiler actually rejects a handler with the wrong payload shape, an `emit` missing a required field, and an invalid event-key literal (all three confirmed by writing throwaway files and running `tsc --strict --noImplicitAny` against them). `PayloadDe<H>` (conditional type + `infer`, the stretch goal) is genuinely used in `emit`'s signature rather than defined-and-unused — confirmed it resolves to the real payload type rather than collapsing to `never` by checking that a correct payload compiles and an incomplete one still errors with the precise missing field. Both behaviors the exercise deliberately left undecided — a handler throwing mid-`emit`, and double-unsubscribe — are resolved, documented with reasoning, and each backed by a dedicated test (not just an assertion that nothing throws). The "Record vs. Map" and "interface vs. `Record<string, unknown>` constraint" design notes are both technically correct, not just plausible — verified the second one specifically: a plain `interface` really doesn't satisfy `Record<string, unknown>` because it has no implicit index signature, which is why the code uses `T extends Record<keyof T, unknown>` instead. Defensive copy (`[...lista]`) during `emit` iteration correctly handles a handler that subscribes/unsubscribes itself mid-emit — tested directly.
**To improve:** `onOnce` stores a *wrapper* closure in the listeners array instead of the caller's actual handler reference. Verified by running it directly: `bus.onOnce(evt, handler); bus.off(evt, handler); bus.emit(evt, payload)` — the handler fires anyway, because `off`'s `indexOf(handler)` never finds it (the array holds `envoltorio`, not `handler`). Because unrecognized `off` calls are deliberately silent (decision 2, idempotency), this fails with zero signal — a caller reasonably expecting "the reference I registered can always be cancelled via `off`" gets nothing. Same bug species that's recurred through this track (0001, 0002, 0004): two references meant to identify the same thing, only one path validates the relationship. Root cause is the wrapper-based `onOnce` design; fixable by tagging `{handler, once}` tuples in the listener array instead of wrapping, so `off` always compares against the caller's real reference. Not required by the README (onOnce/off interaction wasn't spelled out), but it's an emergent expectation from the API surface, and it's the kind of silent gap that would bite in production. Minor/unscored: the file-header comment block uses decorative ASCII banner dividers — the content is genuine WHY-reasoning and earns its place, but the same note from 0006's review applies (banners aren't WHY, they're presentation; trim the scaffolding, keep the reasoning).
**Suggested next refactor:**
```ts
// Before — onOnce wraps the handler, so off() can never find the caller's reference
function onOnce<K extends keyof T>(evento: K, handler: HandlerDe<T, K>): Desuscribir {
  const envoltorio: HandlerDe<T, K> = (payload) => { desuscribir(); handler(payload); };
  const desuscribir = on(evento, envoltorio);
  return desuscribir;
}

// After — tag {handler, once} instead of wrapping; off() always matches the real reference
type Entrada<P> = { handler: Handler<P>; once: boolean };
type Listeners<T> = { [K in keyof T]?: Array<Entrada<T[K]>> };

function suscribir<K extends keyof T>(evento: K, handler: HandlerDe<T, K>, once: boolean): Desuscribir {
  const lista = listeners[evento] ?? (listeners[evento] = []);
  lista.push({ handler, once });
  let yaDesuscrito = false;
  return () => { if (!yaDesuscrito) { yaDesuscrito = true; off(evento, handler); } };
}
const on = <K extends keyof T>(e: K, h: HandlerDe<T, K>) => suscribir(e, h, false);
const onOnce = <K extends keyof T>(e: K, h: HandlerDe<T, K>) => suscribir(e, h, true);

function emit<K extends keyof T>(evento: K, payload: PayloadDe<HandlerDe<T, K>>): void {
  const lista = listeners[evento];
  if (!lista?.length) return;
  for (const entrada of [...lista]) {
    if (entrada.once) off(evento, entrada.handler);
    try { entrada.handler(payload as T[K]); } catch (error) { onError(error, evento); }
  }
}
```
Add the regression test that would've caught it: `bus.onOnce(evt, handler); bus.off(evt, handler); bus.emit(evt, payload)` → handler must NOT fire.
**Next skill to rotate in:** generics/utility types now 2/3 consecutive 🟩 (0005-fix, 0009) — one more clean 🟩 qualifies it for `level up`. Basic types is at the same 2/3 mark (0004-fix-corrected, 0008). Discriminated unions and Zod both sit at 1/3. Node's basic REST is 1/3 needing a new exercise. SQL, Python, Docker, Java, .NET, and Rails remain at 0/3 — the biggest gap in the maintenance rotation, none touched since the repo started.

---

## 2026-07-12 — [TypeScript] 0008 tarifas-alquiler-vehiculos — verdict (🟩)
**Score:** Correctness 4 · Readability 4 · Idiomatic 4 · Tests 4 · Errors 4 · Design 4 · Performance 4 · Explanation 4 (updated same day — see **Fix applied** below; original score before fix was Idiomatic 3 · Tests 3)
**Learned:** The two invariant checks (`reserva.vehiculoId === vehiculo.id`, `reserva.usuarioId === usuario.id`) are validated separately and throw distinct error classes (`VehiculoNoCoincideError`, `UsuarioNoCoincideError`) off a shared `RelacionInvalidaError` base — correctly distinguishes "two different failures" instead of collapsing them into one generic throw. `descuentoPorMembresia` centralizes all membership discount logic behind a `switch` with a `never`-typed `default`, so adding a membership to the `Membresia` union without updating the switch is now a compile error, not a silent 0%-discount bug — genuinely senior-adjacent defensive typing for a Mid-level exercise. Surge narrowing uses the `in` operator on the `TarifaBase | TarifaConSurge` union instead of an `as` cast. `esCodigoPromoValido` type guard normalizes (`trim().toUpperCase()`) before comparing and the file documents *why* normalization was chosen over strict rejection (2-3 line rationale, as the README's stretch goal asked). Ran the full suite directly (`npx vitest run`) and independently verified strict compilation (`tsc --strict --noImplicitAny`, temp config): 0 type errors, and all 28 hand-written assertions pass (surge, premium, corporativa with known/unknown/missing `empresaId`, both promo codes, 12 garbage `codigoPromo` values incl. objects/arrays/booleans, both mismatch cases, both `formatearRecibo` overloads). Coverage exceeds the README's minimum (asked for 3 garbage cases, delivered 12) and includes the `corporativa` stretch goal unprompted.
**To improve:** ~~`tests/tarifas.test.ts` reimplements its own `test`/`igual`/`lanza` runner instead of using `vitest`'s `describe/it/expect`~~ — **fixed same day** (see **Fix applied** below). Still open, lower priority: `esCodigoPromoValido`'s type predicate (`x is CodigoPromo`) is technically unsound — it accepts `' black10 '` and narrows it to the literal type `'BLACK10' | 'SUMMER15'`, but the runtime value is still `' black10 '`, not `'BLACK10'`. The code happens to be safe today because `canonizar` re-normalizes before every use, but a future caller who trusts the narrowed type (e.g. `if (codigo === 'BLACK10')` right after the guard) would get silently wrong behavior on lowercase input. Worth a one-line comment on the type guard warning callers to keep using `canonizar`, not the raw narrowed value.
**Fix applied (2026-07-12):** `tests/tarifas.test.ts` rewritten with `describe`/`it`/`expect` from `vitest`, matching 0006/0007's convention. The 12 garbage-`codigoPromo` cases now use `it.each` instead of a manual `for` loop. Re-verified: `npx vitest run` → 28/28 passed, suite green (previously reported `FAILED — No test suite found`); `tsc --strict --noImplicitAny` still 0 errors. Idiomatic and Tests bumped from 3→4 to reflect this.
**Suggested next refactor (already applied — kept for reference):**
```ts
// Before — hand-rolled runner, invisible to `vitest run`
function test(nombre: string, fn: () => void): void {
  try { fn(); pasaron++; } catch (e) { fallaron.push(nombre); }
}
test('sin surge, sin promo, membresía básica', () => {
  igual(calcularCostoFinal(reserva(), vehiculo, basico, tarifa), 20);
});

// After — registers with vitest, matches 0006/0007's convention, runs in CI
import { describe, it, expect } from 'vitest';

describe('calcularCostoFinal', () => {
  it('sin surge, sin promo, membresía básica', () => {
    expect(calcularCostoFinal(reserva(), vehiculo, basico, tarifa)).toBe(20);
  });
});
```
**Next skill to rotate in:** `basic types` is now 2/3 consecutive 🟩 (0004-fix-corrected, 0008) — one more clean 🟩 on this skill qualifies for `level up`. Node's `basic REST + layered structure` is at the same 2/3 mark and closer chronologically; SQL, Python, Docker, Java, .NET, and Rails remain at 0/3 and are the biggest gap in the maintenance rotation.

---

## 2026-07-10 — [Fundamentals] 0001 rebase-sin-panico — verdict (🟩)
**Score:** Correctness 4 · Readability 3 · Idiomatic 4 · Tests 3 · Errors/Recovery 4 · Design 4 · Performance 3 · Explanation 3
**Learned:** First Git rebase/conflict exercise, exceeded the 🟥 target on first exposure — same pattern as every first-exposure exercise in this repo so far. The reflog tells the real story: first attempt rebased with both commits picked, resolved the conflict once, ended up with 2 commits instead of the required 1; recognized that and ran a *second* interactive rebase to fixup the `wip` commit in, with no `reset --hard` and no restarting from scratch — genuine forward-correction-without-panic, which is the actual skill this exercise targets, not just "can you type `git rebase`." Conflict resolution correctly combined both legitimate changes (cafe's price bump from `main` + the rename from `feature`) instead of picking a side — verified independently against `precios.txt`'s final content and `tests/verificar.sh` (all 5 checks green). `decision.md` correctly reasons through both asked questions: why rebase over merge (clean history, no merge commit + wip noise) and how the conflict was resolved (combine, don't choose a side).
**To improve:** The final squashed commit message (`feat: renombrar cafe a 'cafe negro' y agregar te al catalogo`) describes the *original* pre-conflict commit's intent, not what the commit actually contains after the squash + conflict resolution — it also now changes the cafe price and fixes the te price, neither mentioned. This is the exact failure mode atomic-commit discipline is supposed to prevent: the message has to track the diff, not the commit's original pre-squash purpose. Separately, `decision.md` has the right reasoning but needs a proofread pass (missing tildes, "si se hacer marge" instead of "si se hace merge") — the README explicitly asked for notes legible to someone reading them in 6 months, same bar as commit messages. Minor/unscored: a no-op `git commit --amend` appears in the reflog right after the fixup (identical tree and message before/after) — not wrong, just worth being able to explain why.
**Suggested next refactor:**
```
# Before
feat: renombrar cafe a 'cafe negro' y agregar te al catalogo

# After — names everything the diff actually touches
feat: renombrar cafe a 'cafe negro', agregar te y actualizar precio del cafe
```
**Next skill to rotate in:** first 🟩 on Fundamentals' Git skill (1/3 toward `level up`). All other maintenance tracks (SQL, Python, Docker, Java, .NET, Rails) are still at 0/3, never practiced — still the biggest gap in the rotation.

---

## 2026-07-09 — [Node] 0001 api-tareas-soporte — verdict (🟩)
**Score:** Correctness 3 · Readability 4 · Idiomatic 4 · Tests 3 · Errors 3 · Design 4 · Performance 3 · Explanation 4
**Learned:** First Node/Express exercise and the layering is genuinely clean, not file-split theater: `repository` only knows `Tarea[]` and generates its own id via a counter (not `array.length`, so ids survive deletions), `service` only moves domain objects, `controller` is the only file that imports `Request`/`Response`, `routes` has zero logic. `app.ts`/`server.ts` are correctly split so `supertest` can hit `app` without binding a port. Directly reused the `safeParse` pattern from the TypeScript/Zod track at a real system boundary (HTTP body) instead of just at a function argument — good transfer. All 7 required test scenarios from the README are present and pass (verified via `vitest run`), with `beforeEach(limpiar)` correctly resetting in-memory state between tests. `tsc --strict --noImplicitAny` compiles clean.
**To improve:** The error middleware (`src/app.ts:20-23`) always responds `500`, regardless of the error's actual origin. Verified by running the server and sending it malformed JSON directly: `body-parser` (used internally by `express.json()`) attaches `statusCode: 400` to that exact error — it already knows it's the client's fault — but the middleware ignores that and reports every error as a server failure. In production this pollutes 5xx dashboards/alerts with client-caused errors. It's also unverified by the test suite: none of the 7 tests exercise the error-middleware path at all, so this shipped untested — same "did you actually run the failure path" gap that's shown up before in this track's TS exercises, just moved to HTTP-level errors instead of type errors. Minor/non-blocking: `GET /tareas/abc` (`Number("abc")` → `NaN`) silently resolves to `404` instead of `400` — defensible, but looks accidental without a comment.
**Suggested next refactor:**
```ts
// Before — every error becomes 500, even ones that already know their status
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  return res.status(500).json({ error: "Error interno del servidor" });
});

// After — trust the status the error already carries; default to 500 only for unknowns
function tieneStatusCode(err: unknown): err is { statusCode: number } {
  return typeof err === "object" && err !== null &&
    "statusCode" in err && typeof (err as { statusCode: unknown }).statusCode === "number";
}
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  const statusCode = tieneStatusCode(err) ? err.statusCode : 500;
  const mensaje = statusCode < 500 ? "Solicitud inválida" : "Error interno del servidor";
  return res.status(statusCode).json({ error: mensaje });
});
```
Add the regression test that would've caught it: POST a raw malformed-JSON body (`.set('Content-Type', 'application/json').send('{titulo: bad')`, not `.send(obj)`) and assert `400`, not `500`.
**Next skill to rotate in:** first 🟩 on Node's "basic REST + layered structure" (1/3 toward `level up` for that skill). Node was chosen this round over TypeScript specifically because it's the phase's secondary track and had never been touched (0/3) while TS had 7 exercises in a row — that imbalance is now closed for this week.

## 2026-07-09 — [Node] 0001 api-tareas-soporte (fix) — verdict (🟩)
**Score:** Correctness 4 · Readability 4 · Idiomatic 4 · Tests 3 · Errors 4 · Design 4 · Performance 3 · Explanation 4
**Learned:** Applied the exact suggested fix (`tieneStatusCode` type guard reading `err.statusCode`, defaulting to 500 only for genuinely unknown errors) unprompted, no second hint needed. Verified independently on a live server: malformed JSON now returns `400 {"error":"Solicitud inválida"}` instead of `500` — confirmed the fix addresses the real bug, not just a plausible-looking diff. Sanity-checked the adjacent paths didn't regress: normal Zod validation still 400s correctly, normal creation still 201s correctly. `tsc --strict` compiles clean, all 7 original tests still pass.
**To improve:** Didn't add the regression test I asked for (malformed-JSON body → assert 400) — the fix is correct but still unverified by the suite itself, so nothing stops this from silently regressing later. Also didn't touch the minor NaN-id note (`GET /tareas/abc` → 404 by accident, not by design) — acceptable since I flagged that one as non-blocking.
**Suggested next refactor:** Add the missing regression test:
```ts
it("responde 400 (no 500) si el JSON del body está mal formado", async () => {
  const respuesta = await request(app)
    .post("/tareas")
    .set("Content-Type", "application/json")
    .send("{titulo: bad json");

  expect(respuesta.status).toBe(400);
});
```
That's the actual bar for "done" on an error-handling fix: not just that it works when I poke it manually, but that the suite pins it down so it can't come back unnoticed.
**Note on process:** my first verification pass after this fix falsely read as "still broken" (500) — turned out to be a stale server process from the previous review still bound to port 3000, answering with the old code. Killed it and retested clean. Worth knowing for your own workflow too: if `npm run dev` / manual curl checks ever give a surprising result after a fix, check `netstat`/task manager for a leftover process on the port before trusting the result.

## 2026-07-09 — [Node] 0001 api-tareas-soporte (regression test added) — verdict (🟩)
**Score:** Correctness 4 · Readability 4 · Idiomatic 4 · Tests 4 · Errors 4 · Design 4 · Performance 3 · Explanation 4
**Learned:** Added exactly the regression test asked for — malformed JSON body asserts `400`, not `500`. Verified independently: `tsc --strict` compiles clean, all 8 tests pass via `vitest run` (up from 7), and confirmed on a live server (after clearing a stray process left on port 3000 from my own earlier manual testing, unrelated to the student's work) that the behavior matches what the test now pins down. This closes the "Tests" gap from the previous two reviews — the error-handling fix is now guarded against silent regression, not just manually spot-checked. Exercise is functionally complete against all README acceptance criteria.
**To improve (non-blocking):** Indentation on the new test (lines 34–39) is 2 spaces instead of the file's established 4 — cosmetic only, doesn't affect correctness. Separately, a structural note surfaced while preparing this for a PR: the repo's established convention (see 0007's commit) is a single shared root `package.json`/lockfile for all exercises; this Node exercise instead has its own local `package.json` + `pnpm-lock.yaml` (reasonable — a runnable Express server needs its own scripts/port, unlike a plain TS file), but `express`/`supertest`/their `@types` also ended up added to the *root* `package.json`/`package-lock.json`, which nothing at root actually needs. Flagged separately for a decision before opening the PR.
**Suggested next refactor:** None needed for the exercise itself — this is done. Fix the indentation on the new test whenever convenient.

---

## 2026-07-08 — [TypeScript] 0007 validacion-pedido-entrante — verdict (🟩)
**Score:** Correctness 4 · Readability 4 · Idiomatic 4 · Tests 4 · Errors 4 · Design 4 · Performance 3 · Explanation 4
**Learned:** First exposure to Zod and already using it like someone who's shipped it before: `z.infer` to derive `Pedido` instead of a hand-written duplicate interface, `.safeParse()` (never `.parse()`) so `procesarPedido` truly never throws, `z.enum` instead of a loose string, and — unprompted, since the hint only mentioned `z.string().email()` — the newer Zod v4 top-level `z.email()`. The discriminated-union result type (`{ok:true,...} | {ok:false,...}`) is a direct callback to 0006; you're already reaching for that pattern by default instead of a boolean flag. All 5 tests pass (`vitest run`), and the file type-checks clean under `tsc --strict`. Tests cover happy path, invalid email, empty `items`, negative `cantidad`, and a "never throws" sweep over `null`/string/number/`undefined` garbage. The stretch goal note (why `total` vs. item sum can't be validated without `precioUnitario`, plus the exact `.refine()` you'd write if it existed) is genuinely a discarded-alternative writeup — that's Mid→Senior-flavored communication, not just Junior→Mid correctness.
**To improve:** Nothing broke, but one design decision is silent: `z.object({...})` strips unknown keys by default. Coming from a legacy system, that's a real fork — do you want to tolerate fields you don't know about yet (current behavior), or reject anything unexpected as a signal the legacy system's contract changed underneath you? Right now that choice was made by omission, not on purpose.
**Suggested next refactor:**
```ts
// before — permissive by default, undocumented
export const pedidoSchema = z.object({
  id: z.string().min(1, "no puede estar vacío"),
  // ...
});
```
```ts
// after — same permissive behavior, but now it's a stated decision
// Deliberately permissive: el sistema legacy puede agregar campos nuevos
// antes de que actualicemos este schema; los ignoramos en vez de romper
// el pipeline. Si en algún momento un campo desconocido debe ser señal de
// alerta (ej. drift de contrato), cambiar a `.strict()` acá.
export const pedidoSchema = z.object({
  id: z.string().min(1, "no puede estar vacío"),
  // ...
});
```
Same code, but now the choice is legible to the next person (or you, in six
months) instead of being an implicit Zod default. Also worth one more test:
a payload where `cantidad` arrives as the string `"2"` instead of the number
`2` — confirms you're relying on Zod's lack of coercion on purpose, not by
luck.
**Next skill to rotate in:** you're now 1/3 toward `level up` on Zod — two
more consecutive 🟩 there. TypeScript overall still needs 2 more 🟩 on basic
types and 2 more on generics before any of those qualify either.

## 2026-07-01 — [TypeScript] 0001 catalogo-carrito — verdict (🟥)
**Score:** Correctness 1 · Readability 2 · Idiomatic 2 · Tests 1 · Errors 2 · Design 1 · Performance 3 · Explanation 1
**Learned:** `interface Product` well typed, correct literal union on `estado`, zero `any` (verified with `tsc --strict`). `applyDiscount` and `calculateTotal` are correctly solved with immutable spread/reduce.
**To improve:** `CartItem` is not the requested intersection (`Product & { cantidad: number }`) — it ended up as a nested interface (`{ product, quantity }`), which sidesteps exactly the exercise's point of composing types with `&`. `addToCart` matches neither the requested signature (`cart: CartItem[], product, cantidad`) nor the requested behavior (add up the quantity if it already exists, return a new array): it takes a single `CartItem` instead of an array, and returns `CartItem | String` — the capitalized `String` is the wrapper object, not the `string` primitive.
**Suggested next refactor:** Rewrite `CartItem` as `type CartItem = Product & { cantidad: number }` and reimplement `addToCart` using `.find()`/`.map()` over the array to add up quantities or add the item, always returning a new array.

## 2026-07-01 — [TypeScript] 0001 catalogo-carrito (fix) — verdict (🟥, solved with guidance)
**Score:** Correctness 3 · Readability 3 · Idiomatic 3 · Tests 1 · Errors 2 · Design 3 · Performance 3 · Explanation 1
**Learned:** Correctly applied `CartItem = Product & { quantity: number }` and rewrote `addToCart` with the requested signature and behavior (`.some()` + `.map()`/spread, no mutation, adds up the quantity if it already exists). Compiles clean under `strict`, no `any`.
**To improve:** The fix followed almost word-for-word the fix I gave in the previous review — it wasn't solved from scratch without hints, so it doesn't count as a demonstration of 🟨 level. Still uses English field names (`name`/`price`/`state`) instead of the ones requested in the prompt (`nombre`/`precio`/`estado`).
**Suggested next refactor:** For this to count toward promotion, solve the next intersections/function-signatures exercise without me giving the fix code — just point out the error and let it be modeled independently.

## 2026-07-02 — [TypeScript] 0002 reservas-gimnasio — verdict (🟥)
**Score:** Correctness 2 · Readability 3 · Idiomatic 3 · Tests 2 · Errors 3 · Design 3 · Performance 3 · Explanation 2
**Learned:** `ClassSession`/`Booking` well modeled (interface + `&` intersection without manually repeating fields), correct literal union on `estado`. Compiles clean under `strict`, zero `any` (verified with `tsc --strict --noImplicitAny`). `totalAttendees` and `cancelSession` are correct and immutable (`Readonly<ClassSession>` in the signature, verified with a test confirming the original object isn't mutated). `personas <= 0` validation with an explicit `Error`, stretch goal met.
**To improve:** `bookSession` has a correctness bug in the core acceptance criterion: the `.some()`/`.map()` that decides whether "a booking already exists" only compares `item.id === session.id`, ignoring `cliente`. Effect verified by running the code: if Carlos books 2 people into yoga-101 and then Ana books 3 people into the same session, Carlos's booking is **silently lost** (only Ana's remains) instead of the two coexisting as separate bookings. Also, even when it is the same client rebooking, the code *replaces* `personas` instead of adding to it (`personas: personas` instead of `item.personas + personas`), literally violating the prompt ("add people to that booking"). The `tests/manual.ts` file caught none of this because it never calls `bookSession` twice on the same session — the 3 test cases cover simple creation, a validation error, and functions that don't even go through `bookSession`. It's the same kind of gap as in 0001: the "does it already exist?" logic needs the full composite key, not just one field.
**Suggested next refactor:**
```ts
// Before — only compares session.id, loses other clients' bookings and doesn't add up
const existe = bookings.some(item => item.id === session.id);
if (!existe) {
    return [...bookings, { ...session, cliente, personas }];
} else {
    return bookings.map(item =>
        item.id === session.id
            ? { ...item, cliente: cliente, personas: personas }
            : item
    );
}

// After — the key is (session.id, cliente); adds up instead of replacing
const existente = bookings.find(
    item => item.id === session.id && item.cliente === cliente
);
if (!existente) {
    return [...bookings, { ...session, cliente, personas }];
}
return bookings.map(item =>
    item === existente
        ? { ...item, personas: item.personas + personas }
        : item
);
```
After applying the fix, add to `tests/manual.ts` the two cases that would have caught it: (a) the same client books the same session twice → `personas` must add up; (b) two different clients book the same session → there must be two separate `Booking`s left, not one overwritten.

## 2026-07-02 — [TypeScript] 0002 reservas-gimnasio (fix 1) — verdict (🟥, partial fix)
**Score:** Correctness 2 · Readability 3 · Idiomatic 3 · Tests 3 · Errors 3 · Design 3 · Performance 3 · Explanation 2
**Learned:** Added exactly the two suggested test cases (same-client accumulation, separate-client isolation) and both pass — a good sign it understood the acceptance criterion. Fixed the `.find()` on line 21 to use the composite key `id + cliente`.
**To improve:** The fix was only half done: it fixed the `find` that *decides whether it exists*, but not the `.map()` that *performs the update* — that one still only compares `item.id === session.id`. I verified this by running a third scenario that neither the exercise nor the previous fix covered: two clients already with separate bookings on the same session (Carlos=2, Ana=3), and one of them (Carlos) books 4 more. Actual result: the `.map()` matches BOTH rows because they share the same `session.id`, so Ana's row gets overwritten with `cliente: 'Carlos'` (from the fixed `cliente: cliente` in the spread) and `personas: 7`, and a new row is also created for Carlos with `personas: 6` — a total of 13 instead of 9, and Ana's booking ends up corrupted. Pattern: once you already have the exact reference to the found element (`existe`), compare it by identity (`item === existe`) instead of repeating a partial condition inside the `map`.
**Suggested next refactor:**
```ts
// Before
return bookings.map(item =>
    item.id === session.id
        ? { ...item, cliente: cliente, personas: item.personas + personas }
        : item
);

// After — same key as `existe`, compared by identity
return bookings.map(item =>
    item === existe
        ? { ...item, personas: item.personas + personas }
        : item
);
```
Add a third case to `manual.ts`: two clients with separate bookings on the same session, one of them rebooks — verify the other client's row isn't touched.

## 2026-07-02 — [TypeScript] 0002 reservas-gimnasio (fix 2) — verdict (🟨)
**Score:** Correctness 4 · Readability 3 · Idiomatic 4 · Tests 3 · Errors 3 · Design 3 · Performance 3 · Explanation 2
**Learned:** `item === existe` fixed the bug at its root — I verified this by running the scenario that broke the previous fix (Carlos=2, Ana=3, Carlos books 4 more): it gives Carlos=6, Ana=3, two rows, no corruption. Compiles clean under `strict --noImplicitAny`, zero `any`. `totalAttendees`/`cancelSession` are still correct and immutable. Good reaction to feedback: understood why comparing by identity fixes both the "wrong client" bug and the "replaces instead of adds up" bug with a single change.
**To improve:** Didn't add the suggested third test case (two separate clients + one rebooks) — exactly the one that would have caught the previous fix's bug; the suite is left unguarded against a regression there. `cliente: cliente` in the spread on line 28 is now redundant (dead weight, not a bug) after the switch to `item === existe`. The comments (`// 1. We apply Readonly...`, `// We fix the .reduce...`) document the fixing process instead of the design reasoning — for mid I need to see the *why* behind decisions (e.g. why compare by identity, why throw an error on `personas <= 0` instead of silently ignoring it), not a patch history.
**Suggested next refactor:** Remove the redundant `cliente: cliente` on line 28. Add the third test (separate clients + rebooking) to `manual.ts`. Next time you fix something, replace the changelog-style comment with a line explaining the design decision, not the change that was made.

## 2026-07-04 — [TypeScript] 0003 cola-soporte — verdict (🟩)
**Score:** Correctness 3 · Readability 4 · Idiomatic 4 · Tests 4 · Errors 3 · Design 3 · Performance 4 · Explanation 3
**Learned:** First clean first-attempt solution in this track — compiles under `strict --noImplicitAny` with zero `any` (verified via `tsc`), all 7 manual tests pass (verified by running compiled output). `Asignacion = Ticket & {...}` correctly composes via intersection instead of repeating fields. No mutation anywhere, `Readonly<T>` used consistently. `calcularCargaDeTrabajo` uses a `Map` for O(n) grouping. The comment block justifying `throw` (blocking, business-invalid) vs. `console.warn` (valid-but-noteworthy reassignment) is genuine design reasoning — this closes the exact gap (`Explanation=2`) that blocked 🟩 on 0002.
**To improve:** Two related issues, one causing the other. (1) `resolver` validates "has this ticket ID ever appeared in the assignment log" (`asignaciones.some(...)`) instead of "is `ticket.estado` currently `'asignado'`" — since the log is append-only, this passes forever once a ticket has been assigned even once, regardless of current state. Not triggered by the current API surface (no `reabrir` implemented), but it's exactly the state-drift bug the exercise's premise describes. (2) Root cause: `asignar` returns only the updated `Asignacion[]`, never the updated `Ticket` — proven by the test file itself (line 24), which hand-rolls `{ ...ticketAbierto, estado: 'asignado' }` because the module never hands that back. The module owns half the state machine and pushes the other half onto every caller.
**Suggested next refactor:**
```ts
// Before (soporte.ts:93-96) — checks history, not current state
const tieneAsignacion = asignaciones.some(item => item.id === ticket.id);
if (!tieneAsignacion) {
    throw new Error(`El ticket #${ticket.id} nunca fue asignado, no puede resolverse`);
}

// After — trust the authoritative field
if (ticket.estado !== 'asignado') {
    throw new Error(`El ticket #${ticket.id} no puede resolverse: no está asignado`);
}
```
Make `asignar` return the updated `Ticket` alongside the updated log (not just the log) so callers never need to hand-roll a state transition. Add a test with a manually-constructed `estado: 'abierto'` ticket that still has a stale `Asignacion` entry — `resolver` should reject it and currently wouldn't.

## 2026-07-05 — [TypeScript] 0004 solicitudes-vacaciones — verdict (🟨)
**Score:** Correctness 3 · Readability 4 · Idiomatic 4 · Tests 3 · Errors 3 · Design 3 · Performance 4 · Explanation 3
**Learned:** Went for the discriminated-union stretch goal unprompted (`SolicitudPendiente | SolicitudAprobada | SolicitudRechazada | SolicitudCancelada`) — a `'rechazada'` without `motivo` is now structurally unrepresentable. `diasDisponibles` correctly derives from current `'aprobada'` state only, directly applying 0003's feedback. `cancelar` deliberately rebuilds the object field-by-field instead of spreading, specifically to avoid leaking `revisadaPor`/`revisadaEn` onto a cancelled request — a real design catch. Compiles clean under `strict --noImplicitAny`, zero `any` (verified via `tsc`), all 7 given tests pass (verified by running compiled output). `Resultado<T>` vs. exception justification is genuine reasoning, not decoration.
**To improve:** `aprobar(solicitud, empleado, solicitudes, ...)` never checks that `solicitud.empleadoId === empleado.id` — the two are passed as independent parameters with no cross-validation. Confirmed by running: `aprobar(solicitudDeAna(10 días, saldo real 5), empleadoEquivocado(saldoAnual: 100), [solicitudDeAna])` returns `{ ok: true }` — Ana's request gets approved against a stranger's balance because `diasDisponibles` filters by `empleado.id` (the wrong one) instead of `solicitud.empleadoId`. This is the third occurrence of the same bug species in this track (0001: `addToCart` checked only `id` not `id+cliente`; 0002: `.map()` matched only `session.id`, corrupting another client's booking) — two related identities passed around, only one (or now, none) validated. General rule to internalize: when a function takes two objects meant to reference each other, validate that relationship first, before any business logic.
**Suggested next refactor:**
```ts
// Before (aprobar, first line of body)
if (solicitud.estado !== 'pendiente') { ... }

// After — validate the relationship before anything else
if (solicitud.empleadoId !== empleado.id) {
    return fallo(`La solicitud #${solicitud.id} pertenece al empleado ${solicitud.empleadoId}, no a ${empleado.id}`);
}
if (solicitud.estado !== 'pendiente') { ... }
```
Add the test that would've caught it: `aprobar` with a mismatched `solicitud`/`empleado` pair must fail explicitly. Secondary, unscored gap: no constructor/factory validates a `Solicitud` at creation (`cantidadDias` could be negative or inconsistent with the date range) — not required by this exercise, but the natural next boundary to close.

## 2026-07-06 — [TypeScript] 0004 solicitudes-vacaciones (fix) — verdict (🟨, import broken as first committed)
**Score:** Correctness 3 · Readability 4 · Idiomatic 4 · Tests 2 · Errors 4 · Design 4 · Performance 4 · Explanation 3
**Learned:** Applied the `empleadoId`/`empleado.id` cross-check unprompted, without me handing over the fix code, and placed it *before* the `estado` check — internalizing last review's general rule (validate the relationship between two referenced objects before any business logic) for the first time without a second hint. Verified by running the compiled test standalone: approving Ana's request against a stranger now fails with a message naming whose request it actually is, and the request stays `pendiente`.
**To improve:** `tests/solicitudes-vacaciones.test.ts:9` imports from `'../src/vacaciones'`, but the file is `src/solicitudes-vacaciones.ts` — the test suite doesn't compile as committed (`TS2307: Cannot find module`). None of the 8 tests, including the new one covering the fix, ever executed. I only confirmed the fix works by correcting the import in a scratch copy and running it manually. Shipping a test that asserts the right thing but can't resolve its own import is a process gap, not a types gap — the exercise isn't done until you've actually run `tsc` + `node` on it, not just read the diff.
**Suggested next refactor:** Fix the import path, then make "compile and run before calling it done" non-negotiable — especially on a diff whose entire purpose is proving a previously-flagged bug is fixed.

## 2026-07-06 — [TypeScript] 0004 solicitudes-vacaciones (fix, corrected) — verdict (🟩)
**Score:** Correctness 4 · Readability 4 · Idiomatic 4 · Tests 4 · Errors 4 · Design 4 · Performance 4 · Explanation 3
**Learned:** Import path corrected to `../src/solicitudes-vacaciones`. Re-verified independently: `tsc --strict --noImplicitAny` compiles clean and all 8 assertions (including the new empleado/solicitud cross-check case) run and pass via `node`. The underlying fix from the previous entry holds — this closes out the empleado/solicitud cross-validation gap from 0004's original review. First 🟩 since 0003; streak toward `level up` resets counting from here (1/3).
**To improve:** Nothing blocking. Minor: `Explanation` stays at 3 — no note in the diff about *why* the import broke in the first place (copy-paste from a renamed file?), which would've been useful context for next time.
**Suggested next refactor:** None needed for this exercise. Carry the "compile + run before done" habit forward — don't let it be specific to this one incident.

## 2026-07-06 — [TypeScript] 0005 perfiles-repositorio — verdict (🟨)
**Score:** Correctness 3 · Readability 4 · Idiomatic 4 · Tests 1 · Errors 4 · Design 4 · Performance 4 · Explanation 4
**Learned:** First real use of the generics/utility-types skill and it's genuinely strong: `Repositorio<T extends { id: number }>` is correctly constrained and generic, `PerfilPublico`/`PerfilResumen` are properly *derived* via `Omit`/`Pick` instead of retyped by hand, `Record<number, Perfil>` used correctly for the index, `Partial<T>` used correctly in `actualizar` (and `id` is deliberately re-pinned after the spread so a careless `cambios` can't hijack the item's key — a real catch). The comments justify every non-obvious decision (Result-via-`undefined`/`boolean` vs. exceptions, duplicate-id "last wins", closures vs. class) — the best "Explanation" score of the track so far. I verified all of `guardar`/`obtener`/`actualizar`/`eliminar`/`indexarPorId`/`aVistaPublica`/`aResumenes` behave correctly by writing and running a standalone test script myself, since none existed.
**To improve:** `tests/perfiles.test.ts` is empty — zero tests, despite the README explicitly requiring coverage of CRUD happy path, partial update, missing-id behavior, `aVistaPublica` excluding `passwordHash`, and duplicate-id indexing. This is the second consecutive exercise where "did you actually run it" broke down (0004-fix: tests existed but didn't compile; 0005: no tests at all) — the lesson from last review didn't transfer, it just changed shape. Separately, a real bug I found by testing: `guardar`/`obtener`/`actualizar` claim a "defensive copy" via `{ ...item }`, but that's a shallow copy — `createdAt` is a `Date` (mutable object), so its reference is shared between the stored copy and whatever the caller holds. Mutating the `Date` returned from `obtener()` (e.g. `.setFullYear(...)`) silently corrupts the repository's internal state, contradicting the encapsulation the code comments claim. Same gap in `aVistaPublica`: its `createdAt` is the *same* `Date` object as the source `Perfil`.
**Suggested next refactor:**
```ts
// Before (obtener) — shallow copy, Date reference leaks
obtener(id: number): T | undefined {
  const item = datos.get(id);
  return item === undefined ? undefined : { ...item };
}

// After — clone mutable nested fields too (or use structuredClone(item)
// for a general-purpose deep copy if T can contain arbitrary nested data)
```
Also, before calling any exercise done from now on: write the tests the README asks for, compile, and run them — not optional, not "the logic looks right so it's probably fine." That habit is the actual gap here, not generics knowledge.

## 2026-07-06 — [TypeScript] 0005 perfiles-repositorio (fix) — verdict (🟩)
**Score:** Correctness 4 · Readability 4 · Idiomatic 4 · Tests 4 · Errors 4 · Design 4 · Performance 4 · Explanation 4
**Learned:** Fixed the shallow-copy bug properly with `structuredClone` on every boundary (`guardar`/`obtener`/`actualizar`/`aVistaPublica`), with a comment naming the real limitation (throws on functions/class instances). Wrote 12 tests covering the full acceptance criteria: CRUD happy path, id-not-found across all three mutating operations, partial update preserving untouched fields, non-mutation checked independently for the caller's original object/the `cambios` object/a prior snapshot, `aVistaPublica` excluding `passwordHash` at runtime, `indexarPorId` duplicate-id semantics, and — the standout — a dedicated regression test (case 9) that reproduces the exact `Date`-mutation bug from last review, plus a second-entity-type test (case 11, `Producto`) proving `Repositorio<T>` is actually generic rather than assumed generic. Verified independently: compiles clean under `strict --noImplicitAny`, all 12 assertions run and pass via `node`.
**To improve:** Nothing blocking. Unscored note for later: `indexarPorId` stores direct references to the input `Perfil` objects rather than cloning them, so mutating a value read from the index would mutate the source array's element — not required by this exercise, but the same bug category just fixed elsewhere.
**Suggested next refactor:** None needed. First 🟩 on generics/utility types (1/3 toward `level up` for that skill).

## 2026-07-07 — [TypeScript] 0006 estado-pedido-en-vivo — verdict (🟩)
**Score:** Correctness 4 · Readability 4 · Idiomatic 4 · Tests 4 · Errors 4 · Design 4 · Performance 4 · Explanation 4
**Learned:** First exposure to discriminated unions/type guards, but performed at 🟩 without needing any of the hints. `OrderStatus` is modeled as 5 separate types (not one flat type with optional fields), so the exact production bug this exercise was based on (`isDelivered && isCancelled` both `true`) is now unrepresentable. The `never`-exhaustiveness check in `describeStatus` isn't decorative — verified independently by adding a 6th `Refunded` variant in isolation and confirming the unhandled `default` broke compilation (`Type 'Refunded' is not assignable to type 'never'`). `isTerminal` correctly uses `status is Delivered | Cancelled`, not a bare boolean. Both stretch goals done and correct: `canTransition` types its table as `Record<OrderStatus['status'], ...>` so the compiler forces a table update if a 6th state is ever added; `match()` uses `Extract<OrderStatus, {status: K}>` per key with exactly one controlled, documented cast instead of `any` — the standard idiom for this pattern. Tests cover all 5 states plus terminal/non-terminal cases for `isTerminal`, and sidestep `toLocaleString()` locale-flakiness by computing the expected string from the same `Date` instance rather than hardcoding one. Compiles clean under `tsc --strict --noImplicitAny`, all assertions pass via `tsx`.
**To improve:** Comments are overwritten for shipped code — ASCII banner headers and prose explaining what a discriminated union is belong in a note, not in code, per CLAUDE.md's own comment policy (WHY only). Keep the two that earn their place (the `never` trick, why the `match` cast is safe) and cut the rest.
**Suggested next refactor:** Practice-only: trim `order-status.ts` to ~2-3 WHY-comments total and confirm it still reads clearly. First 🟩 on discriminated unions/type guards (1/3 toward `level up` for that skill) — exercise was calibrated 🟥 (first exposure) but result exceeded target on the first attempt.
