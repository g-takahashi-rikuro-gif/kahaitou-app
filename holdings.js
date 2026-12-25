// 「わたしの配当」画面：保有株の入力・保存と、配当のシミュレーション
//
// 保有株 1件の形：
//   {id, code, name, shares:株数, cost:買った1株の値段, price:いまの株価, buyDate:'YYYY-MM-DD',
//    dps:1株の年間配当, months:[権利確定月...], nisa:true/false, updated}
// 保存先：アカウントの保存場所（data/users/<自分のid>/holdings/<id>、自分だけが読める）。
//         使えないときは、このブラウザの中（localStorage）。

let H = [];            // 保有株の一覧
let HSRC = 'local';    // 'db'（アカウントに保存）か 'local'（このブラウザ）
let HDB = null, HUID = null, editId = null, holdBusy = null;
let holdReady = false;   // 保有株の読み込みが終わったか

// ---- 計算 ----
const net = h => h.nisa ? 1 : 1 - TAX;                         // 税引き後の割合
const annual = h => (+h.dps || 0) * (+h.shares || 0);           // 1年間の配当（税引き前）
const payMonth = m => (m + 2) % 12;                             // 受け取り月の目安：権利確定月の約3か月後（0=1月）
function holdYears(h) { const b = pDate(h.buyDate); return b ? (new Date() - b) / (365.25*864e5) : null; }
// これまでに受け取った配当の目安（いまの配当額で過去もさかのぼる概算）
function pastPaid(h) {
  const b = pDate(h.buyDate), ms = h.months || [];
  if (!b || !ms.length) return null;
  const now = new Date(); let n = 0;
  for (let y = b.getFullYear(); y <= now.getFullYear(); y++) for (const m of ms) {
    const record = new Date(y, m, 0);        // 権利確定月の月末
    const pay = new Date(y, m + 2, 15);      // 受け取りの目安
    if (record >= b && pay <= now) n++;
  }
  return n * annual(h) / ms.length * net(h);
}

// ---- 表示 ----
function drawHold() {
  const tot = H.reduce((a,h) => a + annual(h), 0), totN = H.reduce((a,h) => a + annual(h)*net(h), 0);
  const priced = H.filter(h => +h.cost > 0);   // 利回りは、買った値段がある株だけで計算する
  const cost = priced.reduce((a,h) => a + (+h.cost)*(+h.shares||0), 0);
  const costDiv = priced.reduce((a,h) => a + annual(h), 0);
  const past = H.reduce((a,h) => a + (pastPaid(h) || 0), 0);
  $('kpi').innerHTML = `<div class="hl">1年間の配当（税引き後）<b>${yen(totN)}</b></div><div>1年間の配当（税引き前）<b>${yen(tot)}</b></div><div>1か月あたり（税引き後）<b>${yen(totN/12)}</b></div><div>買った金額に対する利回り<b>${cost ? (costDiv/cost*100).toFixed(2)+'％' : '—'}</b></div><div>これまでに受け取った目安<b>${yen(past)}</b></div>`;

  // 受け取り月ごと・四半期ごと
  const mon = Array(12).fill(0);
  for (const h of H) { const ms = h.months || []; if (!ms.length) continue; const per = annual(h)*net(h)/ms.length; for (const m of ms) mon[payMonth(m)] += per; }
  const mx = Math.max(1, ...mon);
  $('mbar').innerHTML = mon.map((v,i) => `<div title="${i+1}月 ${yen(v)}"><span>${v ? Math.round(v/100)/10+'千' : ''}</span><i style="height:${v/mx*80}%"></i><span>${i+1}月</span></div>`).join('');
  const q = [0,1,2,3].map(k => mon.slice(k*3, k*3+3).reduce((a,b) => a+b, 0));
  $('qrow').innerHTML = ['1〜3月','4〜6月','7〜9月','10〜12月'].map((l,i) => `<div>${l}<b>${yen(q[i])}</b></div>`).join('');

  // 銘柄ごとの表
  const row = h => {
    const y = holdYears(h), pp = pastPaid(h), c = (+h.cost||0)*(+h.shares||0);
    return `<tr><td>${esc(h.name||'')} <small>${esc(h.code)}</small>${h.nisa ? ' <small>NISA</small>' : ''}</td><td data-label="株数">${esc((+h.shares).toLocaleString('ja-JP'))}</td><td data-label="買った金額">${c ? yen(c) : '—'}</td><td data-label="年間配当（税引き後）">${yen(annual(h)*net(h))}</td><td data-label="利回り">${h.cost ? ((+h.dps)/(+h.cost)*100).toFixed(2)+'％' : '—'}</td><td data-label="確定月">${(h.months||[]).length ? esc(h.months.map(m => m+'月').join('・')) : '未入力'}</td><td data-label="持っている年数">${y == null ? '—' : y < 1 ? Math.max(0, Math.round(y*12))+'か月' : y.toFixed(1)+'年'}</td><td data-label="受け取った目安">${pp == null ? '—' : yen(pp)}</td><td><button type="button" data-ed="${esc(h.id)}">直す</button> <button type="button" data-del="${esc(h.id)}">消す</button></td></tr>`;
  };
  $('htable').innerHTML = H.length
    ? `<thead><tr><th>銘柄</th><th>株数</th><th>買った金額</th><th>年間配当（税引き後）</th><th>利回り</th><th>確定月</th><th>持っている年数</th><th>受け取った目安</th><th></th></tr></thead><tbody>${H.map(row).join('')}</tbody>`
    : '<tbody><tr><td class="empty">まだ株が入っていません。下の「株を追加する」から入れてください。</td></tr></tbody>';
  const noM = H.filter(h => !(h.months||[]).length).length;
  $('hstore').textContent = (HSRC === 'db' ? '入れた株は、あなたのアカウントにだけ保存されます（ほかの人には見えません）。' : '入れた株は、このブラウザの中にだけ保存されます。')
    + (noM ? `確定月が未入力の株が${noM}つあり、月ごとのグラフには入っていません。` : '')
    + (priced.length < H.length ? `買った値段が未入力の株が${H.length - priced.length}つあり、利回りの計算には入っていません。` : '')
    + '「受け取った目安」は、いまの配当額で過去もさかのぼった概算です。';
  drawIndustry();
  drawSim();
}

