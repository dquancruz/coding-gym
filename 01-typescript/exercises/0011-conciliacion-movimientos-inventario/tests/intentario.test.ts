import { describe, it, expect } from "vitest";
import {
  validarLote,
  type MovimientoInventario,
  type ResultadoValidacion,
} from "../src/inventario";

// Helper: obliga a que el resultado sea "procesado" o falla el test con contexto.
function comoProcesado(r: ResultadoValidacion) {
  if (r.estado !== "procesado") {
    throw new Error(`esperaba estado "procesado", recibí "${r.estado}": ${JSON.stringify(r)}`);
  }
  return r;
}

describe("validarLote — lote 100% válido", () => {
  it("acepta un lote con al menos un movimiento de cada tipo", () => {
    const lote = {
      almacenOrigen: "ALM-001",
      movimientos: [
        { tipo: "entrada", almacenId: "ALM-001", sku: "SKU-1", cantidad: 50, motivo: "compra" },
        {
          tipo: "salida",
          almacenId: "ALM-001",
          sku: "SKU-1",
          cantidad: 10,
          stockDisponibleAlMomento: 50,
          motivo: "venta",
        },
        {
          tipo: "ajuste",
          almacenId: "ALM-001",
          sku: "SKU-1",
          nuevoStock: 40,
          justificacion: "conteo físico de fin de mes coincide con el sistema",
        },
      ],
    };

    const r = comoProcesado(validarLote(lote));
    expect(r.movimientosValidos).toHaveLength(3);
    expect(r.errores).toHaveLength(0);
    expect(r.erroresLote).toHaveLength(0);
    expect(r.almacenOrigen).toBe("ALM-001");
    expect(r.movimientosValidos.map((m) => m.tipo)).toEqual(["entrada", "salida", "ajuste"]);
  });
});

describe("validarLote — regla cruzada de salida", () => {
  it("rechaza una salida cuya cantidad supera el stock disponible, mencionando ambos valores", () => {
    const lote = {
      almacenOrigen: "ALM-002",
      movimientos: [
        {
          tipo: "salida",
          almacenId: "ALM-002",
          sku: "SKU-9",
          cantidad: 15,
          stockDisponibleAlMomento: 10,
          motivo: "venta",
        },
      ],
    };

    const r = comoProcesado(validarLote(lote));
    expect(r.movimientosValidos).toHaveLength(0);
    expect(r.errores).toHaveLength(1);

    const err = r.errores[0]!;
    expect(err.indice).toBe(0);
    expect(err.campo).toBe("cantidad"); // el error apunta al campo, no al objeto entero
    expect(err.mensaje).toContain("movimientos[0].cantidad");
    expect(err.mensaje).toContain("15"); // cantidad pedida
    expect(err.mensaje).toContain("10"); // stock disponible
  });

  it("acepta una salida cuando cantidad == stock disponible (borde)", () => {
    const lote = {
      almacenOrigen: "ALM-002",
      movimientos: [
        {
          tipo: "salida",
          almacenId: "ALM-002",
          sku: "SKU-9",
          cantidad: 10,
          stockDisponibleAlMomento: 10,
          motivo: "venta",
        },
      ],
    };
    const r = comoProcesado(validarLote(lote));
    expect(r.errores).toHaveLength(0);
    expect(r.movimientosValidos).toHaveLength(1);
  });
});

describe("validarLote — ajuste", () => {
  it("rechaza un ajuste con justificación demasiado corta", () => {
    const lote = {
      almacenOrigen: "ALM-003",
      movimientos: [
        { tipo: "ajuste", almacenId: "ALM-003", sku: "SKU-2", nuevoStock: 5, justificacion: "corto" },
      ],
    };
    const r = comoProcesado(validarLote(lote));
    expect(r.movimientosValidos).toHaveLength(0);
    expect(r.errores).toHaveLength(1);
    expect(r.errores[0]!.campo).toBe("justificacion");
    expect(r.errores[0]!.mensaje).toContain("movimientos[0].justificacion");
  });
});

