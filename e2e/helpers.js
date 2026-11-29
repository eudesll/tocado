/* helpers.js — Utilidades dos testes ponta a ponta. */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export const AXE_PATH = require.resolve('axe-core/axe.min.js');

/** Bloqueia serviços externos: os testes não dependem da internet. */
export async function offlineServices(page) {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => route.abort('internetdisconnected'));
}

/** Abre o app limpo (sem service worker antigo nem dados). */
export async function freshApp(page, hash = '') {
  await offlineServices(page);
  await page.goto('./' + hash);
  await page.waitForSelector('main#conteudo');
}

/** Carrega os dados de teste pela própria tela de Ajustes. */
export async function withSampleData(page) {
  await freshApp(page, '#/ajustes');
  await page.getByRole('button', { name: 'Adicionar dados de teste' }).click();
  await page.locator('.toast', { hasText: /Dados de teste/ }).waitFor();
}

/** Roda o axe-core no navegador real (inclui contraste de cores). */
export async function axeViolations(page, { exclude = [] } = {}) {
  await page.addScriptTag({ path: AXE_PATH });
  return page.evaluate(async (excl) => {
    const res = await window.axe.run({ exclude: excl }, { rules: { region: { enabled: false } } });
    return res.violations.map((v) => ({
      id: v.id,
      help: v.help,
      nodes: v.nodes.slice(0, 4).map((n) => n.target.join(' ') + ' — ' + (n.failureSummary || '').split('\n').slice(1, 2).join(''))
    }));
  }, exclude);
}