// 業種ごとの配当の割合（税引き後）。業種は会社一覧（companies.js）から調べる
function drawIndustry() {
  const sum = new Map();
  for (const h of H) {
    const ind = COMPANIES.find(x => x[0] === h.code)?.[3] || '一覧にない会社';
    sum.set(ind, (sum.get(ind) || 0) + annual(h)*net(h));
  }
  const total = [...sum.values()].reduce((a,b) => a+b, 0);
  const rows = [...sum].filter(([,v]) => v > 0).sort((a,b) => b[1] - a[1]);
  $('indList').innerHTML = rows.length
    ? rows.map(([name,v]) => { const p = v/total*100; return `<li><span>${esc(name)}</span><span><b>${p > 0 && p < 0.1 ? '0.1％未満' : p.toFixed(1)+'％'}</b>（${yen(v)}）</span><i style="width:${p}%"></i></li>`; }).join('')
    : '<li class="empty">配当のある株を追加すると、ここに割合が出ます。</li>';
}

// これから先の見込み（増配率と株価は毎年同じと仮定）
function drawSim() {
  const Y = +$('sYears').value, g = +$('sGrow').value / 100, reinvest = $('sRe').checked;
  $('sYearsV').textContent = Y; $('sGrowV').textContent = $('sGrow').value;
  const st = H.map(h => ({sh:+h.shares||0, dps:+h.dps||0, px:+h.price || +h.cost || 0, n:net(h)}));
  const rows = []; let cum = 0;
  for (let y = 1; y <= Y; y++) {
    let a = 0;
    for (const x of st) {
      const d = x.sh * x.dps * x.n; a += d;
      if (reinvest && x.px > 0) x.sh += d / x.px;   // 税引き後の配当で同じ株を買い増す
      x.dps *= 1 + g;
    }
    cum += a; rows.push(a);
  }
  const mx = Math.max(1, ...rows);
  $('skpi').innerHTML = H.length ? `<div class="hl">${Y}年目の1年間の配当<b>${yen(rows[Y-1]||0)}</b></div><div>${Y}年間の合計<b>${yen(cum)}</b></div><div>${Y}年目の1か月あたり<b>${yen((rows[Y-1]||0)/12)}</b></div>` : '';
  $('ybar').innerHTML = H.length ? rows.map((v,i) => `<i title="${i+1}年目 ${yen(v)}" style="height:${v/mx*100}%"></i>`).join('') : '';
  $('yax').innerHTML = H.length ? `<span>1年目 ${yen(rows[0]||0)}</span><span>${Y}年目 ${yen(rows[Y-1]||0)}</span>` : '';
  $('ybar').hidden = !H.length;
}
$('hGo').onclick = () => { $('hformBox').scrollIntoView({block:'start'}); $('hCode').focus({preventScroll:true}); };
['sYears','sGrow','sRe'].forEach(i => $(i).addEventListener('input', drawSim));

