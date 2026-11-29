/* Auditoria axe no navegador real, com contraste de cores, nos dois temas. */
import { test, expect } from '@playwright/test';
import { withSampleData, axeViolations } from './helpers.js';

const PAGES = ['#/', '#/repertorio', '#/setlists', '#/ensaios', '#/utilitarios/afinador', '#/utilitarios/acordes', '#/metodo', '#/ajustes'];

for (const theme of ['dark', 'light']) {
  test('axe sem violações (tema ' + (theme === 'dark' ? 'escuro' : 'claro') + ')', async ({ page }) => {
    await withSampleData(page);
    await page.evaluate((t) => {
      localStorage.setItem('repertorio_theme', t);
    }, theme);
    await page.reload();
    const found = {};
    for (const hash of PAGES) {
      await page.goto('./' + hash);
      await page.waitForSelector('main#conteudo h1');
      await page.waitForTimeout(700); // deixa as entradas animadas terminarem
      const v = await axeViolations(page);
      if (v.length) found[hash] = v;
    }
    expect(found).toEqual({});
  });
}

test('axe sem violações com o cadastro aberto e a letra verso a verso', async ({ page }) => {
  await withSampleData(page);
  await page.goto('./#/ensaios');
  await page
    .getByRole('link', { name: /Começar ensaio/ })
    .first()
    .click();
  await page.getByText(/Ver letra/).click();
  await page.locator('.verse-stage').waitFor();
  expect(await axeViolations(page)).toEqual([]);
  await page.goto('./#/repertorio');
  await page.getByRole('button', { name: /^Música$/ }).click();
  await page.getByRole('dialog', { name: 'Nova música' }).waitFor();
  await page.waitForTimeout(500);
  expect(await axeViolations(page)).toEqual([]);
});