describe("validarLote — tipo desconocido o ausente", () => {
  it("rechaza un movimiento con tipo desconocido", () => {
    const lote = {
      almacenOrigen: "ALM-004",
      movimientos: [{ tipo: "teletransporte", almacenId: "ALM-004", sku: "SKU-3", cantidad: 1 }],
    };
    const r = comoProcesado(validarLote(lote));
    expect(r.movimientosValidos).toHaveLength(0);
    expect(r.errores.length).toBeGreaterThanOrEqual(1);
    expect(r.errores[0]!.mensaje).toContain("movimientos[0]");
  });

  it("rechaza un movimiento sin tipo", () => {
    const lote = {
      almacenOrigen: "ALM-004",
      movimientos: [{ almacenId: "ALM-004", sku: "SKU-3", cantidad: 1, motivo: "compra" }],
    };
    const r = comoProcesado(validarLote(lote));
    expect(r.movimientosValidos).toHaveLength(0);
    expect(r.errores.length).toBeGreaterThanOrEqual(1);
  });

  it("rechaza un movimiento que ni siquiera es un objeto", () => {
    const lote = { almacenOrigen: "ALM-004", movimientos: [null, 42, "hola"] };
    const r = comoProcesado(validarLote(lote));
    expect(r.movimientosValidos).toHaveLength(0);
    expect(r.errores.length).toBeGreaterThanOrEqual(3);
  });
});

describe("validarLote — payloads basura a nivel lote (nunca lanzan)", () => {
  const basura: unknown[] = [
    null,
    undefined,
    {},
    42,
    "no soy un lote",
    [],
    { almacenOrigen: "X" }, // sin movimientos
    { almacenOrigen: "X", movimientos: "no-array" },
    { almacenOrigen: "X", movimientos: 123 },
    { movimientos: [{ tipo: "entrada" }] }, // sin almacenOrigen (pero movimientos es array)
  ];

  for (const p of basura) {
    it(`no lanza y devuelve un resultado para: ${JSON.stringify(p)}`, () => {
      let r: ResultadoValidacion;
      expect(() => {
        r = validarLote(p);
      }).not.toThrow();
      expect(r!).toBeDefined();
      expect(["lote_invalido", "procesado"]).toContain(r!.estado);
    });
  }

  it("null / {} / movimientos-no-array caen como lote_invalido", () => {
    expect(validarLote(null).estado).toBe("lote_invalido");
    expect(validarLote({}).estado).toBe("lote_invalido");
    expect(validarLote({ almacenOrigen: "X", movimientos: "nope" }).estado).toBe("lote_invalido");
  });

  it("almacenOrigen faltante pero movimientos array válido: procesa igual y avisa", () => {
    const r = comoProcesado(
      validarLote({
        movimientos: [
          { tipo: "entrada", almacenId: "A", sku: "S", cantidad: 1, motivo: "compra" },
        ],
      }),
    );
    expect(r.movimientosValidos).toHaveLength(1);
    expect(r.erroresLote.some((e) => e.includes("almacenOrigen"))).toBe(true);
  });
});

describe("validarLote — comportamiento elegido para lotes mixtos", () => {
  it("procesa los válidos y reporta los inválidos por separado (NO rechaza todo)", () => {
    const lote = {
      almacenOrigen: "ALM-005",
      movimientos: [
        // 3 válidos
        { tipo: "entrada", almacenId: "A", sku: "S1", cantidad: 5, motivo: "compra" },
        {
          tipo: "salida",
          almacenId: "A",
          sku: "S1",
          cantidad: 2,
          stockDisponibleAlMomento: 5,
          motivo: "venta",
        },
        {
          tipo: "ajuste",
          almacenId: "A",
          sku: "S1",
          nuevoStock: 3,
          justificacion: "ajuste por conteo físico semanal",
        },
        // 2 inválidos
        {
          tipo: "salida",
          almacenId: "A",
          sku: "S1",
          cantidad: 99,
          stockDisponibleAlMomento: 3,
          motivo: "venta",
        }, // stock insuficiente
        { tipo: "ajuste", almacenId: "A", sku: "S1", nuevoStock: 1, justificacion: "x" }, // justif corta
      ],
    };

    const r = comoProcesado(validarLote(lote));
    expect(r.movimientosValidos).toHaveLength(3);
    expect(r.errores).toHaveLength(2);
    expect(r.errores.map((e) => e.indice)).toEqual([3, 4]);
    // La salida que dejaría stock negativo NO está entre los válidos.
    const salidasValidas = r.movimientosValidos.filter((m) => m.tipo === "salida");
    expect(salidasValidas.every((s) => s.cantidad <= s.stockDisponibleAlMomento)).toBe(true);
  });
});

