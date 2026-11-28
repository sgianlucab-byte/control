import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import {
  initialState,
  rememberCycle,
  today,
  addDays,
  newWish,
  type State,
} from "../src/domain";

async function navigate(page: Page, name: string) {
  await page
    .locator("nav:visible")
    .getByRole("button", { name, exact: true })
    .click();
}
async function seed(page: Page, state: State) {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Tu dinero, en calma." }),
  ).toBeVisible();
  await page.evaluate(async (state) => {
    await new Promise<void>((resolve, reject) => {
      const r = indexedDB.open("control-local", 1);
      r.onsuccess = () => {
        const db = r.result;
        const tx = db.transaction("state", "readwrite");
        tx.objectStore("state").put(state, "main");
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      r.onerror = () => reject(r.error);
    });
  }, state);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Tu dinero, en calma." }),
  ).toBeVisible();
}
async function contrastFailures(page: Page) {
  return page.evaluate(() => {
    const rgb = (v: string) => {
      const m = v.match(/[\d.]+/g);
      return m ? m.map(Number) : [0, 0, 0];
    };
    const luminance = (rgb: number[]) =>
      rgb
        .slice(0, 3)
        .map((n) => {
          const v = n / 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        })
        .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
    const blend = (fg: number[], bg: number[]) =>
      fg
        .slice(0, 3)
        .map((v, i) => v * (fg[3] ?? 1) + bg[i] * (1 - (fg[3] ?? 1)));
    const background = (el: Element | null): number[] => {
      if (!el) return [255, 255, 255];
      const value = rgb(getComputedStyle(el).backgroundColor);
      return blend(value, background(el.parentElement));
    };
    const failures: string[] = [];
    for (const el of document.querySelectorAll(
      "main *, .topbar *, nav button, nav button span, .quick-add, .modal *",
    )) {
      if (
        !Array.from(el.childNodes).some(
          (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
        )
      )
        continue;
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (
        !rect.width ||
        !rect.height ||
        style.visibility === "hidden" ||
        rect.bottom < 0 ||
        rect.top >= innerHeight
      )
        continue;
      if (rect.top >= innerHeight - 134 && !el.closest("nav,.quick-add,.modal"))
        continue;
      if ((el as HTMLButtonElement).disabled) continue;
      const color = blend(rgb(style.color), background(el));
      const a = luminance(color),
        b = luminance(background(el));
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const large =
        parseFloat(style.fontSize) >= 24 ||
        (parseFloat(style.fontSize) >= 18.66 &&
          Number(style.fontWeight) >= 700);
      if (ratio < (large ? 3 : 4.5))
        failures.push(
          `${el.className || el.tagName}: ${el.textContent?.trim().slice(0, 60)} (${ratio.toFixed(2)})`,
        );
    }
    return failures;
  });
}

test("cinco secciones a 420 × 912, ambos temas, contraste y dock sin superposición", async ({
  page,
}, info) => {
  let s = initialState();
  s.settings.setupComplete = true;
  s.categories[0].essential = true;
  s.settings.cycleDay = 15;
  s.expenses = [
    {
      id: "sample-fuel",
      amount: 22000,
      categoryId: "category-0",
      date: today(),
      description: "Bencina de la semana",
      method: "Débito",
      impulsive: false,
      note: "",
    },
    {
      id: "sample-game",
      amount: 14000,
      categoryId: "category-1",
      date: today(),
      description: "Juego en oferta",
      method: "Débito",
      impulsive: true,
      note: "",
    },
  ];
  s.wishes = [
    newWish(s, {
      name: "Audífonos inalámbricos",
      price: 45000,
      categoryId: "category-1",
      reason: "Para escuchar música en mis trayectos",
      link: "",
    }),
  ];
  s.recurring = [
    {
      id: "sample-sub",
      name: "Suscripción de música",
      amount: 6000,
      categoryId: "category-3",
      date: addDays(today(), -3),
      frequency: "monthly",
      active: true,
    },
  ];
  s = rememberCycle(s);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await seed(page, s);
  await mkdir("artifacts/v1.1", { recursive: true });
  for (const theme of ["Claro", "Oscuro"]) {
    await navigate(page, "Ajustes");
    await page.getByRole("button", { name: theme, exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      theme === "Claro" ? "light" : "dark",
    );
    for (const [name, slug] of [
      ["Inicio", "inicio"],
      ["Movimientos", "movimientos"],
      ["Antes de comprar", "antes-de-comprar"],
      ["Estadísticas", "estadisticas"],
      ["Ajustes", "ajustes"],
    ]) {
      await navigate(page, name);
      await page.emulateMedia({ reducedMotion: "reduce" });
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            document.querySelector(".main-shell")!.scrollWidth <=
              document.querySelector(".main-shell")!.clientWidth,
        ),
      ).toBe(true);
      const dock = await page.locator(".quick-add").boundingBox(),
        content = await page.locator(".main-shell").boundingBox();
      expect(dock!.y).toBeGreaterThanOrEqual(content!.y + content!.height);
      expect(
        await page
          .locator(".bottom-nav button span")
          .first()
          .evaluate((e) => parseFloat(getComputedStyle(e).fontSize)),
      ).toBeGreaterThanOrEqual(12);
      expect(await contrastFailures(page)).toEqual([]);
      if (name === "Inicio") {
        for (const selector of [".balance-card h2", ".daily strong"])
          for (const el of await page.locator(selector).all()) {
            const rect = await el.boundingBox();
            expect(rect!.y + rect!.height).toBeLessThan(content!.height);
          }
        const reflection = await page
            .locator(".dashboard-reflection")
            .boundingBox(),
          categories = await page.locator(".category-grid").boundingBox();
        expect(reflection!.y).toBeLessThan(categories!.y);
      }
      await page.screenshot({
        scale: "css",
        path: `artifacts/v1.1/${info.project.name}-${theme === "Claro" ? "claro" : "oscuro"}-${slug}-420x912.png`,
      });
      const positions = await page
        .locator(".main-shell")
        .evaluate((el) =>
          Array.from(
            { length: Math.ceil(el.scrollHeight / el.clientHeight) },
            (_, i) => i * el.clientHeight,
          ),
        );
      for (const position of positions) {
        await page
          .locator(".main-shell")
          .evaluate((el, y) => (el.scrollTop = y), position);
        expect(await contrastFailures(page)).toEqual([]);
      }
    }
  }
  expect(errors).toEqual([]);
});

