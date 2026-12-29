/**
 * MONEY LOG — スプレッドシート側のプログラム
 * 使い方は README.md を参照。最初に setup を1回実行する。
 */
const TZ = 'Asia/Tokyo';
const DEF = {
  rec: ['日付', '区分', 'カテゴリ', '金額', 'メモ', '目安', '削除日時', 'カテゴリID', '定期ID', 'ID', '更新日時', '版番号'],
  fixed: ['名前', '区分', 'カテゴリ', '金額', '周期', '更新月', '日', '金額が毎回変わる', '並び順', '削除日時', 'カテゴリID', '開始日', '最終記録日', 'ID', '更新日時', '版番号'],
  cat: ['名前', '区分', 'アイコン', '並び順', 'SUBS専用', '削除日時', 'ID', '更新日時', '版番号']
};
const MODE = { out: '支出', in: '収入', save: '積立' };
const MODE_KEY = { '支出': 'out', '収入': 'in', '積立': 'save' };
const FALLBACK = { out: 'other-out', in: 'other-in', save: 'saving' };

/* ---------- 初期設定とメニュー ---------- */

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();
  ss.setSpreadsheetTimeZone(TZ);
  props.setProperty('SS', ss.getId());
  if (!props.getProperty('KEY')) props.setProperty('KEY', newKey_());
  table_(ss, 'カテゴリ', DEF.cat);
  table_(ss, '定期', DEF.fixed);
  table_(ss, '記録_' + today_().slice(0, 4), DEF.rec);
  ScriptApp.getProjectTriggers().forEach((t) => { if (t.getHandlerFunction() === 'daily') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('daily').timeBased().everyDays(1).atHour(4).inTimezone(TZ).create();
  console.log('初期設定が終わりました。合言葉: ' + props.getProperty('KEY'));
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('MONEY LOG')
    .addItem('合言葉を表示', 'showKey')
    .addItem('合言葉を作り直す', 'resetKey')
    .addToUi();
}

function showKey() {
  const key = PropertiesService.getScriptProperties().getProperty('KEY');
  SpreadsheetApp.getUi().alert(key ? '合言葉: ' + key : '先に Apps Script で setup を実行してください');
}

function resetKey() {
  PropertiesService.getScriptProperties().setProperty('KEY', newKey_());
  showKey();
}

function newKey_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40);
}

/* ---------- アプリとの通信 ---------- */

function doGet() {
  return ContentService.createTextOutput('MONEY LOG');
}

