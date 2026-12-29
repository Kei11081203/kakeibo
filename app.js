'use strict';
/* MONEY LOG — 画面と同期。データは端末内に保存し、1日1回スプレッドシートと同期する */

/* ---------- アイコン ---------- */
const UI = {
  left:'M15 5l-7 7 7 7', right:'M9 5l7 7-7 7', grip:'M5 9h14M5 15h14',
  TODAY:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8v8M8 12h8',
  SUBS:'M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5',
  LOG:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  SUMMARY:'M3 20h18M7 20v-8M12 20V5M17 20v-5',
  SETTINGS:'M4 7h9M19 7h1M4 17h1M11 17h9M16 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6M8 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6'
};
const GLYPH = {
  food:['食事','M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 7h3zM17 10v11'],
  bag:['買い物','M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2'],
  train:['電車','M6 4h12v13H6zM6 11h12M9 17l-2 4M15 17l2 4M9 14h.01M15 14h.01'],
  glass:['グラス','M5 4h14l-7 8zM12 12v8M8 20h8'],
  book:['本','M4 5h7a1 1 0 0 1 1 1v14a2 2 0 0 0-2-2H4zM20 5h-7a1 1 0 0 0-1 1v14a2 2 0 0 1 2-2h6z'],
  home:['家','M4 11l8-7 8 7v9H4zM10 20v-6h4v6'],
  bolt:['電気','M13 3L5 14h6l-1 7 8-11h-6z'],
  dots:['点','M6 12h.01M12 12h.01M18 12h.01'],
  case:['かばん','M4 8h16v11H4zM9 8V5h6v3M4 13h16'],
  star:['星','M12 4l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z'],
  chart:['上向きの線','M4 18l6-6 4 4 6-8M15 8h5v5'],
  coins:['コイン','M5 7c0-4 14-4 14 0s-14 4-14 0v10c0 4 14 4 14 0V7M5 12c0 4 14 4 14 0'],
  play:['再生','M4 6h16v12H4zM10 9.5v5l4.5-2.5z'],
  people:['人','M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 19c0-3 2.5-5 6-5s6 2 6 5M16 5.5a3 3 0 0 1 0 5M17.5 14.5c2 .6 3.5 2.2 3.5 4.5'],
  heart:['ハート','M12 20s-8-5-8-11a4 4 0 0 1 8-1.5 4 4 0 0 1 8 1.5c0 6-8 11-8 11z'],
  shirt:['服','M8 4l-5 4 3 3 1-1v10h10V10l1 1 3-3-5-4c-1 2-7 2-8 0z'],
  car:['車','M4 16v-4l2-6h12l2 6v4zM4 12h16M7 16v3M17 16v3'],
  cup:['カップ','M5 8h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h2a2 2 0 0 1 0 4h-2M9 3v2M12 3v2'],
  cut:['はさみ','M6 6a2 2 0 1 0 0 .01M6 18a2 2 0 1 0 0 .01M8 7l12 10M8 17L20 7'],
  study:['学帽','M3 9l9-5 9 5-9 5zM7 11.5V17c2 2 8 2 10 0v-5.5'],
  trip:['スーツケース','M4 8h16v11H4zM9 8V4h6v4M9 8v11M15 8v11'],
  tag:['タグ','M4 4h8l8 8-8 8-8-8zM8 8h.01']
};

/* ---------- 端末内のデータ ---------- */
const STORE = 'kakeibo-data', KINDS = ['cat', 'fixed', 'rec'], MAXCAT = 12;
const OTHER = { out:'other-out', in:'other-in', save:'saving' };
function fresh() {
  const c = (id, mode, name, icon, ord, subs = false) => ({ id, mode, name, icon, ord, subs, upd:1, del:false });
  const cat = [
    c('food','out','食費','food',1), c('daily','out','日用品','bag',2), c('transport','out','交通','train',3), c('social','out','交際','glass',4),
    c('hobby','out','趣味','book',5), c('housing','out','住まい','home',6), c('utility','out','光熱・通信','bolt',7), c('other-out','out','その他','dots',8),
    c('subs','out','サブスク','play',1,true), c('family','out','家族','people',2,true),
    c('salary','in','給与','case',1), c('bonus','in','賞与','star',2), c('side','in','副収入','chart',3), c('other-in','in','その他','dots',4),
    c('invest','save','投資','chart',1), c('saving','save','貯金','coins',2)
  ];
  return { cat, fixed:[], rec:[], dirty:{ cat:Object.fromEntries(cat.map((x) => [x.id, 1])), fixed:{}, rec:{} }, rev:0, url:'', key:'', last:0, sheet:'', sheetName:'' };
}
let db = load();
function load() {
  try { const d = JSON.parse(localStorage.getItem(STORE)); if (d && d.cat) return { ...fresh(), ...d }; } catch (e) { console.error(e); }
  return fresh();
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(db)); return true; }
  catch (e) { toast('保存できませんでした。端末の空き容量を確認してください', true); return false; }
}
function touch(kind, o) { o.upd = Math.max(Date.now(), (o.upd || 0) + 1); db.dirty[kind][o.id] = 1; }
const uid = () => crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
const unsent = () => KINDS.reduce((n, k) => n + Object.keys(db.dirty[k]).filter((id) => k !== 'cat' || (find('cat', id) || {}).upd > 1).length, 0);
const find = (kind, id) => db[kind].find((x) => x.id === id);

