import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  ArrowLeftRight,
  Sparkles,
  ChartNoAxesCombined,
  Settings,
  Plus,
  X,
  ChevronRight,
  ShieldCheck,
  Wallet,
  ArrowDownLeft,
  Clock3,
  Check,
  Pencil,
  Trash2,
  Download,
  Upload,
  Sun,
  Moon,
  Monitor,
  GripVertical,
  RefreshCw,
  Fuel,
  Gamepad2,
  Wine,
  ShoppingBag,
  CircleHelp,
} from "lucide-react";
import {
  addDays,
  budget,
  cycle,
  days,
  decide,
  exportBackup,
  importBackup,
  initialState,
  money,
  newWish,
  occurrences,
  payRecurring,
  reflectionHours,
  rememberCycle,
  removeExpense,
  saveExpense,
  simulatePurchase,
  today,
  uid,
  type Category,
  type Expense,
  type Recurring,
  type State,
  type Wish,
  type BalanceEntry,
} from "./domain";
import {
  BalanceForm,
  BalanceLedger,
  Simulator,
  FinanceActions,
  Stats,
} from "./features";
import { repository } from "./storage";
import "./style.css";
import "./refinements.css";
import "./contrast.css";
import { MoneyInput } from "./MoneyInput";
type Page =
  "Inicio" | "Movimientos" | "Antes de comprar" | "Estadísticas" | "Ajustes";
type Modal =
  | { kind: "expense"; value?: Expense }
  | { kind: "wish" }
  | { kind: "review"; value: Wish }
  | { kind: "category"; value?: Category }
  | { kind: "recurring"; value?: Recurring }
  | { kind: "opening" }
  | {
      kind: "balance";
      entryKind: "income" | "adjustment";
      value?: BalanceEntry;
    }
  | { kind: "simulate" }
  | null;
