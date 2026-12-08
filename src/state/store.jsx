/* =========================================================================
 * store.jsx — Estado do app (repertório, ensaios, setlists) e suas ações.
 *
 * - O estado é imutável: cada ação gera um objeto novo, o que torna o
 *   "Desfazer" trivial (guardamos a versão anterior).
 * - Persistência em IndexedDB com gravação agrupada (debounce).
 * - Sincronização entre abas via BroadcastChannel.
 * - Busca automática (tom, letra, foto) roda em segundo plano e nunca
 *   sobrescreve o que o usuário preencheu (actions/enrich.js).
 * - As ações ficam em actions/*.js, uma fatia por assunto.
 * ========================================================================= */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as Storage from '../lib/storage.ts';
import { withCards } from './helpers.js';
import { createEnrich } from './actions/enrich.js';
import { songsActions } from './actions/songs.js';
import { singersActions } from './actions/singers.js';
import { setlistsActions } from './actions/setlists.js';
import { practiceActions } from './actions/practice.js';
import { dataActions } from './actions/data.js';
import { useToast } from './toast.jsx';
import { onServiceIssue } from '../lib/http.js';
import { logError } from '../lib/errorLog.js';

import { t } from '../i18n/index.ts';
const StoreContext = createContext(null);

export function StoreProvider({ children, initialState }) {
  const toast = useToast();
  const [db, setDb] = useState(initialState ? withCards(initialState) : null);
  const ref = useRef(db);
  const revision = useRef(0);
  const fromOtherTab = useRef(false);
  const channel = useRef(null);
  const saveTimer = useRef(null);
  const pendingSave = useRef(null);
  const enrichTokens = useRef({});

  /** Aplica uma alteração imutável. recipe(prev) → next. */
  const commit = useCallback((recipe) => {
    const next = recipe(ref.current);
    if (!next || next === ref.current) return ref.current;
    ref.current = next;
    revision.current++;
    setDb(next);
    return next;
  }, []);

  // Carregamento inicial (IndexedDB, com migração do localStorage antigo).
  useEffect(() => {
    if (initialState) return undefined;
    let alive = true;
    Storage.load().then((state) => {
      if (!alive) return;
      const ready = withCards(state);
      ref.current = ready;
      setDb(ready);
      Storage.persist();
    });
    return () => {
      alive = false;
    };
  }, [initialState]);

  // Serviço externo fora do ar: avisa uma vez a cada 2 minutos por serviço.
  useEffect(() => {
    const lastShown = {};
    return onServiceIssue(({ service, reason }) => {
      const key = reason === 'offline' ? 'offline' : service;
      if (lastShown[key] && Date.now() - lastShown[key] < 120000) return;
      lastShown[key] = Date.now();
      toast.show(
        reason === 'offline'
          ? t('Sem internet agora: tom, letra e fotos ficam para quando a conexão voltar.')
          : t(
              reason === 'timeout'
                ? '{servico} demorou demais para responder. O que faltou fica para depois — tente de novo mais tarde.'
                : '{servico} está fora do ar ou recusou a conexão. O que faltou fica para depois — tente de novo mais tarde.',
              { servico: service }
            ),
        { duration: 6000 }
      );
    });
  }, [toast]);

  // Grava em lote e avisa as outras abas.
  useEffect(() => {
    if (!db) return undefined;
    if (fromOtherTab.current) {
      fromOtherTab.current = false;
      return undefined;
    }
    clearTimeout(saveTimer.current);
    pendingSave.current = db;
    saveTimer.current = setTimeout(() => {
      pendingSave.current = null;
      Storage.save(db).then((ok) => {
        if (!ok) {
          logError('armazenamento', 'Falha ao salvar no ' + Storage.backend);
          toast.show(t('Não foi possível salvar. Exporte um backup em Ajustes para não perder dados.'));
          return;
        }
        Storage.clearPending(); // gravou: a cópia de emergência (se houver) ficou velha
        if (channel.current) channel.current.postMessage({ type: 'saved', at: Date.now() });
      });
    }, 150);
    return () => clearTimeout(saveTimer.current);
  }, [db, toast]);

  // Fechar, recarregar ou trocar de app dentro da janela de 150 ms não pode
  // perder a última mudança: grava na hora quando a página some.
  useEffect(() => {
    const flush = () => {
      const pending = pendingSave.current;
      if (!pending) return;
      pendingSave.current = null;
      clearTimeout(saveTimer.current);
      Storage.savePendingSync(pending);
      Storage.save(pending).then((ok) => ok && Storage.clearPending());
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    const bc = new BroadcastChannel('tocado');
    channel.current = bc;
    bc.onmessage = (e) => {
      if (!e.data || e.data.type !== 'saved') return;
      Storage.load().then((state) => {
        fromOtherTab.current = true;
        const ready = withCards(state);
        ref.current = ready;
        setDb(ready);
        toast.show(t('Dados sincronizados a partir de outra aba.'));
      });
    };
    return () => bc.close();
  }, [toast]);

  /** Executa uma ação destrutiva oferecendo "Desfazer" por alguns segundos. */
  const withUndo = useCallback(
    (message, recipe) => {
      const before = ref.current;
      commit(recipe);
      const afterRevision = revision.current;
      toast.show(message, {
        action: {
          label: t('Desfazer'),
          run: () => {
            if (revision.current !== afterRevision) {
              toast.show(t('Não dá mais para desfazer: houve outras mudanças depois.'));
              return;
            }
            ref.current = before;
            revision.current++;
            setDb(before);
            toast.show(t('Desfeito.'));
          }
        },
        duration: 7000
      });
    },
    [commit, toast]
  );

  /* ------------------------- Busca automática ------------------------- */

  const enrich = useMemo(() => createEnrich({ ref, commit, toast, enrichTokens }), [commit, toast]);
  const { enrichSong, enrichSinger } = enrich;

  /* ------------------------------ Ações ------------------------------ */
  // Cada assunto vive em src/state/actions/*.js; aqui só juntamos tudo.
  const actions = useMemo(() => {
    const ctx = { ref, commit, withUndo, enrichSong, enrichSinger };
    return {
      commit,
      withUndo,
      enrichSong,
      enrichSinger,
      ...songsActions(ctx),
      ...singersActions(ctx),
      ...setlistsActions(ctx),
      ...practiceActions(ctx),
      ...dataActions(ctx)
    };
  }, [commit, withUndo, enrichSong, enrichSinger]);

  const value = useMemo(() => ({ state: db, actions }), [db, actions]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore fora do StoreProvider');
  return ctx;
}
