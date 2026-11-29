/* Fluxos principais do Tocadô no navegador real. */
import { test, expect } from '@playwright/test';
import { freshApp, withSampleData } from './helpers.js';

test('cadastrar música sem internet avisa que o serviço não respondeu', async ({ page }) => {
  await freshApp(page, '#/repertorio');
  await page.getByRole('button', { name: /^Música$/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Nova música' });
  await dialog.getByLabel('Nome da música').fill('Flor de Lis');
  await dialog.getByRole('button', { name: 'Pôr no repertório' }).click();
  await expect(page.getByRole('heading', { name: 'Flor de Lis' })).toBeVisible();
  // A busca de tom/letra falha (rede bloqueada) e o app explica em vez de calar.
  await expect(page.locator('.toast')).toContainText(/fora do ar|não respondeu|Sem internet|demorou/);
  // E o diagnóstico registra o serviço que falhou.
  await page.goto('./#/ajustes');
  await expect(page.locator('.diag-list')).toContainText(/serviço externo/);
});

test('setlist: pôr música numa posição pelo "Onde entra" (sem arrastar)', async ({ page }) => {
  await withSampleData(page);
  await page.goto('./#/setlists');
  const show = page.locator('.show-list .show-title strong');
  await expect(show).toHaveCount(4);
  // Tira a 3ª para devolvê-la no início.
  const third = await show.nth(2).textContent();
  await page.getByRole('button', { name: 'Tirar ' + third + ' do show' }).click();
  await expect(show).toHaveCount(3);
  await page.getByLabel('Onde entra').selectOption('0');
  await page.locator('.pool-pill', { hasText: third }).click();
  await expect(show.first()).toHaveText(third);
});

test('setlist: arrastar com o mouse do "Pôr no show" para a 2ª posição', async ({ page, isMobile }) => {
  test.skip(isMobile, 'arrasto com mouse; no toque o gesto é segurar e arrastar');
  await withSampleData(page);
  await page.goto('./#/setlists');
  const show = page.locator('.show-list .show-title strong');
  const last = await show.nth(3).textContent();
  await page.getByRole('button', { name: 'Tirar ' + last + ' do show' }).click();
  await expect(show).toHaveCount(3);
  const pill = page.locator('.pool-pill', { hasText: last });
  const from = await pill.boundingBox();
  const second = await page.locator('.show-list .sortable-item').nth(1).boundingBox();
  await page.mouse.move(from.x + 20, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 10, { steps: 4 });
  await page.mouse.move(second.x + 60, second.y + 4, { steps: 12 });
  await page.mouse.up();
  await expect(show.nth(1)).toHaveText(last);
});

test('ensaio completo pelo teclado agenda o próximo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'atalhos de teclado');
  await withSampleData(page);
  await page.goto('./#/ensaios');
  await page
    .getByRole('link', { name: /Começar ensaio/ })
    .first()
    .click();
  await expect(page.getByText('Pratique trecho a trecho')).toBeVisible();
  const units = await page.locator('.unit').count();
  for (let i = 0; i < units; i++) await page.keyboard.press('3');
  await page.getByRole('button', { name: /Concluir ensaio/ }).click();
  await expect(page.locator('.result .spot-title')).toBeVisible();
  await expect(page.getByText('Próximo ensaio', { exact: false }).first()).toBeVisible();
});

test('utilitários: dicionário de acordes acha Bm com pestana', async ({ page }) => {
  await freshApp(page, '#/utilitarios/acordes');
  await page.getByLabel('Digite uma cifra').fill('Bm');
  await page.getByRole('button', { name: 'Mostrar' }).click();
  await expect(page.getByRole('heading', { name: 'Bm' })).toBeVisible();
  await expect(page.locator('.gcode', { hasText: 'x 2 4 4 3 2' })).toBeVisible();
  await expect(page.getByRole('img', { name: /pestana na casa 2/ })).toBeVisible();
});

test('nada quebra no console ao percorrer as telas', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await withSampleData(page);
  for (const hash of [
    '#/',
    '#/repertorio',
    '#/setlists',
    '#/ensaios',
    '#/utilitarios/afinador',
    '#/utilitarios/acordes',
    '#/metodo',
    '#/ajustes'
  ]) {
    await page.goto('./' + hash);
    await page.waitForSelector('main#conteudo h1');
  }
  expect(errors).toEqual([]);
});

test('primeira visita: o app não recarrega sozinho quando o service worker assume', async ({ page }) => {
  await freshApp(page, '#/repertorio');
  await page.evaluate(() => {
    window.__marca = 'sem recarregar';
  });
  // Espera o service worker instalar e assumir a página.
  await page.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.ready);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__marca)).toBe('sem recarregar');
});

test('recarregar logo depois de uma mudança não perde dados', async ({ page }) => {
  await freshApp(page, '#/ajustes');
  await page.getByRole('button', { name: 'Adicionar dados de teste' }).click();
  await page.reload(); // dentro da janela de gravação em lote
  await page.goto('./#/repertorio');
  await expect(page.locator('.disc-tile')).toHaveCount(4);
});
