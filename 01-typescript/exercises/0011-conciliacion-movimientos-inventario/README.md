# Conciliación de movimientos de inventario multi-almacén
- **Track / Skill:** TypeScript / Runtime validation (Zod) — hacia el `level up` (necesitás 1 🟩 más en este skill, tras 0007)
- **Target level:** 🟩 (segunda vez en este skill — sin hints)
- **Estimated time:** 1.5–2h

## Context
Trabajás en el backend de inventario de una cadena de retail con varios
almacenes físicos. Cada almacén corre un sistema legacy propio (distinto
proveedor en cada uno) que empuja sus movimientos de stock del día — altas,
bajas, ajustes de conteo físico — a tu API una vez por hora, en lotes
(`batch`) de JSON crudo. El payload llega tipado como `unknown`: no controlás
qué manda cada sistema legacy, y ya viste lotes con campos faltantes, tipos
mezclados (`"10"` en vez de `10`) y hasta con quantities negativas por bugs
del lado del almacén.

Hace un mes un almacén mandó un lote donde una `salida` (venta) descontaba
más stock del que el propio sistema legacy decía tener disponible en ese
momento — nadie lo validó, y el inventario quedó negativo silenciosamente
hasta que alguien lo notó dos semanas después haciendo un conteo físico.

Te piden construir la validación de estos lotes con **Zod**, tipar los tres
tipos de movimiento como una discriminated union, y decidir (y documentar)
qué hace tu sistema cuando un lote llega con algunos movimientos válidos y
otros no.

## Requirements (acceptance criteria)
- [ ] Modelá `MovimientoInventario` como discriminated union de Zod
      (`z.discriminatedUnion` sobre el campo `tipo`) con estos 3 miembros:
  - `"entrada"`: `almacenId` (string no vacío), `sku` (string no vacío),
    `cantidad` (entero positivo), `motivo` (uno de
    `"compra" | "devolucion_cliente" | "transferencia_entrante"`).
  - `"salida"`: `almacenId`, `sku`, `cantidad` (entero positivo),
    `stockDisponibleAlMomento` (entero ≥ 0 — lo que el sistema legacy dice
    tener disponible justo antes de este movimiento), `motivo` (uno de
    `"venta" | "transferencia_saliente" | "merma"`).
  - `"ajuste"`: `almacenId`, `sku`, `nuevoStock` (entero ≥ 0 — resultado de
    un conteo físico), `justificacion` (string no vacío, mínimo 10
    caracteres — nadie puede ajustar stock sin explicar por qué).
- [ ] Regla cruzada en `"salida"` (usá `.superRefine` o `.refine`, la que
      justifiques): `cantidad` NUNCA puede superar `stockDisponibleAlMomento`
      — esto es exactamente el bug real que motivó el ejercicio. El error
      debe señalar el campo `cantidad`, no un error genérico del objeto.
- [ ] Derivá los tipos TypeScript con `z.infer` — nada de interfaces
      manuales duplicadas.
- [ ] Función `validarLote(payload: unknown)` que reciba un lote completo
      (`{ almacenOrigen: string, movimientos: unknown[] }`) y:
  - nunca lance una excepción, sin importar qué basura reciba
    (`null`, arrays vacíos, objetos con campos de más, tipos mezclados,
    movimientos sin `tipo` o con un `tipo` desconocido).
  - devuelva errores legibles por movimiento — no el objeto crudo de Zod —
    identificando el índice del movimiento y el campo, por ejemplo:
    `"movimientos[2].cantidad: la salida (15) supera el stock disponible (10)"`.
- [ ] Decisión abierta que tenés que resolver y documentar: cuando un lote
      trae, por ejemplo, 8 movimientos válidos y 2 inválidos, ¿tu sistema
      rechaza el lote completo, o procesa los 8 válidos y reporta los 2
      inválidos por separado? Elegí una postura, justificala pensando en
      qué le conviene a un almacén que depende de que su inventario del día
      quede reflejado a tiempo (no hay una respuesta única correcta), y
      cubrí ese comportamiento con tests.
- [ ] Tests que cubran al menos:
  - Lote 100% válido con al menos un movimiento de cada tipo (`entrada`,
    `salida`, `ajuste`).
  - Una `salida` cuya `cantidad` supera `stockDisponibleAlMomento` → falla,
    con mensaje que mencione ambos valores.
  - Un `ajuste` con `justificacion` demasiado corta.
  - Un movimiento con `tipo` desconocido o sin `tipo`.
  - Al menos 3 payloads basura distintos a nivel de lote completo (`null`,
    `{}`, `movimientos` no-array) → nunca lanzan, siempre devuelven un
    resultado.
  - El comportamiento que elegiste para lotes mixtos (parcialmente
    válidos/inválidos).

## Constraints
- Usá `zod` (`import { z } from "zod"`, asumí que ya está instalada).
- Cero `any`, explícito o implícito. `unknown` es el único tipo válido para
  el payload de entrada antes de validarlo.
- Debe compilar sin errores con `strict: true` y `noImplicitAny`.
- No hay firmas de función dadas más allá de `validarLote` — el resto de
  los tipos, schemas y helpers los diseñás vos.

## Stretch goals (optional, to push toward the next level)
- El incidente real que motivó este ejercicio no se detectó hasta un conteo
  físico dos semanas después. Más allá de la validación en sí, ¿qué
  loggearías cuando `validarLote` rechaza una `salida` por stock
  insuficiente, para que alguien de operaciones lo vea el mismo día en vez
  de dos semanas después? No hace falta implementarlo — un comentario de
  3-4 líneas alcanza.
- Los tres tipos de sistemas legacy no necesariamente mandan `cantidad`
  como número — al menos uno manda todo como string (`"10"` en vez de
  `10`). Agregá soporte opcional para coercionar strings numéricos válidos
  en `cantidad`/`nuevoStock`/`stockDisponibleAlMomento` (`z.coerce.number()`
  o un `.transform()` con su propia validación), pero rechazá strings no
  numéricos (`"diez"`, `""`, `"10.5.3"`). Documentá por qué coercionar acá
  es distinto a ser permisivo con campos desconocidos (0007) — este es un
  cambio de tipo de dato, no un campo extra.
