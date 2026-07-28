import { z } from "zod";

/**
 * Validación de lotes de movimientos de inventario que empujan los sistemas
 * legacy de cada almacén. El payload llega como `unknown`: no confiamos en
 * tipos, campos ni signos. Todo lo que sale de acá está validado.
 */

// ---------------------------------------------------------------------------
// Coerción opcional de strings numéricos (stretch goal)
// ---------------------------------------------------------------------------
//
// Por qué coercionar acá es distinto a "ser permisivo con campos desconocidos":
// coercionar `"10" -> 10` es una NORMALIZACIÓN DE TIPO de un campo que SÍ
// conocemos y que SÍ es obligatorio — el dato semántico es el mismo, solo
// cambia su representación (string vs number) porque un proveedor legacy
// serializa distinto. Ser permisivo con campos de más (aceptar y guardar un
// campo que no modelamos) es aceptar DATO QUE NO ENTENDEMOS: no sabemos qué
// significa, qué invariantes rompe, ni quién depende de él. Lo primero reduce
// ambigüedad; lo segundo la mete de contrabando. Por eso coercionamos tipos
// pero seguimos rechazando/ignorando lo que no está en el schema.
//
// La coerción es ESTRICTA a propósito: `z.coerce.number()` a secas convierte
// `""` en `0` (¡silenciosamente!), justo el tipo de bug que este ejercicio
// intenta matar. Acá una string solo se convierte si matchea un número
// decimal; si no, se deja tal cual para que el schema la rechace con un
// mensaje claro.
function coercionarNumero(val: unknown): unknown {
  if (typeof val !== "string") return val;
  const t = val.trim();
  // Solo enteros/decimales bien formados. Rechaza "", "diez", "10.5.3", "1e3", "0x10".
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(t)) return val;
  return Number(t);
}

function entero(schema: z.ZodNumber, coercionar: boolean): z.ZodType<number> {
  return coercionar ? z.preprocess(coercionarNumero, schema) : schema;
}

// ---------------------------------------------------------------------------
// Schema: MovimientoInventario como discriminated union sobre `tipo`
// ---------------------------------------------------------------------------
//
// Usamos `.superRefine` (no `.refine`) para la regla cruzada de la salida por
// dos razones: (1) nos deja apuntar el error al campo exacto con `path`
// (`movimientos[i].cantidad`) en vez de al objeto entero; (2) `superRefine`
// nos daría lugar a emitir varios issues si en el futuro sumamos más reglas
// cruzadas, sin reescribir la firma. La aplicamos a nivel de la UNIÓN (no del
// miembro `salida`) porque `discriminatedUnion` exige que sus miembros sean
// objetos "planos": si le pasáramos un `salida.superRefine(...)` ya sería un
// ZodEffects y rompería la unión. Adentro narrowamos por `tipo === "salida"`.
function construirMovimientoSchema(coercionar: boolean) {
  const num = (s: z.ZodNumber): z.ZodType<number> => entero(s, coercionar);

  const entrada = z.object({
    tipo: z.literal("entrada"),
    almacenId: z.string().min(1, "almacenId no puede estar vacío"),
    sku: z.string().min(1, "sku no puede estar vacío"),
    cantidad: num(z.number().int("cantidad debe ser un entero").positive("cantidad debe ser > 0")),
    motivo: z.enum(["compra", "devolucion_cliente", "transferencia_entrante"]),
  });

  const salida = z.object({
    tipo: z.literal("salida"),
    almacenId: z.string().min(1, "almacenId no puede estar vacío"),
    sku: z.string().min(1, "sku no puede estar vacío"),
    cantidad: num(z.number().int("cantidad debe ser un entero").positive("cantidad debe ser > 0")),
    stockDisponibleAlMomento: num(
      z
        .number()
        .int("stockDisponibleAlMomento debe ser un entero")
        .nonnegative("stockDisponibleAlMomento no puede ser negativo"),
    ),
    motivo: z.enum(["venta", "transferencia_saliente", "merma"]),
  });

  const ajuste = z.object({
    tipo: z.literal("ajuste"),
    almacenId: z.string().min(1, "almacenId no puede estar vacío"),
    sku: z.string().min(1, "sku no puede estar vacío"),
    nuevoStock: num(
      z.number().int("nuevoStock debe ser un entero").nonnegative("nuevoStock no puede ser negativo"),
    ),
    justificacion: z
      .string()
      .min(10, "la justificación debe explicar el ajuste (mínimo 10 caracteres)"),
  });

  return z
    .discriminatedUnion("tipo", [entrada, salida, ajuste])
    .superRefine((mov, ctx) => {
      if (mov.tipo !== "salida") return;
      // Los `typeof` son redundantes por tipos, pero protegen en runtime si el
      // refine llegara a correr sobre datos parcialmente inválidos.
      if (
        typeof mov.cantidad === "number" &&
        typeof mov.stockDisponibleAlMomento === "number" &&
        mov.cantidad > mov.stockDisponibleAlMomento
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["cantidad"],
          message: `la salida (${mov.cantidad}) supera el stock disponible (${mov.stockDisponibleAlMomento})`,
        });
      }
    });
}

const movimientoSchema = construirMovimientoSchema(false);
const movimientoSchemaCoerce = construirMovimientoSchema(true);

// Tipos derivados con z.infer — sin interfaces manuales duplicadas.
// Ambos schemas infieren el mismo tipo de salida (la coerción cambia el tipo
// de ENTRADA aceptado, no el de salida: siempre termina en `number`).
export type MovimientoInventario = z.infer<typeof movimientoSchema>;
export type MovimientoEntrada = Extract<MovimientoInventario, { tipo: "entrada" }>;
export type MovimientoSalida = Extract<MovimientoInventario, { tipo: "salida" }>;
export type MovimientoAjuste = Extract<MovimientoInventario, { tipo: "ajuste" }>;