describe("validarLote — coerción opcional (stretch)", () => {
  it("con coercionar:true acepta strings numéricas válidas", () => {
    const lote = {
      almacenOrigen: "ALM-006",
      movimientos: [
        { tipo: "entrada", almacenId: "A", sku: "S", cantidad: "10", motivo: "compra" },
        {
          tipo: "salida",
          almacenId: "A",
          sku: "S",
          cantidad: "3",
          stockDisponibleAlMomento: "10",
          motivo: "venta",
        },
        { tipo: "ajuste", almacenId: "A", sku: "S", nuevoStock: "7", justificacion: "conteo físico ok" },
      ],
    };
    const r = comoProcesado(validarLote(lote, { coercionar: true }));
    expect(r.errores).toHaveLength(0);
    expect(r.movimientosValidos).toHaveLength(3);
    // Coercionado a number de verdad.
    const entrada = r.movimientosValidos.find((m) => m.tipo === "entrada")!;
    expect(entrada.cantidad).toBe(10);
    expect(typeof entrada.cantidad).toBe("number");
  });

  it("la regla cruzada sigue funcionando sobre valores coercionados", () => {
    const lote = {
      almacenOrigen: "ALM-006",
      movimientos: [
        {
          tipo: "salida",
          almacenId: "A",
          sku: "S",
          cantidad: "15",
          stockDisponibleAlMomento: "10",
          motivo: "venta",
        },
      ],
    };
    const r = comoProcesado(validarLote(lote, { coercionar: true }));
    expect(r.errores).toHaveLength(1);
    expect(r.errores[0]!.campo).toBe("cantidad");
    expect(r.errores[0]!.mensaje).toContain("15");
    expect(r.errores[0]!.mensaje).toContain("10");
  });

  it("rechaza strings NO numéricas incluso con coercionar:true", () => {
    for (const malo of ["diez", "", "10.5.3", "10.5"]) {
      const r = comoProcesado(
        validarLote(
          {
            almacenOrigen: "A",
            movimientos: [{ tipo: "entrada", almacenId: "A", sku: "S", cantidad: malo, motivo: "compra" }],
          },
          { coercionar: true },
        ),
      );
      expect(r.movimientosValidos, `"${malo}" no debería coercionar`).toHaveLength(0);
      expect(r.errores.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("sin coercionar (default), una string numérica se rechaza", () => {
    const r = comoProcesado(
      validarLote({
        almacenOrigen: "A",
        movimientos: [{ tipo: "entrada", almacenId: "A", sku: "S", cantidad: "10", motivo: "compra" }],
      }),
    );
    expect(r.movimientosValidos).toHaveLength(0);
    expect(r.errores.length).toBeGreaterThanOrEqual(1);
  });
});

describe("validarLote — otras validaciones de campo", () => {
  it("rechaza cantidad negativa y almacenId vacío", () => {
    const r = comoProcesado(
      validarLote({
        almacenOrigen: "A",
        movimientos: [{ tipo: "entrada", almacenId: "", sku: "S", cantidad: -5, motivo: "compra" }],
      }),
    );
    expect(r.movimientosValidos).toHaveLength(0);
    const campos = r.errores.map((e) => e.campo);
    expect(campos).toContain("almacenId");
    expect(campos).toContain("cantidad");
  });

  it("rechaza motivo inválido para el tipo", () => {
    const r = comoProcesado(
      validarLote({
        almacenOrigen: "A",
        movimientos: [
          // "venta" no es un motivo válido de entrada
          { tipo: "entrada", almacenId: "A", sku: "S", cantidad: 1, motivo: "venta" },
        ],
      }),
    );
    expect(r.movimientosValidos).toHaveLength(0);
    expect(r.errores.some((e) => e.campo === "motivo")).toBe(true);
  });
});

// Chequeo de tipos en tiempo de compilación: la unión discriminada es exhaustiva.
describe("tipos", () => {
  it("MovimientoInventario es una discriminated union exhaustiva sobre tipo", () => {
    const describir = (m: MovimientoInventario): string => {
      switch (m.tipo) {
        case "entrada":
          return `+${m.cantidad}`;
        case "salida":
          return `-${m.cantidad}/${m.stockDisponibleAlMomento}`;
        case "ajuste":
          return `=${m.nuevoStock}`;
        default: {
          const _exhaustivo: never = m;
          return _exhaustivo;
        }
      }
    };
    const m: MovimientoInventario = {
      tipo: "entrada",
      almacenId: "A",
      sku: "S",
      cantidad: 1,
      motivo: "compra",
    };
    expect(describir(m)).toBe("+1");
  });
});