function doPost(e) {
  let res;
  try {
    const p = JSON.parse(e.postData.contents);
    const key = PropertiesService.getScriptProperties().getProperty('KEY');
    if (!key || p.key !== key) res = { ok: false, error: 'key' };
    else res = sync_(p);
  } catch (err) {
    console.error(err);
    res = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

/** 毎日早朝に動く。定期の登録のうち、期日が来たものを記録する */
function daily() {
  sync_({ since: Infinity, year: 9999, changes: {} });
}

/** シートを手で直したとき、次の同期でアプリに届くように印を付ける */
function onEdit(e) {
  const sh = e.range.getSheet();
  if (!/^(記録_\d{4}|定期|カテゴリ)$/.test(sh.getName())) return;
  const from = Math.max(2, e.range.getRow()), n = e.range.getLastRow() - from + 1;
  if (n < 1) return;
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const upd = head.indexOf('更新日時') + 1, rev = head.indexOf('版番号') + 1;
  if (!upd || !rev) return;
  sh.getRange(from, upd, n, 1).setValue(Date.now());
  sh.getRange(from, rev, n, 1).setValue('');
}

/* ---------- 同期の本体 ---------- */

function sync_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties();
    const ss = SpreadsheetApp.openById(props.getProperty('SS'));
    const now = Date.now(), today = today_();
    const cats = table_(ss, 'カテゴリ', DEF.cat), fixed = table_(ss, '定期', DEF.fixed);
    const years = {};
    ss.getSheets().forEach((s) => { const m = /^記録_(\d{4})$/.exec(s.getName()); if (m) years[m[1]] = table_(ss, s.getName(), DEF.rec); });
    const yearTable = (y) => years[y] || (years[y] = table_(ss, '記録_' + y, DEF.rec));
    const recTables = () => Object.keys(years).map((y) => years[y]);
    const all = () => [cats, fixed].concat(recTables());

    let rev = Number(props.getProperty('rev')) || 0;
    all().forEach((t) => t.rows.forEach((r) => { rev = Math.max(rev, Number(t.get(r, '版番号')) || 0); }));
    const stamp = (t, r, upd) => { t.set(r, '更新日時', upd); t.set(r, '版番号', ++rev); };

    // 1. 手で直した行・足した行（版番号が空）を整える
    const fresh = (t) => t.rows.filter((r) => t.get(r, '版番号') === '');
    const catName = (id) => { const r = cats.byId[id]; return r ? String(cats.get(r, '名前')) : ''; };
    const fix = (t, r) => {
      if (!t.get(r, 'ID')) { const id = Utilities.getUuid(); t.set(r, 'ID', id); t.byId[id] = r; }
      const mode = MODE_KEY[t.get(r, '区分')] || 'out';
      t.set(r, '区分', MODE[mode]);
      stamp(t, r, Number(t.get(r, '更新日時')) || now);
      return mode;
    };
    const fixCat = (t, r, mode) => {
      const name = String(t.get(r, 'カテゴリ'));
      const hit = cats.rows.find((c) => String(cats.get(c, '名前')) === name && cats.get(c, '区分') === MODE[mode] && !cats.get(c, '削除日時'));
      if (hit) t.set(r, 'カテゴリID', cats.get(hit, 'ID'));
      else if (!t.get(r, 'カテゴリID')) t.set(r, 'カテゴリID', FALLBACK[mode]);
    };
    let renamed = false;
    fresh(cats).forEach((r) => { if (cats.get(r, '名前') !== '') { fix(cats, r); renamed = true; } });
    fresh(fixed).forEach((r) => {
      if (fixed.get(r, '名前') === '') return;
      fixCat(fixed, r, fix(fixed, r));
      if (!fixed.get(r, '最終記録日')) fixed.set(r, '開始日', toDate_(today));
    });
    recTables().forEach((t) => fresh(t).forEach((r) => {
      const amt = t.get(r, '金額');
      if (!(t.get(r, '日付') instanceof Date) || typeof amt !== 'number' || amt <= 0) return;
      fixCat(t, r, fix(t, r));
    }));

    // 2. アプリからの変更を反映する（更新日時が新しいほうを残す）
    const ch = p.changes || {}, force = {};
    const older = (t, r, c) => { if (r && Number(t.get(r, '更新日時')) > c.upd) { force[c.id] = true; return true; } return false; };
    const put = (t, r, c, vals) => {
      if (!r) r = t.add(c.id);
      Object.keys(vals).forEach((h) => t.set(r, h, vals[h]));
      const del = t.get(r, '削除日時');
      t.set(r, '削除日時', c.del ? (del || new Date(now)) : '');
      stamp(t, r, c.upd);
    };
    (ch.cat || []).filter(valid_).forEach((c) => {
      const r = cats.byId[c.id];
      if (older(cats, r, c)) return;
      put(cats, r, c, { '名前': str_(c.name, 20), '区分': MODE[c.mode], 'アイコン': str_(c.icon, 20), '並び順': Number(c.ord) || 0, 'SUBS専用': c.subs ? 'はい' : '' });
      renamed = true;
    });
    (ch.fixed || []).filter(valid_).forEach((c) => {
      const r = fixed.byId[c.id];
      if (older(fixed, r, c)) return;
      put(fixed, r, c, {
        '名前': str_(c.name, 30), '区分': MODE[c.mode], 'カテゴリ': catName(c.cat), 'カテゴリID': str_(c.cat, 60), '金額': int_(c.amt) || '',
        '周期': c.every === 'y' ? '毎年' : '毎月', '更新月': int_(c.mo) || '', '日': int_(c.day) || '', '金額が毎回変わる': c.vary ? 'はい' : '',
        '並び順': Number(c.ord) || 0, '開始日': isDay_(c.start) ? toDate_(c.start) : toDate_(today)
      });
    });
    const findRec = (id) => { for (const t of recTables()) if (t.byId[id]) return { t: t, r: t.byId[id] }; return null; };
    const putRec = (c) => {
      const hit = findRec(c.id), t = yearTable(c.date.slice(0, 4));
      if (hit && older(hit.t, hit.r, c)) return;
      if (hit && hit.t !== t) hit.t.remove(hit.r, c.id);
      put(t, hit && hit.t === t ? hit.r : null, c, {
        '日付': toDate_(c.date), '区分': MODE[c.mode], 'カテゴリ': catName(c.cat), 'カテゴリID': str_(c.cat, 60), '金額': int_(c.amt),
        'メモ': str_(c.memo, 60), '目安': c.est ? 'はい' : '', '定期ID': str_(c.fix, 60)
      });
    };
    (ch.rec || []).filter((c) => valid_(c) && isDay_(c.date) && int_(c.amt) > 0).forEach(putRec);

    // 3. 定期の登録のうち、期日が来たものを記録する
    fixed.rows.forEach((r) => {
      const f = fixedObj_(fixed, r);
      if (!f.id || f.del || !f.amt || !f.day || (f.every === 'y' && !f.mo) || !f.start) return;
      const last = day_(fixed.get(r, '最終記録日')), from = last > f.start ? last : f.start;
      let y = Number(from.slice(0, 4)), m = Number(from.slice(5, 7));
      for (; ymd_(y, m, 1) <= today; m === 12 ? (y++, m = 1) : m++) {
        if (f.every === 'y' && m !== f.mo) continue;
        const date = ymd_(y, m, Math.min(f.day, new Date(Date.UTC(y, m, 0)).getUTCDate()));
        if (date <= from || date > today) continue;
        const id = f.id + '_' + date;
        if (!findRec(id)) putRec({ id: id, upd: now, date: date, mode: f.mode, cat: f.cat, amt: f.amt, memo: f.name, est: f.vary, fix: f.id });
        fixed.set(r, '最終記録日', toDate_(date));
      }
    });

    // 4. カテゴリ名が変わっていれば、記録側の表示名もそろえる
    if (renamed) [fixed].concat(recTables()).forEach((t) => t.rows.forEach((r) => {
      const n = catName(t.get(r, 'カテゴリID'));
      if (n && String(t.get(r, 'カテゴリ')) !== n) t.set(r, 'カテゴリ', n);
    }));

    // 5. 書き込んで、前回以降に変わった分を返す
    props.setProperty('rev', String(rev));
    all().forEach((t) => t.save());
    SpreadsheetApp.flush();
    const since = Number(p.since) || 0, year = String(p.year || 0);
    const pick = (t, conv) => t.rows.filter((r) => t.get(r, '版番号') !== '' && (Number(t.get(r, '版番号')) > since || force[t.get(r, 'ID')])).map((r) => conv(t, r));
    return {
      ok: true, rev: rev, url: ss.getUrl(), name: ss.getName(),
      changes: {
        cat: pick(cats, catObj_), fixed: pick(fixed, fixedObj_),
        rec: recTables().reduce((a, t) => a.concat(pick(t, recObj_)), []).filter((c) => c.date.slice(0, 4) >= year || force[c.id])
      }
    };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- シートの読み書き ---------- */

function table_(ss, name, def) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, def.length).setValues([def]).setFontWeight('bold');
    sh.setFrozenRows(1);
    def.forEach((h, i) => {
      const col = sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1);
      if (h === '金額') col.setNumberFormat('#,##0');
      if (h === '日付' || h === '開始日' || h === '最終記録日') col.setNumberFormat('yyyy/mm/dd');
      if (h === '削除日時') col.setNumberFormat('yyyy/mm/dd hh:mm');
    });
    const hide = def.indexOf('削除日時') + 1;
    sh.hideColumns(hide + 1, def.length - hide);
  }
  const values = sh.getDataRange().getValues(), head = values[0].map(String), col = {};
  def.forEach((h) => {
    col[h] = head.indexOf(h);
    if (col[h] < 0) throw new Error('シート「' + name + '」に「' + h + '」の列がありません');
  });
  const width = Math.max.apply(null, def.map((h) => col[h])) + 1;
  const t = {
    byId: {}, gone: [],
    rows: values.slice(1).map((v, i) => ({ n: i + 2, v: v.slice(0, width) })).filter((r) => r.v.some((x) => x !== '')),
    get: (r, h) => r.v[col[h]],
    set: (r, h, x) => { r.v[col[h]] = x; r.dirty = true; },
    add: (id) => { const r = { n: 0, v: new Array(width).fill(''), dirty: true }; t.rows.push(r); t.byId[id] = r; r.v[col['ID']] = id; return r; },
    remove: (r, id) => { t.rows.splice(t.rows.indexOf(r), 1); delete t.byId[id]; if (r.n) t.gone.push(r.n); },
    save: () => {
      // 文字は先頭に ' を付けて書き、数式や日付に変わるのを防ぐ
      const out = (r) => r.v.map((x) => typeof x === 'string' && x !== '' ? "'" + x : x);
      t.rows.filter((r) => r.dirty && r.n).forEach((r) => { sh.getRange(r.n, 1, 1, width).setValues([out(r)]); });
      const fresh = t.rows.filter((r) => !r.n);
      if (fresh.length) {
        const at = sh.getLastRow() + 1, lack = at + fresh.length - 1 - sh.getMaxRows();
        if (lack > 0) sh.insertRowsAfter(sh.getMaxRows(), lack);
        sh.getRange(at, 1, fresh.length, width).setValues(fresh.map(out));
        fresh.forEach((r, i) => { r.n = at + i; });
      }
      t.gone.sort((a, b) => b - a).forEach((n) => sh.deleteRow(n));
    }
  };
  t.rows.forEach((r) => { const id = t.get(r, 'ID'); if (id !== '') t.byId[id] = r; });
  return t;
}

