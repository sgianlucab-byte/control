import { describe, it, expect, beforeEach } from "vitest";
import "fake-indexeddb/auto";
import {
  addDays,
  budget,
  cycle,
  decide,
  exportBackup,
  importBackup,
  initialState,
  newWish,
  occurrences,
  payRecurring,
  reflectionHours,
  rememberCycle,
  removeExpense,
  saveExpense,
  today,
  type State,
  type Expense,
} from "./domain";
import { IndexedDBRepository } from "./storage";
let s: State;
const expense = (amount = 10000): Expense => ({
  id: "e1",
  amount,
  categoryId: "category-0",
  description: "Bencina",
  date: "2026-11-15",
  method: "Débito",
  impulsive: false,
  note: "",
});
const wish = (price = 12000) =>
  newWish(
    s,
    {
      name: "Juego",
      price,
      categoryId: "category-1",
      link: "",
      reason: "Me interesa",
    },
    new Date("2026-11-15T12:00:00Z"),
  );
beforeEach(() => {
  s = initialState();
});
describe("Presupuesto y calendario de Santiago", () => {
  it("comienza con los montos solicitados", () => {
    expect(s.settings.income).toBe(500000);
    expect(s.categories.map((c) => c.budget)).toEqual([
      100000, 80000, 120000, 200000,
    ]);
    expect(budget(s, "2026-11-15").available).toBe(500000);
  });
  it("resta, edita y elimina gastos", () => {
    s = saveExpense(s, expense());
    expect(budget(s, "2026-11-15").available).toBe(490000);
    s = saveExpense(s, { ...expense(), amount: 20000 });
    expect(s.expenses).toHaveLength(1);
    expect(budget(s, "2026-11-15").available).toBe(480000);
    s = removeExpense(s, "e1");
    expect(budget(s, "2026-11-15").available).toBe(500000);
  });
  it("separa ciclos y excluye fechas futuras", () => {
    s.expenses = [
      expense(),
      { ...expense(), id: "future", date: "2026-11-30" },
    ];
    expect(budget(s, "2026-11-15").spent).toBe(10000);
    expect(budget(s, "2026-12-01").spent).toBe(0);
    expect(s.expenses).toHaveLength(2);
  });
  it("ajusta día 31 en febrero y vuelve al 31 en marzo", () => {
    expect(cycle(31, "2026-02-27")).toEqual({
      start: "2026-01-31",
      end: "2026-02-28",
    });
    expect(cycle(31, "2026-02-28")).toEqual({
      start: "2026-02-28",
      end: "2026-03-31",
    });
    expect(cycle(31, "2028-02-29").start).toBe("2028-02-29");
    expect(cycle(1, "2027-01-01").end).toBe("2027-02-01");
  });
  it("cuenta días de calendario sin distorsión por horario de verano", () => {
    expect(addDays("2026-09-05", 1)).toBe("2026-09-06");
    expect(today(new Date("2026-07-01T02:00:00Z"))).toBe("2026-06-30");
    expect(budget(s, "2026-11-30").remaining).toBe(1);
  });
  it("conserva ingreso y límites históricos", () => {
    s = rememberCycle(s, "2026-11-15");
    s.settings.income = 700000;
    s.categories[0].budget = 200000;
    expect(budget(s, "2026-11-15").income).toBe(500000);
    expect(budget(s, "2026-11-15").categories[0].budget).toBe(100000);
    expect(budget(s, "2026-12-01").income).toBe(700000);
  });
  it("expone sobregiro y ritmo de gasto elevado", () => {
    s.expenses = [expense(510000)];
    const b = budget(s, "2026-11-15");
    expect(b.available).toBe(-10000);
    expect(b.percent).toBe(102);
    expect(b.fast).toBe(true);
    expect(b.categories[0].left).toBe(-410000);
  });
});
describe("Reflexión y decisiones", () => {
  it.each([
    [9999, 1],
    [10000, 24],
    [29999, 24],
    [30000, 48],
    [59999, 48],
    [60000, 168],
  ])("precio %i exige %i horas", (p, h) =>
    expect(reflectionHours(p, s.settings.reflection)).toBe(h),
  );
  it("aplica períodos configurados", () => {
    s.settings.reflection = [2, 3, 4, 5];
    expect(
      new Date(wish(60000).readyAt).getTime() -
        new Date(wish(60000).createdAt).getTime(),
    ).toBe(5 * 3600000);
  });
  it("requiere confirmación adicional antes del plazo", () => {
    const w = wish();
    s.wishes = [w];
    expect(() =>
      decide(s, w.id, "buy", false, new Date("2026-11-15T13:00:00Z")),
    ).toThrow();
    s = decide(s, w.id, "buy", true, new Date("2026-11-15T13:00:00Z"));
    expect(s.expenses[0].impulsive).toBe(true);
    expect(s.wishes[0].bypassed).toBe(true);
  });
  it("confirma una vez y permite editar y borrar el gasto", () => {
    const w = wish();
    s.wishes = [w];
    s = decide(s, w.id, "buy", false, new Date("2026-11-17T12:00:00Z"));
    s = decide(s, w.id, "buy");
    expect(s.expenses).toHaveLength(1);
    expect(s.expenses[0].impulsive).toBe(false);
    s = removeExpense(s, s.expenses[0].id);
    s = decide(s, w.id, "buy");
    expect(s.expenses).toHaveLength(0);
    expect(s.wishes[0].status).toBe("bought");
  });
  it("descarta sin sumar dinero al saldo", () => {
    const w = wish();
    s.wishes = [w];
    s = decide(s, w.id, "discard");
    expect(s.expenses).toHaveLength(0);
    expect(s.wishes[0].status).toBe("discarded");
    expect(budget(s, "2026-11-15").available).toBe(500000);
    expect(decide(s, w.id, "buy")).toEqual(s);
  });
  it("pospone sin generar movimientos", () => {
    const w = wish();
    s.wishes = [w];
    const now = new Date("2026-11-17T12:00:00Z");
    s = decide(s, w.id, "postpone", false, now);
    expect(s.wishes[0].readyAt).toBe("2026-11-18T12:00:00.000Z");
    expect(s.expenses).toHaveLength(0);
  });
});
describe("Recurrentes", () => {
  beforeEach(() => {
    s.recurring = [
      {
        id: "r1",
        name: "Servicio",
        amount: 10000,
        categoryId: "category-0",
        date: "2026-01-31",
        frequency: "monthly",
        active: true,
      },
    ];
  });
  it("respeta fin de mes sin desplazar el día original", () => {
    expect(
      occurrences(s, "2026-02-01", "2026-04-01").map((o) => o.date),
    ).toEqual(["2026-02-28", "2026-03-31"]);
  });
  it("calcula compromisos, libre y registra sin duplicar", () => {
    let b = budget(s, "2026-11-30");
    expect(b.committed).toBe(110000);
    expect(b.free).toBe(390000);
    const key = b.pending[0].key;
    s = payRecurring(s, key, "2026-11-30");
    s = payRecurring(s, key, "2026-11-30");
    b = budget(s, "2026-11-30");
    expect(b.spent).toBe(10000);
    expect(b.committed).toBe(100000);
    expect(b.free).toBe(390000);
    expect(s.expenses).toHaveLength(1);
  });
  it("no paga antes de la fecha y excluye inactivos", () => {
    s = payRecurring(s, "recurring:r1:2026-11-30", "2026-11-15");
    expect(s.expenses).toHaveLength(0);
    s.recurring[0].active = false;
    expect(occurrences(s, "2026-01-01", "2027-01-01")).toHaveLength(0);
  });
  it("genera cobros semanales y anuales", () => {
    s.recurring[0].frequency = "weekly";
    expect(
      occurrences(s, "2026-01-31", "2026-02-15").map((o) => o.date),
    ).toEqual(["2026-01-31", "2026-02-07", "2026-02-14"]);
    s.recurring[0].frequency = "yearly";
    expect(occurrences(s, "2027-01-01", "2028-01-01")[0].date).toBe(
      "2027-01-31",
    );
  });
});
describe("Respaldos y persistencia", () => {
  it("exporta e importa todo el estado", () => {
    s.expenses = [expense()];
    s.wishes = [wish()];
    s = rememberCycle(s, "2026-11-15");
    expect(importBackup(exportBackup(s))).toEqual(s);
  });
  it("rechaza JSON, versión, montos, fechas, referencias y duplicados inválidos", () => {
    expect(() => importBackup("{")).toThrow();
    for (const mutate of [
      (x: any) => (x.version = 2),
      (x: any) => (x.settings.income = -1),
      (x: any) => (x.settings.reflection = []),
      (x: any) => (x.categories[0].color = "url(x)"),
      (x: any) => (x.expenses = [{ ...expense(), date: "2026-02-30" }]),
      (x: any) => (x.expenses = [{ ...expense(), categoryId: "missing" }]),
      (x: any) => (x.expenses = [expense(), expense()]),
    ]) {
      const data = initialState();
      mutate(data);
      expect(() =>
        importBackup(JSON.stringify({ app: "Control", data })),
      ).toThrow();
    }
  });
  it("rechaza fuentes duplicadas", () => {
    s.expenses = [
      { ...expense(), source: "wish:1" },
      { ...expense(), id: "2", source: "wish:1" },
    ];
    expect(() => importBackup(exportBackup(s))).toThrow();
    expect(() =>
      saveExpense(s, { ...expense(), id: "3", source: "wish:1" }),
    ).toThrow();
  });
  it("guarda, reabre IndexedDB y conserva copia antes de restaurar", async () => {
    const repo = new IndexedDBRepository();
    const current = await repo.load();
    s.revision = current.revision;
    s.expenses = [expense()];
    const saved = await repo.save(s);
    expect(await new IndexedDBRepository().load()).toEqual(saved);
    const replacement = { ...initialState(), revision: saved.revision };
    await repo.save(replacement, true);
    expect(await repo.recovery()).toEqual(saved);
  });
  it("detecta escrituras simultáneas de otras pestañas", async () => {
    const repo = new IndexedDBRepository();
    const a = await repo.load();
    await repo.save(a);
    await expect(repo.save(a)).rejects.toThrow("otra pestaña");
  });
});
