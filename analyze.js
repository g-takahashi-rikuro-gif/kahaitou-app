// 「銘柄を分析」画面：8項目のグラフ・青赤の判定・数値の表・貼り付け・保存・Claudeでの数値集め
//
// S は、いま表示している銘柄のデータ。
//   {code, name, years:[年...], data:{sales:[...], ...}, sources:[...], profile:{...},
//    sample:お試しか, fromClaude:Claudeが集めたか, updated:調べた日}
// store は「この銘柄を保存」で保存した銘柄（このブラウザの中だけ）。

const blank = () => {
  const y = latestFY() - 7;
  return {code:'', name:'', years:Array.from({length:8}, (_,i) => y+i),
          data:Object.fromEntries(ITEMS.map(it => [it.k, Array(8).fill(null)])), sources:[]};
};
let S = clone(SAMPLE);

// 表や概要が「どの会社のものか」を S.owner に覚えておく（コード欄を打ちかえても混ざらないように）
const claim = () => { if (validCode(S.code)) { S.owner = S.code; S.ownerName = S.name || ''; } };
claim();
// コード c が、表や概要の持ち主とちがう会社なら、空の表に切りかえる
function leaveOtherCompany(c) {
  if (!S.owner || S.owner === c) return;
  const typed = (S.name || '') !== S.ownerName ? S.name : '';   // 打ちかえた会社名は残す
  S = blank(); S.code = c; S.name = typed; claim(); all();
}
let store = {};
try { store = JSON.parse(localStorage.getItem('kahaitou-stocks') || '{}') || {}; } catch (e) { store = {}; }
const keepStore = () => { try { localStorage.setItem('kahaitou-stocks', JSON.stringify(store)); return true; } catch (e) { return false; } };
const hasData = () => ITEMS.some(it => S.data[it.k].some(v => v != null));
function say(t) { $('msg').textContent = t; }

// ---- 判定：'g'=青 'r'=赤 'n'=灰色（判定の対象外） ''=値なし ----
function judge(it, arr, i) {
  const v = arr[i];
  if (it.rule === 'payout') {
    if (v == null) return (S.data.eps[i] != null && S.data.eps[i] < 0) ? 'r' : ''; // 赤字の年は赤
    return v >= RULES.payoutMin && v <= RULES.payoutMax ? 'g' : 'r';
  }
  if (v == null) return '';
  if (it.rule === 'opm')  return v >= RULES.opmGood ? 'g' : v < 0 ? 'r' : 'n';
  if (it.rule === 'plus') return v >= 0 ? 'g' : 'r';
  if (it.rule === 'eq')   return v >= RULES.equityGood ? 'g' : 'n';
  const p = arr[i-1]; if (i === 0 || p == null) return 'n';   // 'up'：前年とくらべる
  return v > p ? 'g' : v < p ? 'r' : 'n';
}

// ---- グラフ ----
function drawCharts() {
  if (!hasData()) {
    $('charts').innerHTML = '<p class="empty">まだ数値がありません。「Claudeに調べてもらう」か、下の表に入力・貼り付けをしてください。</p>';
    $('summary').innerHTML = ''; return;
  }
  let html = '', tot = 0, blue = 0, board = '';
  for (const g of GROUPS) {
    html += `<section class="grp"><h2>${g}</h2><div class="cards">`;
    for (const it of ITEMS.filter(x => x.g === g)) {
      const a = S.data[it.k], nums = a.filter(v => v != null);
      const mx = Math.max(0, ...nums), mn = Math.min(0, ...nums), span = (mx - mn) || 1;
      const pp = mx/span*100, np = -mn/span*100;   // 0の線より上と下の高さ
      let cols = '', b = 0, c = 0, len = 1, dots = '';
      a.forEach((v,i) => {
        const j = judge(it, a, i); if (j) { c++; if (j === 'g') b++; }
        dots += `<i class="${j}"></i>`;
        const h = v == null ? 0 : Math.abs(v) / (v >= 0 ? (mx||1) : (-mn||1)) * 100;
        const lab = v == null && it.rule === 'payout' && j === 'r' ? '赤字' : fmt(v, it.u);
        len = Math.max(len, lab.length);
        const bar = cls => `<i class="${cls}" style="height:${h}%"></i>`;
        cols += `<div class="col" style="--p:${pp*1.3}px;--n:${np*1.3}px" title="${esc(S.years[i])}年 ${esc(lab)}">`
             +  `<span class="v">${esc(lab)}</span>`
             +  `<div class="pos">${v != null && v >= 0 ? bar(j||'n') : ''}</div>`
             +  `<div class="neg">${v != null && v < 0 ? bar(j||'n') : ''}</div>`
             +  `<span class="y">${esc(String(S.years[i]).slice(-2))}</span></div>`;
      });
      tot += c; blue += b;
      const tag = c ? `<span class="tag ${b/c >= .6 ? 'g' : b/c < .4 ? 'r' : 'n'}">青 ${b}/${c}</span>` : '';
      board += `<button type="button" data-go="${it.k}"><span>${it.t}</span><b>${c ? `青 ${b}/${c}` : '—'}</b><span class="dots" aria-hidden="true">${dots}</span></button>`;
      html += `<div class="card" id="card-${it.k}"><h3>${it.t}${tag}</h3><p class="q">${it.d}　${it.q}</p><div class="chart" style="--len:${len}">${cols}</div></div>`;
    }
    html += '</div></section>';
  }
  $('charts').innerHTML = html;
  $('summary').innerHTML = `<p class="score">8項目の通信簿　青 <b>${blue}</b> / ${tot} 年分</p><div class="board">${board}</div>`
    + `<p class="note">四角は左から古い年の順です。青は基準に合う年、赤は合わない年、灰色は判定の対象外（前年と同じ、10％未満の黒字など）。項目を押すとグラフに移ります。</p>`;
  fitLabels();
}

