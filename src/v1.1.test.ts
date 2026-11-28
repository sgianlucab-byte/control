import { describe, it, expect } from "vitest";
import "fake-indexeddb/auto";
import {
  analysisCycles,
  budget,
  initialState,
  rememberCycle,
  setOpeningBalance,
  saveBalanceEntry,
  simulatePurchase,
  decide,
  newWish,
  payRecurring,
  periodStatistics,
  exportBackup,
  importBackup,
  saveExpense,
  type State,
  type BalanceEntry,
} from "./domain";
import { IndexedDBRepository } from "./storage";
const on = "2026-11-15";
const entry = (
  kind: BalanceEntry["kind"],
  amount: number,
  date = on,
): BalanceEntry => ({
  id: crypto.randomUUID(),
  kind,
  amount,
  date,
  description: "Prueba",
});
describe("Control v1.1 · saldos compatibles", () => {
  it("lee un respaldo v1 sin campos nuevos sin cambiar cifras ni registros", () => {
    const old = initialState();
    delete old.balanceEntries;
    delete old.settings.strictReflection;
    delete old.settings.setupComplete;
    const restored = importBackup(exportBackup(old));
    expect(restored).toEqual(old);
    expect(budget(restored, on).available).toBe(500000);
    expect(budget(restored, on).protectedAmount).toBe(0);
  });
  it("concilia el saldo real sin crear otro ingreso ni consumo", () => {
    let s = initialState();
    s.expenses = [
      {
        id: "old",
        amount: 100000,
        categoryId: "category-0",
        date: "2026-11-10",
        description: "Anterior",
        method: "Débito",
        note: "",
        impulsive: false,
      },
    ];
    const before = structuredClone(s);
    s = setOpeningBalance(s, 175000, on);
    const b = budget(s, on);
    expect(b.available).toBe(175000);
    expect(b.income).toBe(500000);
    expect(b.spent).toBe(100000);
    expect(b.extraIncome).toBe(0);
    expect(b.adjustments).toBe(-225000);
    expect(s.expenses).toEqual(before.expenses);
    expect(() => setOpeningBalance(s, 200000, on)).toThrow();
    expect(budget(s, "2026-12-01").available).toBe(500000);
  });
  it("permite saldo real cero y conserva ajustes e ingreso extra por separado", () => {
    let s = setOpeningBalance(initialState(), 0, on);
    s = saveBalanceEntry(s, entry("income", 50000));
    s = saveBalanceEntry(s, entry("adjustment", -10000));
    expect(budget(s, on).available).toBe(40000);
    expect(budget(s, on).spent).toBe(0);
    expect(budget(s, on).extraIncome).toBe(50000);
    expect(s.settings.income).toBe(500000);
    const e = s.balanceEntries![1];
    s = saveBalanceEntry(s, { ...e, amount: 75000 });
    expect(s.balanceEntries).toHaveLength(3);
    expect(budget(s, on).available).toBe(65000);
    s = {
      ...s,
      balanceEntries: s.balanceEntries!.filter((x) => x.id !== e.id),
    };
    expect(budget(s, on).available).toBe(-10000);
  });
  it("aplica entradas por fecha y ciclo, sin sumar futuras", () => {
    let s = initialState();
    s = saveBalanceEntry(s, entry("income", 50000, "2026-11-30"));
    expect(budget(s, on).extraIncome).toBe(0);
    expect(budget(s, "2026-11-30").extraIncome).toBe(50000);
    expect(budget(s, "2026-12-01").extraIncome).toBe(0);
  });
  it("valida los nuevos campos y exporta/importa todo sin pérdida", () => {
    let s = setOpeningBalance(initialState(), 100000, on);
    s.settings.strictReflection = true;
    s.categories[0].essential = true;
    s = saveBalanceEntry(s, entry("income", 35000));
    expect(importBackup(exportBackup(s))).toEqual(s);
    for (const modify of [
      (x: State) => (x.balanceEntries![0].amount = NaN),
      (x: State) => (x.settings.strictReflection = "yes" as any),
      (x: State) => (x.categories[0].essential = 1 as any),
      (x: State) => x.balanceEntries!.push(x.balanceEntries![0]),
    ]) {
      const invalid = structuredClone(s);
      modify(invalid);
      expect(() => importBackup(exportBackup(invalid))).toThrow();
    }
  });
  it("guarda campos nuevos y respaldo en la misma base sin reinicializarla", async () => {
    const repo = new IndexedDBRepository();
    let s = await repo.load();
    s.expenses = [
      {
        id: "legacy-preserved",
        amount: 12000,
        categoryId: s.categories[0].id,
        date: on,
        description: "Legado",
        method: "Otro",
        note: "",
        impulsive: false,
      },
    ];
    s = await repo.save(s);
    const legacy = structuredClone(s);
    const next = setOpeningBalance(s, 150000, on);
    await repo.save(next, true);
    const loaded = await repo.load();
    expect(loaded.expenses).toEqual(legacy.expenses);
    expect(loaded.balanceEntries).toHaveLength(1);
    expect(await repo.recovery()).toEqual(legacy);
  });
});
describe("Control v1.1 · esenciales, reflexión y simulación", () => {
  it("protege esenciales sin duplicar el compromiso recurrente", () => {
    let s = initialState();
    s.categories[0].essential = true;
    s.recurring = [
      {
        id: "gas",
        name: "Bencina",
        amount: 30000,
        categoryId: "category-0",
        date: "2026-11-20",
        frequency: "monthly",
        active: true,
      },
    ];
    s = rememberCycle(s, on);
    const b = budget(s, on);
    expect(b.committed).toBe(30000);
    expect(b.protectedAmount).toBe(70000);
    expect(b.free).toBe(470000);
    expect(b.discretionary).toBe(400000);
    expect(b.daily).toBe(Math.floor(470000 / 16));
    expect(b.weekly).toBe(Math.floor((470000 / 16) * 7));
  });
  it("simular no escribe movimientos ni decisiones ni cambia el objeto original", () => {
    const s = initialState();
    s.categories[0].essential = true;
    const original = structuredClone(s);
    const result = simulatePurchase(s, 50000, "category-1", on);
    expect(result.after.available).toBe(450000);
    expect(result.after.discretionary).toBe(350000);
    expect(result.before.discretionary).toBe(400000);
    expect(s).toEqual(original);
    expect(
      simulatePurchase(s, 50000, "category-0", on).after.discretionary,
    ).toBe(400000);
  });
  it("el simulador indica riesgo y rechaza montos inválidos", () => {
    const s = initialState();
    expect(simulatePurchase(s, 600000, "category-0", on).compromises).toBe(
      true,
    );
    expect(() => simulatePurchase(s, -1, "category-0")).toThrow();
    expect(() => simulatePurchase(s, 5, "missing")).toThrow();
  });
  it("modo estricto impide omitir pero deja posponer y descartar", () => {
    let s = initialState();
    s.settings.strictReflection = true;
    const now = new Date("2026-11-15T12:00:00Z");
    const w = newWish(
      s,
      {
        name: "Producto",
        price: 50000,
        categoryId: "category-1",
        link: "",
        reason: "Motivo",
      },
      now,
    );
    s.wishes = [w];
    expect(() => decide(s, w.id, "buy", true, now)).toThrow("estricto");
    expect(decide(s, w.id, "postpone", false, now).expenses).toHaveLength(0);
    expect(decide(s, w.id, "discard", false, now).wishes[0].status).toBe(
      "discarded",
    );
    expect(
      decide(s, w.id, "buy", false, new Date(w.readyAt)).expenses,
    ).toHaveLength(1);
  });
  it("sin modo estricto conserva la omisión de v1 y evita duplicados", () => {
    let s = initialState();
    const now = new Date("2026-11-15T12:00:00Z");
    const w = newWish(
      s,
      {
        name: "Producto",
        price: 50000,
        categoryId: "category-1",
        link: "",
        reason: "Motivo",
      },
      now,
    );
    s.wishes = [w];
    s = decide(s, w.id, "buy", true, now);
    expect(s.expenses[0].impulsive).toBe(true);
    expect(decide(s, w.id, "buy", true, now).expenses).toHaveLength(1);
  });
});
describe("Control v1.1 · atrasos y estadísticas", () => {
  it("ofrece ciclos con movimientos antiguos aunque no se hayan visitado", () => {
    let s = initialState();
    s.settings.cycleDay = 15;
    s.expenses = [
      {
        id: "past",
        amount: 10000,
        date: "2025-06-20",
        categoryId: "category-0",
        description: "Histórico",
        method: "Otro",
        impulsive: false,
        note: "",
      },
    ];
    const ranges = analysisCycles(s);
    expect(
      ranges.some((p) => p.start === "2025-06-15" && p.end === "2025-07-15"),
    ).toBe(true);
    expect(new Set(ranges.map((p) => `${p.start}|${p.end}`)).size).toBe(
      ranges.length,
    );
  });
  it("un vencido cruza ciclo y su pago conserva el libre sin doble descuento", () => {
    let s = initialState();
    s.recurring = [
      {
        id: "r",
        name: "Servicio",
        amount: 10000,
        categoryId: "category-0",
        date: "2026-10-20",
        frequency: "monthly",
        active: true,
      },
    ];
    const before = budget(s, "2026-11-15");
    expect(before.pending.map((p) => p.date)).toEqual([
      "2026-10-20",
      "2026-11-20",
    ]);
    expect(before.committed).toBe(20000);
    s = payRecurring(s, "recurring:r:2026-10-20", "2026-11-15");
    const after = budget(s, "2026-11-15");
    expect(after.available).toBe(before.available - 10000);
    expect(after.committed).toBe(10000);
    expect(after.free).toBe(before.free);
    expect(s.expenses[0].date).toBe("2026-11-15");
    expect(s.expenses[0].source).toBe("recurring:r:2026-10-20");
    expect(
      payRecurring(s, s.expenses[0].source!, "2026-11-15").expenses,
    ).toHaveLength(1);
  });
  it("gastos recurrentes pagados en v1 siguen pagados", () => {
    let s = initialState();
    s.recurring = [
      {
        id: "r",
        name: "Servicio",
        amount: 10000,
        categoryId: "category-0",
        date: "2026-10-20",
        frequency: "monthly",
        active: true,
      },
    ];
    s.expenses = [
      {
        id: "old",
        amount: 10000,
        categoryId: "category-0",
        date: "2026-10-20",
        description: "Servicio",
        method: "Otro",
        note: "",
        impulsive: false,
        source: "recurring:r:2026-10-20",
      },
    ];
    expect(budget(s, "2026-11-15").pending.map((p) => p.date)).toEqual([
      "2026-11-20",
    ]);
    expect(
      payRecurring(s, "recurring:r:2026-10-20", "2026-11-15").expenses,
    ).toHaveLength(1);
  });
  it("distingue período vacío de cero impulsivas en un período con datos", () => {
    let s = initialState();
    expect(periodStatistics(s, "2026-11-01", "2026-12-01", on).hasData).toBe(
      false,
    );
    s = saveExpense(s, {
      id: "planned",
      amount: 20000,
      date: on,
      categoryId: "category-0",
      description: "Planificada",
      method: "Débito",
      impulsive: false,
      note: "",
    });
    const stats = periodStatistics(s, "2026-11-01", "2026-12-01", on);
    expect(stats.hasData).toBe(true);
    expect(stats.impulsive).toEqual({ count: 0, amount: 0 });
    expect(stats.planned).toEqual({ count: 1, amount: 20000 });
  });
  it("permite separar el mes calendario del ciclo y excluye ajustes de consumo", () => {
    let s = initialState();
    s.settings.cycleDay = 15;
    s = saveExpense(s, {
      id: "e",
      amount: 10000,
      date: "2026-10-20",
      categoryId: "category-0",
      description: "Gasto",
      method: "Débito",
      impulsive: true,
      note: "",
    });
    s = saveBalanceEntry(s, entry("income", 50000));
    expect(periodStatistics(s, "2026-11-01", "2026-12-01", on).total).toBe(0);
    expect(periodStatistics(s, "2026-10-15", "2026-11-15", on).total).toBe(
      10000,
    );
  });
});
