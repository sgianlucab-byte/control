export type Category = {
  id: string;
  name: string;
  budget: number;
  color: string;
  archived?: boolean;
  essential?: boolean;
};
export type Expense = {
  id: string;
  amount: number;
  categoryId: string;
  description: string;
  date: string;
  method: string;
  impulsive: boolean;
  note: string;
  source?: string;
};
export type Wish = {
  id: string;
  name: string;
  price: number;
  categoryId: string;
  link: string;
  reason: string;
  createdAt: string;
  readyAt: string;
  status: "pending" | "bought" | "discarded";
  bypassed?: boolean;
  decidedAt?: string;
};
export type Recurring = {
  id: string;
  name: string;
  amount: number;
  categoryId: string;
  date: string;
  frequency: "monthly" | "weekly" | "yearly";
  active: boolean;
};
export type Snapshot = {
  start: string;
  end: string;
  income: number;
  categories: Category[];
};
export type State = {
  version: 1;
  revision: number;
  settings: {
    income: number;
    cycleDay: number;
    theme: "system" | "light" | "dark";
    reflection: number[];
    strictReflection?: boolean;
    setupComplete?: boolean;
  };
  categories: Category[];
  expenses: Expense[];
  wishes: Wish[];
  recurring: Recurring[];
  cycles: Snapshot[];
  balanceEntries?: BalanceEntry[];
};
/** Additive v1.1 fields keep v1 backups and the existing IndexedDB store readable. */
export type BalanceEntry = {
  id: string;
  kind: "opening" | "income" | "adjustment";
  amount: number;
  date: string;
  description: string;
};
export const uid = () => crypto.randomUUID();
export const money = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);
export function today(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Santiago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function date(y: number, m: number, d: number) {
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10);
}
export function addDays(value: string, n: number) {
  const d = new Date(value + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function days(a: string, b: string) {
  return Math.round(
    (Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86400000,
  );
}
export function cycle(day: number, on = today()) {
  const [y, m, d] = on.split("-").map(Number);
  const anchor = date(y, m - 1, day);
  const start = on < anchor ? date(y, m - 2, day) : anchor;
  const [sy, sm] = start.split("-").map(Number);
  return { start, end: date(sy, sm, day) };
}
export function initialState(): State {
  return {
    version: 1,
    revision: 0,
    settings: {
      income: 500000,
      cycleDay: 1,
      theme: "system",
      reflection: [1, 24, 48, 168],
    },
    categories: [
      ["Bencina", 100000, "#668bd0"],
      ["Hobbies y videojuegos", 80000, "#a58bc9"],
      ["Salidas nocturnas y carrete", 120000, "#dc9b69"],
      ["Otros gastos", 200000, "#6caa8a"],
    ].map(([name, budget, color], i) => ({
      id: `category-${i}`,
      name: String(name),
      budget: Number(budget),
      color: String(color),
    })),
    expenses: [],
    wishes: [],
    recurring: [],
    cycles: [],
  };
}
export function snapshot(s: State, on = today()): Snapshot {
  const c = cycle(s.settings.cycleDay, on);
  return (
    s.cycles.find((x) => x.start === c.start && x.end === c.end) ?? {
      ...c,
      income: s.settings.income,
      categories: structuredClone(s.categories),
    }
  );
}
export function rememberCycle(s: State, on = today()): State {
  const c = snapshot(s, on);
  return s.cycles.some((x) => x.start === c.start && x.end === c.end)
    ? s
    : { ...s, cycles: [...s.cycles, c] };
}
export function reflectionHours(price: number, hours: number[]) {
  return hours[price < 10000 ? 0 : price < 30000 ? 1 : price < 60000 ? 2 : 3];
}
export function newWish(
  s: State,
  data: Pick<Wish, "name" | "price" | "categoryId" | "link" | "reason">,
  now = new Date(),
): Wish {
  return {
    ...data,
    id: uid(),
    status: "pending",
    createdAt: now.toISOString(),
    readyAt: new Date(
      now.getTime() +
        reflectionHours(data.price, s.settings.reflection) * 3600000,
    ).toISOString(),
  };
}
export function decide(
  s: State,
  id: string,
  action: "buy" | "discard" | "postpone",
  bypass = false,
  now = new Date(),
): State {
  const w = s.wishes.find((x) => x.id === id);
  if (!w || w.status !== "pending") return s;
  const early = now.getTime() < Date.parse(w.readyAt);
  if (action === "buy" && early && (s.settings.strictReflection || !bypass))
    throw new Error(
      s.settings.strictReflection
        ? "El modo estricto requiere completar el período de reflexión."
        : "El período de reflexión aún no termina.",
    );
  const wishes = s.wishes.map((x) =>
    x.id !== id
      ? x
      : action === "postpone"
        ? {
            ...x,
            readyAt: new Date(
              now.getTime() +
                reflectionHours(x.price, s.settings.reflection) * 3600000,
            ).toISOString(),
          }
        : {
            ...x,
            status:
              action === "buy" ? ("bought" as const) : ("discarded" as const),
            bypassed: early && bypass,
            decidedAt: now.toISOString(),
          },
  );
  if (action !== "buy" || s.expenses.some((e) => e.source === `wish:${id}`))
    return { ...s, wishes };
  return {
    ...s,
    wishes,
    expenses: [
      ...s.expenses,
      {
        id: uid(),
        amount: w.price,
        categoryId: w.categoryId,
        description: w.name,
        date: today(now),
        method: "Otro",
        impulsive: early && bypass,
        note: w.reason,
        source: `wish:${id}`,
      },
    ],
  };
}
export function occurrences(s: State, from: string, until: string) {
  const result: { key: string; date: string; recurring: Recurring }[] = [];
  for (const r of s.recurring.filter((r) => r.active)) {
    const [y, m, d] = r.date.split("-").map(Number);
    let i = 0;
    let next = r.date;
    while (next < until && i < 12000) {
      if (
        next >= from &&
        !s.expenses.some((e) => e.source === `recurring:${r.id}:${next}`)
      )
        result.push({
          key: `recurring:${r.id}:${next}`,
          date: next,
          recurring: r,
        });
      i++;
      next =
        r.frequency === "weekly"
          ? addDays(r.date, i * 7)
          : r.frequency === "yearly"
            ? date(y + i, m - 1, d)
            : date(y, m - 1 + i, d);
    }
  }
  return result.sort((a, b) => a.date.localeCompare(b.date));
}
export function payRecurring(s: State, key: string, on = today()): State {
  const occurrence = occurrences(s, "1900-01-01", addDays(on, 1)).find(
    (o) => o.key === key,
  );
  if (!occurrence) return s;
  const r = occurrence.recurring;
  return {
    ...s,
    expenses: [
      ...s.expenses,
      {
        id: uid(),
        amount: r.amount,
        categoryId: r.categoryId,
        description: r.name,
        date: on,
        method: "Otro",
        impulsive: false,
        note: `Cobro recurrente · vencimiento ${occurrence.date}`,
        source: key,
      },
    ],
  };
}
export function budget(s: State, on = today()) {
  const c = snapshot(s, on);
  const expenses = s.expenses.filter(
    (e) => e.date >= c.start && e.date < c.end && e.date <= on,
  );
  const spent = expenses.reduce((n, e) => n + e.amount, 0);
  const entries = (s.balanceEntries ?? []).filter(
    (e) => e.date >= c.start && e.date < c.end && e.date <= on,
  );
  const extraIncome = entries
    .filter((e) => e.kind === "income")
    .reduce((n, e) => n + e.amount, 0);
  const adjustments = entries
    .filter((e) => e.kind !== "income")
    .reduce((n, e) => n + e.amount, 0);
  const available = c.income + extraIncome + adjustments - spent;
  // Unpaid older occurrences stay committed until explicitly paid, even across cycles.
  const pending = occurrences(s, "1900-01-01", c.end);
  const committed = pending.reduce((n, o) => n + o.recurring.amount, 0);
  const remaining = Math.max(1, days(on, c.end));
  const free = available - committed;
  const categories = c.categories
    .filter((x) => !x.archived || expenses.some((e) => e.categoryId === x.id))
    .map((cat) => {
      const used = expenses
        .filter((e) => e.categoryId === cat.id)
        .reduce((n, e) => n + e.amount, 0);
      return {
        ...cat,
        used,
        left: cat.budget - used,
        percent: cat.budget ? (used / cat.budget) * 100 : used ? 101 : 0,
      };
    });
  // Recurring obligations were already subtracted; protect only the uncovered essential remainder.
  const protectedAmount = categories
    .filter((c) => c.essential && !c.archived)
    .reduce(
      (n, c) =>
        n +
        Math.max(
          0,
          c.left -
            pending
              .filter((p) => p.recurring.categoryId === c.id)
              .reduce((sum, p) => sum + p.recurring.amount, 0),
        ),
      0,
    );
  const discretionary = free - protectedAmount;
  return {
    ...c,
    expenses,
    spent,
    extraIncome,
    adjustments,
    entries,
    available,
    pending,
    committed,
    free,
    protectedAmount,
    discretionary,
    discretionaryDaily: Math.floor(discretionary / remaining),
    remaining,
    daily: Math.floor(free / remaining),
    weekly: Math.floor((free / remaining) * Math.min(7, remaining)),
    percent: c.income ? (spent / c.income) * 100 : spent ? 101 : 0,
    fast:
      spent >
      (c.income * (days(c.start, on) + 1)) / Math.max(1, days(c.start, c.end)),
    categories,
  };
}
export function saveBalanceEntry(s: State, entry: BalanceEntry): State {
  if (
    !Number.isSafeInteger(entry.amount) ||
    Math.abs(entry.amount) > 1e12 ||
    (entry.kind === "income" && entry.amount <= 0)
  )
    throw new Error("Introduce un importe entero válido.");
  return {
    ...s,
    balanceEntries: [
      ...(s.balanceEntries ?? []).filter((e) => e.id !== entry.id),
      entry,
    ],
  };
}
export function setOpeningBalance(
  s: State,
  available: number,
  on = today(),
): State {
  if (
    s.settings.setupComplete ||
    (s.balanceEntries ?? []).some((e) => e.kind === "opening")
  )
    throw new Error(
      "El saldo inicial ya está configurado. Utiliza un ajuste de saldo.",
    );
  if (!Number.isSafeInteger(available) || Math.abs(available) > 1e12)
    throw new Error("Saldo inicial inválido.");
  const before = budget(s, on);
  const next = saveBalanceEntry(s, {
    id: uid(),
    kind: "opening",
    amount: available - before.available,
    date: on,
    description: "Saldo real al comenzar",
  });
  return { ...next, settings: { ...next.settings, setupComplete: true } };
}
export function simulatePurchase(
  s: State,
  amount: number,
  categoryId: string,
  on = today(),
) {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    amount > 1e12 ||
    !s.categories.some((c) => c.id === categoryId)
  )
    throw new Error("Introduce un monto y una categoría válidos.");
  const before = budget(s, on);
  const after = budget(
    {
      ...s,
      expenses: [
        ...s.expenses,
        {
          id: "simulation",
          amount,
          categoryId,
          description: "Simulación",
          date: on,
          method: "Otro",
          impulsive: false,
          note: "",
        },
      ],
    },
    on,
  );
  const category = after.categories.find((c) => c.id === categoryId);
  return {
    before,
    after,
    category,
    compromises:
      after.free < 0 ||
      (category?.left ?? 0) < 0 ||
      (after.discretionary < 0 && after.discretionary < before.discretionary),
  };
}
export function periodStatistics(
  s: State,
  from: string,
  until: string,
  on = today(),
) {
  const expenses = s.expenses.filter(
    (e) => e.date >= from && e.date < until && e.date <= on,
  );
  const impulsive = expenses.filter((e) => e.impulsive),
    planned = expenses.filter((e) => !e.impulsive);
  const sum = (list: Expense[]) => list.reduce((n, e) => n + e.amount, 0);
  return {
    expenses,
    hasData: expenses.length > 0,
    total: sum(expenses),
    impulsive: { count: impulsive.length, amount: sum(impulsive) },
    planned: { count: planned.length, amount: sum(planned) },
  };
}
export function analysisCycles(s: State) {
  const ranges = [
    ...s.cycles,
    snapshot(s),
    ...s.expenses.map((e) => snapshot(s, e.date)),
    ...(s.balanceEntries ?? []).map((e) => snapshot(s, e.date)),
  ];
  return ranges
    .filter(
      (p, i, list) =>
        list.findIndex((x) => x.start === p.start && x.end === p.end) === i,
    )
    .sort((a, b) => b.start.localeCompare(a.start));
}
export function saveExpense(s: State, e: Expense) {
  if (
    e.source &&
    s.expenses.some((x) => x.id !== e.id && x.source === e.source)
  )
    throw new Error("Este gasto ya está registrado.");
  return { ...s, expenses: [...s.expenses.filter((x) => x.id !== e.id), e] };
}
export function removeExpense(s: State, id: string) {
  return { ...s, expenses: s.expenses.filter((e) => e.id !== id) };
}
export function exportBackup(s: State) {
  return JSON.stringify(
    { app: "Control", exportedAt: new Date().toISOString(), data: s },
    null,
    2,
  );
}
export function importBackup(raw: string): State {
  let x: unknown;
  try {
    x = JSON.parse(raw);
  } catch {
    throw new Error("El archivo no contiene JSON válido.");
  }
  const s =
    (x as { app?: string; data?: State })?.app === "Control"
      ? (x as { data: State }).data
      : null;
  const assert = (ok: unknown): void => {
    if (!ok) throw new Error("Respaldo incompatible o con datos inválidos.");
  };
  const amount = (n: unknown) =>
    Number.isSafeInteger(n) && Number(n) >= 0 && Number(n) <= 1e12;
  const str = (v: unknown) => typeof v === "string" && v.length <= 10000;
  const validDate = (v: unknown) =>
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    !isNaN(Date.parse(v)) &&
    new Date(v + "T12:00:00Z").toISOString().slice(0, 10) === v;
  const stamp = (v: unknown) => typeof v === "string" && !isNaN(Date.parse(v));
  assert(s && s.version === 1 && amount(s.revision) && s.settings);
  if (!s) throw new Error("Respaldo vacío");
  assert(
    amount(s.settings.income) &&
      Number.isInteger(s.settings.cycleDay) &&
      s.settings.cycleDay >= 1 &&
      s.settings.cycleDay <= 31 &&
      ["system", "light", "dark"].includes(s.settings.theme),
  );
  assert(
    (s.settings.strictReflection === undefined ||
      typeof s.settings.strictReflection === "boolean") &&
      (s.settings.setupComplete === undefined ||
        typeof s.settings.setupComplete === "boolean"),
  );
  assert(
    Array.isArray(s.settings.reflection) &&
      s.settings.reflection.length === 4 &&
      s.settings.reflection.every(
        (n) => Number.isFinite(n) && n > 0 && n <= 8760,
      ),
  );
  for (const list of [
    s.categories,
    s.expenses,
    s.wishes,
    s.recurring,
    s.cycles,
  ])
    assert(Array.isArray(list) && list.length <= 100000);
  const cats = (list: Category[]) => {
    assert(new Set(list.map((c) => c.id)).size === list.length);
    list.forEach((c) =>
      assert(
        str(c.id) &&
          c.id.length > 0 &&
          str(c.name) &&
          c.name.trim() &&
          amount(c.budget) &&
          /^#[0-9a-f]{6}$/i.test(c.color) &&
          (c.archived === undefined || typeof c.archived === "boolean"),
      ),
    );
    list.forEach((c) =>
      assert(c.essential === undefined || typeof c.essential === "boolean"),
    );
  };
  cats(s.categories);
  const ids = new Set(s.categories.map((c) => c.id));
  const unique = (list: { id: string }[]) =>
    assert(
      new Set(list.map((x) => x.id)).size === list.length &&
        list.every((x) => str(x.id) && x.id),
    );
  unique(s.expenses);
  unique(s.wishes);
  unique(s.recurring);
  if (s.balanceEntries !== undefined) {
    assert(
      Array.isArray(s.balanceEntries) && s.balanceEntries.length <= 100000,
    );
    unique(s.balanceEntries);
    s.balanceEntries.forEach((e) =>
      assert(
        ["opening", "income", "adjustment"].includes(e.kind) &&
          Number.isSafeInteger(e.amount) &&
          Math.abs(e.amount) <= 1e12 &&
          (e.kind !== "income" || e.amount > 0) &&
          validDate(e.date) &&
          str(e.description),
      ),
    );
    assert(s.balanceEntries.filter((e) => e.kind === "opening").length <= 1);
  }
  s.expenses.forEach((e) =>
    assert(
      amount(e.amount) &&
        e.amount > 0 &&
        ids.has(e.categoryId) &&
        str(e.description) &&
        validDate(e.date) &&
        str(e.method) &&
        typeof e.impulsive === "boolean" &&
        str(e.note) &&
        (e.source === undefined || str(e.source)),
    ),
  );
  const sources = s.expenses.map((e) => e.source).filter(Boolean);
  assert(new Set(sources).size === sources.length);
  s.wishes.forEach((w) =>
    assert(
      str(w.name) &&
        amount(w.price) &&
        w.price > 0 &&
        ids.has(w.categoryId) &&
        str(w.reason) &&
        str(w.link) &&
        (!w.link || /^https?:\/\//i.test(w.link)) &&
        stamp(w.createdAt) &&
        stamp(w.readyAt) &&
        ["pending", "bought", "discarded"].includes(w.status) &&
        (w.bypassed === undefined || typeof w.bypassed === "boolean"),
    ),
  );
  s.wishes.forEach((w) =>
    assert(w.decidedAt === undefined || stamp(w.decidedAt)),
  );
  s.recurring.forEach((r) =>
    assert(
      str(r.name) &&
        amount(r.amount) &&
        r.amount > 0 &&
        ids.has(r.categoryId) &&
        validDate(r.date) &&
        ["monthly", "weekly", "yearly"].includes(r.frequency) &&
        typeof r.active === "boolean",
    ),
  );
  s.cycles.forEach((c) => {
    assert(
      validDate(c.start) &&
        validDate(c.end) &&
        c.start < c.end &&
        amount(c.income) &&
        Array.isArray(c.categories),
    );
    cats(c.categories);
  });
  return structuredClone(s);
}