/* ---------- 日付と計算 ---------- */
const p2 = (n) => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${p2(m)}-${p2(d)}`;
const iso = (d) => ymd(d.getFullYear(), d.getMonth() + 1, d.getDate());
const parts = (s) => s.split('-').map(Number);
const dim = (y, m) => new Date(y, m, 0).getDate();
const add = (a) => a.reduce((x, y) => x + y, 0);
const now = () => { const [y, m, d] = parts(iso(new Date())); return { y, m, d, s:ymd(y, m, d) }; };
const wd = (s) => { const [y, m, d] = parts(s); return '日月火水木金土'[new Date(y, m - 1, d).getDay()] + '曜日'; };
const recs = () => { const y = now().y + '-'; return db.rec.filter((r) => !r.del && r.date.startsWith(y)); };
const inMonth = (m) => m ? recs().filter((r) => Number(r.date.slice(5, 7)) === m) : recs();
const sumOf = (list, mode) => add(list.filter((r) => r.mode === mode).map((r) => r.amt));
const spent = (s) => sumOf(db.rec.filter((r) => !r.del && r.date === s), 'out');
const cats = (mode, subs = false) => db.cat.filter((c) => !c.del && c.mode === mode && c.subs === subs).sort((a, b) => a.ord - b.ord);
const catOf = (id, mode) => { const c = find('cat', id); return c && !c.del ? c : find('cat', OTHER[mode]) || c || { id:'', name:'その他', icon:'dots' }; };
const fixedList = () => db.fixed.filter((f) => !f.del).sort((a, b) => a.ord - b.ord || (a.id < b.id ? -1 : 1));
const yet = (f) => !f.amt || !f.day || (f.every === 'y' && !f.mo);
const perMonth = (a) => Math.round(add(a.map((f) => f.every === 'y' ? f.amt / 12 : f.amt)));
const perYear = (a) => add(a.map((f) => f.every === 'y' ? f.amt : f.amt * 12));
function nextDate(f) {
  const t = now();
  for (let y = t.y, m = t.m, i = 0; i < 25; i++, m === 12 ? (y++, m = 1) : m++) {
    if (f.every === 'y' && m !== f.mo) continue;
    const d = Math.min(f.day, dim(y, m));
    if (ymd(y, m, d) > t.s) return `${m}/${d}`;
  }
  return '';
}

/* ---------- 画面の状態 ---------- */
const blank = () => ({ mode:'out', cat:(cats('out')[0] || {}).id, amt:'', memo:'', edit:null });
const t0 = now();
const S = { tab:'TODAY', today:t0.s, date:t0.s, lm:t0.m, sel:t0.s, month:t0.m, span:'month', f:blank(), m:null, sort:false, cfg:null, c:null, conn:null, busy:false, err:'' };

const $ = (id) => document.getElementById(id);
const yen = (n) => (n < 0 ? '−' : '') + '¥' + Math.abs(n).toLocaleString('ja-JP');
const sign = (n) => (n > 0 ? '+' : '') + yen(n);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const svg = (d, z = 20) => `<svg width="${z}" height="${z}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ic = (c, z) => svg((GLYPH[c.icon] || GLYPH.tag)[1], z);
const opt = (act, v, on, cls, body) => `<button type="button" class="opt ${cls}" data-act="${act}" data-v="${esc(v)}" aria-pressed="${on}">${body}</button>`;
const catGrid = (act, list, cur) => `<div class="g4">${list.map((c) => opt(act, c.id, c.id === cur, 'cat', ic(c) + esc(c.name))).join('')}</div>`;
const step = (act, text, prev, next, pl, nl) => `<div class="nav"><button type="button" data-act="${act}" data-v="-1" aria-label="${pl}" ${prev ? '' : 'disabled'}>${svg(UI.left, 18)}</button><h1>${text}</h1><button type="button" data-act="${act}" data-v="1" aria-label="${nl}" ${next ? '' : 'disabled'}>${svg(UI.right, 18)}</button></div>`;
const gripBtn = (name) => `<button type="button" class="grip" aria-label="${esc(name)}を移動（上下キーでも動かせます）">${svg(UI.grip, 22)}</button>`;