const nav = [
  { name: "Inicio", icon: House },
  { name: "Movimientos", icon: ArrowLeftRight },
  { name: "Antes de comprar", icon: Sparkles },
  { name: "Estadísticas", icon: ChartNoAxesCombined },
  { name: "Ajustes", icon: Settings },
] as const;
const questions = [
  "¿Realmente quiero este producto o simplemente está en oferta?",
  "¿Lo utilizaré con frecuencia?",
  "¿Tengo algo que cumple la misma función?",
  "¿Está dentro de mi presupuesto?",
  "¿Lo seguiré queriendo dentro de una semana?",
];
const categoryIcons = [Fuel, Gamepad2, Wine, ShoppingBag];
function App() {
  const [s, setS] = useState<State | null>(null),
    [page, setPage] = useState<Page>("Inicio"),
    [modal, setModal] = useState<Modal>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [strictDraft, setStrictDraft] = useState<boolean | null>(null),
    [busy, setBusy] = useState(false),
    [now, setNow] = useState(new Date()),
    [search, setSearch] = useState(""),
    [month, setMonth] = useState(today().slice(0, 7)),
    [filter, setFilter] = useState(""),
    [online, setOnline] = useState(navigator.onLine),
    [importing, setImporting] = useState<State | null>(null);
  const lock = useRef(false),
    file = useRef<HTMLInputElement>(null),
    heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    repository
      .load()
      .then(async (state) => {
        const remembered = rememberCycle(state);
        setS(remembered === state ? state : await repository.save(remembered));
      })
      .catch((e) => setError(String(e)));
    const timer = setInterval(() => setNow(new Date()), 1000);
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    if (!s) return;
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      (document.documentElement.dataset.theme =
        s.settings.theme === "system"
          ? media.matches
            ? "dark"
            : "light"
          : s.settings.theme);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [s?.settings.theme]);
  useEffect(() => {
    setNotice("");
    document.querySelector(".main-shell")?.scrollTo(0, 0);
    heading.current?.focus();
  }, [page]);
  async function commit(
    next: State,
    message = "Cambios guardados",
    backup = false,
  ) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = await repository.save(rememberCycle(next), backup);
      setS(saved);
      setModal(null);
      setNotice(message);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  useEffect(() => {
    if (
      s &&
      !s.cycles.some((saved) => {
        const current = cycle(s.settings.cycleDay, today(now));
        return saved.start === current.start && saved.end === current.end;
      })
    )
      void commit(rememberCycle(s));
  }, [now]);
  if (!s)
    return (
      <div className="loading">
        <ShieldCheck size={40} />
        <h1>Control</h1>
        <p>{error || "Preparando tu espacio…"}</p>
        {error && <button onClick={() => location.reload()}>Reintentar</button>}
      </div>
    );
  const b = budget(s, today(now)),
    active = s.categories.filter((c) => !c.archived),
    pending = s.wishes.filter((w) => w.status === "pending"),
    avoided = s.wishes
      .filter((w) => w.status === "discarded")
      .reduce((n, w) => n + w.price, 0);
  const cat = (id: string) => s.categories.find((c) => c.id === id);
  const openFinance = (
    kind: "opening" | "income" | "adjustment" | "simulate",
  ) =>
    setModal(
      kind === "income" || kind === "adjustment"
        ? { kind: "balance", entryKind: kind }
        : { kind },
    );
  const currentUpdate = (next: State) => ({
    ...next,
    cycles: next.cycles.map((c) =>
      c.start === b.start && c.end === b.end
        ? {
            ...c,
            income: next.settings.income,
            categories: structuredClone(next.categories),
          }
        : c,
    ),
  });
  const exportData = () => {
    const url = URL.createObjectURL(
      new Blob([exportBackup(s)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `control-respaldo-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const expenseRows = (list: Expense[]) =>
    list.length ? (
      <div className="transactions">
        {list.map((e) => (
          <div className="transaction" key={e.id}>
            <span
              className="category-icon"
              style={{
                background: cat(e.categoryId)?.color + "22",
                color: cat(e.categoryId)?.color,
              }}
            >
              <ArrowDownLeft size={20} />
            </span>
            <div className="transaction-copy">
              <strong>{e.description || cat(e.categoryId)?.name}</strong>
              <small>
                {cat(e.categoryId)?.name} ·{" "}
                {e.date.split("-").reverse().join("/")}{" "}
                {e.impulsive ? "· Impulsiva" : ""}
              </small>
            </div>
            <strong className="amount">−{money(e.amount)}</strong>
            <button
              className="icon-button"
              aria-label={`Editar ${e.description}`}
              onClick={() => setModal({ kind: "expense", value: e })}
            >
              <Pencil size={16} />
            </button>
          </div>
        ))}
      </div>
    ) : (
      <Empty
        text="Tu próximo movimiento empieza aquí."
        action="Registrar gasto"
        onClick={() => setModal({ kind: "expense" })}
      />
    );
  const wishCards = (list: Wish[]) =>
    list.length ? (
      <div className="wish-grid">
        {list.map((w) => (
          <article className="wish-card" key={w.id}>
            <div className="split">
              <span className="chip">
                <Sparkles size={13} />
                {cat(w.categoryId)?.name}
              </span>
              <Clock3 size={18} />
            </div>
            <h3>{w.name}</h3>
            <strong className="wish-price">{money(w.price)}</strong>
            <p>{w.reason}</p>
            <div className="wish-bottom">
              <span>{countdown(w.readyAt, now)}</span>
              <button
                className="text-button"
                onClick={() => setModal({ kind: "review", value: w })}
              >
                Revisar <ChevronRight size={16} />
              </button>
            </div>
          </article>
        ))}
      </div>
    ) : (
      <Empty
        text="Dale un poco de tiempo a tu próxima compra."
        action="Añadir un deseo"
        onClick={() => setModal({ kind: "wish" })}
      />
    );
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setPage("Inicio");
          }}
        >
          <span className="brand-icon">
            <Wallet size={22} />
          </span>
          control<span className="brand-dot">.</span>
        </a>
        <p className="brand-caption">Tu dinero, tus decisiones.</p>
        <nav aria-label="Navegación principal">
          {nav.map(({ name, icon: Icon }) => (
            <button
              key={name}
              className={page === name ? "nav-item selected" : "nav-item"}
              aria-current={page === name ? "page" : undefined}
              onClick={() => setPage(name)}
            >
              <Icon size={21} />
              <span>{name}</span>
              {name === "Antes de comprar" && pending.length > 0 && (
                <em>{pending.length}</em>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <ShieldCheck size={20} />
          <strong>Un espacio solo tuyo</strong>
          <p>Tus datos se quedan en este dispositivo.</p>
          <span className="local-status">
            {online
              ? "Guardado local · Sin bancos"
              : "Sin conexión · Puedes continuar"}
          </span>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <span className="mobile-brand">control.</span>
          <span className="desktop-label">FINANZAS PERSONALES</span>
          <div className="topbar-right">
            <span className="privacy">
              <ShieldCheck size={15} /> Privado y local
            </span>
            <button
              className="avatar"
              onClick={() => setPage("Ajustes")}
              aria-label="Abrir ajustes"
            >
              C
            </button>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <p className="eyebrow">
                {page === "Inicio"
                  ? "UN POCO DE CLARIDAD, CADA DÍA"
                  : page === "Antes de comprar"
                    ? "DALE ESPACIO A TU DECISIÓN"
                    : "TU ESPACIO FINANCIERO"}
              </p>
              <h1 ref={heading} tabIndex={-1}>
                {page === "Inicio" ? "Tu dinero, en calma." : page}
              </h1>
              <p className="subtitle">
                {page === "Inicio"
                  ? "Mira dónde estás y decide cómo quieres seguir."
                  : page === "Antes de comprar"
                    ? "Una pausa hoy puede darte más libertad mañana."
                    : page === "Movimientos"
                      ? "Cada gasto tiene su lugar."
                      : page === "Estadísticas"
                        ? "Conoce tus hábitos, sin juzgarlos."
                        : "Haz que Control se adapte a ti."}
              </p>
            </div>
            <button
              className="primary header-action"
              onClick={() =>
                setModal(
                  page === "Antes de comprar"
                    ? { kind: "wish" }
                    : { kind: "expense" },
                )
              }
            >
              <Plus size={19} />
              {page === "Antes de comprar" ? "Añadir deseo" : "Registrar gasto"}
            </button>
          </div>
          {error && (
            <div className="message error" role="alert">
              {error}
              <button onClick={() => setError("")} aria-label="Cerrar error">
                <X size={16} />
              </button>
            </div>
          )}
          {notice && (
            <div className="message" role="status">
              {notice}
              <button onClick={() => setNotice("")} aria-label="Cerrar aviso">
                <X size={16} />
              </button>
            </div>
          )}
          {page === "Inicio" && (
            <>
              <div className="cycle-label">
                <span className="chip">
                  <span className="green-dot" /> Ciclo actual
                </span>
                <span>
                  {formatDate(b.start)} – {formatDate(addDays(b.end, -1))}
                </span>
                <span className="cycle-days">
                  <Clock3 size={15} /> {b.remaining} días para tu próximo
                  ingreso
                </span>
              </div>
              <section className="overview">
                <article className="balance-card">
                  <div className="split">
                    <span>Dinero disponible</span>
                    <Wallet size={23} />
                  </div>
                  <h2>
                    {money(b.available)}
                    <small>CLP</small>
                  </h2>
                  <p>De {money(b.income)} de ingreso mensual</p>
                  <Progress percent={b.percent} />
                  <div className="split balance-footer">
                    <span>
                      {Math.round(b.percent)}% del presupuesto utilizado
                    </span>
                    <span>{b.remaining} días restantes</span>
                  </div>
                </article>
                <div className="summary-grid">
                  <article className="card metric">
                    <span className="metric-icon">
                      <ArrowLeftRight size={19} />
                    </span>
                    <span>Total gastado</span>
                    <h2>{money(b.spent)}</h2>
                    <small>En este ciclo</small>
                  </article>
                  <article className="card metric">
                    <span className="metric-icon">
                      <RefreshCw size={19} />
                    </span>
                    <span>Pagos pendientes</span>
                    <h2>{money(b.committed)}</h2>
                    <small>{b.pending.length} cobros comprometidos</small>
                  </article>
                  <article className="card daily">
                    <span>
                      Libre por día <CircleHelp size={14} />
                    </span>
                    <strong>{money(b.daily)}</strong>
                    <small>Compromisos descontados</small>
                  </article>
                  <article className="card daily">
                    <span>
                      Libre por semana <ShieldCheck size={14} />
                    </span>
                    <strong>{money(b.weekly)}</strong>
                    <small>
                      Para los próximos {Math.min(7, b.remaining)} días
                    </small>
                  </article>
                </div>
              </section>
              {pending.length > 0 && (
                <section className="dashboard-reflection">
                  <div className="section-title">
                    <h2>
                      En reflexión{" "}
                      <span className="count">{pending.length}</span>
                    </h2>
                    <button
                      className="text-button"
                      onClick={() => setPage("Antes de comprar")}
                    >
                      Ver todas <ChevronRight size={16} />
                    </button>
                  </div>
                  {wishCards(pending.slice(0, 2))}
                </section>
              )}
              <section
                className="card available-detail"
                aria-label="Disponibilidad real"
              >
                <div>
                  <span>Libre tras compromisos</span>
                  <strong>{money(b.free)}</strong>
                </div>
                <div>
                  <span>Esenciales protegidos</span>
                  <strong>{money(b.protectedAmount)}</strong>
                </div>
                <div>
                  <span>Para compras discrecionales</span>
                  <strong>{money(b.discretionary)}</strong>
                </div>
                {(b.extraIncome !== 0 || b.adjustments !== 0) && (
                  <p className="help">
                    Extraordinarios: {money(b.extraIncome)} · Conciliaciones y
                    ajustes: {money(b.adjustments)}. Separados del consumo.
                  </p>
                )}
                <button
                  className="text-button"
                  onClick={() => openFinance("simulate")}
                >
                  Simular una compra <ChevronRight size={16} />
                </button>
              </section>
              {!s.settings.setupComplete &&
                !(s.balanceEntries ?? []).some((e) => e.kind === "opening") && (
                  <section className="card setup-banner">
                    <div>
                      <strong>¿Empiezas a mitad de ciclo?</strong>
                      <p className="help">
                        Indica cuánto dinero tienes hoy, sin añadir otro ingreso
                        ni alterar tus gastos.
                      </p>
                    </div>
                    <button
                      className="secondary"
                      onClick={() => openFinance("opening")}
                    >
                      Configurar saldo inicial
                    </button>
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() =>
                        void commit(
                          {
                            ...s,
                            settings: { ...s.settings, setupComplete: true },
                          },
                          "Se conserva tu saldo calculado",
                        )
                      }
                    >
                      Usar saldo calculado
                    </button>
                  </section>
                )}
              <div className="guidance">
                <span className="guidance-icon">
                  <Sparkles size={21} />
                </span>
                <div>
                  <strong>
                    {b.fast
                      ? "Un pequeño ajuste puede ayudarte."
                      : "Vas a tu ritmo. Sigue decidiendo con calma."}
                  </strong>
                  <p>
                    {b.fast
                      ? "Tu ritmo de gasto supera el avance del ciclo. Usa el monto libre diario como referencia."
                      : "Tu monto diario ya considera los próximos pagos. Es una guía, tú decides."}
                  </p>
                </div>
              </div>
              <div className="section-title">
                <h2>Tus presupuestos</h2>
                <button
                  className="text-button"
                  onClick={() => setPage("Ajustes")}
                >
                  Administrar <ChevronRight size={16} />
                </button>
              </div>
              <section className="category-grid">
                {b.categories.map((c, i) => {
                  const Icon = categoryIcons[i % 4];
                  return (
                    <article className="card category-card" key={c.id}>
                      <div className="split">
                        <span
                          className="category-icon"
                          style={{ color: c.color, background: c.color + "20" }}
                        >
                          <Icon size={21} />
                        </span>
                        <span className="muted">{Math.round(c.percent)}%</span>
                      </div>
                      <h3>{c.name}</h3>
                      <div className="category-total">
                        <strong>{money(c.left)}</strong>
                        <span>disponibles</span>
                      </div>
                      <Progress percent={c.percent} />
                      <small>
                        {money(c.used)} de {money(c.budget)}
                      </small>
                    </article>
                  );
                })}
              </section>
              <div className="two-columns">
                <section className="card panel">
                  <div className="section-title">
                    <h2>Últimos movimientos</h2>
                    <button
                      className="text-button"
                      onClick={() => setPage("Movimientos")}
                    >
                      Ver todos <ChevronRight size={16} />
                    </button>
                  </div>
                  {expenseRows(
                    [...s.expenses]
                      .filter((e) => e.date <= today())
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .slice(0, 4),
                  )}
                </section>
                <section className="card panel">
                  <div className="section-title">
                    <h2>Próximos pagos</h2>
                    <button
                      className="text-button"
                      onClick={() => setPage("Ajustes")}
                    >
                      Gestionar <ChevronRight size={16} />
                    </button>
                  </div>
                  <Payments
                    items={b.pending.slice(0, 4)}
                    busy={busy}
                    pay={(key) =>
                      void commit(
                        payRecurring(s, key),
                        "Cobro registrado una sola vez",
                      )
                    }
                  />
                </section>
              </div>
              {pending.length === 0 && (
                <div className="compact-reflection">
                  <Sparkles size={19} />
                  <span>Una pausa antes de tu próxima compra.</span>
                  <button
                    className="text-button"
                    onClick={() => setPage("Antes de comprar")}
                  >
                    Ver deseos <ChevronRight size={16} />
                  </button>
                </div>
              )}
              <footer className="page-footer">
                <ShieldCheck size={14} /> Más intención. Menos impulsos. Todo
                bajo tu control.
              </footer>
            </>
          )}
          {page === "Movimientos" && (
            <>
              <FinanceActions
                setupComplete={
                  !!s.settings.setupComplete ||
                  (s.balanceEntries ?? []).some((e) => e.kind === "opening")
                }
                open={openFinance}
              />
              <section className="card filters">
                <label>
                  Buscar
                  <input
                    placeholder="Descripción o categoría"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <label>
                  Mes
                  <input
                    type="month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                  />
                </label>
                <label>
                  Categoría
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="">Todas</option>
                    {s.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </section>
              <section className="card panel">
                <div className="section-title">
                  <h2>Historial de movimientos</h2>
                  <span className="muted">Incluye gastos programados</span>
                </div>
                {expenseRows(
                  [...s.expenses]
                    .filter(
                      (e) =>
                        e.date.startsWith(month) &&
                        (!filter || e.categoryId === filter) &&
                        `${e.description} ${cat(e.categoryId)?.name}`
                          .toLocaleLowerCase("es")
                          .includes(search.toLocaleLowerCase("es")),
                    )
                    .sort((a, b) => b.date.localeCompare(a.date)),
                )}
              </section>
            </>
          )}
          {page === "Movimientos" && (
            <BalanceLedger
              s={{
                ...s,
                balanceEntries: (s.balanceEntries ?? []).filter(
                  (e) =>
                    e.date.startsWith(month) &&
                    e.description
                      .toLocaleLowerCase("es")
                      .includes(search.toLocaleLowerCase("es")),
                ),
              }}
              edit={(entry) =>
                setModal({
                  kind: "balance",
                  entryKind: entry.kind === "income" ? "income" : "adjustment",
                  value: entry,
                })
              }
              remove={(id) =>
                void commit(
                  {
                    ...s,
                    balanceEntries: (s.balanceEntries ?? []).filter(
                      (e) => e.id !== id,
                    ),
                  },
                  "Cambio de saldo eliminado",
                )
              }
            />
          )}
          {page === "Antes de comprar" && (
            <>
              <div className="simulation-launch">
                <button
                  className="secondary"
                  onClick={() => openFinance("simulate")}
                >
                  Simular una compra
                </button>
                <span className="help">
                  {s.settings.strictReflection
                    ? "Modo estricto: los plazos se respetan completos."
                    : "Explora el impacto sin registrar gastos."}
                </span>
              </div>
              <div className="reflection-intro card">
                <span className="reflection-symbol">
                  <Sparkles size={30} />
                </span>
                <div>
                  <h2>¿Lo seguirás queriendo mañana?</h2>
                  <p>
                    Anótalo, toma una pausa y decide con tu presupuesto a la
                    vista.
                  </p>
                </div>
                <div className="avoided">
                  <strong>{money(avoided)}</strong>
                  <small>que decidiste no gastar · no suma al saldo</small>
                </div>
              </div>
              <div className="section-title">
                <h2>
                  En reflexión <span className="count">{pending.length}</span>
                </h2>
              </div>
              {wishCards(pending)}
              <section className="card panel history">
                <h2>Decisiones anteriores</h2>
                {s.wishes.filter((w) => w.status !== "pending").length ? (
                  s.wishes
                    .filter((w) => w.status !== "pending")
                    .map((w) => (
                      <div className="setting-row" key={w.id}>
                        <div>
                          <strong>{w.name}</strong>
                          <small>
                            {w.status === "bought"
                              ? "Compra confirmada"
                              : "Compra descartada"}
                            {w.bypassed ? " · Período omitido" : ""}
                          </small>
                        </div>
                        <strong>{money(w.price)}</strong>
                      </div>
                    ))
                ) : (
                  <p className="muted">
                    Aquí aparecerán tus decisiones, sin juicios.
                  </p>
                )}
              </section>
            </>
          )}
          {page === "Estadísticas" && (
            <Stats s={s} month={month} setMonth={setMonth} />
          )}
          {page === "Ajustes" && (
            <div className="settings-grid">
              <section className="card panel wide">
                <h2>Saldo real e ingresos</h2>
                <p className="help">
                  Saldo disponible: {money(b.available)}. El ingreso mensual se
                  configura debajo. Los cambios de saldo no se convierten en
                  gastos.
                </p>
                <FinanceActions
                  setupComplete={
                    !!s.settings.setupComplete ||
                    (s.balanceEntries ?? []).some((e) => e.kind === "opening")
                  }
                  open={openFinance}
                />
              </section>
              <section className="card panel">
                <h2>Tu presupuesto</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const next = {
                      ...s,
                      settings: {
                        ...s.settings,
                        income: Number(f.get("income")),
                        cycleDay: Number(f.get("cycleDay")),
                      },
                    };
                    void commit(currentUpdate(next));
                  }}
                >
                  <label>
                    Ingreso mensual (CLP)
                    <MoneyInput
                      name="income"
                      min="0"
                      max="1000000000000"
                      defaultValue={s.settings.income}
                      required
                    />
                  </label>
                  <label>
                    Día de inicio del ciclo
                    <input
                      name="cycleDay"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="31"
                      defaultValue={s.settings.cycleDay}
                      required
                    />
                  </label>
                  <p className="help">
                    En meses cortos se usa el último día. Cada ciclo tiene su
                    propio ingreso, sin arrastrar saldo. Los cambios actualizan
                    el ciclo actual; los anteriores conservan su configuración.
                  </p>
                  <button className="primary" disabled={busy}>
                    Guardar presupuesto
                  </button>
                </form>
                <div className="setting-row">
                  <strong>Asignado a categorías</strong>
                  <span>{money(active.reduce((n, c) => n + c.budget, 0))}</span>
                </div>
                {active.reduce((n, c) => n + c.budget, 0) !==
                  s.settings.income && (
                  <p className="help">
                    La suma de categorías difiere del ingreso mensual. El saldo
                    también considera ingresos extraordinarios, conciliaciones y
                    ajustes, menos los gastos.
                  </p>
                )}
              </section>
              <section className="card panel">
                <div className="section-title">
                  <h2>Categorías y límites</h2>
                  <button
                    className="icon-button"
                    aria-label="Crear categoría"
                    onClick={() => setModal({ kind: "category" })}
                  >
                    <Plus />
                  </button>
                </div>
                {active.map((c, i) => (
                  <div className="setting-row" key={c.id}>
                    <GripVertical size={17} className="muted" />
                    <div className="grow">
                      <strong>{c.name}</strong>
                      <small>
                        {money(c.budget)} por ciclo
                        {c.essential ? " · Esencial" : ""}
                      </small>
                    </div>
                    <button
                      className="icon-button"
                      disabled={i === 0 || busy}
                      aria-label={`Subir ${c.name}`}
                      onClick={() => {
                        const categories = [...s.categories];
                        const a = categories.findIndex((x) => x.id === c.id),
                          prev = categories.findIndex(
                            (x) => x.id === active[i - 1].id,
                          );
                        [categories[a], categories[prev]] = [
                          categories[prev],
                          categories[a],
                        ];
                        void commit(currentUpdate({ ...s, categories }));
                      }}
                    >
                      ↑
                    </button>
                    <button
                      className="icon-button"
                      aria-label={`Editar categoría ${c.name}`}
                      onClick={() => setModal({ kind: "category", value: c })}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="icon-button danger"
                      disabled={busy || active.length === 1}
                      aria-label={`Eliminar categoría ${c.name}`}
                      onClick={() => {
                        if (
                          confirm(
                            `¿Eliminar «${c.name}»? Su historial se conservará.`,
                          )
                        )
                          void commit(
                            currentUpdate({
                              ...s,
                              categories: s.categories.map((x) =>
                                x.id === c.id ? { ...x, archived: true } : x,
                              ),
                            }),
                          );
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </section>
              <section className="card panel">
                <h2>Períodos de reflexión</h2>
                <label className="radio-label strict-toggle">
                  <input
                    type="checkbox"
                    checked={strictDraft ?? !!s.settings.strictReflection}
                    disabled={busy}
                    onChange={async (e) => {
                      const value = e.target.checked;
                      setStrictDraft(value);
                      await commit({
                        ...s,
                        settings: { ...s.settings, strictReflection: value },
                      });
                      setStrictDraft(null);
                    }}
                  />{" "}
                  Modo de reflexión estricto
                </label>
                <p className="help">
                  Impide confirmar deseos antes del plazo, incluso con omisión.
                  Puedes desactivarlo en Ajustes. El registro de gastos ya
                  realizados sigue disponible.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void commit({
                      ...s,
                      settings: {
                        ...s.settings,
                        reflection: [0, 1, 2, 3].map((i) =>
                          Number(f.get(`hours${i}`)),
                        ),
                      },
                    });
                  }}
                >
                  {[
                    "Menos de $10.000",
                    "$10.000 a $29.999",
                    "$30.000 a $59.999",
                    "Desde $60.000",
                  ].map((label, i) => (
                    <label className="inline-label" key={i}>
                      <span>
                        {label}
                        <small>Horas de reflexión</small>
                      </span>
                      <input
                        type="number"
                        name={`hours${i}`}
                        min="0.25"
                        max="8760"
                        step="0.25"
                        defaultValue={s.settings.reflection[i]}
                        required
                      />
                    </label>
                  ))}
                  <p className="help">
                    Los cambios se aplican a deseos nuevos y a decisiones
                    pospuestas.
                  </p>
                  <button className="primary" disabled={busy}>
                    Guardar períodos
                  </button>
                </form>
              </section>
              <section className="card panel">
                <h2>Apariencia</h2>
                <div className="theme-options">
                  {(
                    [
                      { value: "system", label: "Sistema", icon: Monitor },
                      { value: "light", label: "Claro", icon: Sun },
                      { value: "dark", label: "Oscuro", icon: Moon },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.value}
                      disabled={busy}
                      aria-pressed={s.settings.theme === t.value}
                      className={
                        s.settings.theme === t.value
                          ? "theme selected"
                          : "theme"
                      }
                      onClick={() =>
                        void commit({
                          ...s,
                          settings: { ...s.settings, theme: t.value },
                        })
                      }
                    >
                      <t.icon size={21} />
                      {t.label}
                    </button>
                  ))}
                </div>
                <h2 className="spaced">Tus datos son tuyos</h2>
                <p className="help">
                  Todo se guarda en IndexedDB en este dispositivo. Borrar los
                  datos del navegador, usar navegación privada o perder el
                  dispositivo puede eliminar tu información. Descarga respaldos
                  con frecuencia.
                </p>
                <button
                  className="secondary"
                  onClick={() =>
                    void navigator.storage
                      ?.persist?.()
                      .then((granted) =>
                        setNotice(
                          granted
                            ? "Almacenamiento persistente concedido. Mantén tus respaldos."
                            : "El navegador decide la persistencia. Mantén tus respaldos.",
                        ),
                      )
                      .catch(() =>
                        setNotice(
                          "El navegador no pudo conceder persistencia.",
                        ),
                      )
                  }
                >
                  <ShieldCheck size={17} /> Solicitar almacenamiento persistente
                </button>
              </section>
              <section className="card panel wide">
                <div className="section-title">
                  <h2>Gastos recurrentes</h2>
                  <button
                    className="secondary"
                    onClick={() => setModal({ kind: "recurring" })}
                  >
                    <Plus size={17} /> Añadir
                  </button>
                </div>
                <p className="help">
                  Los cobros se comprometen al presupuesto y se registran cuando
                  los marcas como pagados. Los vencidos siguen visibles al
                  cambiar de ciclo; se descuentan en la fecha real de pago, una
                  sola vez.
                </p>
                {s.recurring.map((r) => (
                  <div className="setting-row" key={r.id}>
                    <RefreshCw size={19} />
                    <div className="grow">
                      <strong>{r.name}</strong>
                      <small>
                        {money(r.amount)} ·{" "}
                        {r.frequency === "weekly"
                          ? "Semanal"
                          : r.frequency === "yearly"
                            ? "Anual"
                            : "Mensual"}{" "}
                        · {r.active ? "Activo" : "Inactivo"}
                      </small>
                    </div>
                    <button
                      className="icon-button"
                      aria-label={`Editar recurrente ${r.name}`}
                      onClick={() => setModal({ kind: "recurring", value: r })}
                    >
                      <Pencil size={17} />
                    </button>
                    <button
                      className="icon-button danger"
                      aria-label={`Eliminar recurrente ${r.name}`}
                      onClick={() => {
                        if (
                          confirm(
                            "¿Eliminar este gasto recurrente? Los cobros registrados se conservan.",
                          )
                        )
                          void commit({
                            ...s,
                            recurring: s.recurring.filter((x) => x.id !== r.id),
                          });
                      }}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                ))}
                <Payments
                  items={occurrences(
                    s,
                    "1900-01-01",
                    addDays(today(), 60),
                  ).slice(0, 30)}
                  busy={busy}
                  pay={(key) =>
                    void commit(payRecurring(s, key), "Cobro registrado")
                  }
                />
              </section>
              <section className="card panel wide">
                <h2>Respaldos y restauración</h2>
                <p className="help">
                  El respaldo incluye configuración, categorías, ciclos
                  históricos, gastos, deseos y recurrentes. Las estadísticas se
                  recalculan desde estos datos. Un respaldo contiene información
                  financiera: guárdalo en un lugar seguro.
                </p>
                <div className="button-row">
                  <button className="secondary" onClick={exportData}>
                    <Download size={18} /> Exportar JSON
                  </button>
                  <button
                    className="secondary"
                    onClick={() => file.current?.click()}
                  >
                    <Upload size={18} /> Importar JSON
                  </button>
                  <button
                    className="secondary"
                    onClick={async () => {
                      const recovery = await repository
                        .recovery()
                        .catch(() => undefined);
                      if (recovery) setImporting(recovery);
                      else
                        setNotice(
                          "No hay una copia de recuperación disponible.",
                        );
                    }}
                  >
                    Recuperar copia anterior
                  </button>
                </div>
                <input
                  ref={file}
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    try {
                      if (f.size > 20 * 1024 * 1024)
                        throw new Error(
                          "El respaldo supera el límite de 20 MB.",
                        );
                      setImporting(importBackup(await f.text()));
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                />
                <div className="danger-zone">
                  <div>
                    <strong>Eliminar todos los datos</strong>
                    <small>Reinicia Control con el presupuesto inicial.</small>
                  </div>
                  <button
                    className="danger secondary"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          "¿Quieres eliminar todos tus datos? Descarga antes un respaldo.",
                        ) &&
                        prompt("Segunda confirmación: escribe ELIMINAR") ===
                          "ELIMINAR"
                      )
                        void commit(
                          { ...initialState(), revision: s.revision },
                          "Datos reiniciados. Hay una copia local de recuperación.",
                          true,
                        );
                    }}
                  >
                    Eliminar datos
                  </button>
                </div>
              </section>
            </div>
          )}
        </main>
      </div>
      <button
        className="quick-add"
        aria-label="Registrar gasto rápido"
        onClick={() => setModal({ kind: "expense" })}
      >
        <Plus size={22} />
        <span>Registrar gasto</span>
      </button>
      <nav className="bottom-nav" aria-label="Navegación móvil">
        {nav.map(({ name, icon: Icon }) => (
          <button
            key={name}
            aria-current={page === name ? "page" : undefined}
            className={page === name ? "selected" : ""}
            onClick={() => setPage(name)}
          >
            <Icon size={21} />
            <span>
              {name === "Antes de comprar" ? "Antes de comprar" : name}
            </span>
          </button>
        ))}
      </nav>
      {modal && (
        <Dialog
          title={
            modal.kind === "expense"
              ? modal.value
                ? "Editar movimiento"
                : "Registrar gasto"
              : modal.kind === "wish"
                ? "Antes de comprar"
                : modal.kind === "review"
                  ? "Una decisión con intención"
                  : modal.kind === "opening"
                    ? "Tu saldo al comenzar"
                    : modal.kind === "balance"
                      ? modal.value
                        ? "Editar cambio de saldo"
                        : modal.entryKind === "income"
                          ? "Ingreso extraordinario"
                          : "Ajustar saldo"
                      : modal.kind === "simulate"
                        ? "Simulador de compras"
                        : modal.kind === "category"
                          ? "Categoría"
                          : "Gasto recurrente"
          }
          close={() => setModal(null)}
        >
          {modal.kind === "simulate" ? (
            <Simulator s={s} />
          ) : modal.kind === "opening" || modal.kind === "balance" ? (
            <BalanceForm
              s={s}
              entry={modal.kind === "balance" ? modal.value : undefined}
              kind={modal.kind === "opening" ? "opening" : modal.entryKind}
              busy={busy}
              save={(next) =>
                void commit(
                  next,
                  modal.kind === "opening"
                    ? "Saldo inicial configurado sin añadir ingresos"
                    : "Cambio de saldo guardado",
                )
              }
            />
          ) : modal.kind === "review" ? (
            <Review
              wish={s.wishes.find((w) => w.id === modal.value.id)!}
              s={s}
              now={now}
              busy={busy}
              action={(action, bypass) => {
                try {
                  void commit(
                    decide(s, modal.value.id, action, bypass),
                    action === "buy"
                      ? "Compra registrada"
                      : action === "discard"
                        ? "Decisión guardada. Tu saldo no cambia."
                        : "Tómate un poco más de tiempo.",
                  );
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            />
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const text = (key: string) => String(f.get(key) || "").trim();
                const amount = Number(f.get("amount"));
                if (
                  modal.kind !== "category" &&
                  (!Number.isSafeInteger(amount) ||
                    amount <= 0 ||
                    amount > 1e12)
                ) {
                  setError("Introduce un monto entero mayor que cero.");
                  return;
                }
                if (modal.kind === "expense") {
                  const expense: Expense = {
                    id: modal.value?.id ?? uid(),
                    source: modal.value?.source,
                    amount,
                    categoryId: text("categoryId"),
                    description: text("name"),
                    date: text("date"),
                    method: text("method"),
                    impulsive: text("impulsive") === "yes",
                    note: text("note"),
                  };
                  void commit(saveExpense(s, expense), "Gasto guardado");
                }
                if (modal.kind === "wish")
                  void commit(
                    {
                      ...s,
                      wishes: [
                        ...s.wishes,
                        newWish(s, {
                          name: text("name"),
                          price: amount,
                          categoryId: text("categoryId"),
                          link: text("link"),
                          reason: text("reason"),
                        }),
                      ],
                    },
                    "Tu deseo está en reflexión",
                  );
                if (modal.kind === "category") {
                  const c: Category = {
                    id: modal.value?.id ?? uid(),
                    name: text("name"),
                    budget: Number(f.get("amount")),
                    color: text("color"),
                    essential: f.has("essential"),
                  };
                  void commit(
                    currentUpdate({
                      ...s,
                      categories: modal.value
                        ? s.categories.map((x) => (x.id === c.id ? c : x))
                        : [...s.categories, c],
                    }),
                  );
                }
                if (modal.kind === "recurring") {
                  const r: Recurring = {
                    id: modal.value?.id ?? uid(),
                    name: text("name"),
                    amount,
                    categoryId: text("categoryId"),
                    date: text("date"),
                    frequency: text("frequency") as Recurring["frequency"],
                    active: f.has("active"),
                  };
                  void commit({
                    ...s,
                    recurring: modal.value
                      ? s.recurring.map((x) => (x.id === r.id ? r : x))
                      : [...s.recurring, r],
                  });
                }
              }}
            >
              <label>
                {modal.kind === "expense"
                  ? "Monto (CLP)"
                  : modal.kind === "category"
                    ? "Presupuesto por ciclo (CLP)"
                    : "Precio / importe (CLP)"}
                <MoneyInput
                  className="amount-input"
                  name="amount"
                  aria-label="Monto en pesos"
                  min={modal.kind === "category" ? 0 : 1}
                  max="1000000000000"
                  placeholder="0"
                  defaultValue={
                    modal.kind === "expense"
                      ? modal.value?.amount
                      : modal.kind === "recurring"
                        ? modal.value?.amount
                        : modal.kind === "category"
                          ? modal.value?.budget
                          : undefined
                  }
                  required
                  autoFocus
                />
              </label>
              <label>
                {modal.kind === "expense" ? "Descripción" : "Nombre"}
                <input
                  name="name"
                  maxLength={150}
                  placeholder={
                    modal.kind === "wish"
                      ? "¿Qué te gustaría comprar?"
                      : "Un nombre para recordarlo"
                  }
                  required={modal.kind !== "expense"}
                  defaultValue={
                    modal.kind === "expense"
                      ? modal.value?.description
                      : modal.kind === "category" || modal.kind === "recurring"
                        ? modal.value?.name
                        : undefined
                  }
                />
              </label>
              {modal.kind !== "category" && (
                <label>
                  Categoría
                  <select
                    name="categoryId"
                    defaultValue={
                      modal.kind === "expense" || modal.kind === "recurring"
                        ? modal.value?.categoryId
                        : undefined
                    }
                    required
                  >
                    {s.categories
                      .filter(
                        (c) =>
                          !c.archived ||
                          ((modal.kind === "expense" ||
                            modal.kind === "recurring") &&
                            modal.value?.categoryId === c.id),
                      )
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                          {c.archived ? " (eliminada)" : ""}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {modal.kind === "expense" && (
                <>
                  <div className="form-grid">
                    <label>
                      Fecha
                      <input
                        name="date"
                        type="date"
                        defaultValue={modal.value?.date ?? today()}
                        required
                      />
                    </label>
                    <label>
                      Método de pago
                      <select
                        name="method"
                        defaultValue={modal.value?.method ?? "Débito"}
                      >
                        {[
                          "Débito",
                          "Crédito",
                          "Efectivo",
                          "Transferencia",
                          "Otro",
                        ].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <fieldset>
                    <legend>Tipo de compra</legend>
                    <label className="radio-label">
                      <input
                        type="radio"
                        name="impulsive"
                        value="no"
                        defaultChecked={!modal.value?.impulsive}
                      />{" "}
                      Planificada
                    </label>
                    <label className="radio-label">
                      <input
                        type="radio"
                        name="impulsive"
                        value="yes"
                        defaultChecked={modal.value?.impulsive}
                      />{" "}
                      Impulsiva
                    </label>
                  </fieldset>
                  <label>
                    Nota (opcional)
                    <textarea
                      name="note"
                      maxLength={2000}
                      defaultValue={modal.value?.note}
                    />
                  </label>
                </>
              )}
              {modal.kind === "wish" && (
                <>
                  <label>
                    Enlace (opcional)
                    <input
                      name="link"
                      type="url"
                      pattern="https?://.*"
                      placeholder="https://…"
                    />
                  </label>
                  <label>
                    ¿Por qué quieres comprarlo?
                    <textarea name="reason" maxLength={2000} required />
                  </label>
                  <p className="help">
                    Reflexión automática: {s.settings.reflection[0]} h /{" "}
                    {s.settings.reflection[1]} h / {s.settings.reflection[2]} h
                    / {s.settings.reflection[3]} h según el precio.
                  </p>
                </>
              )}
              {modal.kind === "category" && (
                <>
                  <label>
                    Color
                    <input
                      name="color"
                      type="color"
                      defaultValue={modal.value?.color ?? "#668bd0"}
                    />
                  </label>
                  <label className="radio-label">
                    <input
                      type="checkbox"
                      name="essential"
                      defaultChecked={!!modal.value?.essential}
                    />{" "}
                    Categoría esencial
                  </label>
                  <p className="help">
                    Protege su presupuesto restante para compras discrecionales.
                    Los recurrentes ya comprometidos se reservan una sola vez.
                  </p>
                </>
              )}
              {modal.kind === "recurring" && (
                <>
                  <label>
                    Primer cobro
                    <input
                      name="date"
                      type="date"
                      defaultValue={modal.value?.date ?? today()}
                      required
                    />
                  </label>
                  <label>
                    Frecuencia
                    <select
                      name="frequency"
                      defaultValue={modal.value?.frequency ?? "monthly"}
                    >
                      <option value="weekly">Semanal</option>
                      <option value="monthly">Mensual</option>
                      <option value="yearly">Anual</option>
                    </select>
                  </label>
                  <label className="radio-label">
                    <input
                      type="checkbox"
                      name="active"
                      defaultChecked={modal.value?.active ?? true}
                    />{" "}
                    Activo
                  </label>
                  <p className="help">
                    Editar el importe o la fecha cambia los próximos
                    compromisos; los gastos ya pagados se conservan.
                  </p>
                </>
              )}
              <button className="primary full" disabled={busy}>
                <Check size={18} />
                {busy
                  ? "Guardando…"
                  : modal.kind === "wish"
                    ? "Comenzar reflexión"
                    : "Guardar"}
              </button>
              {modal.kind === "expense" && modal.value && (
                <button
                  className="danger text-button full"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "¿Eliminar este movimiento? Su importe volverá a estar disponible. Si es recurrente, quedará pendiente de pago.",
                      )
                    )
                      void commit(
                        removeExpense(s, modal.value!.id),
                        "Movimiento eliminado",
                      );
                  }}
                >
                  <Trash2 size={16} /> Eliminar movimiento
                </button>
              )}
            </form>
          )}
        </Dialog>
      )}
      {importing && (
        <Dialog title="Restaurar respaldo" close={() => setImporting(null)}>
          <p>
            Este respaldo tiene{" "}
            <strong>{importing.expenses.length} movimientos</strong>,{" "}
            {importing.wishes.length} deseos y {importing.categories.length}{" "}
            categorías.
          </p>
          <p>
            Reemplazará los datos actuales. Primero descarga tu respaldo.
            Además, conservaremos una copia local del estado anterior para
            recuperarlo desde Ajustes.
          </p>
          <button className="secondary full" onClick={exportData}>
            <Download size={17} /> Respaldar mis datos actuales
          </button>
          <button
            className="primary full"
            disabled={busy}
            onClick={async () => {
              if (
                await commit(
                  { ...importing, revision: s.revision },
                  "Respaldo restaurado correctamente",
                  true,
                )
              )
                setImporting(null);
            }}
          >
            Confirmar restauración
          </button>
        </Dialog>
      )}
    </div>
  );
}
function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-CL", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(value + "T12:00:00Z"));
}
function countdown(value: string, now: Date) {
  const n = Math.ceil((Date.parse(value) - now.getTime()) / 1000);
  if (n <= 0) return "Lista para decidir";
  const d = Math.floor(n / 86400),
    h = Math.floor((n % 86400) / 3600),
    m = Math.floor((n % 3600) / 60);
  return d ? `${d} d ${h} h restantes` : `${h} h ${m} min ${n % 60} s`;
}
function Progress({ percent }: { percent: number }) {
  const color =
    percent > 100
      ? "#d55c62"
      : percent >= 90
        ? "#df8b44"
        : percent >= 70
          ? "#c6a249"
          : "#6ba58a";
  return (
    <div
      className="progress"
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={Math.max(100, Math.round(percent))}
      aria-label="Presupuesto utilizado"
    >
      <span
        style={{
          width: `${Math.min(100, Math.max(0, percent))}%`,
          background: color,
        }}
      />
    </div>
  );
}
function Empty({
  text,
  action,
  onClick,
}: {
  text: string;
  action: string;
  onClick: () => void;
}) {
  return (
    <div className="empty">
      <span>
        <Wallet size={24} />
      </span>
      <p>{text}</p>
      <button className="text-button" onClick={onClick}>
        <Plus size={16} />
        {action}
      </button>
    </div>
  );
}
function Payments({
  items,
  busy,
  pay,
}: {
  items: ReturnType<typeof occurrences>;
  busy: boolean;
  pay: (key: string) => void;
}) {
  return items.length ? (
    <div>
      {items.map((o) => (
        <div className="setting-row" key={o.key}>
          <span className="date-badge">{formatDate(o.date)}</span>
          <div className="grow">
            <strong>{o.recurring.name}</strong>
            <small>
              {o.date < today()
                ? "Vencido"
                : o.date === today()
                  ? "Hoy"
                  : "Próximo cobro"}
            </small>
          </div>
          <strong>{money(o.recurring.amount)}</strong>
          <button
            className="icon-button"
            disabled={busy || o.date > today()}
            title={
              o.date > today() ? "Disponible el día de cobro" : "Marcar pagado"
            }
            aria-label={`Pagar ${o.recurring.name} ${o.date}`}
            onClick={() => pay(o.key)}
          >
            <Check size={18} />
          </button>
        </div>
      ))}
    </div>
  ) : (
    <p className="empty-text">
      Sin cobros pendientes. Un poco más de tranquilidad.
    </p>
  );
}
function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const all = ref.current?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),input:not(:disabled),select,textarea,a[href]",
        );
        if (!all?.length) return;
        const first = all[0],
          last = all[all.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    ref.current
      ?.querySelector<HTMLElement>("[autofocus],input,button")
      ?.focus();
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={ref}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className="modal-heading">
          <h2 id="modal-title">{title}</h2>
          <button className="icon-button" onClick={close} aria-label="Cerrar">
            <X />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
function Review({
  wish: w,
  s,
  now,
  busy,
  action,
}: {
  wish: Wish;
  s: State;
  now: Date;
  busy: boolean;
  action: (action: "buy" | "discard" | "postpone", bypass?: boolean) => void;
}) {
  const b = budget(s),
    c = b.categories.find((c) => c.id === w.categoryId),
    early = Date.parse(w.readyAt) > now.getTime();
  const impact = simulatePurchase(s, w.price, w.categoryId);
  const [bypass, setBypass] = useState(false);
  return (
    <>
      <span className="chip">
        <Clock3 size={14} />
        {countdown(w.readyAt, now)}
      </span>
      <h3 className="review-name">{w.name}</h3>
      <div className="review-price">{money(w.price)}</div>
      <p>{w.reason}</p>
      {w.link && (
        <a
          className="text-button"
          href={w.link}
          target="_blank"
          rel="noopener noreferrer"
        >
          Ver producto
        </a>
      )}
      <div className="impact">
        <div>
          <span>Disponible en la categoría</span>
          <strong>{money(c?.left ?? 0)}</strong>
        </div>
        <div>
          <span>Categoría después de comprar</span>
          <strong>{money((c?.left ?? 0) - w.price)}</strong>
        </div>
        <div>
          <span>Disponible total después</span>
          <strong>{money(b.available - w.price)}</strong>
        </div>
        <div>
          <span>Libre después de compromisos</span>
          <strong>{money(b.free - w.price)}</strong>
        </div>
        <div>
          <span>Esenciales protegidos después</span>
          <strong>{money(impact.after.protectedAmount)}</strong>
        </div>
        <div>
          <span>Para compras discrecionales después</span>
          <strong>{money(impact.after.discretionary)}</strong>
        </div>
        <div>
          <span>Parte del ingreso del ciclo</span>
          <strong>
            {b.income ? Math.round((w.price / b.income) * 100) : "∞"}%
          </strong>
        </div>
      </div>
      {(impact.compromises || b.fast) && (
        <p className="gentle-warning">
          Esta compra puede reducir el margen para el resto del ciclo. Revisa
          tus pagos y necesidades antes de decidir.
        </p>
      )}
      <div className="questions">
        {questions.map((q) => (
          <label key={q}>
            <input type="checkbox" />
            {q}
          </label>
        ))}
      </div>
      {early && s.settings.strictReflection ? (
        <p className="gentle-warning">
          Modo estricto activo. Podrás confirmar cuando termine el período.
          También puedes posponer o descartar.
        </p>
      ) : early && !bypass ? (
        <button className="secondary full" onClick={() => setBypass(true)}>
          Decidir antes de terminar el período
        </button>
      ) : (
        <>
          {early && (
            <p className="gentle-warning">
              Vas a omitir la reflexión. Se registrará como compra impulsiva.
              Puedes decidir libremente.
            </p>
          )}
          <button
            className="primary full"
            disabled={busy || w.status !== "pending"}
            onClick={() => action("buy", early && bypass)}
          >
            {early ? "Confirmar compra impulsiva" : "Confirmar compra"}
          </button>
        </>
      )}
      <div className="button-row">
        <button
          className="secondary"
          disabled={busy}
          onClick={() => action("postpone")}
        >
          Posponer decisión
        </button>
        <button
          className="text-button"
          disabled={busy}
          onClick={() => action("discard")}
        >
          Descartar compra
        </button>
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .catch(() => console.warn("No se pudo activar el modo sin conexión."));
  });