test("tema del sistema, anchuras móviles y persistencia del saldo sin conexión", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await navigate(page, "Ajustes");
  await page.getByRole("button", { name: "Sistema", exact: true }).click();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  for (const width of [320, 375, 420]) {
    await page.setViewportSize({ width, height: 912 });
    for (const section of [
      "Inicio",
      "Movimientos",
      "Antes de comprar",
      "Estadísticas",
      "Ajustes",
    ]) {
      await navigate(page, section);
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            document.querySelector(".main-shell")!.scrollWidth <=
              document.querySelector(".main-shell")!.clientWidth,
        ),
      ).toBe(true);
    }
  }
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Tu dinero, en calma." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Configurar saldo inicial", exact: true })
    .click();
  await page.getByLabel("Importe del saldo").fill("90000");
  await page.getByRole("button", { name: "Establecer saldo inicial" }).click();
  await expect(page.locator(".balance-card h2")).toContainText("90.000");
  await page.reload();
  await expect(page.locator(".balance-card h2")).toContainText("90.000");
});

test("datos v1 conservados, saldo inicial, ingresos y ajustes sin consumo artificial", async ({
  page,
}) => {
  let legacy = initialState();
  legacy.expenses = [
    {
      id: "legacy-expense",
      amount: 10000,
      categoryId: "category-0",
      date: today(),
      description: "Gasto de versión anterior",
      method: "Débito",
      impulsive: false,
      note: "No borrar",
    },
  ];
  legacy = rememberCycle(legacy);
  await seed(page, legacy);
  await page
    .getByRole("button", { name: "Configurar saldo inicial", exact: true })
    .click();
  await page.getByLabel("Importe del saldo").fill("180000");
  await page.getByRole("button", { name: "Establecer saldo inicial" }).click();
  await expect(page.locator(".balance-card h2")).toContainText("180.000");
  await navigate(page, "Movimientos");
  await expect(
    page.getByText("Gasto de versión anterior", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Ingreso extraordinario", exact: true })
    .click();
  await page.getByLabel("Importe del saldo").fill("50000");
  await page.getByLabel("Descripción", { exact: true }).fill("Venta ocasional");
  await page.getByRole("button", { name: "Guardar cambio de saldo" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Cambio de saldo guardado",
  );
  await page
    .getByRole("button", { name: "Ajustar saldo", exact: true })
    .click();
  await page.getByLabel("Importe del saldo").fill("5000");
  await page
    .getByLabel("Descripción", { exact: true })
    .fill("Corrección de efectivo");
  await page.getByLabel("Tipo de ajuste").selectOption("decrease");
  await page.getByRole("button", { name: "Guardar cambio de saldo" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Cambio de saldo guardado",
  );
  await page.reload();
  await expect(page.locator(".balance-card h2")).toContainText("225.000");
  await navigate(page, "Estadísticas");
  await expect(page.getByText("Total del mes").locator("..")).toContainText(
    "10.000",
  );
  await expect(
    page.getByText("Compras impulsivas", { exact: true }).locator(".."),
  ).toContainText("$0");
  await navigate(page, "Movimientos");
  await page
    .getByRole("button", { name: "Editar saldo Venta ocasional" })
    .click();
  await page.getByLabel("Importe del saldo").fill("60000");
  await page.getByRole("button", { name: "Guardar cambio de saldo" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Cambio de saldo guardado",
  );
  await navigate(page, "Inicio");
  await expect(page.locator(".balance-card h2")).toContainText("235.000");
});

test("simulación no registra gastos y el modo estricto no permite omitir", async ({
  page,
}) => {
  await page.goto("/");
  await navigate(page, "Ajustes");
  await page.getByRole("button", { name: "Editar categoría Bencina" }).click();
  await page.getByLabel("Categoría esencial", { exact: true }).check();
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Cambios guardados");
  await page.getByLabel("Modo de reflexión estricto").check();
  await expect(page.getByRole("status")).toContainText("Cambios guardados");
  await navigate(page, "Inicio");
  await page
    .getByRole("button", { name: "Simular una compra", exact: true })
    .click();
  await page.getByLabel("Precio de la compra (CLP)").fill("50000");
  await page
    .getByLabel("Categoría de la simulación")
    .selectOption("category-1");
  await expect(page.getByRole("dialog")).toContainText("$350.000");
  await page.getByRole("button", { name: "Cerrar", exact: true }).click();
  await expect(page.locator(".balance-card h2")).toContainText("500.000");
  await navigate(page, "Antes de comprar");
  await page
    .getByRole("button", { name: "Añadir un deseo", exact: true })
    .click();
  await page.getByLabel("Monto en pesos").fill("50000");
  await page.getByLabel("Nombre", { exact: true }).fill("Compra en reflexión");
  await page.getByLabel("¿Por qué quieres comprarlo?").fill("Quiero pensarlo");
  await page.getByRole("button", { name: "Comenzar reflexión" }).click();
  await page.getByRole("button", { name: "Revisar", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Modo estricto activo");
  await expect(
    page.getByRole("button", { name: "Decidir antes de terminar el período" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Descartar compra", exact: true })
    .click();
  await navigate(page, "Inicio");
  await expect(page.locator(".balance-card h2")).toContainText("500.000");
});

test("estadísticas vacías, mes y ciclo; recurrente vencido se paga una vez hoy", async ({
  page,
}) => {
  let s = initialState();
  s.settings.cycleDay = 15;
  s.settings.setupComplete = true;
  const current = today(),
    prior = current.slice(0, 8) + "01";
  s.expenses = [
    {
      id: "prior-cycle",
      amount: 20000,
      date: prior,
      categoryId: "category-0",
      description: "Ciclo anterior",
      method: "Otro",
      impulsive: false,
      note: "",
    },
  ];
  s.recurring = [
    {
      id: "overdue",
      name: "Cobro vencido",
      amount: 5000,
      date: addDays(current, -40),
      categoryId: "category-3",
      frequency: "yearly",
      active: true,
    },
  ];
  s = rememberCycle(s);
  await seed(page, s);
  await expect(page.getByText("Cobro vencido", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Pagar Cobro vencido/ }).click();
  await expect(page.getByRole("status")).toContainText("Cobro registrado");
  await expect(
    page.getByRole("button", { name: /^Pagar Cobro vencido/ }),
  ).toHaveCount(0);
  await expect(page.locator(".balance-card h2")).toContainText("495.000");
  await navigate(page, "Estadísticas");
  await expect(page.getByText("Total del mes").locator("..")).toContainText(
    "25.000",
  );
  await page.getByLabel("Analizar por", { exact: true }).selectOption("cycle");
  await expect(page.getByText("Total del ciclo").locator("..")).toContainText(
    "5.000",
  );
  await page
    .getByLabel("Analizar por", { exact: true })
    .selectOption("calendar");
  await page.getByLabel("Mes del análisis").fill("2020-01");
  await expect(page.getByRole("status")).toContainText("Sin datos de consumo");
  await expect(
    page
      .getByText("Compras planificadas", { exact: true })
      .first()
      .locator(".."),
  ).toContainText("—");
});