/* ---------- 各画面 ---------- */
const views = {
  TODAY() {
    const f = S.f, t = now(), [, m, d] = parts(S.date);
    const keys = ['7','8','9','⌫','4','5','6','AC','1','2','3','0','00','000'], names = { '⌫':'1文字消す', AC:'すべて消す' };
    let list = f.mode === 'save' ? cats('save') : cats(f.mode);
    if (!list.some((c) => c.id === f.cat)) list = [...list.slice(0, MAXCAT - 1), catOf(f.cat, f.mode)];
    return `<header><div><div class="lab">${S.date === t.s ? '今日・' : ''}${wd(S.date)}</div>${step('day', m + '/' + d, S.date > ymd(t.y, 1, 1), S.date < t.s, '前の日', '次の日')}</div>
      ${f.edit ? `<div class="sum edit"><span class="lab">記録を編集中</span><div><button type="button" data-act="cancel">やめる</button><button type="button" class="del" data-act="delete">削除</button></div></div>` : `<div class="sum"><span class="lab">この日の支出</span><b>${yen(spent(S.date))}</b></div>`}</header>
      <div class="g2">${f.mode === 'save' ? opt('mode','save',true,'seg','積立') : opt('mode','out',f.mode === 'out','seg','支出') + opt('mode','in',f.mode === 'in','seg','収入')}</div>
      <section class="card amt"><div><span class="mono">AMOUNT</span><b id="amt"></b></div><input id="memo" aria-label="メモ" placeholder="メモ（任意）" maxlength="60" autocomplete="off" enterkeyhint="done" value="${esc(f.memo)}"></section>
      ${catGrid('cat', list, f.cat)}
      <div class="pad">${keys.map((k) => `<button type="button" data-act="key" data-v="${k}" aria-label="${names[k] || k}">${k}</button>`).join('')}
      <button type="button" class="save" id="save" data-act="save">${f.edit ? '更新' : '記録'}</button></div>`;
  },
  SUBS() {
    const m = S.m, dayName = (d) => !d ? '未入力' : d === 31 ? '月末' : d + '日';
    if (m) {
      const list = m.mode === 'out' ? [...cats('out', true), ...cats('out')] : cats(m.mode);
      const select = (k, n, cur, name) => `<select data-f="${k}">${Array.from({ length:n + 1 }, (_, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>${name(i)}</option>`).join('')}</select>`;
      return `<header><div><div class="lab">定期の登録</div><h1>${m.id ? '編集' : '新しく追加'}</h1></div><div class="edit"><button type="button" data-act="mclose">やめる</button>${m.id ? '<button type="button" class="del" data-act="mdel">削除</button>' : ''}</div></header>
      <div class="g3">${opt('mmode','out',m.mode === 'out','seg','支出')}${opt('mmode','in',m.mode === 'in','seg','収入')}${opt('mmode','save',m.mode === 'save','seg','積立')}</div>
      <section class="card form"><label><span>名前</span><input data-f="name" placeholder="例：保険料" maxlength="30" autocomplete="off" value="${esc(m.name)}"></label>
      <label><span>${m.every === 'y' ? '1年分の金額（円）' : '金額（円）'}</span><input data-f="amt" inputmode="numeric" placeholder="0" autocomplete="off" value="${m.amt ? Number(m.amt).toLocaleString() : ''}"></label>
      <label><span>支払い</span><select data-f="every"><option value="m" ${m.every === 'm' ? 'selected' : ''}>毎月</option><option value="y" ${m.every === 'y' ? 'selected' : ''}>毎年（年間契約）</option></select></label>
      ${m.every === 'y' ? `<label><span>更新月</span>${select('mo', 12, m.mo, (i) => i ? i + '月' : '未入力')}</label>` : ''}
      <label><span>${m.every === 'y' ? '更新日' : '毎月の日付'}</span>${select('day', 31, m.day, dayName)}</label>
      <label><span>金額が毎回変わる<p class="lab">目安の金額で記録し、あとで直します</p></span><input type="checkbox" data-f="vary" ${m.vary ? 'checked' : ''}></label></section>
      ${catGrid('mcat', list, m.cat)}
      <button type="button" class="big" id="msave" data-act="msave">${m.id ? '更新する' : '登録する'}</button>`;
    }
    const list = fixedList(), n = list.filter(yet).length;
    const when = (f) => f.every === 'y' ? '年払い・' + (f.day && f.mo ? `毎年${f.mo}月${f.day === 31 ? '末' : f.day + '日'}` : '更新日 未入力') : f.day ? '毎月' + dayName(f.day) : '日付 未入力';
    const row = (f) => {
      const c = catOf(f.cat, f.mode);
      return S.sort ? `<div class="row srow" data-id="${esc(f.id)}">${ic(c)}<div>${esc(f.name)}</div>${gripBtn(f.name)}</div>`
        : `<button type="button" class="row" data-act="medit" data-v="${esc(f.id)}">${ic(c)}<div>${esc(f.name)}<p>${when(f)}${c.id === 'subs' ? '' : '・' + esc(c.name)}</p></div><div class="end">${f.amt ? `<b class="${f.mode}">${f.vary ? '約' : ''}${yen(f.amt)}${f.every === 'y' ? '<small>/年</small>' : ''}</b>` : '<b class="todo">金額を入力</b>'}${yet(f) ? '' : `<p>次回 ${nextDate(f)}</p>`}</div></button>`;
    };
    const groups = [['サブスク', (f) => f.cat === 'subs'], ['その他の固定費', (f) => f.mode === 'out' && f.cat !== 'subs'], ['積立', (f) => f.mode === 'save'], ['収入', (f) => f.mode === 'in']].map(([name, test]) => {
      const g = list.filter(test), s = perMonth(g);
      return g.length ? `<div class="head grp"><h2>${name} <span class="lab">${g.length}件</span></h2><div><b>${s ? yen(s) + '<small>/月</small>' : '未入力'}</b>${name === 'サブスク' && s ? `<span class="lab">年間 ${yen(perYear(g))}</span>` : ''}</div></div><section class="card list">${g.map(row).join('')}</section>` : '';
    }).join('');
    return `<header><div><div class="lab">${n ? `未入力が${n}件あります` : '決まった日に自動で記録'}</div><h1>定期の登録</h1></div><div class="sum"><span class="lab">固定費（月あたり）</span><b>${yen(perMonth(list.filter((f) => f.mode === 'out')))}</b></div></header>
      <div class="head tools"><span class="lab">${S.sort ? '右のつまみを上下に動かします' : list.length + '件'}</span>${list.length > 1 ? `<button type="button" data-act="sort">${S.sort ? '完了' : '並べ替え'}</button>` : ''}</div>
      ${groups || '<section class="card list"><p class="empty">まだ登録がありません</p></section>'}
      ${S.sort ? '' : '<button type="button" class="big" data-act="madd">定期の登録を追加</button>'}`;
  },
  LOG() {
    const t = now(), m = S.lm, month = inMonth(m), list = month.filter((r) => r.date === S.sel);
    let cells = [...'日月火水木金土'].map((w) => `<span>${w}</span>`).join('') + '<i></i>'.repeat(new Date(t.y, m - 1, 1).getDay());
    for (let d = 1; d <= dim(t.y, m); d++) {
      const s = ymd(t.y, m, d), x = sumOf(month.filter((r) => r.date === s), 'out');
      cells += `<button type="button" data-act="sel" data-v="${s}" aria-pressed="${s === S.sel}" ${s > t.s ? 'disabled' : ''}>${d}<small>${x ? x.toLocaleString() : '&nbsp;'}</small></button>`;
    }
    const row = (r) => { const c = catOf(r.cat, r.mode); return `<button type="button" class="row" data-act="edit" data-v="${esc(r.id)}">${ic(c)}<div>${esc(r.memo || c.name)}<p>${esc(c.name)}${r.fix ? '・定期の登録' : ''}</p></div><b class="${r.mode}">${r.est ? '約' : r.mode === 'in' ? '+' : ''}${yen(r.amt)}</b></button>`; };
    return `<header><div><div class="lab">${t.y}年の記録</div>${step('lmonth', m + '月', m > 1, m < t.m, '前の月', '次の月')}</div><div class="sum"><span class="lab">支出の合計</span><b>${yen(sumOf(month, 'out'))}</b></div></header>
      <section class="card cal">${cells}</section>
      <div class="head"><h2 style="font-size:17px">${m}/${parts(S.sel)[2]} <span class="lab">${wd(S.sel)}</span></h2><b>${yen(sumOf(list, 'out'))}</b></div>
      <section class="card list">${list.length ? list.map(row).join('') : '<p class="empty">この日の記録はありません</p>'}</section>
      ${list.length ? '<p class="lab" style="text-align:center">記録をタップすると編集・削除できます</p>' : ''}`;
  },
  SUMMARY() {
    const t = now(), year = S.span === 'year', m = year ? 0 : S.month, list = inMonth(m), yearRecs = recs();
    const out = sumOf(list, 'out'), inc = sumOf(list, 'in'), sv = sumOf(list, 'save');
    const first = yearRecs.reduce((a, r) => Math.min(a, Number(r.date.slice(5, 7))), t.m);
    const ms = Array.from({ length:12 }, (_, i) => i + 1), tot = ms.map((x) => sumOf(inMonth(x), 'out')), max = Math.max(...tot);
    const diff = m > first ? out - tot[m - 2] : null;
    const by = {};
    list.filter((r) => r.mode === 'out').forEach((r) => { const c = catOf(r.cat, 'out'); (by[c.id] = by[c.id] || { c, v:0 }).v += r.amt; });
    const rows = Object.values(by).sort((a, b) => b.v - a.v);
    const head = year
      ? `<div><div class="lab">${first === t.m ? '' : first + '月〜'}${t.m}月</div><h1>${t.y}年</h1></div><div class="sum"><span class="lab">支出の月平均</span><b>${yen(Math.round(out / (t.m - first + 1)))}</b></div>`
      : `<div><div class="lab">${t.y}年</div>${step('month', m + '月', m > 1, m < t.m, '前の月', '次の月')}</div><div class="sum"><span class="lab">支出の前月比</span><b>${diff === null ? '—' : sign(diff)}</b></div>`;
    const mid = year
      ? `<section class="card"><h2 class="ttl">月ごとの収支</h2><div class="yr yh"><span>月</span><span>収入</span><span>支出</span><span>収支</span></div>${ms.map((x, i) => {
          const a = sumOf(inMonth(x), 'in');
          return x > t.m || x < first ? `<div class="yr off"><span>${x}月</span><span>—</span><span>—</span><span>—</span></div>` : `<button type="button" class="yr" data-act="open" data-v="${x}"><span>${x}月</span><span>${a.toLocaleString()}</span><span>${tot[i].toLocaleString()}</span><b>${sign(a - tot[i]).replace('¥', '')}</b></button>`;
        }).join('')}</section>`
      : `<section class="card"><h2 class="ttl">月ごとの支出 <span class="lab">万円</span></h2><div class="bars">${ms.map((x, i) => `<button type="button" data-act="bar" data-v="${x}" aria-pressed="${x === m}" aria-label="${x}月 ${yen(tot[i])}" ${x > t.m ? 'disabled' : ''}><span>${tot[i] ? (tot[i] / 10000).toFixed(1) : ''}</span><i style="height:${max ? Math.round(tot[i] / max * 86) : 0}px"></i><span>${x}</span></button>`).join('')}</div></section>`;
    return `<header>${head}</header>
      <div class="g2">${opt('span','month',!year,'seg','月')}${opt('span','year',year,'seg','年間')}</div>
      <section class="card"><span class="mono">BALANCE</span> <span class="lab">収入 − 支出</span><div class="bal">${sign(inc - out)}</div>
      <div class="io"><div><span class="lab">収入</span><b class="in">${yen(inc)}</b></div><div><span class="lab">支出</span><b>${yen(out)}</b></div><div><span class="lab">積立</span><b>${yen(sv)}</b></div></div>
      <div class="rest"><span>手元に残るお金</span><b>${yen(inc - out - sv)}</b></div></section>
      ${mid}
      <section class="card"><h2 class="ttl">カテゴリ別の支出${year ? '（年間）' : ''}</h2>${rows.length ? rows.map(({ c, v }) => `<div class="cr"><div><span>${esc(c.name)}</span><b>${yen(v)}</b><span class="lab">${Math.round(v / out * 100)}%</span></div><div class="tr"><i style="width:${v / rows[0].v * 100}%"></i></div></div>`).join('') : '<p class="empty">まだ支出の記録がありません</p>'}</section>`;
  },
  SETTINGS() {
    if (S.conn) return connForm();
    if (S.cfg) return S.c ? catForm() : catList();
    const item = (t, s, v = '') => `<div class="row"><div>${t}<p>${s}</p></div><span class="lab">${v}</span></div>`;
    const link = (act, v, t, s, right) => `<button type="button" class="row" data-act="${act}" data-v="${v}"><div>${t}<p>${s}</p></div><span class="lab">${right}</span>${svg(UI.right, 16)}</button>`;
    const n = unsent(), names = (m) => esc(cats(m).map((c) => c.name).join('、')), on = !!db.url;
    const last = db.last ? (iso(new Date(db.last)) === now().s ? '今日 ' : `${new Date(db.last).getMonth() + 1}/${new Date(db.last).getDate()} `) + new Date(db.last).toLocaleTimeString('ja-JP', { hour:'numeric', minute:'2-digit' }) : 'まだ同期していません';
    return `<header><div><div class="lab">MONEY LOG</div><h1>設定</h1></div></header>
      <div class="head"><span class="mono">SPREADSHEET</span></div>
      ${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
      <section class="card list">${link('conn', '', '接続', on ? esc(db.sheetName || '設定済み') : 'スプレッドシートにつなぎます', on ? '設定済み' : '<span class="todo">未設定</span>')}${item('自動同期', 'その日最初に開いたときに同期します', '1日1回')}${item('最後の同期', last)}${item('未送信の変更', '次の同期でまとめて送ります', n + '件')}</section>
      ${on ? `<button type="button" class="big" data-act="sync" ${S.busy ? 'disabled' : ''}>${S.busy ? '同期しています…' : '今すぐ同期'}</button>` : ''}
      ${db.sheet ? `<a class="sub" href="${esc(db.sheet)}" target="_blank" rel="noopener">スプレッドシートを開く</a>` : ''}
      <div class="head"><span class="mono">CATEGORY</span></div>
      <section class="card list">${link('cfg', 'out', '支出カテゴリ', names('out'), cats('out').length + '件')}${link('cfg', 'in', '収入カテゴリ', names('in'), cats('in').length + '件')}</section>`;
  }
};
const connForm = () => `<header><div><div class="lab">設定</div><h1>接続</h1></div><div class="edit"><button type="button" data-act="cclose">やめる</button></div></header>
  <section class="card form col"><label><span>ウェブアプリのURL</span><input id="curl" type="url" placeholder="https://script.google.com/…/exec" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(S.conn.url)}"></label>
  <label><span>合言葉</span><input id="ckey" type="password" placeholder="${db.key ? '設定済み（変えるときだけ入力）' : '貼り付けてください'}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(S.conn.key)}"></label></section>
  <p class="lab" style="padding:0 4px;line-height:1.7">合言葉はスプレッドシートのメニュー「MONEY LOG」→「合言葉を表示」で確認できます。この端末の中だけに保存します。</p>
  ${S.err ? `<p class="err" role="alert">${esc(S.err)}</p>` : ''}
  <button type="button" class="big" data-act="connect" ${S.busy ? 'disabled' : ''}>${S.busy ? '接続しています…' : '保存して同期する'}</button>`;
const catList = () => {
  const a = cats(S.cfg);
  return `<header><div><div class="lab">設定</div><h1>${S.cfg === 'out' ? '支出' : '収入'}カテゴリ</h1></div><div class="edit"><button type="button" data-act="cfg" data-v="">戻る</button></div></header>
    <p class="lab" style="padding:0 4px">タップで編集、右のつまみで並べ替え</p>
    <section class="card list">${a.map((c) => `<div class="row srow" data-id="${esc(c.id)}">${ic(c)}<button type="button" class="cname" data-act="cedit" data-v="${esc(c.id)}">${esc(c.name)}</button>${gripBtn(c.name)}</div>`).join('')}</section>
    <button type="button" class="big" data-act="cadd" ${a.length >= MAXCAT ? 'disabled' : ''}>カテゴリを追加</button>
    <p class="lab" style="text-align:center">${a.length} / ${MAXCAT}件</p>`;
};
const catForm = () => {
  const c = S.c, keep = c.id === OTHER[S.cfg];
  return `<header><div><div class="lab">${S.cfg === 'out' ? '支出' : '収入'}カテゴリ</div><h1>${c.id ? '編集' : '新しく追加'}</h1></div><div class="edit"><button type="button" data-act="cclose">やめる</button>${c.id && !keep ? '<button type="button" class="del" data-act="cdel">削除</button>' : ''}</div></header>
    <section class="card form"><label><span>名前</span><input id="cname" placeholder="例：医療" maxlength="8" autocomplete="off" value="${esc(c.name)}" ${keep ? 'readonly' : ''}></label></section>
    <p class="lab" id="cmsg" role="status" style="padding:0 4px;min-height:16px">${keep ? '「その他」は名前の変更と削除ができません' : ''}</p>
    <div class="g4">${Object.entries(GLYPH).map(([k, [n, d]]) => `<button type="button" class="opt cat" data-act="cicon" data-v="${k}" aria-label="${n}のアイコン" aria-pressed="${k === c.icon}">${svg(d, 22)}</button>`).join('')}</div>
    <button type="button" class="big" id="csave" data-act="csave">${c.id ? '更新する' : '追加する'}</button>`;
};
const taken = (n) => db.cat.some((c) => !c.del && c.mode === S.cfg && c.name === n && c.id !== S.c.id);

/* ---------- 描画 ---------- */
function check() {
  const a = $('amt'), f = S.f;
  if (a) {
    a.textContent = yen(Number(f.amt));
    a.style.color = !f.amt ? 'var(--sub)' : f.mode === 'in' ? 'var(--green)' : '';
    $('save').disabled = !Number(f.amt);
  }
  if ($('msave')) $('msave').disabled = !S.m.name.trim();
  if ($('csave')) {
    const n = S.c.name.trim();
    $('csave').disabled = !n || taken(n);
    if (S.c.id !== OTHER[S.cfg]) $('cmsg').textContent = n && taken(n) ? '同じ名前のカテゴリがあります' : '';
  }
}
function draw() {
  document.documentElement.classList.toggle('fix', S.tab === 'TODAY');
  $('app').innerHTML = views[S.tab]();
  const warn = !db.url || S.err;
  $('tabs').innerHTML = ['TODAY', 'SUBS', 'LOG', 'SUMMARY', 'SETTINGS'].map((t) => `<button type="button" data-act="tab" data-v="${t}" ${t === S.tab ? 'aria-current="page"' : ''} ${t === 'SETTINGS' && warn ? 'class="warn" aria-label="SETTINGS（確認が必要です）"' : ''}>${svg(UI[t], 22)}${t}</button>`).join('');
  check();
}
/** 入力や並べ替えの途中でなければ描き直す */
function refresh() {
  const el = document.activeElement;
  if (drag || S.m || S.c || (el && /^(INPUT|SELECT)$/.test(el.tagName))) return;
  draw();
}
let timer;
function toast(t, bad) {
  $('toast').textContent = t;
  $('toast').className = 'on' + (bad ? ' bad' : '');
  clearTimeout(timer);
  timer = setTimeout(() => { $('toast').className = ''; }, bad ? 4000 : 1800);
}
function go(t) { S.tab = t; draw(); $('view').scrollTop = 0; }
function leave() { S.f = blank(); S.date = now().s; }

/* ---------- 同期 ---------- */
async function sync(manual) {
  if (S.busy || !db.url || !db.key) return;
  S.busy = true; S.err = '';
  if (manual) draw();
  const sent = {}, changes = {};
  KINDS.forEach((k) => {
    changes[k] = db[k].filter((o) => db.dirty[k][o.id]).map((o) => ({ ...o }));
    changes[k].forEach((o) => { sent[k + o.id] = o.upd; });
  });
  const ctl = new AbortController(), kill = setTimeout(() => ctl.abort(), 90000);
  try {
    let r, text;
    try {
      r = await fetch(db.url, { method:'POST', headers:{ 'Content-Type':'text/plain;charset=utf-8' }, body:JSON.stringify({ key:db.key, since:db.rev, year:now().y, changes }), signal:ctl.signal });
      text = await r.text();
    } catch (e) { throw new Error('通信できませんでした。電波と、接続のURL・公開設定を確認してください'); }
    let res;
    try { res = JSON.parse(text); } catch (e) { throw new Error('スプレッドシート側から正しい返事がありません。URLと公開設定を確認してください'); }
    if (!res.ok) throw new Error(res.error === 'key' ? '合言葉が違います' : 'スプレッドシート側でエラーが起きました：' + res.error);
    KINDS.forEach((k) => {
      changes[k].forEach((o) => { const cur = find(k, o.id); if (!cur || cur.upd === sent[k + o.id]) delete db.dirty[k][o.id]; });
      const at = new Map(db[k].map((o, i) => [o.id, i]));
      res.changes[k].forEach((o) => {
        if (db.dirty[k][o.id]) return;
        if (at.has(o.id)) db[k][at.get(o.id)] = o; else { at.set(o.id, db[k].length); db[k].push(o); }
      });
    });
    Object.assign(db, { rev:res.rev, last:Date.now(), sheet:/^https:\/\/docs\.google\.com\//.test(res.url) ? res.url : '', sheetName:res.name });
    // 送信済みの前年分と削除済みは端末から片付ける（シートには残る）
    const y = String(now().y);
    db.rec = db.rec.filter((o) => db.dirty.rec[o.id] || (!o.del && o.date.slice(0, 4) >= y));
    db.fixed = db.fixed.filter((o) => db.dirty.fixed[o.id] || !o.del);
    save();
    if (manual) toast('同期しました');
  } catch (e) {
    S.err = e.message;
    if (manual) toast('同期できませんでした', true);
  } finally {
    clearTimeout(kill);
    S.busy = false;
    if (manual && !S.err) S.conn = null;
    if (manual) draw(); else refresh();
  }
}
/** 開いたとき・戻ったとき・通信が戻ったとき。その日まだ同期していなければ同期する */
function wake() {
  const t = now();
  if (S.today !== t.s) {
    const moved = S.today.slice(0, 7) !== t.s.slice(0, 7), was = S.today;
    S.today = t.s;
    if (!S.f.edit && S.date === was) S.date = t.s;
    if (S.date.slice(0, 4) !== String(t.y)) { S.f = blank(); S.date = t.s; }
    if (S.sel === was || moved) { S.sel = t.s; S.lm = t.m; }
    if (moved) S.month = t.m;
    refresh();
  }
  if (!db.last || iso(new Date(db.last)) !== t.s) sync(false);
}

/* ---------- 操作 ---------- */
function reorder(kind, list) { list.forEach((o, i) => { if (o.ord !== i + 1) { o.ord = i + 1; touch(kind, o); } }); save(); }
const complete = (f) => !yet(f);
const acts = {
  tab(v) { S.m = null; S.sort = false; S.cfg = S.c = S.conn = null; if (S.f.edit) leave(); go(v); },
  day(v) { const [y, m, d] = parts(S.date); S.date = iso(new Date(y, m - 1, d + Number(v))); draw(); },
  mode(v) { if (S.f.mode !== v) { S.f.mode = v; S.f.cat = cats(v)[0].id; } draw(); },
  cat(v) { S.f.cat = v; draw(); },
  key(k) {
    const f = S.f;
    if (k === 'AC') f.amt = '';
    else if (k === '⌫') f.amt = f.amt.slice(0, -1);
    else { const n = (f.amt + k).replace(/^0+/, ''); if (n.length <= 7) f.amt = n; }
    check();
  },
  save() {
    const f = S.f, amt = Number(f.amt);
    if (!amt) return;
    const data = { date:S.date, cat:f.cat, amt, memo:f.memo.trim(), mode:f.mode };
    S.sel = S.date; S.lm = parts(S.date)[1];
    if (f.edit) {
      const r = find('rec', f.edit);
      if (r) { Object.assign(r, data, { est:false, del:false }); touch('rec', r); }
      const ok = save();
      leave(); go('LOG'); if (ok) toast('記録を更新しました');
    } else {
      const r = { id:uid(), ...data, est:false, fix:'', del:false, upd:0 };
      db.rec.push(r); touch('rec', r);
      const ok = save();
      S.f = blank(); draw(); if (ok) toast(yen(amt) + ' を記録しました');
    }
  },
  edit(v) { const r = find('rec', v); if (!r) return draw(); S.date = r.date; S.f = { mode:r.mode, cat:r.cat, amt:String(r.amt), memo:r.memo, edit:r.id }; go('TODAY'); },
  cancel() { leave(); go('LOG'); },
  delete() {
    if (!confirm('この記録を削除しますか？')) return;
    const r = find('rec', S.f.edit);
    if (r) { r.del = true; touch('rec', r); save(); }
    leave(); go('LOG'); toast('記録を削除しました');
  },
  lmonth(v) { const t = now(); S.lm += Number(v); S.sel = S.lm === t.m ? t.s : ymd(t.y, S.lm, 1); draw(); },
  sel(v) { S.sel = v; draw(); },
  month(v) { S.month += Number(v); draw(); },
  bar(v) { S.month = Number(v); draw(); },
  span(v) { S.span = v; draw(); },
  open(v) { S.month = Number(v); S.span = 'month'; go('SUMMARY'); },
  sort() { S.sort = !S.sort; draw(); },
  madd() { S.m = { id:null, name:'', amt:'', day:0, cat:'subs', vary:false, mode:'out', every:'m', mo:0 }; go('SUBS'); },
  medit(v) { const f = find('fixed', v); if (!f) return draw(); S.m = { ...f, cat:catOf(f.cat, f.mode).id }; go('SUBS'); },
  mclose() { S.m = null; go('SUBS'); },
  mmode(v) { if (S.m.mode !== v) { S.m.mode = v; S.m.cat = v === 'out' ? 'subs' : cats(v)[0].id; } draw(); },
  mcat(v) { S.m.cat = v; draw(); },
  mdel() {
    if (!confirm('この定期の登録を削除しますか？\nこれまでの記録は残ります。')) return;
    const f = find('fixed', S.m.id);
    if (f) { f.del = true; touch('fixed', f); save(); }
    acts.mclose(); toast('定期の登録を削除しました');
  },
  msave() {
    const m = { ...S.m, name:S.m.name.trim(), amt:Number(S.m.amt) || 0 }, old = m.id && find('fixed', m.id);
    if (!m.name) return;
    if (m.every === 'm') m.mo = 0;
    // 入力がそろった日・期日を変えた日より後の期日から自動記録する
    if (!old || !complete(old) || old.day !== m.day || old.every !== m.every || old.mo !== m.mo) m.start = now().s;
    if (old) { Object.assign(old, m); touch('fixed', old); }
    else { Object.assign(m, { id:uid(), upd:0, del:false, ord:Math.max(0, ...db.fixed.map((f) => f.ord)) + 1 }); db.fixed.push(m); touch('fixed', m); }
    const ok = save();
    acts.mclose(); if (ok) toast(old ? '定期の登録を更新しました' : '定期の登録を追加しました');
  },
  sync() { sync(true); },
  conn() { S.err = ''; S.conn = { url:db.url, key:'' }; go('SETTINGS'); },
  connect() {
    const url = S.conn.url.trim(), key = S.conn.key.trim() || db.key;
    if (!/^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[\w-]+\/exec$/.test(url)) { S.err = 'URLは「https://script.google.com/」で始まり「/exec」で終わるものを貼り付けてください'; return draw(); }
    if (!key) { S.err = '合言葉を入力してください'; return draw(); }
    if (url !== db.url) { db.rev = 0; KINDS.forEach((k) => db[k].forEach((o) => { db.dirty[k][o.id] = 1; })); }
    db.url = url; db.key = key; save(); sync(true);
  },
  cfg(v) { S.cfg = v || null; S.c = null; go('SETTINGS'); },
  cadd() { S.c = { id:'', name:'', icon:'tag' }; go('SETTINGS'); },
  cedit(v) { const c = find('cat', v); S.c = { id:c.id, name:c.name, icon:c.icon }; go('SETTINGS'); },
  cclose() { S.c = S.conn = null; S.err = ''; go('SETTINGS'); },
  cicon(v) { S.c.icon = v; draw(); },
  csave() {
    const { id, icon } = S.c, name = S.c.name.trim();
    if (!name || taken(name)) return;
    if (id) { const c = find('cat', id); Object.assign(c, { name, icon }); touch('cat', c); save(); }
    else {
      const c = { id:uid(), mode:S.cfg, name, icon, ord:0, subs:false, upd:0, del:false }, list = cats(S.cfg);
      const at = list.findIndex((x) => x.id === OTHER[S.cfg]);
      list.splice(at < 0 ? list.length : at, 0, c); db.cat.push(c); touch('cat', c); reorder('cat', list);
    }
    S.f = blank(); acts.cclose(); toast(id ? 'カテゴリを更新しました' : 'カテゴリを追加しました');
  },
  cdel() {
    const c = find('cat', S.c.id), hit = [['rec', db.rec], ['fixed', db.fixed]].map(([k, a]) => [k, a.filter((x) => !x.del && x.cat === c.id)]), n = hit[0][1].length + hit[1][1].length;
    if (!confirm(`「${c.name}」を削除しますか？` + (n ? `\n使っている${n}件は「その他」に移します。` : ''))) return;
    hit.forEach(([k, a]) => a.forEach((x) => { x.cat = OTHER[c.mode]; touch(k, x); }));
    c.del = true; touch('cat', c); save();
    S.f = blank(); acts.cclose(); toast('カテゴリを削除しました');
  }
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const { act, v } = b.dataset;
  acts[act](v);
  if (!b.isConnected) document.querySelector(`[data-act="${act}"]${v ? `[data-v="${CSS.escape(v)}"]` : ''}`)?.focus({ preventScroll:true });
});
document.addEventListener('input', (e) => {
  const el = e.target, k = el.dataset.f;
  if (el.id === 'memo') S.f.memo = el.value;
  if (el.id === 'cname') S.c.name = el.value;
  if (el.id === 'curl') S.conn.url = el.value;
  if (el.id === 'ckey') S.conn.key = el.value;
  if (k === 'amt') {
    S.m.amt = el.value.normalize('NFKC').replace(/\D/g, '').slice(0, 7);
    if (!e.isComposing) el.value = S.m.amt ? Number(S.m.amt).toLocaleString() : '';
  } else if (k) S.m[k] = k === 'vary' ? el.checked : k === 'day' || k === 'mo' ? Number(el.value) : el.value;
  if (k === 'every') draw();
  check();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !e.isComposing) e.target.blur(); });

/* ---------- 並べ替え。つかんだ行は動かさず隣の行を入れ替えるので、指の追跡が途切れない ---------- */
const saveOrder = () => {
  const kind = S.cfg ? 'cat' : 'fixed';
  reorder(kind, [...document.querySelectorAll('.srow')].map((el) => find(kind, el.dataset.id)).filter(Boolean));
  if (S.cfg && !S.f.edit) S.f = blank();
};
let drag = null;
function dragStep() {
  if (!drag) return;
  const { row, y } = drag, prev = row.previousElementSibling, next = row.nextElementSibling;
  const mid = (el) => { const b = el.getBoundingClientRect(); return b.top + b.height / 2; };
  if (prev && y < mid(prev)) row.after(prev);
  else if (next && y > mid(next)) row.before(next);
  if (y < 90) $('view').scrollBy(0, -7);
  else if (y > innerHeight - 130) $('view').scrollBy(0, 7);
  requestAnimationFrame(dragStep);
}
document.addEventListener('pointerdown', (e) => {
  const g = e.target.closest('.grip');
  if (!g || drag) return;
  e.preventDefault();
  drag = { row:g.closest('.row'), y:e.clientY, id:e.pointerId };
  drag.row.classList.add('drag');
  dragStep();
});
document.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id) drag.y = e.clientY; });
const drop = (e) => { if (!drag || e.pointerId !== drag.id) return; drag.row.classList.remove('drag'); drag = null; saveOrder(); };
document.addEventListener('pointerup', drop);
document.addEventListener('pointercancel', drop);
document.addEventListener('keydown', (e) => {
  const g = e.target.closest?.('.grip');
  if (!g || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  const row = g.closest('.row'), sib = e.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling;
  if (!sib) return;
  if (e.key === 'ArrowUp') row.after(sib); else row.before(sib);
  saveOrder();
});

/* ---------- 画面の高さと拡大防止 ---------- */
/** ホーム画面から開いた直後のiPhoneは高さを短く返すことがあるので、画面そのものの高さを使う */
function fit() {
  const full = navigator.standalone === true && innerWidth === screen.width;
  document.documentElement.style.setProperty('--h', full ? Math.max(screen.height, innerHeight) + 'px' : '100dvh');
}
fit();
addEventListener('resize', fit);
// キーボードを閉じたあとに画面が上へずれたままになるのを戻す
document.addEventListener('focusout', () => setTimeout(() => scrollTo(0, 0), 50));
['gesturestart', 'gesturechange'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault(), { passive:false }));
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive:false });

/* ---------- 起動 ---------- */
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake(); });
addEventListener('online', wake);
addEventListener('storage', (e) => { if (e.key === STORE) { db = load(); refresh(); } });
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(console.error);
  // 新しい版が届いたら、入力の途中でなければすぐ切り替える
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (had && !S.busy && !drag && !S.m && !S.c && !S.conn && !S.f.edit && !S.f.amt && !S.f.memo) location.reload();
  });
}
draw();
wake();
