import { test, expect } from "@playwright/test";
test("recurrentes, categorías, respaldo validado y tema oscuro", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Tu dinero, en calma." }),
  ).toBeVisible();
  await page.screenshot({
    path: `test-results/${info.project.name}-inicio.png`,
    fullPage: true,
  });
  await page
    .locator("nav:visible")
    .getByRole("button", { name: "Ajustes", exact: true })
    .click();
  await page.getByRole("button", { name: "Crear categoría" }).click();
  await page.getByLabel("Monto en pesos").fill("25000");
  await page.getByLabel("Nombre", { exact: true }).fill("Mascotas");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByText("Mascotas", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Añadir", exact: true }).click();
  await page.getByLabel("Monto en pesos").fill("8000");
  await page.getByLabel("Nombre", { exact: true }).fill("Música");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Cambios guardados");
  const pay = page.getByRole("button", { name: /^Pagar Música/ }).first();
  await pay.click();
  await expect(page.getByRole("status")).toContainText("Cobro registrado");
  await page.getByRole("button", { name: "Oscuro", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar JSON" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  await page.locator("input[type=file]").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"app":"Control","data":{"version":99}}'),
  });
  await expect(page.getByRole("alert")).toBeVisible();
  await page.locator("input[type=file]").setInputFiles(path!);
  await expect(page.getByRole("dialog")).toContainText("1 movimientos");
  await page.getByRole("button", { name: "Confirmar restauración" }).click();
  await expect(page.getByRole("status")).toContainText("Respaldo restaurado");
  await page
    .locator("nav:visible")
    .getByRole("button", { name: "Inicio", exact: true })
    .click();
  await expect(page.locator(".balance-card h2")).toContainText("492.000");
  await page
    .locator("nav:visible")
    .getByRole("button", { name: "Estadísticas", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Evolución mensual" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/${info.project.name}-estadisticas-oscuro.png`,
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("descartar una compra no modifica el saldo", async ({ page }) => {
  await page.goto("/");
  await page
    .locator("nav:visible")
    .getByRole("button", { name: "Antes de comprar" })
    .click();
  await page
    .getByRole("button", { name: /Añadir deseo|Añadir un deseo/ })
    .filter({ visible: true })
    .first()
    .click();
  await page.getByLabel("Monto en pesos").fill("70000");
  await page.getByLabel("Nombre", { exact: true }).fill("Audífonos");
  await page.getByLabel("¿Por qué quieres comprarlo?").fill("Están en oferta");
  await page.getByRole("button", { name: "Comenzar reflexión" }).click();
  await page.getByRole("button", { name: "Revisar", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("6 d");
  await page
    .getByRole("button", { name: "Descartar compra", exact: true })
    .click();
  await expect(page.locator(".avoided strong")).toContainText("70.000");
  await page
    .locator("nav:visible")
    .getByRole("button", { name: "Inicio", exact: true })
    .click();
  await expect(page.locator(".balance-card h2")).toContainText("500.000");
});
