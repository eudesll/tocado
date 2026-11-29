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
        ? 'Diagnóstico copiado. Cole no relato do problema.'
        : 'Não consegui copiar. Tente pelo botão de novo ou use outro navegador.'
    );
  };
  return (
    <section className="panel">
      <h2>Diagnóstico</h2>
      <p className="muted">
        Erros ficam anotados só neste aparelho, sem sair dele. Copie o diagnóstico para relatar um problema — ele inclui a versão do app, o
        navegador, quantos itens você tem e os últimos erros, mas nenhuma música, letra ou nome.
      </p>
      {recent.length ? (
        <ul className="diag-list">
          {recent.map((e) => (
            <li key={e.at + e.message}>
              <span className="diag-kind">{KIND[e.kind] || e.kind}</span>
              <span className="diag-msg">
                {e.message}
                {e.count > 1 ? ' (×' + e.count + ')' : ''}
              </span>
              <time className="diag-time" dateTime={e.at}>
                {new Date(e.at).toLocaleString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </time>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted">Nenhum erro registrado.</p>
      )}
      <div className="actions-row">
        <button type="button" className="btn btn-line" onClick={copy}>
          Copiar diagnóstico
        </button>
        {log.length > 0 && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              clearLog();
              toast.show('Registro de erros limpo.');
            }}
          >
            Limpar registro
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost"
          onClick={async () => {
            await clearPersistentCache();
            toast.show('Cache das buscas apagado: a próxima busca vai à internet.');
          }}
        >
          Limpar cache das buscas
        </button>
      </div>
      <p className="small muted">
        Versão {APP_VERSION} · dados no esquema v{SCHEMA_VERSION}.
      </p>
    </section>
  );
}

function readFile(file, encoding) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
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
      toast.show('Arquivo muito grande (limite de 50 MB).');
      return;
    }
    let result;
    try {
      result = sanitizeState(JSON.parse(await readFile(file)));
    } catch (err) {
      toast.show('Arquivo JSON inválido: ' + err.message);
      return;
    }
    if (!result.ok) {
      toast.show('Erro ao importar: ' + result.error);
      return;
    }
    const apply = () => {
      actions.replaceAll(
        result.state,
        'Backup importado: ' +
          plural(result.state.songs.length, 'música', 'músicas') +
          ' e ' +
          plural(result.state.singers.length, 'cantor', 'cantores') +
          (result.warnings.length ? ' · ' + plural(result.warnings.length, 'item inválido ignorado', 'itens inválidos ignorados') : '') +
          '.'
      );
      navigate('songs');
    };
    if (state.songs.length || state.singers.length) {
      modal.open(
        <ConfirmDialog
          title="Substituir o repertório?"
          confirmLabel="Importar e substituir"
          message={
            <p>
              O backup tem {plural(result.state.songs.length, 'música', 'músicas')} e substituirá o repertório atual (
              {plural(state.songs.length, 'música', 'músicas')}, {plural(state.singers.length, 'cantor', 'cantores')}). Você poderá desfazer
              logo em seguida.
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
      toast.show('CSV muito grande (limite de 2 MB).');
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
        title="Apagar todos os dados?"
        danger
        confirmLabel="Apagar tudo"
        message={
          <>
            <p>Cantores, músicas, setlists e o histórico de ensaios serão apagados deste aparelho.</p>
            <p>Você pode desfazer por alguns segundos; depois disso, só um backup recupera.</p>
            <button type="button" className="btn btn-line btn-sm" onClick={() => exportBackup(state)}>
              <Icon name="download" /> Exportar backup antes
            </button>
          </>
        }
        onConfirm={() => actions.reset()}
      />
    );

  return (
    <div className="settings">
      <section className="panel">
        <h2>Backup</h2>
        <p className="muted">
          Seus dados ficam neste navegador. Exporte um backup em JSON para não perdê-los ou para levar a outro aparelho. A importação valida
          o arquivo antes de substituir os dados.
        </p>
        <div className="actions-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              exportBackup(state);
              toast.show('Backup exportado.');
            }}
          >
            <Icon name="download" /> Exportar JSON
          </button>
          <button type="button" className="btn btn-line" onClick={() => jsonInput.current.click()}>
            <Icon name="upload" /> Importar JSON
          </button>
          <input ref={jsonInput} type="file" accept="application/json,.json" hidden onChange={onJson} />
        </div>
      </section>

      <section className="panel">
        <h2>Importar lista CSV</h2>
        <p className="muted">
          Uma linha por música no formato <code>música,cantor</code>. Cantores novos são criados e músicas repetidas são ignoradas.
        </p>
        <pre className="code-sample">{'música,cantor\nConstrução,Chico Buarque\nÁguas de Março,Elis Regina'}</pre>
        <button type="button" className="btn btn-line" onClick={() => csvInput.current.click()}>
          <Icon name="upload" /> Escolher arquivo CSV
        </button>
        <input ref={csvInput} type="file" accept=".csv,text/csv" hidden onChange={onCsv} />
      </section>

      <section className="panel">
        <h2>Armazenamento</h2>
        <p className="muted">
          {plural(state.singers.length, 'cantor', 'cantores')} · {plural(state.songs.length, 'música', 'músicas')} ·{' '}
          {plural(state.sessions.length, 'ensaio registrado', 'ensaios registrados')} ·{' '}
          {plural(state.setlists.length, 'setlist', 'setlists')}
        </p>
        <div className="meter meter-wide" role="img" aria-label={'Armazenamento usado: ' + pct + '%'}>
          <span style={{ width: pct + '%' }} />
        </div>
        <p className="small muted">
          Dados do repertório: {formatBytes(bytes)}
          {total ? ' · espaço disponível para o app: ' + formatBytes(total) : ''}
          {' · guardado em '}
          {Storage.backend === 'indexeddb' ? 'IndexedDB' : 'localStorage'}.
        </p>
      </section>

      <Diagnostics state={state} />

      <section className="panel">
        <h2>Dados de teste</h2>
        <p className="muted">Adiciona cantores, músicas e um setlist de exemplo para experimentar o app. Não apaga seus dados.</p>
        <button
          type="button"
          className="btn btn-line"
          onClick={() =>
            toast.show(
              actions.addDebugData()
                ? 'Dados de teste adicionados: 3 cantores, 4 músicas e 1 setlist.'
                : 'Os dados de teste já foram adicionados.'
            )
          }
        >
          Adicionar dados de teste
        </button>
      </section>

      <section className="panel panel-danger">
        <h2>Zona de risco</h2>
        <p className="muted">Apaga cantores, músicas, setlists e histórico deste aparelho.</p>
        <button type="button" className="btn btn-danger-solid" onClick={reset}>
          Apagar todos os dados
        </button>
      </section>
    </div>
  );
}
