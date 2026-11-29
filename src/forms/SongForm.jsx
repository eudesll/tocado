/* =========================================================================
 * SongForm.jsx — Cadastro de música "no holofote".
 * O nome é escrito como vai aparecer; ao escolher o cantor, a busca
 * automática preenche tom, duração, gênero e letra, sem sobrescrever o que
 * o usuário digitou. A interface mostra de onde veio o tom e com que
 * confiança, para conferir e corrigir.
 * ========================================================================= */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../state/store.jsx';
import { useToast } from '../state/toast.jsx';
import { useModal, ModalShell } from '../components/Modal.jsx';
import { Avatar } from '../components/ui.jsx';
import { useFitText } from './fitText.js';
import * as SongKey from '../lib/songKey.js';
import * as SongLyrics from '../lib/songLyrics.js';
import { keyDisplayName, SECTION_PRESETS } from '../lib/music.js';
import { generateId, safeUrl } from '../lib/sanitize.ts';
import { formatDuration } from '../lib/format.js';
import { fold, hueOf } from '../lib/text.js';
import { getSinger, singerPhoto, singerName } from '../state/selectors.js';

const KEY_PATTERN = /^[A-G](#|b)?m?$/;

/** "4:56" ou "4,9" → minutos (decimal). Vazio → null. */
function parseDuration(value) {
  const v = String(value || '').trim();
  if (!v) return null;
  const clock = v.match(/^(\d{1,3}):([0-5]?\d)$/);
  if (clock) return Math.round((Number(clock[1]) + Number(clock[2]) / 60) * 100) / 100;
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Acende por um instante o cartão que a busca automática acabou de preencher. */
function useFlash() {
  const [flash, setFlash] = useState({});
  const timers = useRef({});
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);
  const trigger = (name) => {
    setFlash((f) => ({ ...f, [name]: true }));
    clearTimeout(timers.current[name]);
    timers.current[name] = setTimeout(() => setFlash((f) => ({ ...f, [name]: false })), 900);
  };
  return [flash, trigger];
}

export function SongForm({ song }) {
  const { state, actions } = useStore();
  const toast = useToast();
  const { close } = useModal();
  const editing = !!song;
  const titleRef = useRef(null);

  const [title, setTitle] = useState(song ? song.title : '');
  const [singerText, setSingerText] = useState(song && song.singerId ? singerName(state, song.singerId) : '');
  const [singerId, setSingerId] = useState(song ? song.singerId : null);
  const [genre, setGenre] = useState(song ? song.genre : '');
  const [key, setKey] = useState(song ? song.key : '');
  const [keyEdited, setKeyEdited] = useState(false);
  const [keyInfo, setKeyInfo] = useState(
    song
      ? {
          keyName: song.keyName,
          keySource: song.keySource,
          keyConfidence: song.keyConfidence,
          keyMatch: song.keyMatch,
          keyAlt: song.keyAlt
        }
      : {}
  );
  const [duration, setDuration] = useState(song && song.duration ? formatDuration(song.duration) : '');
  const [difficulty, setDifficulty] = useState(song ? song.difficulty : 1);
  const [lyrics, setLyrics] = useState(song ? song.lyrics : '');
  const [lyricsEdited, setLyricsEdited] = useState(false);
  const [lyricsInfo, setLyricsInfo] = useState(song ? { source: song.lyricsSource, match: song.lyricsMatch } : {});
  const [sections, setSections] = useState(song ? song.sections.map((s) => ({ ...s })) : []);
  const [keyStatus, setKeyStatus] = useState(
    song && song.keySource ? 'Origem do tom: ' + song.keySource : 'Tom, duração e letra chegam sozinhos ao escolher quem canta.'
  );
  const [lyricsStatus, setLyricsStatus] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuIndex, setMenuIndex] = useState(-1);
  const [flash, triggerFlash] = useFlash();
  const keyToken = useRef(0);
  const lyricsToken = useRef(0);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    []
  );

  useFitText(titleRef, title);

  const singer = singerId ? getSinger(state, singerId) : null;
  const glowPhoto = safeUrl(singerPhoto(singer), true);

  const matches = useMemo(() => {
    const q = fold(singerText);
    return state.singers.filter((sg) => !q || fold(sg.name).includes(q)).slice(0, 8);
  }, [state.singers, singerText]);
  const exact = state.singers.find((sg) => fold(sg.name) === fold(singerText));

  /* ---------------- Busca automática ---------------- */
  const searchKey = (t, sid, force) => {
    if (!t || !sid || (!force && (keyEdited || key))) return;
    const token = ++keyToken.current;
    setKeyStatus('Pesquisando o tom de “' + t + '” na internet…');
    SongKey.search(singerName(state, sid), t).then((r) => {
      if (!alive.current || token !== keyToken.current) return;
      if (!r) {
        setKeyStatus('Não foi possível determinar o tom desta música.');
        return;
      }
      if (r.key) {
        setKey((cur) => (keyEdited && cur ? cur : r.key));
        setKeyInfo({
          keyName: r.keyName,
          keySource: r.keySource,
          keyConfidence: r.keyConfidence,
          keyMatch: r.match,
          keyAlt: r.keyAlt || ''
        });
        triggerFlash('key');
      }
      if (r.durationMin) {
        setDuration((cur) => cur || formatDuration(r.durationMin));
        triggerFlash('duration');
      }
      const conf = SongKey.confidenceLabel(r.keyConfidence);
      setKeyStatus(
        r.key
          ? 'Tom estimado' +
              (conf ? ' com confiança ' + conf : '') +
              (r.match ? ' · faixa “' + r.match + '”' : '') +
              (conf === 'baixa' ? ' — confira e corrija se precisar.' : '.')
          : 'Tom não identificado' + (r.durationMin ? ', mas a duração foi preenchida.' : '.')
      );
    });
  };

  const searchLyrics = (t, sid) => {
    if (!t || !sid || lyricsEdited || lyrics) return;
    const token = ++lyricsToken.current;
    setLyricsStatus('Carregando letra…');
    SongLyrics.search(singerName(state, sid), t).then((r) => {
      if (!alive.current || token !== lyricsToken.current) return;
      if (r && r.lyrics) {
        setLyrics((cur) => (lyricsEdited && cur ? cur : r.lyrics));
        setLyricsInfo({ source: r.source, match: r.match });
        setLyricsStatus(
          'Letra encontrada (' +
            r.source +
            (r.match ? ' · “' + r.match + '”' : '') +
            ')' +
            (r.exact === false ? ' — o artista não bate exatamente, confira.' : '.')
        );
        triggerFlash('lyrics');
      } else {
        setLyricsStatus('Letra não encontrada — você pode colar a letra abaixo.');
      }
    });
  };

  const selectSinger = (sg) => {
    setSingerText(sg.name);
    setSingerId(sg.id);
    setMenuOpen(false);
    setMenuIndex(-1);
    if (sg.genre && genre !== sg.genre) {
      setGenre(sg.genre);
      triggerFlash('genre');
    }
    searchKey(title.trim(), sg.id);
    searchLyrics(title.trim(), sg.id);
  };

  const createSinger = () => {
    const name = singerText.trim();
    if (!name) return;
    const id = actions.saveSinger({ name, photoMissing: true, photoPending: true });
    actions.enrichSinger(id, name);
    setSingerId(id);
    setMenuOpen(false);
    toast.show('Cantor “' + name + '” cadastrado. Buscando foto e gênero…');
    searchKey(title.trim(), id);
    searchLyrics(title.trim(), id);
  };

  // Nome digitado igual a um cantor existente: associa sozinho.
  useEffect(() => {
    const t = setTimeout(() => {
      if (exact && exact.id !== singerId) selectSinger(exact);
      if (!exact && singerId && fold(singerName(state, singerId)) !== fold(singerText)) setSingerId(null);
    }, 300);
    return () => clearTimeout(t);
  }, [singerText]); // eslint-disable-line react-hooks/exhaustive-deps

  // Título mudou: refaz a busca depois de uma pausa.
  useEffect(() => {
    if (!singerId) return undefined;
    const t = setTimeout(() => {
      searchKey(title.trim(), singerId);
      searchLyrics(title.trim(), singerId);
    }, 700);
    return () => clearTimeout(t);
  }, [title]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------------- Trechos ---------------- */
  const hasPreset = (name) => sections.some((s) => fold(s.name) === fold(name));
  const togglePreset = (name) => {
    setSections((list) => {
      if (list.some((s) => fold(s.name) === fold(name))) return list.filter((s) => fold(s.name) !== fold(name));
      const next = [...list, { id: generateId('section'), name, confidence: 3 }];
      // Mantém os trechos padrão na ordem natural da música.
      return next.sort((a, b) => {
        const ia = SECTION_PRESETS.indexOf(a.name);
        const ib = SECTION_PRESETS.indexOf(b.name);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });
    });
  };
  const custom = sections.filter((s) => !SECTION_PRESETS.some((p) => fold(p) === fold(s.name)) || !s.name);

  /* ---------------- Salvar ---------------- */
  const submit = () => {
    const t = title.trim();
    if (!t) {
      toast.show('Dê um nome à música.');
      titleRef.current && titleRef.current.focus();
      return;
    }
    const k = key.trim();
    if (k && !KEY_PATTERN.test(k)) {
      toast.show('Tom inválido. Use, por exemplo, C, F#m ou Bb.');
      return;
    }
    const values = {
      title: t,
      singerId: singerId || null,
      genre: genre.trim(),
      difficulty: Number(difficulty) || 1,
      duration: parseDuration(duration),
      sections: sections
        .filter((s) => String(s.name || '').trim())
        .map((s) => ({
          ...(s.card ? { card: s.card } : {}),
          id: s.id,
          name: s.name.trim(),
          confidence: Math.max(1, Math.min(5, Number(s.confidence) || 3))
        })),
      key: k,
      keyName: k ? (!keyEdited && keyInfo.keyName) || keyDisplayName(k) : '',
      keySource: k ? (keyEdited ? 'Informado por você' : keyInfo.keySource || 'Informado por você') : '',
      keyConfidence: k && !keyEdited ? (keyInfo.keyConfidence == null ? null : keyInfo.keyConfidence) : null,
      keyMatch: k && !keyEdited ? keyInfo.keyMatch || '' : '',
      keyAlt: k && !keyEdited ? keyInfo.keyAlt || '' : '',
      lyrics: lyrics.replace(/\r\n/g, '\n').trim(),
      lyricsSource: lyrics.trim() ? (lyricsEdited ? 'Informada por você' : lyricsInfo.source || 'Informada por você') : '',
      lyricsMatch: lyrics.trim() && !lyricsEdited ? lyricsInfo.match || '' : ''
    };
    const id = actions.saveSong(values, song && song.id);
    close();
    toast.show(editing ? 'Música atualizada.' : '“' + t + '” entrou no repertório.');
    if (!values.key || !values.lyrics) actions.enrichSong(id, { key: !values.key && !keyEdited, lyrics: !values.lyrics && !lyricsEdited });
  };

  const onSingerKey = (e) => {
    if (!menuOpen) return;
    const count = matches.length + (singerText.trim() && !exact ? 1 : 0);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setMenuIndex((i) => (i + 1) % Math.max(1, count));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setMenuIndex((i) => (i - 1 + count) % Math.max(1, count));
    } else if (e.key === 'Enter' && menuIndex >= 0) {
      e.preventDefault();
      if (menuIndex < matches.length) selectSinger(matches[menuIndex]);
      else createSinger();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setMenuOpen(false);
    }
  };

  const flashCls = (name) => (flash[name] ? ' is-found' : '');
  const confLabel = SongKey.confidenceLabel(keyInfo.keyConfidence);

  return (
    <ModalShell
      spot
      title={editing ? 'Editar música' : 'Nova música'}
      hint={editing ? 'ajuste o que precisar' : 'escreva como vai aparecer no holofote'}
      submitLabel={editing ? 'Salvar música' : 'Pôr no repertório'}
      onSubmit={submit}
    >
      <div className="spot-form">
        <div
          className={'spot-glow' + (singer ? ' is-on' : '')}
          aria-hidden="true"
          style={{
            '--h': hueOf(singer ? singer.name : ''),
            backgroundImage: glowPhoto ? 'url("' + glowPhoto.replace(/["\\\n]/g, encodeURIComponent) + '")' : undefined
          }}
        />
        <label className="sr-only" htmlFor="songTitle">
          Nome da música
        </label>
        <input
          id="songTitle"
          ref={titleRef}
          className="spot-field"
          data-autofocus
          required
          autoComplete="off"
          spellCheck="false"
          enterKeyHint="done"
          placeholder="Nome da música"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="spot-by">
          <label htmlFor="songSinger">de</label>
          <input
            id="songSinger"
            autoComplete="off"
            spellCheck="false"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={menuOpen}
            aria-controls="singerMenu"
            placeholder="quem canta"
            value={singerText}
            onChange={(e) => {
              setSingerText(e.target.value);
              setMenuOpen(true);
              setMenuIndex(-1);
            }}
            onFocus={() => setMenuOpen(true)}
            onBlur={() => setTimeout(() => setMenuOpen(false), 150)}
            onKeyDown={onSingerKey}
          />
        </div>
        {menuOpen && (
          <div className="spot-sugs" id="singerMenu" role="listbox" aria-label="Sugestões de cantores">
            {matches.map((sg, i) => (
              <button
                key={sg.id}
                type="button"
                role="option"
                aria-selected={menuIndex === i}
                className="spot-sug"
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectSinger(sg);
                }}
              >
                <Avatar singer={sg} size={30} />
                {sg.name}
              </button>
            ))}
            {singerText.trim() && !exact && (
              <button
                type="button"
                role="option"
                aria-selected={menuIndex === matches.length}
                className="spot-sug spot-sug-new"
                onMouseDown={(e) => {
                  e.preventDefault();
                  createSinger();
                }}
              >
                + Cadastrar “{singerText.trim()}”
              </button>
            )}
            {!matches.length && !singerText.trim() && <span className="muted small">Digite o nome de quem canta.</span>}
          </div>
        )}

        <div className="spot-facts">
          <label className={'spot-fact' + flashCls('key')}>
            <small>
              Tom{keyInfo.keySource && !keyEdited && key ? <em> · {confLabel ? 'estimado (' + confLabel + ')' : 'automático'}</em> : null}
            </small>
            <input
              autoComplete="off"
              spellCheck="false"
              placeholder="—"
              value={key}
              onChange={(e) => {
                setKey(e.target.value.trim());
                setKeyEdited(true);
                setKeyStatus(e.target.value ? 'Tom informado por você.' : 'Tom vazio — a busca automática roda ao salvar.');
              }}
            />
          </label>
          <label className={'spot-fact' + flashCls('duration')}>
            <small>Duração</small>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0:00"
              aria-label="Duração (minutos:segundos)"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          </label>
          <label className={'spot-fact' + flashCls('genre')}>
            <small>Gênero</small>
            <input autoComplete="off" placeholder="—" value={genre} onChange={(e) => setGenre(e.target.value)} />
          </label>
          <label className="spot-fact">
            <small>Dificuldade</small>
            <select value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value))}>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                  {n === 1 ? ' (fácil)' : n === 5 ? ' (difícil)' : ''}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className={'spot-note' + (confLabel === 'baixa' && !keyEdited ? ' warn' : '')}>{keyStatus}</p>
        {key && !keyEdited && keyInfo.keyAlt && (
          <p className="spot-note">
            Pode ser também <b>{keyDisplayName(keyInfo.keyAlt) || keyInfo.keyAlt}</b> (a relativa, com as mesmas notas).{' '}
            <button
              type="button"
              className="link"
              onClick={() => {
                const other = keyInfo.keyAlt;
                setKeyInfo((i) => ({ ...i, keyAlt: key, keyName: keyDisplayName(other) }));
                setKey(other);
              }}
            >
              Usar {keyInfo.keyAlt}
            </button>
          </p>
        )}
        {key && !keyEdited && keyInfo.keySource && (
          <p className="spot-note">
            <button
              type="button"
              className="link"
              onClick={() => {
                keyToken.current++;
                setKey('');
                setKeyEdited(true);
                setKeyInfo({});
                setKeyStatus('Digite o tom correto (ex.: C, F#m, Bb).');
              }}
            >
              Não é esse tom? Corrigir
            </button>
          </p>
        )}

        <p className="spot-label">Trechos para ensaiar</p>
        <div className="spot-parts">
          {SECTION_PRESETS.map((p) => (
            <button key={p} type="button" className="spot-part" aria-pressed={hasPreset(p)} onClick={() => togglePreset(p)}>
              {p}
            </button>
          ))}
        </div>
        {custom.length > 0 && (
          <div className="spot-sections">
            {custom.map((sec, i) => (
              <div className="section-edit" key={sec.id}>
                <input
                  value={sec.name}
                  placeholder={'Trecho ' + (i + 1)}
                  aria-label={'Nome do trecho ' + (i + 1)}
                  onChange={(e) => setSections((list) => list.map((s) => (s.id === sec.id ? { ...s, name: e.target.value } : s)))}
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={'Remover trecho ' + (i + 1)}
                  onClick={() => setSections((list) => list.filter((s) => s.id !== sec.id))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <button
          type="button"
          className="spot-link"
          onClick={() => setSections((list) => [...list, { id: generateId('section'), name: '', confidence: 3 }])}
        >
          + Outro trecho
        </button>

        <details className={'spot-lyrics' + flashCls('lyrics')}>
          <summary>Letra da música{lyrics ? ' · ' + lyrics.split('\n').filter(Boolean).length + ' versos' : ''}</summary>
          <textarea
            aria-label="Letra da música"
            placeholder="A letra é buscada automaticamente; você também pode colar ou editar aqui."
            value={lyrics}
            onChange={(e) => {
              setLyrics(e.target.value);
              setLyricsEdited(true);
            }}
          />
          {lyricsStatus && <p className="spot-note">{lyricsStatus}</p>}
        </details>
      </div>
    </ModalShell>
  );
}
