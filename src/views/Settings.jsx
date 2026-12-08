/* Settings.jsx — Ajustes: backup, importação, armazenamento e dados de teste. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useStore } from '../state/store.jsx';
import { useToast } from '../state/toast.jsx';
import { useModal, ConfirmDialog } from '../components/Modal.jsx';
import { Icon } from '../components/Icon.jsx';
import * as Storage from '../lib/storage.ts';
import { sanitizeState, estimateSize } from '../lib/sanitize.ts';
import { formatBytes } from '../lib/format.js';
import { plural } from '../lib/text.js';
import { navigate } from '../state/router.js';
import { exportBackup } from '../lib/backup.js';
import { getLog, clearLog, subscribe, diagnosticReport } from '../lib/errorLog.js';
import { clearPersistentCache } from '../lib/http.js';
import { SCHEMA_VERSION } from '../lib/sanitize.ts';

import { t, tx, localeTag, getLocale, setLocale, LOCALES } from '../i18n/index.ts';
/* global __APP_VERSION__ -- definido no build a partir do package.json */
const APP_VERSION = typeof __APP_VERSION__ === 'undefined' ? 'dev' : __APP_VERSION__;
const KIND = { erro: 'erro', promessa: 'erro assíncrono', servico: 'serviço externo', armazenamento: 'armazenamento', tela: 'tela' };

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    // Sem permissão de área de transferência: cai para a seleção manual.
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

