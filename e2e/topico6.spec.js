/* Tópico 6: idiomas, lista virtual, primeiros passos e saída dos modais. */
import { test, expect } from '@playwright/test';
import { freshApp, withSampleData, offlineServices } from './helpers.js';

const ROUTES = [
  '#/',
  '#/repertorio',
  '#/setlists',
  '#/ensaios',
  '#/utilitarios/afinador',
  '#/utilitarios/acordes',
  '#/metodo',
  '#/ajustes'
];
// Palavras da interface em português que não podem sobrar no outro idioma.
// No espanhol ficam só as que não existem em espanhol ("Buscar", "Cancelar" e "Afinador" existem).
const PT_ONLY = 'Ensaiar|Repertório|Músicas|Trechos|Próximo|Salvar|Nenhum|Voltar|Domínio|Utilitários|Primeiros passos|Dicionário';
const PT_UI = {
  en: new RegExp('(?<![\\p{L}])(' + PT_ONLY + '|Buscar|Cancelar|Afinador)(?![\\p{L}])', 'u'),
  es: new RegExp('(?<![\\p{L}])(' + PT_ONLY + ')(?![\\p{L}])', 'u')
};

for (const [id, label, sample] of [
  ['en', 'English', 'Today'],
  ['es', 'Español', 'Hoy']
]) {
  test('idioma ' + label + ': nada da interface fica em português', async ({ page }) => {
    await withSampleData(page);
    await page.getByLabel('Idioma').selectOption(id);
    await expect(page.locator('.nav-item').first()).toHaveText(sample);
    expect(await page.evaluate(() => document.documentElement.lang)).toMatch(new RegExp('^' + id));
    const leaks = {};
    for (const hash of ROUTES) {
      await page.goto('./' + hash);
      await page.waitForSelector('main#conteudo h1');
      await page.waitForTimeout(150);
      const text = await page.locator('body').innerText();
      const m = text.match(PT_UI[id]);
      if (m) leaks[hash] = m[0];
    }
    expect(leaks).toEqual({});
    // A escolha fica salva.
    await page.reload();
    await expect(page.locator('.nav-item').first()).toHaveText(sample);
  });
}

test('lista virtual: 600 músicas desenham só as visíveis e rolam até o fim', async ({ page }) => {
  await offlineServices(page);
  await page.addInitScript(() => {
    if (localStorage.getItem('repertorio_musical_v1')) return;
    const songs = Array.from({ length: 600 }, (_, i) => ({ id: 'song_' + i, title: 'Música ' + String(i + 1).padStart(3, '0') }));
    localStorage.setItem('repertorio_musical_v1', JSON.stringify({ version: 4, singers: [], songs, sessions: [], setlists: [] }));
  });
  await page.goto('./#/repertorio');
  const tiles = page.locator('.disc-tile');
  await expect(tiles.first()).toBeVisible();
  const rendered = await tiles.count();
  expect(rendered).toBeGreaterThan(0);
  expect(rendered).toBeLessThan(200);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.getByRole('heading', { name: 'Música 600' })).toBeVisible();
  expect(await tiles.count()).toBeLessThan(200);
});

test('primeiros passos: marcam o avanço e somem com "Já sei usar"', async ({ page }) => {
  await freshApp(page, '#/');
  const steps = page.locator('.first-steps');
  await expect(steps).toBeVisible();
  await expect(steps.locator('.first-steps-count')).toHaveText('0 de 3');
  await withSampleData(page);
  await page.goto('./#/');
  await expect(page.locator('.first-steps-count')).toHaveText('2 de 3');
  await page.getByRole('button', { name: 'Já sei usar' }).click();
  await expect(page.locator('.first-steps')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.first-steps')).toHaveCount(0);
});

test('modal sai animado e libera a tela', async ({ page }) => {
  await freshApp(page, '#/repertorio');
  await page.getByRole('button', { name: /^Música$/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Nova música' });
  await expect(dialog).toBeVisible();
  // Registra a passagem pelo estado de saída sem depender do intervalo de consulta do teste.
  await page.evaluate(() => {
    window.__sawClosing = false;
    new MutationObserver(() => {
      if (document.querySelector('.modal-layer[data-closing]')) window.__sawClosing = true;
    }).observe(document.body, { subtree: true, attributes: true, childList: true });
  });
  await page.keyboard.press('Escape');
  await expect(page.locator('.modal-layer')).toHaveCount(0);
  expect(await page.evaluate(() => window.__sawClosing)).toBe(true);
});
