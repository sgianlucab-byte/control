import { test, expect, type Locator, type Page } from "@playwright/test";
async function openExpense(page: Page) {
  await page.goto("/");
  await page
    .getByRole("button", { name: /Registrar gasto rápido|^Registrar gasto$/ })
    .filter({ visible: true })
    .first()
    .click();
  return page.getByLabel("Monto en pesos");
}
async function select(input: Locator, start: number, end = start) {
  await input.evaluate(
    (el, p) => {
      const field = el as HTMLInputElement;
      field.focus();
      field.setSelectionRange(p[0], p[1]);
    },
    [start, end],
  );
}
async function paste(input: Locator, text: string) {
  await input.evaluate((el, text) => {
    const data = new DataTransfer();
    data.setData("text/plain", text);
    el.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: data,
      }),
    );
  }, text);
}
test("formato vivo, inserción intermedia, selección y borrado junto a puntos", async ({
  page,
}) => {
  const input = await openExpense(page);
  await expect(input).toHaveAttribute("type", "text");
  await expect(input).toHaveAttribute("inputmode", "numeric");
  await input.pressSequentially("30000");
  await expect(input).toHaveValue("$30.000");
  await expect(input).toBeFocused();
  await select(input, 3);
  await input.press("5");
  await expect(input).toHaveValue("$305.000");
  expect(
    await input.evaluate((el) => (el as HTMLInputElement).selectionStart),
  ).toBe(4);
  await input.press("Backspace");
  await expect(input).toHaveValue("$30.000");
  expect(
    await input.evaluate((el) => (el as HTMLInputElement).selectionStart),
  ).toBe(3);
  await select(input, 4);
  await input.press("Backspace");
  await expect(input).toHaveValue("$3.000");
  expect(
    await input.evaluate((el) => (el as HTMLInputElement).selectionStart),
  ).toBe(2);
  await input.fill("30000");
  await select(input, 3);
  await input.press("Delete");
  await expect(input).toHaveValue("$3.000");
  await input.fill("30000");
  await select(input, 4);
  await input.evaluate((el) =>
    el.dispatchEvent(
      new InputEvent("beforeinput", {
        bubbles: true,
        cancelable: true,
        inputType: "deleteContentBackward",
      }),
    ),
  );
  await expect(input).toHaveValue("$3.000");
  await input.fill("1234567");
  await select(input, 2, 6);
  await input.press("9");
  await expect(input).toHaveValue("$19.567");
  expect(
    await input.evaluate((el) => (el as HTMLInputElement).selectionStart),
  ).toBe(3);
  await input.fill("3");
  await input.press("End");
  await input.press("Backspace");
  await expect(input).toHaveValue("");
  await input.pressSequentially("00030");
  await expect(input).toHaveValue("$30");
});
test("pegado CLP e internacional, fracciones bloqueadas y límite entero", async ({
  page,
}) => {
  const input = await openExpense(page);
  await paste(input, "CLP $30.000,00");
  await expect(input).toHaveValue("$30.000");
  await select(input, 1, 7);
  await paste(input, "45,000.00");
  await expect(input).toHaveValue("$45.000");
  await select(input, 3);
  await paste(input, "9");
  await expect(input).toHaveValue("$459.000");
  expect(
    await input.evaluate((el) => (el as HTMLInputElement).selectionStart),
  ).toBe(4);
  await paste(input, "30,50");
  await expect(input).toHaveValue("$459.000");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await input.fill("30000");
  await expect(input).not.toHaveAttribute("aria-invalid", "true");
  await input.press(",");
  await input.press(".");
  await expect(input).toHaveValue("$30.000");
  await input.fill("1000000000001");
  expect(
    await input.evaluate((el) => (el as HTMLInputElement).checkValidity()),
  ).toBe(false);
  await input.fill("");
  expect(
    await input.evaluate((el) => (el as HTMLInputElement).checkValidity()),
  ).toBe(false);
});
test("gasto e IndexedDB conservan números enteros y edición formateada", async ({
  page,
}) => {
  const input = await openExpense(page);
  await input.pressSequentially("30000");
  await page
    .getByLabel("Descripción", { exact: true })
    .fill("Moneda con formato");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Gasto guardado");
  await page.reload();
  await expect(page.locator(".balance-card h2")).toContainText("470.000");
  await page.getByRole("button", { name: "Editar Moneda con formato" }).click();
  await expect(page.getByLabel("Monto en pesos")).toHaveValue("$30.000");
  const data = await page.evaluate(
    async () =>
      new Promise<any>((resolve, reject) => {
        const r = indexedDB.open("control-local", 1);
        r.onsuccess = () => {
          const db = r.result,
            tx = db.transaction("state"),
            get = tx.objectStore("state").get("main");
          get.onsuccess = () => {
            db.close();
            resolve(get.result);
          };
          get.onerror = () => reject(get.error);
        };
      }),
  );
  expect(data.expenses[0].amount).toBe(30000);
  expect(typeof data.expenses[0].amount).toBe("number");
});
test("todos los formularios monetarios mantienen valores y validación", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Configurar saldo inicial", exact: true })
    .click();
  await page.getByLabel("Importe del saldo").fill("200000");
  await expect(page.getByLabel("Importe del saldo")).toHaveValue("$200.000");
  await page.getByRole("button", { name: "Establecer saldo inicial" }).click();
  await expect(page.locator(".balance-card h2")).toContainText("200.000");
  const nav = async (name: string) =>
    page
      .locator("nav:visible")
      .getByRole("button", { name: new RegExp("^" + name) })
      .click();
  await nav("Movimientos");
  await page
    .getByRole("button", { name: "Ingreso extraordinario", exact: true })
    .click();
  await page.getByLabel("Importe del saldo").fill("30000");
  await page.getByLabel("Descripción", { exact: true }).fill("Ingreso CLP");
  await page.getByRole("button", { name: "Guardar cambio de saldo" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Ajustar saldo", exact: true })
    .click();
  await page.getByLabel("Importe del saldo").fill("5000");
  await page.getByLabel("Descripción", { exact: true }).fill("Ajuste CLP");
  await page.getByLabel("Tipo de ajuste").selectOption("decrease");
  await page.getByRole("button", { name: "Guardar cambio de saldo" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await nav("Ajustes");
  await expect(
    page.getByLabel("Ingreso mensual (CLP)", { exact: true }),
  ).toHaveValue("$500.000");
  await page
    .getByLabel("Ingreso mensual (CLP)", { exact: true })
    .fill("600000");
  await page
    .getByRole("button", { name: "Guardar presupuesto", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Cambios guardados");
  await page.getByRole("button", { name: "Editar categoría Bencina" }).click();
  await expect(page.getByLabel("Monto en pesos")).toHaveValue("$100.000");
  await page.getByLabel("Monto en pesos").fill("150000");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Añadir", exact: true }).click();
  await page.getByLabel("Monto en pesos").fill("12000");
  await page.getByLabel("Nombre", { exact: true }).fill("Recurrente CLP");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await nav("Antes de comprar");
  await page
    .getByRole("button", { name: /Añadir deseo|Añadir un deseo/ })
    .filter({ visible: true })
    .first()
    .click();
  await page.getByLabel("Monto en pesos").fill("45000");
  await page.getByLabel("Nombre", { exact: true }).fill("Deseo CLP");
  await page.getByLabel("¿Por qué quieres comprarlo?").fill("Pensarlo");
  await page.getByRole("button", { name: "Comenzar reflexión" }).click();
  await expect(page.locator(".wish-price")).toContainText("45.000");
  await page
    .getByRole("button", { name: "Simular una compra", exact: true })
    .click();
  const simulation = page.getByLabel("Precio de la compra (CLP)");
  await simulation.pressSequentially("30000");
  await expect(simulation).toHaveValue("$30.000");
  await expect(page.locator(".simulator .impact")).toContainText("$295.000");
  await select(simulation, 3);
  await simulation.press("5");
  await expect(simulation).toHaveValue("$305.000");
  expect(
    await simulation.evaluate((el) => (el as HTMLInputElement).selectionStart),
  ).toBe(4);
});