function base_(t, r) {
  return { id: String(t.get(r, 'ID')), mode: MODE_KEY[t.get(r, '区分')] || 'out', upd: Number(t.get(r, '更新日時')) || 0, del: !!t.get(r, '削除日時') };
}
function recObj_(t, r) {
  return Object.assign(base_(t, r), { date: day_(t.get(r, '日付')), cat: String(t.get(r, 'カテゴリID')), amt: int_(t.get(r, '金額')), memo: String(t.get(r, 'メモ')), est: !!t.get(r, '目安'), fix: String(t.get(r, '定期ID')) });
}
function fixedObj_(t, r) {
  return Object.assign(base_(t, r), {
    name: String(t.get(r, '名前')), cat: String(t.get(r, 'カテゴリID')), amt: int_(t.get(r, '金額')), every: t.get(r, '周期') === '毎年' ? 'y' : 'm',
    mo: int_(t.get(r, '更新月')), day: int_(t.get(r, '日')), vary: !!t.get(r, '金額が毎回変わる'), ord: Number(t.get(r, '並び順')) || 0, start: day_(t.get(r, '開始日'))
  });
}
function catObj_(t, r) {
  return Object.assign(base_(t, r), { name: String(t.get(r, '名前')), icon: String(t.get(r, 'アイコン')), ord: Number(t.get(r, '並び順')) || 0, subs: !!t.get(r, 'SUBS専用') });
}

/* ---------- 小さな道具 ---------- */

function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function day_(v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : ''; }
function toDate_(s) { return Utilities.parseDate(s, TZ, 'yyyy-MM-dd'); }
function ymd_(y, m, d) { return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); }
function isDay_(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || ''); }
function int_(v) { return Math.max(0, Math.round(Number(v)) || 0); }
function str_(v, n) { return String(v === undefined || v === null ? '' : v).slice(0, n); }
function valid_(c) { return c && typeof c.id === 'string' && c.id.length > 0 && c.id.length < 80 && MODE[c.mode] && c.upd > 0; }
