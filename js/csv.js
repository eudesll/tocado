/* =========================================================================
 * csv.js — Leitura simples de CSV "música,cantor" (uma linha por música).
 * Sem dependências: usado pela importação em Ajustes e testado isoladamente.
 * ========================================================================= */
(function (global) {
  'use strict';

  function fold(value) {
    return String(value || '').toLowerCase().normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').trim();
  }

  /** Parser mínimo com aspas, vírgulas escapadas e CRLF. */
  function parse(text) {
    var source = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    var rows = [];
    var row = [];
    var field = '';
    var quoted = false;

    for (var i = 0; i < source.length; i++) {
      var ch = source.charAt(i);
      if (quoted) {
        if (ch === '"') {
          if (source.charAt(i + 1) === '"') { field += '"'; i++; }
          else quoted = false;
        } else {
          field += ch;
        }
        continue;
      }
      if (ch === '"' && field.trim() === '') { quoted = true; continue; }
      if (ch === ',') { row.push(field); field = ''; continue; }
      if (ch === '\n') {
        row.push(field); rows.push(row); row = []; field = ''; continue;
      }
      if (ch === '\r') continue;
      field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  var TITLE_HEADERS = ['musica', 'titulo', 'title', 'song', 'musicas'];
  var SINGER_HEADERS = ['cantor', 'cantora', 'artista', 'singer', 'artist'];

  /**
   * Converte o texto em registros { title, singer }.
   * Retorna também quantas linhas foram ignoradas (vazias, incompletas ou cabeçalho).
   */
  function records(text) {
    var items = [];
    var skipped = 0;
    parse(text).forEach(function (row, index) {
      var title = String(row[0] == null ? '' : row[0]).trim();
      var singer = String(row[1] == null ? '' : row[1]).trim();
      if (!title && !singer) return;
      if (index === 0 && TITLE_HEADERS.indexOf(fold(title)) !== -1 &&
          SINGER_HEADERS.indexOf(fold(singer)) !== -1) return;
      if (!title || !singer) { skipped++; return; }
      items.push({ title: title.slice(0, 300), singer: singer.slice(0, 200) });
    });
    return { items: items, skipped: skipped };
  }

  global.Csv = { parse: parse, records: records, fold: fold };
})(typeof window !== 'undefined' ? window : globalThis);