// ---------------------------------------------------------------------------
// validarLote
// ---------------------------------------------------------------------------

export interface ErrorMovimiento {
  /** Índice del movimiento dentro de `movimientos`. */
  indice: number;
  /** Campo señalado (ej. "cantidad"), o "" si el error es del movimiento entero. */
  campo: string;
  /** Mensaje legible ya formateado, ej. "movimientos[2].cantidad: ...". */
  mensaje: string;
}

export type ResultadoValidacion =
  | {
      // El "sobre" del lote es basura inutilizable (null, no-objeto, sin array
      // de movimientos): no hay nada que procesar.
      estado: "lote_invalido";
      errores: string[];
    }
  | {
      // El sobre es usable. Puede haber movimientos válidos y/o inválidos.
      estado: "procesado";
      almacenOrigen: string;
      movimientosValidos: MovimientoInventario[];
      errores: ErrorMovimiento[];
      /** Errores a nivel lote que no invalidan el procesamiento (ej. almacenOrigen vacío). */
      erroresLote: string[];
    };

export interface OpcionesValidacion {
  /** Si true, coerciona strings numéricos válidos en los campos numéricos. */
  coercionar?: boolean;
}

type ZodIssue = z.ZodError["issues"][number];

function formatearIssue(indice: number, issue: ZodIssue): ErrorMovimiento {
  const campo = issue.path.map(String).join(".");
  const prefijo = campo ? `movimientos[${indice}].${campo}` : `movimientos[${indice}]`;
  return { indice, campo, mensaje: `${prefijo}: ${issue.message}` };
}

/**
 * DECISIÓN sobre lotes mixtos (parcialmente válidos): PROCESAMOS los válidos y
 * REPORTAMOS los inválidos por separado. NO rechazamos el lote entero.
 *
 * Justificación: el almacén depende de que su inventario del día quede
 * reflejado a tiempo. Si 2 de 10 movimientos vienen corruptos y por eso
 * tiramos los otros 8, estamos AGRAVANDO exactamente el problema que motivó el
 * ejercicio: el inventario queda desactualizado y la deriva se descubre tarde
 * (el conteo físico dos semanas después). Aplicar los 8 buenos y levantar los
 * 2 malos de forma ruidosa deja el inventario lo más al día posible y le da a
 * operaciones algo accionable el mismo día.
 *
 * Nota clave: la salida que excede el stock NO se aplica — cae como inválida y
 * se reporta. O sea, el modo "procesar parcial" nunca aplica un movimiento que
 * dejaría el stock negativo; solo evita que un error tipográfico en otro
 * movimiento bloquee al lote entero. El caller recibe SIEMPRE tanto los válidos
 * como los errores, así que no puede "no enterarse" de lo que falló.
 *
 * Nunca lanza excepción: cualquier basura devuelve un ResultadoValidacion.
 */
export function validarLote(payload: unknown, opciones: OpcionesValidacion = {}): ResultadoValidacion {
  const coercionar = opciones.coercionar ?? false;

  // 1. El payload tiene que ser un objeto no-nulo (y no un array).
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return {
      estado: "lote_invalido",
      errores: ["el lote debe ser un objeto { almacenOrigen, movimientos }"],
    };
  }

  const obj = payload as Record<string, unknown>;

  // 2. `movimientos` tiene que ser un array. Sin esto no hay nada que procesar.
  if (!Array.isArray(obj.movimientos)) {
    return {
      estado: "lote_invalido",
      errores: ["'movimientos' debe ser un array de movimientos"],
    };
  }

  // 3. `almacenOrigen` es un error blando: lo reportamos pero NO frena el
  //    procesamiento de los movimientos (que es lo que realmente importa).
  const erroresLote: string[] = [];
  const almacenOrigen = typeof obj.almacenOrigen === "string" ? obj.almacenOrigen : "";
  if (almacenOrigen.trim() === "") {
    erroresLote.push("almacenOrigen: falta o está vacío");
  }

  // 4. Validamos cada movimiento de forma independiente.
  const schema = coercionar ? movimientoSchemaCoerce : movimientoSchema;
  const movimientosValidos: MovimientoInventario[] = [];
  const errores: ErrorMovimiento[] = [];

  obj.movimientos.forEach((mov, i) => {
    const r = schema.safeParse(mov);
    if (r.success) {
      movimientosValidos.push(r.data);
    } else {
      for (const issue of r.error.issues) {
        errores.push(formatearIssue(i, issue));
      }
    }
  });

  return { estado: "procesado", almacenOrigen, movimientosValidos, errores, erroresLote };
}

// ---------------------------------------------------------------------------
// STRETCH: ¿qué loggearíamos cuando se rechaza una salida por stock insuficiente?
// ---------------------------------------------------------------------------
//
// Emitir un evento estructurado con nivel WARN (o ERROR) — no un console.log
// que se pierde — con: { evento: "salida_rechazada_stock_insuficiente",
// almacenId, sku, cantidadPedida, stockDisponible, faltante, timestamp,
// loteId }. Rutearlo a un canal que operaciones mire el MISMO día (alerta a
// Slack/PagerDuty si `faltante` supera un umbral, más una métrica/contador por
// almacén y sku para detectar reincidencia). La clave es que este caso no es
// "input mal tipado" sino una discrepancia de datos reales del almacén: quien
// lo ve tiene que poder actuar sobre el inventario físico, no sobre el código.