// ---- 保存 ----
const keepLocalH = () => { try { localStorage.setItem('kahaitou-holdings', JSON.stringify(H)); return true; } catch (e) { return false; } };
// アカウントに切りかえた後は、このブラウザの古い一覧を使わない（消した株が戻らないように）。控えは残します。
function retireLocalH() {
  try {
    const old = localStorage.getItem('kahaitou-holdings');
    if (old && old !== '[]') localStorage.setItem('kahaitou-holdings-backup', old);
    localStorage.removeItem('kahaitou-holdings');
  } catch (e) {}
}
const holdDoc = id => HDB.doc(`data/users/${HUID}/holdings/${id}`);
async function saveHolding(h) {
  if (HSRC === 'db' && HDB) { try { await holdDoc(h.id).set(h); } catch (e) { $('hMsg').textContent = '保存できませんでした。もう一度試してください。'; return false; } }
  else return keepLocalH();
  return true;
}
async function deleteHolding(id) {
  if (HSRC === 'db' && HDB) { try { await holdDoc(id).delete(); } catch (e) { $('hMsg').textContent = '消せませんでした。もう一度試してください。'; } }
  else keepLocalH();
}
// 読み込み：まずこのブラウザの分、アカウントの保存場所が使えればそちらに切りかえる
try { H = JSON.parse(localStorage.getItem('kahaitou-holdings') || '[]') || []; } catch (e) { H = []; }
async function loadHoldings() {
  if (!window.claude?.use) { holdReady = true; return; }
  const db = await window.claude?.use?.('db'), user = await window.claude?.use?.('user');
  if (!db || !user) { holdReady = true; return; }
  let id = null; try { id = await user.id(); } catch (e) {}
  if (!id) { holdReady = true; return; }
  HDB = db; HUID = id;
  const timer = setTimeout(() => { $('hstore').textContent = '保存先から読み込めませんでした。少しして開き直してください。'; }, 10000);
  let first = true;
  db.collection(`data/users/${id}/holdings`).onSnapshot(snap => {
    clearTimeout(timer);
    if (snap.metadata?.fromCache && !snap.docs.length && first) return;   // まだ本当の中身が届いていない
    const rows = snap.docs.map(d => d.data()).filter(x => x && x.id);
    if (first) {
      first = false; HSRC = 'db';
      // アカウント側が空で、このブラウザに入れた株があれば、アカウントへ移す
      const local = H.filter(h => !rows.some(r => r.id === h.id));
      // 全部移せたときだけ古い一覧を片づける（失敗したら、次に開いたときにもう一度移す）
      if (local.length && !rows.length) Promise.all(local.map(h => holdDoc(h.id).set(h))).then(retireLocalH).catch(() => {});
      else retireLocalH();
      H = rows.length ? rows : local;
    } else H = rows;
    H.sort((a,b) => String(a.updated||'').localeCompare(String(b.updated||'')));
    holdReady = true; drawHold();
  }, () => clearTimeout(timer));
}

// ---- 入力フォーム ----
$('coList').innerHTML = COMPANIES.map(([c,n]) => `<option value="${esc(c)}">${esc(n)}</option>`).join('');
$('coNames').innerHTML = COMPANIES.map(([c,n]) => `<option value="${esc(n)}"></option>`).join('');
$('hMonths').innerHTML = Array.from({length:12}, (_,i) => `<label><input type="checkbox" id="m${i+1}" value="${i+1}">${i+1}月</label>`).join('');

function formVals() {
  return {code:$('hCode').value.trim().toUpperCase(), name:$('hName').value.trim().slice(0,40),
          shares:num($('hShares').value), cost:num($('hCost').value), price:num($('hPrice').value),
          buyDate:$('hDate').value || '', dps:num($('hDps').value), nisa:$('hNisa').checked,
          months:Array.from({length:12}, (_,i) => i+1).filter(m => $('m'+m).checked)};
}
function fillForm(h) {
  $('hCode').value = h.code || ''; $('hName').value = h.name || ''; $('hShares').value = h.shares ?? '';
  $('hCost').value = h.cost ?? ''; $('hPrice').value = h.price ?? ''; $('hDate').value = h.buyDate || '';
  $('hDps').value = h.dps ?? ''; $('hNisa').checked = !!h.nisa;
  for (let m = 1; m <= 12; m++) $('m'+m).checked = (h.months || []).includes(m);
}
function resetForm() {
  editId = null; $('hform').reset();
  for (let m = 1; m <= 12; m++) $('m'+m).checked = false;
  $('hSubmit').textContent = '追加する'; $('hformTitle').textContent = '株を追加する'; $('hCancel').hidden = true;
}
// コードを入れたら会社名を、会社名を入れたらコードを、一覧から補う
$('hCode').addEventListener('change', () => { const co = COMPANIES.find(x => x[0] === $('hCode').value.trim().toUpperCase()); if (co && !$('hName').value) $('hName').value = co[1]; });
$('hName').addEventListener('change', () => { const co = COMPANIES.find(x => x[1] === $('hName').value.trim()); if (co && !$('hCode').value) $('hCode').value = co[0]; });