/** Ajustes → Diagnóstico: erros registrados neste aparelho, para copiar num relato. */
function Diagnostics({ state }) {
  const toast = useToast();
  const log = useSyncExternalStore(subscribe, getLog, getLog);
  const recent = log.slice(-5).reverse();
  const copy = async () => {
    const text = diagnosticReport({
      version: APP_VERSION,
      schema: SCHEMA_VERSION,
      backend: Storage.backend,
      counts: {
        músicas: state.songs.length,
        cantores: state.singers.length,
        setlists: state.setlists.length,
        ensaios: state.sessions.length
      }
    });
    toast.show(
      (await copyText(text))
        ? t('Diagnóstico copiado. Cole no relato do problema.')
        : t('Não consegui copiar. Tente pelo botão de novo ou use outro navegador.')
    );
  };
  return (
    <section className="panel">
      <h2>{t('Diagnóstico')}</h2>
      <p className="muted">
        {t(
          'Erros ficam anotados só neste aparelho, sem sair dele. Copie o diagnóstico para relatar um problema — ele inclui a versão do app, o navegador, quantos itens você tem e os últimos erros, mas nenhuma música, letra ou nome.'
        )}
      </p>
      {recent.length ? (
        <ul className="diag-list">
          {recent.map((e) => (
            <li key={e.at + e.message}>
              <span className="diag-kind">{t(KIND[e.kind] || e.kind)}</span>
              <span className="diag-msg">
                {e.message}
                {e.count > 1 ? ' (×' + e.count + ')' : ''}
              </span>
              <time className="diag-time" dateTime={e.at}>
                {new Date(e.at).toLocaleString(localeTag(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </time>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted">{t('Nenhum erro registrado.')}</p>
      )}
      <div className="actions-row">
        <button type="button" className="btn btn-line" onClick={copy}>
          {t('Copiar diagnóstico')}
        </button>
        {log.length > 0 && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              clearLog();
              toast.show(t('Registro de erros limpo.'));
            }}
          >
            {t('Limpar registro')}
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost"
          onClick={async () => {
            await clearPersistentCache();
            toast.show(t('Cache das buscas apagado: a próxima busca vai à internet.'));
          }}
        >
          {t('Limpar cache das buscas')}
        </button>
      </div>
      <p className="small muted">{t('Versão {versao} · dados no esquema v{esquema}.', { versao: APP_VERSION, esquema: SCHEMA_VERSION })}</p>
    </section>
  );
}

function readFile(file, encoding) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(t('Não foi possível ler o arquivo.')));
    reader.readAsText(file, encoding);
  });
}

export function Settings() {
  const { state, actions } = useStore();
  const toast = useToast();
  const modal = useModal();
  const jsonInput = useRef(null);
  const csvInput = useRef(null);
  const [quota, setQuota] = useState(null);

  useEffect(() => {
    Storage.quota().then(setQuota);
  }, [state]);

  const bytes = estimateSize(state);
  const total = quota && quota.quota ? quota.quota : 0;
  const pct = total ? Math.min(100, Math.max(1, Math.round(((quota.usage || bytes) / total) * 100))) : 0;

  const onJson = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      toast.show(t('Arquivo muito grande (limite de 50 MB).'));
      return;
    }
    let result;
    try {
      result = sanitizeState(JSON.parse(await readFile(file)));
    } catch (err) {
      toast.show(t('Arquivo JSON inválido: {erro}', { erro: err.message }));
      return;
    }
    if (!result.ok) {
      toast.show(t('Erro ao importar: {erro}', { erro: t(result.error) }));
      return;
    }
    const apply = () => {
      actions.replaceAll(
        result.state,
        t('Backup importado: {musicas} e {cantores}', {
          musicas: plural(result.state.songs.length, 'música', 'músicas'),
          cantores: plural(result.state.singers.length, 'cantor', 'cantores')
        }) +
          (result.warnings.length ? ' · ' + plural(result.warnings.length, 'item inválido ignorado', 'itens inválidos ignorados') : '') +
          '.'
      );
      navigate('songs');
    };
    if (state.songs.length || state.singers.length) {
      modal.open(
        <ConfirmDialog
          title={t('Substituir o repertório?')}
          confirmLabel={t('Importar e substituir')}
          message={
            <p>
              {t('O backup tem {novo} e substituirá o repertório atual ({musicas}, {cantores}). Você poderá desfazer logo em seguida.', {
                novo: plural(result.state.songs.length, 'música', 'músicas'),
                musicas: plural(state.songs.length, 'música', 'músicas'),
                cantores: plural(state.singers.length, 'cantor', 'cantores')
              })}
            </p>
          }
          onConfirm={apply}
        />
      );
    } else apply();
  };

  const onCsv = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.show(t('CSV muito grande (limite de 2 MB).'));
      return;
    }
    try {
      const res = actions.importCsv(await readFile(file, 'utf-8'));
      if (!res.ok) toast.show(res.message);
    } catch (err) {
      toast.show(err.message);
    }
  };

  const reset = () =>
    modal.open(
      <ConfirmDialog
        title={t('Apagar todos os dados?')}
        danger
        confirmLabel={t('Apagar tudo')}
        message={
          <>
            <p>{t('Cantores, músicas, setlists e o histórico de ensaios serão apagados deste aparelho.')}</p>
            <p>{t('Você pode desfazer por alguns segundos; depois disso, só um backup recupera.')}</p>
            <button type="button" className="btn btn-line btn-sm" onClick={() => exportBackup(state)}>
              <Icon name="download" /> {t('Exportar backup antes')}
            </button>
          </>
        }
        onConfirm={() => actions.reset()}
      />
    );

  return (
    <div className="settings">
      <section className="panel">
        <h2>{t('Idioma')}</h2>
        <p className="muted">{t('O app inteiro muda na hora. Nomes de músicas, letras e anotações continuam como você escreveu.')}</p>
        <label className="lang-pick">
          <span className="sr-only">{t('Idioma')}</span>
          <select value={getLocale()} onChange={(e) => setLocale(e.target.value)}>
            {LOCALES.map((l) => (
              <option key={l.id} value={l.id} lang={l.tag}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className="panel">
        <h2>{t('Backup')}</h2>
        <p className="muted">
          {t(
            'Seus dados ficam neste navegador. Exporte um backup em JSON para não perdê-los ou para levar a outro aparelho. A importação valida o arquivo antes de substituir os dados.'
          )}
        </p>
        <div className="actions-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              exportBackup(state);
              toast.show(t('Backup exportado.'));
            }}
          >
            <Icon name="download" /> {t('Exportar JSON')}
          </button>
          <button type="button" className="btn btn-line" onClick={() => jsonInput.current.click()}>
            <Icon name="upload" /> {t('Importar JSON')}
          </button>
          <input ref={jsonInput} type="file" accept="application/json,.json" hidden onChange={onJson} />
        </div>
      </section>

      <section className="panel">
        <h2>{t('Importar lista CSV')}</h2>
        <p className="muted">
          {tx('Uma linha por música no formato {formato}. Cantores novos são criados e músicas repetidas são ignoradas.', {
            formato: <code key="c">{t('música,cantor')}</code>
          })}
        </p>
        <pre className="code-sample">{t('música,cantor') + '\nConstrução,Chico Buarque\nÁguas de Março,Elis Regina'}</pre>
        <button type="button" className="btn btn-line" onClick={() => csvInput.current.click()}>
          <Icon name="upload" /> {t('Escolher arquivo CSV')}
        </button>
        <input ref={csvInput} type="file" accept=".csv,text/csv" hidden onChange={onCsv} />
      </section>

      <section className="panel">
        <h2>{t('Armazenamento')}</h2>
        <p className="muted">
          {plural(state.singers.length, 'cantor', 'cantores')} · {plural(state.songs.length, 'música', 'músicas')} ·{' '}
          {plural(state.sessions.length, 'ensaio registrado', 'ensaios registrados')} ·{' '}
          {plural(state.setlists.length, 'setlist', 'setlists')}
        </p>
        <div className="meter meter-wide" role="img" aria-label={t('Armazenamento usado: {pct}%', { pct })}>
          <span style={{ width: pct + '%' }} />
        </div>
        <p className="small muted">
          {t('Dados do repertório: {tamanho}', { tamanho: formatBytes(bytes) })}
          {total ? ' · ' + t('espaço disponível para o app: {tamanho}', { tamanho: formatBytes(total) }) : ''}
          {' · ' + t('guardado em {local}', { local: Storage.backend === 'indexeddb' ? 'IndexedDB' : 'localStorage' })}.
        </p>
      </section>

      <Diagnostics state={state} />

      <section className="panel">
        <h2>{t('Dados de teste')}</h2>
        <p className="muted">{t('Adiciona cantores, músicas e um setlist de exemplo para experimentar o app. Não apaga seus dados.')}</p>
        <button
          type="button"
          className="btn btn-line"
          onClick={() =>
            toast.show(
              actions.addDebugData()
                ? t('Dados de teste adicionados: 3 cantores, 4 músicas e 1 setlist.')
                : t('Os dados de teste já foram adicionados.')
            )
          }
        >
          {t('Adicionar dados de teste')}
        </button>
      </section>

      <section className="panel panel-danger">
        <h2>{t('Zona de risco')}</h2>
        <p className="muted">{t('Apaga cantores, músicas, setlists e histórico deste aparelho.')}</p>
        <button type="button" className="btn btn-danger-solid" onClick={reset}>
          {t('Apagar todos os dados')}
        </button>
      </section>
    </div>
  );
}
