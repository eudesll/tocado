/* Settings.jsx — Ajustes: backup, importação, armazenamento e dados de teste. */
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store.jsx';
import { useToast } from '../state/toast.jsx';
import { useModal, ConfirmDialog } from '../components/Modal.jsx';
import { Icon } from '../components/Icon.jsx';
import * as Storage from '../lib/storage.js';
import { sanitizeState, estimateSize } from '../lib/sanitize.js';
import { formatBytes } from '../lib/format.js';
import { plural } from '../lib/text.js';
import { navigate } from '../state/router.js';

export function exportBackup(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tocado-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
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

  useEffect(() => { Storage.quota().then(setQuota); }, [state]);

  const bytes = estimateSize(state);
  const total = quota && quota.quota ? quota.quota : 0;
  const pct = total ? Math.min(100, Math.max(1, Math.round(((quota.usage || bytes) / total) * 100))) : 0;

  const onJson = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) { toast.show('Arquivo muito grande (limite de 50 MB).'); return; }
    let result;
    try {
      result = sanitizeState(JSON.parse(await readFile(file)));
    } catch (err) {
      toast.show('Arquivo JSON inválido: ' + err.message);
      return;
    }
    if (!result.ok) { toast.show('Erro ao importar: ' + result.error); return; }
    const apply = () => {
      actions.replaceAll(result.state, 'Backup importado: ' + plural(result.state.songs.length, 'música', 'músicas') + ' e ' +
        plural(result.state.singers.length, 'cantor', 'cantores') + (result.warnings.length ? ' · ' + plural(result.warnings.length, 'item inválido ignorado', 'itens inválidos ignorados') : '') + '.');
      navigate('songs');
    };
    if (state.songs.length || state.singers.length) {
      modal.open(<ConfirmDialog title="Substituir o repertório?" confirmLabel="Importar e substituir"
        message={<p>O backup tem {plural(result.state.songs.length, 'música', 'músicas')} e substituirá o repertório atual ({plural(state.songs.length, 'música', 'músicas')}, {plural(state.singers.length, 'cantor', 'cantores')}). Você poderá desfazer logo em seguida.</p>}
        onConfirm={apply} />);
    } else apply();
  };

  const onCsv = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast.show('CSV muito grande (limite de 2 MB).'); return; }
    try {
      const res = actions.importCsv(await readFile(file, 'utf-8'));
      if (!res.ok) toast.show(res.message);
    } catch (err) {
      toast.show(err.message);
    }
  };

  const reset = () => modal.open(
    <ConfirmDialog title="Apagar todos os dados?" danger confirmLabel="Apagar tudo"
      message={<>
        <p>Cantores, músicas, setlists e o histórico de ensaios serão apagados deste aparelho.</p>
        <p>Você pode desfazer por alguns segundos; depois disso, só um backup recupera.</p>
        <button type="button" className="btn btn-line btn-sm" onClick={() => exportBackup(state)}><Icon name="download" /> Exportar backup antes</button>
      </>}
      onConfirm={() => actions.reset()} />
  );

  return (
    <div className="settings">
      <section className="panel">
        <h3>Backup</h3>
        <p className="muted">Seus dados ficam neste navegador. Exporte um backup em JSON para não perdê-los ou para levar a outro aparelho. A importação valida o arquivo antes de substituir os dados.</p>
        <div className="actions-row">
          <button type="button" className="btn btn-primary" onClick={() => { exportBackup(state); toast.show('Backup exportado.'); }}><Icon name="download" /> Exportar JSON</button>
          <button type="button" className="btn btn-line" onClick={() => jsonInput.current.click()}><Icon name="upload" /> Importar JSON</button>
          <input ref={jsonInput} type="file" accept="application/json,.json" hidden onChange={onJson} />
        </div>
      </section>

      <section className="panel">
        <h3>Importar lista CSV</h3>
        <p className="muted">Uma linha por música no formato <code>música,cantor</code>. Cantores novos são criados e músicas repetidas são ignoradas.</p>
        <pre className="code-sample">{'música,cantor\nConstrução,Chico Buarque\nÁguas de Março,Elis Regina'}</pre>
        <button type="button" className="btn btn-line" onClick={() => csvInput.current.click()}><Icon name="upload" /> Escolher arquivo CSV</button>
        <input ref={csvInput} type="file" accept=".csv,text/csv" hidden onChange={onCsv} />
      </section>

      <section className="panel">
        <h3>Armazenamento</h3>
        <p className="muted">{plural(state.singers.length, 'cantor', 'cantores')} · {plural(state.songs.length, 'música', 'músicas')} · {plural(state.sessions.length, 'ensaio registrado', 'ensaios registrados')} · {plural(state.setlists.length, 'setlist', 'setlists')}</p>
        <div className="meter meter-wide" role="img" aria-label={'Armazenamento usado: ' + pct + '%'}><span style={{ width: pct + '%' }} /></div>
        <p className="small muted">
          Dados do repertório: {formatBytes(bytes)}
          {total ? ' · espaço disponível para o app: ' + formatBytes(total) : ''}
          {' · guardado em '}{Storage.backend === 'indexeddb' ? 'IndexedDB' : 'localStorage'}.
        </p>
      </section>

      <section className="panel">
        <h3>Dados de teste</h3>
        <p className="muted">Adiciona cantores, músicas e um setlist de exemplo para experimentar o app. Não apaga seus dados.</p>
        <button type="button" className="btn btn-line" onClick={() => toast.show(actions.addDebugData() ? 'Dados de teste adicionados: 3 cantores, 4 músicas e 1 setlist.' : 'Os dados de teste já foram adicionados.')}>Adicionar dados de teste</button>
      </section>

      <section className="panel panel-danger">
        <h3>Zona de risco</h3>
        <p className="muted">Apaga cantores, músicas, setlists e histórico deste aparelho.</p>
        <button type="button" className="btn btn-danger-solid" onClick={reset}>Apagar todos os dados</button>
      </section>
    </div>
  );
}
