import { useState } from "react";
import { MoneyInput } from "./MoneyInput";
import { Calculator, ShieldCheck, Plus, Pencil, Trash2 } from "lucide-react";
import {
  addDays,
  analysisCycles,
  budget,
  cycle,
  date,
  days,
  money,
  periodStatistics,
  saveBalanceEntry,
  setOpeningBalance,
  simulatePurchase,
  snapshot,
  today,
  uid,
  type BalanceEntry,
  type State,
} from "./domain";

export function BalanceForm({
  s,
  entry,
  kind,
  busy,
  save,
}: {
  s: State;
  entry?: BalanceEntry;
  kind: "opening" | "income" | "adjustment";
  busy: boolean;
  save: (s: State) => void;
}) {
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        try {
          const f = new FormData(event.currentTarget);
          const amount = Number(f.get("amount"));
          if (kind === "opening" && !entry) {
            save(setOpeningBalance(s, amount));
            return;
          }
          save(
            saveBalanceEntry(s, {
              id: entry?.id ?? uid(),
              kind: entry?.kind ?? kind,
              amount: amount * (f.get("direction") === "decrease" ? -1 : 1),
              date: String(f.get("date")),
              description: String(f.get("description")).trim(),
            }),
          );
        } catch (e) {
          setError((e as Error).message);
        }
      }}
    >
      <p className="help">
        {kind === "opening" && !entry
          ? "Indica el dinero que tienes realmente hoy. Se concilia con tu saldo calculado, sin registrar otro ingreso ni inventar gastos. Tus movimientos actuales se conservan."
          : kind === "income"
            ? "Este ingreso se añade al ciclo de su fecha y se mantiene separado de tu ingreso mensual habitual."
            : "Corrige una diferencia de saldo. Este ajuste no es un gasto ni un ingreso y no altera las estadísticas de consumo."}
      </p>
      {error && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
      <label>
        {kind === "opening" && !entry
          ? "Dinero disponible hoy (CLP)"
          : "Importe (CLP)"}
        <MoneyInput
          aria-label="Importe del saldo"
          name="amount"
          min={kind === "income" ? 1 : 0}
          max="1000000000000"
          required
          defaultValue={entry ? Math.abs(entry.amount) : undefined}
          autoFocus
        />
      </label>
      {(kind !== "opening" || entry) && (
        <>
          <label>
            Descripción
            <input
              name="description"
              required
              maxLength={150}
              defaultValue={entry?.description}
              placeholder={
                kind === "income"
                  ? "Por ejemplo, venta ocasional"
                  : "Motivo de la diferencia"
              }
            />
          </label>
          <label>
            Fecha
            <input
              name="date"
              type="date"
              required
              defaultValue={entry?.date ?? today()}
            />
          </label>
          {kind !== "income" && (
            <label>
              Tipo de ajuste
              <select
                name="direction"
                defaultValue={
                  entry && entry.amount < 0 ? "decrease" : "increase"
                }
              >
                <option value="increase">Aumentar saldo</option>
                <option value="decrease">Disminuir saldo</option>
              </select>
            </label>
          )}
        </>
      )}
      <button className="primary full" disabled={busy}>
        {kind === "opening" && !entry
          ? "Establecer saldo inicial"
          : "Guardar cambio de saldo"}
      </button>
    </form>
  );
}
export function BalanceLedger({
  s,
  edit,
  remove,
}: {
  s: State;
  edit: (e: BalanceEntry) => void;
  remove: (id: string) => void;
}) {
  const entries = [...(s.balanceEntries ?? [])].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  return (
    <section className="card panel balance-ledger">
      <h2>Ingresos y ajustes de saldo</h2>
      <p className="help">
        Separados de tus gastos. No modifican el consumo registrado.
      </p>
      {entries.length ? (
        entries.map((e) => (
          <div className="setting-row" key={e.id}>
            <div className="grow">
              <strong>{e.description}</strong>
              <small>
                {e.kind === "income"
                  ? "Ingreso extraordinario"
                  : e.kind === "opening"
                    ? "Conciliación inicial"
                    : "Ajuste de saldo"}{" "}
                · {e.date}
              </small>
            </div>
            <strong>
              {e.amount > 0 ? "+" : ""}
              {money(e.amount)}
            </strong>
            <button
              className="icon-button"
              aria-label={`Editar saldo ${e.description}`}
              onClick={() => edit(e)}
            >
              <Pencil size={16} />
            </button>
            <button
              className="icon-button danger"
              aria-label={`Eliminar saldo ${e.description}`}
              onClick={() => {
                if (
                  confirm(
                    "¿Eliminar este cambio de saldo? Tus gastos se conservan.",
                  )
                )
                  remove(e.id);
              }}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))
      ) : (
        <p className="empty-text">
          Sin ingresos extraordinarios ni ajustes registrados.
        </p>
      )}
    </section>
  );
}
export function Simulator({ s }: { s: State }) {
  const [amount, setAmount] = useState<number | undefined>(undefined),
    [categoryId, setCategory] = useState(
      s.categories.find((c) => !c.archived)?.id ?? "",
    );
  const n = amount ?? 0,
    valid =
      amount !== undefined && Number.isSafeInteger(n) && n >= 0 && n <= 1e12;
  const result = valid ? simulatePurchase(s, n, categoryId) : null;
  return (
    <section className="simulator">
      <p className="help">
        Explora una compra sin registrar gastos ni modificar tus datos.
      </p>
      <label>
        Precio de la compra (CLP)
        <MoneyInput
          min="0"
          max="1000000000000"
          value={amount}
          onValueChange={setAmount}
          placeholder="0"
        />
      </label>
      <label>
        Categoría de la simulación
        <select
          value={categoryId}
          onChange={(e) => setCategory(e.target.value)}
        >
          {s.categories
            .filter((c) => !c.archived)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.essential ? " · Esencial" : ""}
              </option>
            ))}
        </select>
      </label>
      {result ? (
        <>
          <div className="impact" aria-live="polite">
            <div>
              <span>Saldo después de comprar</span>
              <strong>{money(result.after.available)}</strong>
            </div>
            <div>
              <span>Restante en la categoría</span>
              <strong>{money(result.category?.left ?? 0)}</strong>
            </div>
            <div>
              <span>Libre después de compromisos</span>
              <strong>{money(result.after.free)}</strong>
            </div>
            <div>
              <span>Presupuesto esencial protegido</span>
              <strong>{money(result.after.protectedAmount)}</strong>
            </div>
            <div>
              <span>Para compras discrecionales</span>
              <strong>{money(result.after.discretionary)}</strong>
            </div>
            <div>
              <span>Disponible diario después</span>
              <strong>{money(result.after.daily)}</strong>
            </div>
            <div>
              <span>Disponible semanal después</span>
              <strong>{money(result.after.weekly)}</strong>
            </div>
          </div>
          {result.compromises && (
            <p className="gentle-warning">
              Esta compra puede comprometer pagos o presupuesto esencial. Puedes
              ajustar el monto y comparar.
            </p>
          )}
        </>
      ) : (
        <p className="muted">Introduce un precio entero para ver su impacto.</p>
      )}
      <p className="help">
        <Calculator size={15} /> Simulación únicamente. No se registra ningún
        movimiento.
      </p>
    </section>
  );
}
export function FinanceActions({
  setupComplete,
  open,
}: {
  setupComplete: boolean;
  open: (kind: "opening" | "income" | "adjustment" | "simulate") => void;
}) {
  return (
    <div className="button-row finance-actions">
      {!setupComplete && (
        <button className="secondary" onClick={() => open("opening")}>
          Configurar saldo inicial
        </button>
      )}
      <button className="secondary" onClick={() => open("income")}>
        <Plus size={16} /> Ingreso extraordinario
      </button>
      <button className="secondary" onClick={() => open("adjustment")}>
        Ajustar saldo
      </button>
      <button className="secondary" onClick={() => open("simulate")}>
        <Calculator size={16} /> Simular compra
      </button>
    </div>
  );
}
export function Stats({
  s,
  month,
  setMonth,
}: {
  s: State;
  month: string;
  setMonth: (v: string) => void;
}) {
  const [mode, setMode] = useState<"calendar" | "cycle">("calendar"),
    [selectedCycle, setSelectedCycle] = useState("");
  const allCycles = analysisCycles(s);
  const chosen =
    allCycles.find((c) => `${c.start}|${c.end}` === selectedCycle) ??
    snapshot(s);
  const previousCycle = (start: string) =>
    s.cycles.find((c) => c.end === start) ?? snapshot(s, addDays(start, -1));
  const [year, m] = month.split("-").map(Number);
  const current =
    mode === "calendar"
      ? { start: date(year, m - 1, 1), end: date(year, m, 1) }
      : chosen;
  const stats = periodStatistics(s, current.start, current.end),
    priorEnd = current.start;
  const priorStart =
    mode === "calendar" ? date(year, m - 2, 1) : previousCycle(priorEnd).start;
  const previous = periodStatistics(s, priorStart, priorEnd);
  const periods = Array.from({ length: 6 }, (_, i) => {
    if (mode === "calendar")
      return { start: date(year, m - 6 + i, 1), end: date(year, m - 5 + i, 1) };
    let p = { start: current.start, end: current.end };
    for (let j = 0; j < 5 - i; j++) p = previousCycle(p.start);
    return p;
  });
  const series = periods.map((p) => ({
      ...p,
      ...periodStatistics(s, p.start, p.end),
    })),
    max = Math.max(1, ...series.map((p) => p.total));
  const discarded = s.wishes.filter((w) => w.status === "discarded");
  const daySeries = Array.from(
    { length: days(current.start, current.end) },
    (_, i) => {
      const on = addDays(current.start, i);
      return {
        on,
        value: stats.expenses
          .filter((e) => e.date === on)
          .reduce((n, e) => n + e.amount, 0),
      };
    },
  );
  const dailyMax = Math.max(1, ...daySeries.map((d) => d.value));
  const show = (value: number) => (stats.hasData ? money(value) : "Sin datos");
  return (
    <>
      <div className="stats-filter">
        <label>
          Analizar por
          <select
            aria-label="Analizar por"
            value={mode}
            onChange={(e) => setMode(e.target.value as typeof mode)}
          >
            <option value="calendar">Mes calendario</option>
            <option value="cycle">Ciclo presupuestario</option>
          </select>
        </label>
        {mode === "calendar" ? (
          <label>
            Mes del análisis
            <input
              type="month"
              required
              value={month}
              onChange={(e) => {
                if (e.target.value) setMonth(e.target.value);
              }}
            />
          </label>
        ) : (
          <label>
            Ciclo del análisis
            <select
              aria-label="Ciclo del análisis"
              value={`${current.start}|${current.end}`}
              onChange={(e) => setSelectedCycle(e.target.value)}
            >
              {allCycles.map((c) => (
                <option
                  key={c.start + "|" + c.end}
                  value={`${c.start}|${c.end}`}
                >
                  {c.start} al {addDays(c.end, -1)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <p className="help">
        {current.start} al {addDays(current.end, -1)} · Solo gastos realizados.
        Los ingresos y ajustes no son consumo.
      </p>
      {!stats.hasData && (
        <div className="message" role="status">
          Sin datos de consumo en este período. No se representa como gasto
          cero.
        </div>
      )}
      <div className="stats-summary">
        <article className="card metric">
          <span>
            {mode === "calendar" ? "Total del mes" : "Total del ciclo"}
          </span>
          <h2>{show(stats.total)}</h2>
          <small>
            {!stats.hasData || !previous.hasData
              ? "Sin datos comparables del período anterior"
              : previous.total
                ? `${Math.round(((stats.total - previous.total) / previous.total) * 100)}% frente al período anterior`
                : "Período anterior: $0"}
          </small>
        </article>
        <article className="card metric">
          <span>Compras impulsivas</span>
          <h2>{stats.hasData ? stats.impulsive.count : "—"}</h2>
          <small>{show(stats.impulsive.amount)} · importe impulsivo</small>
        </article>
        <article className="card metric">
          <span>Compras planificadas</span>
          <h2>{stats.hasData ? stats.planned.count : "—"}</h2>
          <small>{show(stats.planned.amount)} · importe planificado</small>
        </article>
      </div>
      <div className="two-columns">
        <section className="card panel">
          <h2>Gastos por categoría</h2>
          {s.categories
            .filter(
              (c) =>
                !c.archived ||
                stats.expenses.some((e) => e.categoryId === c.id),
            )
            .map((c) => {
              const used = stats.expenses
                .filter((e) => e.categoryId === c.id)
                .reduce((n, e) => n + e.amount, 0);
              return (
                <div className="chart-category" key={c.id}>
                  <div className="split">
                    <span>{c.name}</span>
                    <strong>{show(used)}</strong>
                  </div>
                  <div className="progress">
                    <span
                      style={{
                        background: c.color,
                        width: `${stats.total ? (used / stats.total) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
        </section>
        <section className="card panel">
          <h2>
            {mode === "calendar" ? "Evolución mensual" : "Evolución por ciclo"}
          </h2>
          <div
            className="bar-chart"
            role="img"
            aria-label={series
              .map(
                (p) =>
                  `${p.start}: ${p.hasData ? money(p.total) : "Sin datos"}`,
              )
              .join(", ")}
          >
            {series.map((p) => (
              <div className="chart-column" key={p.start}>
                <small>{p.hasData ? money(p.total) : "—"}</small>
                <div className="chart-bar-track">
                  <span
                    style={{
                      height: `${(p.total / max) * 100}%`,
                      visibility: p.hasData ? "visible" : "hidden",
                    }}
                  />
                </div>
                <small>
                  {new Intl.DateTimeFormat("es-CL", {
                    month: "short",
                    ...(mode === "cycle" ? { day: "numeric" as const } : {}),
                    timeZone: "UTC",
                  }).format(new Date(p.start + "T12:00:00Z"))}
                </small>
              </div>
            ))}
          </div>
          <p className="help">
            — indica ausencia de datos; $0 indica un valor cero observado.
          </p>
        </section>
        <section className="card panel">
          <h2>Planificadas e impulsivas</h2>
          {stats.hasData ? (
            <>
              <div className="planning">
                <span className="planning-number">
                  {Math.round(
                    (stats.planned.count / stats.expenses.length) * 100,
                  )}
                  %
                </span>
                <div>
                  <strong>Compras planificadas</strong>
                  <p className="help">
                    {stats.planned.count} compras ·{" "}
                    {money(stats.planned.amount)}
                  </p>
                </div>
              </div>
              <p className="help">
                Impulsivas: {stats.impulsive.count} compras ·{" "}
                {money(stats.impulsive.amount)} (
                {Math.round(
                  (stats.impulsive.count / stats.expenses.length) * 100,
                )}
                %).
              </p>
            </>
          ) : (
            <p className="empty-text">Sin compras para calcular porcentajes.</p>
          )}
        </section>
        <section className="card panel">
          <h2>Decidiste no gastar</h2>
          <div className="planning">
            <ShieldCheck size={28} />
            <div>
              <strong>
                {discarded.length
                  ? money(discarded.reduce((n, w) => n + w.price, 0))
                  : "Sin decisiones descartadas"}
              </strong>
              <p className="help">
                {discarded.length} compras descartadas · historial completo
              </p>
            </div>
          </div>
          <p className="help">
            No es ahorro real. Este importe no aumenta tu saldo.
          </p>
        </section>
      </div>
      <section className="card panel">
        <h2>Gastos por día y semana</h2>
        {stats.hasData ? (
          <>
            <div
              className="day-chart"
              role="img"
              aria-label={daySeries
                .map((d) => `${d.on}: ${money(d.value)}`)
                .join(", ")}
            >
              {daySeries.map((d, i) => (
                <div key={d.on} title={`${d.on}: ${money(d.value)}`}>
                  <span style={{ height: `${(d.value / dailyMax) * 100}%` }} />
                  <small>
                    {i === 0 || (i + 1) % 5 === 0 ? Number(d.on.slice(8)) : ""}
                  </small>
                </div>
              ))}
            </div>
            <div className="week-grid">
              {Array.from(
                { length: Math.ceil(daySeries.length / 7) },
                (_, i) => (
                  <div key={i}>
                    <small>
                      {daySeries[i * 7].on.slice(5)} al{" "}
                      {daySeries[
                        Math.min(i * 7 + 6, daySeries.length - 1)
                      ].on.slice(5)}
                    </small>
                    <strong>
                      {money(
                        daySeries
                          .slice(i * 7, i * 7 + 7)
                          .reduce((n, d) => n + d.value, 0),
                      )}
                    </strong>
                  </div>
                ),
              )}
            </div>
          </>
        ) : (
          <p className="empty-text">
            Sin gastos diarios ni semanales registrados en este período.
          </p>
        )}
      </section>
      <section className="card panel history">
        <h2>Presupuestos superados</h2>
        <p className="help">
          Historial de ciclos con configuración registrada.
        </p>
        {s.cycles.length ? (
          s.categories.map((c) => {
            const count = s.cycles.filter((p) => {
              const limit = p.categories.find((x) => x.id === c.id)?.budget;
              const data = periodStatistics(s, p.start, p.end);
              return (
                limit !== undefined &&
                data.expenses
                  .filter((e) => e.categoryId === c.id)
                  .reduce((n, e) => n + e.amount, 0) > limit
              );
            }).length;
            return (
              <div className="setting-row" key={c.id}>
                <span>{c.name}</span>
                <strong>
                  {s.expenses.length ? `${count} ciclos` : "Sin datos"}
                </strong>
              </div>
            );
          })
        ) : (
          <p className="empty-text">Sin ciclos registrados.</p>
        )}
      </section>
    </>
  );
}