// 数字が横に入りきらないグラフは、数字をたて向きにする（省略しないで全部見せる）
function fitLabels() {
  for (const ch of $('charts').querySelectorAll('.chart')) {
    ch.classList.remove('tall');
    if ([...ch.querySelectorAll('.v')].some(v => v.scrollWidth > v.clientWidth)) ch.classList.add('tall');
  }
}
// 画面の幅が変わったとき（スマホの向き、画面の切りかえ）にも合わせ直す
let chartsW = 0;
new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w !== chartsW) { chartsW = w; fitLabels(); } }).observe($('charts'));
document.fonts?.ready.then(fitLabels);

const smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
$('summary').addEventListener('click', e => {
  const k = e.target.closest('[data-go]')?.dataset.go;
  if (k) $('card-' + k).scrollIntoView({behavior: smooth(), block:'center'});
});

// 結果の見出し：表に出ている数値の会社を表示する
function drawTitle() {
  const other = S.owner && S.owner !== S.code;
  const name = other ? S.ownerName : S.name, code = other ? S.owner : S.code;
  $('repTitle').innerHTML = esc(name || code || '会社を選んでください') + (name && code ? ` <small>${esc(code)}</small>` : '');
}

// ---- 数値の表 ----
function drawTable() {
  let h = '<thead><tr><th class="name">項目</th>' + S.years.map((y,i) => `<th><input id="y${i}" data-y="${i}" value="${esc(y)}" inputmode="numeric" aria-label="${i+1}列目の年"></th>`).join('') + '</tr></thead><tbody>';
  for (const it of ITEMS) {
    h += `<tr><th class="name">${it.t}</th>` + S.years.map((y,i) => `<td><input id="c-${it.k}-${i}" data-k="${it.k}" data-i="${i}" inputmode="decimal" value="${S.data[it.k][i] == null ? '' : esc(S.data[it.k][i])}" aria-label="${it.t} ${esc(y)}年"></td>`).join('') + '</tr>';
  }
  $('tbl').innerHTML = h + '</tbody>';
}

// ---- データが古いときの案内と、ボタンの名前 ----
let lookupBusy = null;
function drawFresh() {
  const ys = S.years.map(Number).filter(n => isFinite(n) && n > 1900);
  const last = ys.length ? Math.max(...ys) : 0, want = latestFY();
  $('ask').textContent = lookupBusy ? '調べています…（中止）' : (hasData() && validCode(S.code) ? '最新データに更新' : 'Claudeに調べてもらう');
  const box = $('fresh');
  if (hasData() && last && last < want) {
    box.hidden = false;
    box.textContent = `表のいちばん新しい年は ${last} 年です。${want} 年の決算がもう出ているかもしれません。` +
      ($('ask').hidden ? '表に「年を1つ足す」で列を足して入れてください。' : '「最新データに更新」を押すと、出ている決算までの直近8期に入れ替えます。');
  } else box.hidden = true;
}

