const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const base = 'http://localhost:5173';
  let id;
  const title = `Validación E2E ${Date.now()}`;
  const edited = `${title} editada`;
  const waitText = async (locator, value) => {
    await locator.filter({ hasText: value }).first().waitFor();
  };
  const save = async (button, method) => {
    const response = page.waitForResponse(r => r.url().includes('/api/tasks/') && r.request().method() === method);
    await page.getByRole('button', { name: button, exact: true }).click();
    const result = await response;
    assert.equal(result.ok(), true, await result.text());
    await page.getByRole('button', { name: 'Crear tarea', exact: true }).waitFor();
    return result.json();
  };
  try {
    const health = await page.request.get(`${base}/api/health/`);
    assert.deepEqual(await health.json(), { status: 'ok', database: 'ok' });
    await page.goto(base);
    await page.getByRole('button', { name: 'Actualizar lista' }).waitFor();
    assert.equal(await page.getByRole('alert').count(), 0);
    console.log('PASS carga inicial y salud de PostgreSQL mediante proxy');

    await page.getByLabel('Título', { exact: true }).fill('   ');
    await page.getByRole('button', { name: 'Crear tarea', exact: true }).click();
    await waitText(page.getByRole('alert'), 'Escribe un título');
    await page.getByLabel('Título', { exact: true }).fill(title);
    await page.locator('input[type=file]').setInputFiles({ name: 'grande.txt', mimeType: 'text/plain', buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
    await page.getByRole('button', { name: 'Crear tarea', exact: true }).click();
    await waitText(page.getByRole('alert'), 'supera el límite');
    console.log('PASS validación de título vacío y límite de archivo');

    await page.getByLabel('Descripción', { exact: true }).fill('Descripción de prueba con tildes: Bogotá.');
    await page.locator('input[type=file]').setInputFiles({ name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('Adjunto inicial de validación') });
    const created = await save('Crear tarea', 'POST');
    id = created.id;
    let card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
    await card.waitFor();
    assert.equal(created.status, 'pending');
    const downloadPromise = page.waitForEvent('download');
    await card.getByRole('link', { name: 'Descargar adjunto' }).click();
    const download = await downloadPromise;
    assert.equal(await fs.readFile(await download.path(), 'utf8'), 'Adjunto inicial de validación');
    console.log('PASS creación y descarga de adjunto con contenido correcto');

    await card.getByRole('button', { name: 'Editar', exact: true }).click();
    await page.getByLabel('Título', { exact: true }).fill('Cambio descartado');
    await page.getByRole('button', { name: 'Cancelar edición' }).click();
    await card.waitFor();
    await card.getByRole('button', { name: 'Editar', exact: true }).click();
    assert.equal(await page.getByLabel('Título', { exact: true }).inputValue(), title);
    await page.getByLabel('Título', { exact: true }).fill(edited);
    await page.locator('select[name=status]').selectOption('in_progress');
    await save('Guardar cambios', 'PATCH');
    card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: edited, exact: true }) });
    await card.waitFor();
    const retained = await page.request.get(`${base}/api/tasks/${id}/attachment/`);
    assert.equal(await retained.text(), 'Adjunto inicial de validación');
    console.log('PASS cancelar edición, editar tarea y conservar adjunto');

    await page.getByLabel('Mostrar').selectOption('pending');
    assert.equal(await card.count(), 0);
    await page.getByLabel('Mostrar').selectOption('in_progress');
    await card.waitFor();
    await card.getByRole('button', { name: 'Editar', exact: true }).click();
    await page.locator('select[name=status]').selectOption('done');
    await page.locator('input[type=file]').setInputFiles({ name: 'reemplazo.txt', mimeType: 'text/plain', buffer: Buffer.from('Adjunto reemplazado') });
    await save('Guardar cambios', 'PATCH');
    assert.equal(await card.count(), 0);
    await page.getByLabel('Mostrar').selectOption('done');
    await card.waitFor();
    await page.reload();
    await card.waitFor();
    const replacement = await page.request.get(`${base}/api/tasks/${id}/attachment/`);
    assert.equal(await replacement.text(), 'Adjunto reemplazado');
    console.log('PASS filtros, cambio de estados, reemplazo de adjunto y persistencia al recargar');

    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({ path: '.validation-tools/mobile.png', fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: '.validation-tools/desktop.png', fullPage: true });
    console.log('PASS vista móvil sin desbordamiento horizontal');

    await card.getByRole('button', { name: 'Eliminar', exact: true }).click();
    await card.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await card.getByRole('button', { name: 'Eliminar', exact: true }).click();
    const deleted = page.waitForResponse(r => r.request().method() === 'DELETE');
    await card.getByRole('button', { name: 'Eliminar', exact: true }).click();
    assert.equal((await deleted).status(), 204);
    await card.waitFor({ state: 'detached' });
    assert.equal((await page.request.get(`${base}/api/tasks/${id}/`)).status(), 404);
    assert.equal((await page.request.get(`${base}/api/tasks/${id}/attachment/`)).status(), 404);
    id = null;
    console.log('PASS cancelar eliminación y eliminar tarea y adjunto');

    await page.getByLabel('Título', { exact: true }).fill(`${title} sin adjunto`);
    const simple = await save('Crear tarea', 'POST');
    id = simple.id;
    assert.equal(simple.attachment_url, null);
    assert.equal(simple.description, '');
    assert.equal((await page.request.delete(`${base}/api/tasks/${id}/`)).status(), 204);
    id = null;
    console.log('PASS creación sin descripción ni archivo');

    await page.route('**/api/tasks/', route => route.fulfill({ json: [] }));
    await page.getByRole('button', { name: 'Actualizar lista' }).click();
    await page.getByRole('heading', { name: 'Un espacio para tu próxima idea' }).waitFor();
    await page.unroute('**/api/tasks/');
    console.log('PASS estado vacío (respuesta simulada sin modificar tareas existentes)');

    await page.route('**/api/tasks/', route => route.abort());
    await page.getByRole('button', { name: 'Actualizar lista' }).click();
    await waitText(page.getByRole('alert'), 'No se pudieron cargar');
    await page.unroute('**/api/tasks/');
    await page.getByRole('button', { name: 'Actualizar lista' }).click();
    await page.waitForFunction(() => !document.querySelector('[role=alert]'));
    assert.deepEqual(errors, []);
    console.log('PASS error de red, recuperación y ausencia de errores JavaScript');
  } finally {
    if (id) await page.request.delete(`${base}/api/tasks/${id}/`);
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
