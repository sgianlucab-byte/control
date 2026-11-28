import { test, expect } from "@playwright/test";
test("registra, persiste, edita y elimina un gasto con pantalla adaptable", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Tu dinero, en calma." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: /Registrar gasto rápido|^Registrar gasto$/ })
    .filter({ visible: true })
    .first()
    .click();
  await page.getByLabel("Monto en pesos").fill("15000");
  await page
    .getByLabel("Descripción", { exact: true })
    .fill("Prueba de bencina");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Gasto guardado");
  await page.reload();
  await expect(
    page.getByText("Prueba de bencina", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".balance-card h2")).toContainText("485.000");
  await page.getByRole("button", { name: "Editar Prueba de bencina" }).click();
  await page.getByLabel("Monto en pesos").fill("20000");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.locator(".balance-card h2")).toContainText("480.000");
  await page.getByRole("button", { name: "Editar Prueba de bencina" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Eliminar movimiento", exact: true })
    .click();
  await expect(page.locator(".balance-card h2")).toContainText("500.000");
});
test("reflexión con confirmación adicional y prevención de duplicados", async ({
  page,
}) => {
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
  await page.getByLabel("Monto en pesos").fill("35000");
  await page.getByLabel("Nombre", { exact: true }).fill("Un juego");
  await page
    .getByLabel("¿Por qué quieres comprarlo?")
    .fill("Para jugar con amigos");
  await page.getByRole("button", { name: "Comenzar reflexión" }).click();
  await page.getByRole("button", { name: "Revisar", exact: true }).click();
  await expect(
    page.getByText("Confirmar compra", { exact: true }),
  ).not.toBeVisible();
  await page
    .getByRole("button", { name: "Decidir antes de terminar el período" })
    .click();
  await page
    .getByRole("button", { name: "Confirmar compra impulsiva", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Compra registrada");
  await page.reload();
  await page
    .locator("nav:visible")
    .getByRole("button", { name: "Antes de comprar" })
    .click();
  await expect(
    page.getByText("Compra confirmada · Período omitido"),
  ).toBeVisible();
});
test("PWA instalada en caché funciona y persiste sin conexión", async ({
  page,
  context,
}) => {
  await page.goto("/");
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
    .getByRole("button", { name: /Registrar gasto rápido|^Registrar gasto$/ })
    .filter({ visible: true })
    .first()
    .click();
  await page.getByLabel("Monto en pesos").fill("9000");
  await page.getByLabel("Descripción", { exact: true }).fill("Gasto offline");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Gasto guardado");
  await page.reload();
  await expect(page.getByText("Gasto offline", { exact: true })).toBeVisible();
  await expect(page.locator(".balance-card h2")).toContainText("491.000");
});