// ---- 上の欄（コード・会社名・リンク・出典・保存した銘柄） ----
function drawTop() {
  drawTitle();
  $('code').value = S.code || ''; $('name').value = S.name || '';
  const c = (S.code || '').toUpperCase();
  $('links').innerHTML = validCode(c) ? `<a href="https://irbank.net/${c}" target="_blank" rel="noopener">IR BANKで見る</a><a href="https://finance.yahoo.co.jp/quote/${c}.T" target="_blank" rel="noopener">Yahoo!ファイナンスで見る</a>` : '';
  $('src').innerHTML = safeSources(S.sources).map(s => `<li>出典：<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join('');
  $('sampleNote').textContent = S.sample ? '最初はお試し用に、スクロール（8005）の2019〜2026年3月期の数値（IR BANKより、2026年12月に確認）を入れてあります。'
    : S.fromClaude ? `この数値はClaudeがウェブ検索で集めたものです${S.updated ? `（${S.updated} に調べました）` : ''}。まちがいがあるかもしれないので、出典やIR BANKで必ず確かめてください。` : '';
  drawFresh();
  const ks = Object.keys(store);
  $('savedWrap').hidden = !ks.length;
  $('saved').innerHTML = ks.map(k => `<span><button data-open="${esc(k)}">${esc(k)} ${esc(store[k].name||'')}</button><button data-rm="${esc(k)}" aria-label="${esc(k)} の保存を消す">消す</button></span>`).join('');
}

// 全部かき直す
const all = () => { drawTop(); drawProfile(); drawTable(); drawCharts(); snap(); };

// 会社を開く（一覧・おすすめから）。保存してあればそれを、なければ空の表で
function openCode(code, name) {
  code = String(code).toUpperCase();
  if (store[code]) { S = clone(store[code]); claim(); all(); say(`${code} ${S.name||''} の保存した数値を開きました。`); }
  else {
    S = blank(); S.code = code; S.name = name || ''; claim(); all();
    say($('ask').hidden ? `${code} ${name||''} を選びました。下の表に数値を入れるか貼り付けてください。`
                        : `${code} ${name||''} を選びました。「Claudeに調べてもらう」を押すと数値を集めます。`);
  }
  $('report').scrollIntoView({behavior: smooth(), block:'start'});
}

// ---- 入力のイベント ----
const afterEdit = () => { if (!S.owner) claim(); S.sample = false; S.fromClaude = false; $('sampleNote').textContent = ''; drawCharts(); drawFresh(); snap(); };
$('tbl').addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.y != null) S.years[+t.dataset.y] = t.value.trim();
  else if (t.dataset.k) S.data[t.dataset.k][+t.dataset.i] = num(t.value);
  afterEdit();
});
$('code').addEventListener('input', () => { S.code = $('code').value.trim().toUpperCase(); const n = $('name').value; drawTop(); $('name').value = n; snap(); });
$('name').addEventListener('input', () => { S.name = $('name').value; drawTitle(); snap(); });
$('addY').onclick = () => { const l = S.years[S.years.length-1]; S.years.push(isFinite(+l) ? +l+1 : ''); ITEMS.forEach(it => S.data[it.k].push(null)); drawTable(); afterEdit(); };
$('delY').onclick = () => { if (S.years.length < 2) return; S.years.shift(); ITEMS.forEach(it => S.data[it.k].shift()); drawTable(); afterEdit(); };
$('clear').onclick = () => { const c = S.code, n = S.name; S = blank(); S.code = c; S.name = n; all(); say('表を空にしました。'); };
$('save').onclick = () => {
  const c = (S.code || '').toUpperCase();
  if (!validCode(c)) { say('保存するには、4けたの銘柄コードを入れてください。'); return; }
  S.code = c; claim(); store[c] = clone(S); keepStore(); drawTop(); say(`${c} を保存しました（このブラウザの中だけに残ります）。`);
};
$('saved').addEventListener('click', e => {
  const rm = e.target.closest('[data-rm]');
  if (rm) {   // 「消す」は2回押しで消える
    const c = rm.dataset.rm;
    if (rm.dataset.sure !== '1') { rm.dataset.sure = '1'; rm.textContent = '本当に消す'; setTimeout(() => { if (rm.isConnected) { rm.dataset.sure = ''; rm.textContent = '消す'; } }, 4000); return; }
    delete store[c]; keepStore(); drawTop(); say(`${c} の保存を消しました。表に出ている数値はそのままです。`);
    return;
  }
  const k = e.target.closest('[data-open]')?.dataset.open;
  if (k && store[k]) { S = clone(store[k]); claim(); all(); say(`${k} を開きました。`); }
});

// ---- 表計算ソフトからの貼り付け ----
$('doPaste').onclick = () => {
  const lines = $('paste').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const split = l => l.includes('\t') ? l.split('\t') : /\s/.test(l) ? l.split(/\s+/) : l.split(',');
  let years = null, rows = [];
  for (const l of lines) {
    const p = split(l).map(x => x.trim());
    const label = num(p[0]) == null && !/^[-—]$/.test(p[0]) ? p.shift() : '';
    const yrs = p.map(x => { const m = String(x).match(/(19|20)\d\d/); return m ? +m[0] : null; });
    if (!years && p.length > 1 && yrs.every(v => v != null) && (!label || /年|期/.test(label))) { years = yrs; continue; }
    rows.push({label, vals:p.map(num)});
  }
  if (!years || !rows.length) { say('年の行が見つかりませんでした。1行目に年を並べてください。'); return; }
  const data = Object.fromEntries(ITEMS.map(it => [it.k, Array(years.length).fill(null)]));
  const used = new Set(); let order = 0, hit = 0;
  for (const r of rows) {
    // 項目名があれば名前で、なければ ITEMS の順番で当てはめる
    let it = r.label ? ITEMS.find(x => !used.has(x.k) && x.kw.some(w => r.label.includes(w))
                         && !(x.k === 'dps' && r.label.includes('性向')) && !(x.k === 'sales' && r.label.includes('利益率'))) : null;
    if (!it && !r.label) { while (order < ITEMS.length && used.has(ITEMS[order].k)) order++; it = ITEMS[order]; }
    if (!it) continue;
    used.add(it.k); hit++;
    for (let i = 0; i < years.length; i++) data[it.k][i] = r.vals[i] ?? null;
  }
  if (!hit) { say('項目を読み取れませんでした。項目名を見直してください。'); return; }
  leaveOtherCompany(S.code); claim();
  S.years = years; S.data = data; S.sample = false; S.fromClaude = false; S.sources = []; all();
  say(`${hit}項目、${years.length}年分を読み取りました。` + (hit < 8 ? '読み取れなかった項目は空欄です。' : ''));
};

// ---- 「Claudeに調べてもらう」「最新データに更新」 ----
async function lookupNumbers() {
  if (lookupBusy) { lookupBusy.abort(); return; }
  const c = ($('code').value || '').trim().toUpperCase();
  if (!validCode(c)) { say('4けたの銘柄コードを入れてください。'); return; }
  lookupBusy = new AbortController(); drawFresh();
  say('Claudeが決算データと会社の概要を探しています。1〜2分かかることがあります。');
  S.code = c; leaveOtherCompany(c); claim();
  if (!S.profile) getProfile();   // 概要もいっしょに調べる
  try {
    const r = await AI.ask(PROMPTS.numbers(c), lookupBusy.signal);
    if (!r || !Array.isArray(r.years) || !r.data) throw {message:'形式'};
    const n = r.years.length;
    S = {code:c, profile: S.code === c ? S.profile : undefined,
         name: typeof r.name === 'string' ? r.name.slice(0,40) : (S.name || ''),
         years: r.years.map(y => { const m = String(y).match(/(19|20)\d\d/); return m ? +m[0] : ''; }),
         data: Object.fromEntries(ITEMS.map(it => [it.k, Array.from({length:n}, (_,i) => { const v = r.data?.[it.k]?.[i]; return v == null ? null : num(v); })])),
         sources: safeSources(r.sources), fromClaude:true, updated:today()};
    claim(); all();
    say(`${c} の数値を、いちばん新しい ${Math.max(...S.years.map(Number).filter(isFinite))} 年の期まで入れました。出典で数字を確かめてから使ってください。` + (store[c] ? '保存し直すときは「この銘柄を保存」を押してください。' : ''));
  } catch (e) {
    say(AI.errText(e, 'うまく調べられませんでした。表に入力するか、表計算ソフトから貼り付けてください。'));
    if (e?.code === 'not_granted') $('ask').hidden = true;
  } finally { lookupBusy = null; drawFresh(); }
}
$('ask').onclick = lookupNumbers;
