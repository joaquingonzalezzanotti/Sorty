const { test, expect } = require("@playwright/test");

test.describe("Participantes - escritorio", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("agregar, editar y eliminar mantiene un solo administrador y actualiza exclusiones", async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByText("Agregá nombre, email y marcá un Administrador")).toBeVisible();

    const addBtn = page.locator("#participant-form button[type='submit']");

    await page.fill("#name", "Alice");
    await page.fill("#email", "alice@example.com");
    await page.locator("#admin-wrapper").click();
    await addBtn.click();

    const rows = page.locator("#participants-body tr");
    await expect(rows).toHaveCount(1);
    await expect(rows.nth(0).locator('input[type="radio"]')).toBeChecked();

    await page.fill("#name", "Bob");
    await page.fill("#email", "bob@example.com");
    await addBtn.click();
    await expect(rows).toHaveCount(2);

    // Configurar una exclusion mutua y luego colapsar la seccion.
    await page.locator("#toggle-exclusions").click();
    await page.selectOption("#ex-from", { label: "Alice" });
    await page.selectOption("#ex-to", { label: "Bob" });
    await page.locator("#ex-mutual").check();
    await page.locator("#exclusion-form button[type='submit']").click();
    await expect(page.locator("#exclusions-list .chip")).toHaveCount(2);
    await page.locator("#toggle-exclusions").click();
    await expect(page.locator("#exclusions-content")).toHaveClass(/hidden/);

    // Editar segundo: debe actualizar badges sin reabrir la seccion colapsada.
    await rows.nth(1).getByRole("button", { name: "Editar" }).click();
    await expect(page.locator("#name")).toHaveValue("Bob");
    await page.fill("#name", "Bob Updated");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(rows.nth(1)).toContainText("Bob Updated");
    await expect(page.locator("#exclusions-content")).toHaveClass(/hidden/);
    await page.locator("#toggle-exclusions").click();
    await expect(page.locator("#exclusions-list")).toContainText("Bob Updated");

    // Eliminar segundo.
    await rows.nth(1).getByRole("button", { name: "Eliminar" }).click();
    await expect(rows).toHaveCount(1);
    await expect(rows.nth(0)).toContainText("Alice");
  });
});

test.describe("Participantes - mobile", () => {
  test.use({ viewport: { width: 430, height: 900 } });

  test("muestra iconos de editar y eliminar en modo mobile", async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByText("Agregá nombre, email y marcá un Administrador")).toBeVisible();

    const addBtn = page.locator("#participant-form button[type='submit']");

    await page.fill("#name", "Mobile One");
    await page.fill("#email", "one@example.com");
    await page.locator("#admin-wrapper").click();
    await addBtn.click();

    await page.fill("#name", "Mobile Two");
    await page.fill("#email", "two@example.com");
    await addBtn.click();

    const actions = page.locator("#participants-body .table-actions .table-btn.icon");
    await expect(actions).toHaveCount(4);
    await expect(actions.nth(0)).toBeVisible();
    await expect(actions.nth(1)).toBeVisible();
  });
});

test.describe("Reglas de sorteo", () => {
  test("requiere minimo tres participantes y permite nota opcional y calendario", async ({ page }) => {
    await page.goto("/app");
    const addBtn = page.locator("#participant-form button[type='submit']");
    await page.fill("#name", "Uno");
    await page.fill("#email", "uno@example.com");
    await page.locator("#admin-wrapper").click();
    await addBtn.click();

    await page.fill("#name", "Dos");
    await page.fill("#email", "dos@example.com");
    await addBtn.click();

    await page.getByRole("button", { name: "Enviar correos" }).click();
    await expect(page.getByText("Cargá al menos tres personas.")).toBeVisible();
    await expect(page.locator("#toast")).not.toHaveClass(/\bshow\b/, { timeout: 6500 });

    await page.fill("#name", "Tres");
    await page.fill("#email", "tres@example.com");
    await addBtn.click();

    // Nota es opcional; fecha usa selector de calendario.
    await page.fill("#budget", "30.000-40.000");
    await page.fill("#deadline", "2027-01-10");
    await page.getByRole("button", { name: "Enviar correos" }).click();
    await expect(page.locator("#send-overlay-text")).toHaveText("Correos enviados");
    await expect(page.locator("#send-overlay-link")).toBeVisible();
  });

  test("valida formato whatsapp, normaliza AR +549 y muestra link al sorteo", async ({ page }) => {
    await page.goto("/app");
    const addBtn = page.locator("#participant-form button[type='submit']");

    await page.locator("input[name='draw-channel'][value='whatsapp']").check();
    await expect(page.getByText("Agregá nombre, número de WhatsApp y marcá un Administrador")).toBeVisible();

    await page.fill("#name", "Uno");
    await page.selectOption("#phone-country", "54");
    await page.fill("#phone-local", "12345");
    await page.locator("#admin-wrapper").click();
    await addBtn.click();
    await expect(page.getByText("Número inválido. Usá formato internacional E.164, por ejemplo +5491122334455.")).toBeVisible();

    await page.fill("#phone-local", "3518074317");
    await addBtn.click();
    await expect(page.locator("#participants-body tr")).toHaveCount(1);
    await expect(page.locator("#participants-body tr").nth(0)).toContainText("+5493518074317");

    // Intentar cargar el mismo numero con 9 debe detectarse como duplicado.
    await page.fill("#name", "Duplicado");
    await page.fill("#phone-local", "93518074317");
    await addBtn.click();
    await expect(page.getByText("Ese número ya está en la lista.")).toBeVisible();
    await expect(page.locator("#participants-body tr")).toHaveCount(1);

    await page.fill("#name", "Dos");
    await page.fill("#phone-local", "3515149684");
    await addBtn.click();

    await page.fill("#name", "Tres");
    await page.fill("#phone-local", "3513265419");
    await addBtn.click();

    await page.getByRole("button", { name: "Enviar WhatsApp" }).click();
    await expect(page.locator("#send-overlay-text")).toHaveText("Mensajes de WhatsApp enviados");
    await expect(page.locator("#send-overlay-link")).toBeVisible();
  });
});