$('hform').addEventListener('submit', async e => {
  e.preventDefault();
  const v = formVals();
  if (!validCode(v.code)) { $('hMsg').textContent = '4けたの銘柄コードを入れてください。'; return; }
  if (!(v.shares > 0))    { $('hMsg').textContent = '株数を入れてください。'; return; }
  if (v.dps == null)      { $('hMsg').textContent = '1株の年間配当を入れてください。わからないときは「配当と確定月を調べる」を押してください。'; return; }
  const id = editId || ('h' + Date.now().toString(36) + Math.random().toString(36).slice(2,6));
  const h = {id, ...v, updated:new Date().toISOString()};
  const i = H.findIndex(x => x.id === id); if (i >= 0) H[i] = h; else H.push(h);
  $('hMsg').textContent = editId ? `${v.name||v.code} を直しました。` : `${v.name||v.code} を追加しました。`;
  resetForm(); drawHold(); await saveHolding(h);
});
$('hCancel').onclick = () => { resetForm(); $('hMsg').textContent = ''; };
$('htable').addEventListener('click', async e => {
  const ed = e.target.closest('[data-ed]'), dl = e.target.closest('[data-del]');
  if (ed) {
    const h = H.find(x => x.id === ed.dataset.ed); if (!h) return;
    editId = h.id; fillForm(h);
    $('hSubmit').textContent = '直した内容を保存'; $('hformTitle').textContent = `${h.name||h.code} を直す`; $('hCancel').hidden = false;
    $('hformBox').scrollIntoView({block:'start'});
  }
  if (dl) {   // 「消す」は2回押しで消える
    const id = dl.dataset.del, h = H.find(x => x.id === id);
    if (dl.dataset.sure !== '1') { dl.dataset.sure = '1'; dl.textContent = '本当に消す'; setTimeout(() => { if (dl.isConnected) { dl.dataset.sure = ''; dl.textContent = '消す'; } }, 4000); return; }
    H = H.filter(x => x.id !== id); drawHold(); $('hMsg').textContent = `${h?.name || h?.code || ''} を消しました。`; await deleteHolding(id);
  }
});

// 分析画面の「保有株に加える」
$('toHold').onclick = () => {
  const c = (S.code || '').toUpperCase();
  if (!validCode(c)) { say('先に銘柄コードを入れてください。'); return; }
  resetForm();
  const other = S.owner && S.owner !== c;   // 表が別の会社のままなら、配当は写さない
  const d = other ? [] : S.data.dps.filter(v => v != null);
  const name = other && S.name === S.ownerName ? '' : S.name;
  fillForm({code:c, name, dps: d.length ? d[d.length-1] : ''});
  location.hash = '#dividends';
  $('hMsg').textContent = `${name||c} の情報を入れました。` + (d.length ? '年間配当は表のいちばん新しい年の値です。' : '年間配当は自分で入れてください。') + '株数などを入れて「追加する」を押してください。';
  $('hformBox').scrollIntoView({block:'start'});
};

// 「配当と確定月を調べる」
$('hLook').onclick = async () => {
  if (!AI.ready || holdBusy) return;
  const c = $('hCode').value.trim().toUpperCase();
  if (!validCode(c)) { $('hMsg').textContent = '4けたの銘柄コードを入れてください。'; return; }
  holdBusy = true; $('hLook').disabled = true;
  $('hMsg').textContent = 'Claudeが配当の予想と権利確定月、いまの株価を調べています。1分ほどかかることがあります。';
  try {
    const r = await AI.ask(PROMPTS.holding(c));
    if (!r || typeof r !== 'object') throw {};
    if ($('hCode').value.trim().toUpperCase() !== c) return;   // 調べている間にコードが変わった
    const dps = num(r.dps), pr = num(r.price);
    if (dps != null) $('hDps').value = dps;
    if (pr != null) $('hPrice').value = pr;
    if (!$('hName').value && typeof r.name === 'string') $('hName').value = r.name.slice(0,40);
    const ms = (Array.isArray(r.months) ? r.months : []).map(Number).filter(m => m >= 1 && m <= 12);
    if (ms.length) for (let m = 1; m <= 12; m++) $('m'+m).checked = ms.includes(m);
    const src = safeSources(r.sources, 1)[0];
    $('hMsg').textContent = '入れました。' + (typeof r.dpsNote === 'string' ? r.dpsNote.slice(0,60) + '。' : '')
      + (typeof r.priceDate === 'string' ? '株価は' + r.priceDate.slice(0,20) + '時点。' : '') + (src ? '出典：' + src.url : '') + ' 確かめてから「追加する」を押してください。';
  } catch (e) {
    $('hMsg').textContent = AI.errText(e, 'うまく調べられませんでした。会社のサイトなどで確かめて入れてください。');
  } finally { holdBusy = null; $('hLook').disabled = false; }
};
