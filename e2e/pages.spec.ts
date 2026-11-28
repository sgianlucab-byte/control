import { test, expect } from "@playwright/test";
const base = process.env.TEST_PAGES_PATH || "/control/";
test("PWA bajo ruta de Pages, iconos, modo offline y actualización conserva IndexedDB", async ({
  page,
  context,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base);
  await expect(
    page.getByRole("heading", { name: "Tu dinero, en calma." }),
  ).toBeVisible();
  const manifestResponse = await request.get(base + "manifest.webmanifest");
  expect(manifestResponse.ok()).toBe(true);
  const manifest = await manifestResponse.json();
  expect(manifest.scope).toBe("./");
  expect(manifest.start_url).toBe("./");
  expect(manifest.display).toBe("standalone");
  for (const icon of manifest.icons) {
    const r = await request.get(
      new URL(icon.src, "http://127.0.0.1:4175" + base).href,
    );
    expect(r.ok()).toBe(true);
    expect(r.headers()["content-type"]).toContain("image/png");
  }
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await page.getByRole("button", { name: "Registrar gasto rápido" }).click();
  await page.getByLabel("Monto en pesos").fill("30000");
  await page
    .getByLabel("Descripción", { exact: true })
    .fill("Prueba de actualización");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Gasto guardado");
  const previous = await page.evaluate(async () => {
    await caches.open("otra-app-no-eliminar");
    return new Promise<any>((resolve, reject) => {
      const r = indexedDB.open("control-local", 1);
      r.onsuccess = () => {
        const db = r.result,
          tx = db.transaction("state"),
          g = tx.objectStore("state").get("main");
        g.onsuccess = () => {
          db.close();
          resolve(g.result);
        };
        g.onerror = () => reject(g.error);
      };
    });
  });
  await request.post("/__test/update");
  await page.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration();
    await r!.update();
  });
  await expect
    .poll(() =>
      page.evaluate(
        async () =>
          !!(await navigator.serviceWorker.getRegistration())?.waiting,
      ),
    )
    .toBe(true);
  await page.close();
  const updated = await context.newPage();
  await updated.goto(base);
  await expect(
    updated.getByText("Prueba de actualización", { exact: true }),
  ).toBeVisible();
  const after = await updated.evaluate(
    async () =>
      new Promise<any>((resolve, reject) => {
        const r = indexedDB.open("control-local", 1);
        r.onsuccess = () => {
          const db = r.result,
            tx = db.transaction("state"),
            g = tx.objectStore("state").get("main");
          g.onsuccess = () => {
            db.close();
            resolve(g.result);
          };
          g.onerror = () => reject(g.error);
        };
      }),
  );
  expect(after).toEqual(previous);
  expect(await updated.evaluate(() => caches.has("otra-app-no-eliminar"))).toBe(
    true,
  );
  await context.setOffline(true);
  await updated.reload();
  await expect(
    updated.getByText("Prueba de actualización", { exact: true }),
  ).toBeVisible();
  await expect(updated.locator(".balance-card h2")).toContainText("470.000");
  expect(errors).toEqual([]);
});
