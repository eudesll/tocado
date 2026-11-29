/* =========================================================================
 * precache-plugin.js — Gera o service worker (dist/sw.js) depois do build.
 * Lista todos os arquivos gerados (JS/CSS com hash, fontes, ícones) para o
 * cache offline e usa um hash desse conteúdo como versão do cache: cada
 * publicação muda a versão sozinha, sem "bumpar" número à mão.
 * ========================================================================= */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

export function precacheManifest() {
  let outDir = 'dist';
  return {
    name: 'tocado-precache',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const files = walk(outDir)
        .map((f) => relative(outDir, f).split(sep).join('/'))
        .filter((f) => f !== 'sw.js' && !f.endsWith('.map'))
        .sort();
      const hash = createHash('sha256');
      files.forEach((f) => hash.update(f).update(readFileSync(join(outDir, f))));
      const version = hash.digest('hex').slice(0, 10);
      const template = readFileSync(new URL('../src/sw-template.js', import.meta.url), 'utf8');
      const sw = template
        .replace('__VERSION__', version)
        .replace('__PRECACHE__', JSON.stringify(['./', ...files.map((f) => './' + f)], null, 2));
      // Proteção: se sobrar marcador, o service worker quebraria em produção.
      if (/__PRECACHE__|__VERSION__/.test(sw)) throw new Error('sw.js: marcador não substituído no template');
      writeFileSync(join(outDir, 'sw.js'), sw);
    }
  };
}
