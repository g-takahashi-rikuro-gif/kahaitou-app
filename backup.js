// 「控え（バックアップ）」：保存した銘柄と保有株を、ファイルに書き出す・読み込む
// 読み込みは「足すだけ」です。いま入っているものは上書きも削除もしません。

const sayBk = t => { $('bkMsg').textContent = t; };
const text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';

// ファイルの中身は、形をそろえてから使う（おかしなものは null）
function cleanStock(x) {
  if (!x || !Array.isArray(x.years) || !x.data) return null;
  const code = String(x.code || '').toUpperCase();
  if (!validCode(code)) return null;
  const years = x.years.slice(0,60).map(y => typeof y === 'number' || typeof y === 'string' ? y : '');
  return {code, name:text(x.name,40), years,
          data:Object.fromEntries(ITEMS.map(it => [it.k, years.map((_,i) => num(x.data[it.k]?.[i]))])),
          sources:safeSources(x.sources), profile: x.profile && typeof x.profile === 'object' ? x.profile : undefined,
          sample:!!x.sample, fromClaude:!!x.fromClaude, updated:text(x.updated,20)};
}
function cleanHolding(x) {
  if (!x || !/^[A-Za-z0-9_-]{1,40}$/.test(x.id)) return null;
  const code = String(x.code || '').toUpperCase(), shares = num(x.shares), dps = num(x.dps);
  if (!validCode(code) || !(shares > 0) || dps == null) return null;
  return {id:String(x.id), code, name:text(x.name,40), shares, dps, cost:num(x.cost), price:num(x.price),
          buyDate: pDate(x.buyDate) ? x.buyDate : '', nisa:!!x.nisa, updated:text(x.updated,30),
          months:(Array.isArray(x.months) ? x.months : []).map(Number).filter(m => Number.isInteger(m) && m >= 1 && m <= 12)};
}

$('bkSave').onclick = async () => {
  if (!holdReady) { sayBk('保有株を読み込んでいるところです。少し待ってから、もう一度押してください。'); return; }
  const filename = `kahaitou-hikae-${today()}.json`;
  const data = JSON.stringify({app:'kahaitou', version:1, stocks:store, holdings:H}, null, 1);
  const what = `保存した銘柄${Object.keys(store).length}件と保有株${H.length}件`;
  try {
    if (window.claude) {   // claude.ai で開いているときは、専用の保存機能を使う
      const d = await window.claude.use?.('downloads');
      if (!d) { sayBk('この画面ではファイルを書き出せません。'); return; }
      await d.save({filename, data});
    } else {               // ふつうのブラウザ
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], {type:'application/json'}));
      a.download = filename; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
    sayBk(`${what}を、${filename} に書き出しました。`);
  } catch (e) {
    sayBk(e?.code === 'declined' ? '書き出しをやめました。' : '書き出せませんでした。もう一度試してください。');
  }
};

$('bkLoad').onclick = () => $('bkFile').click();
$('bkFile').addEventListener('change', async () => {
  const file = $('bkFile').files[0]; $('bkFile').value = '';
  if (!file) return;
  if (!holdReady) { sayBk('保有株を読み込んでいるところです。少し待ってから、もう一度選んでください。'); return; }
  let j = null; try { j = JSON.parse(await file.text()); } catch (e) {}
  if (!j || j.app !== 'kahaitou') { sayBk('このアプリの控えファイルではないようです。'); return; }

  let ns = 0, nh = 0, skip = 0, fail = 0;
  for (const x of Object.values(j.stocks || {})) {
    const s = cleanStock(x);
    if (!s || store[s.code]) { skip++; continue; }
    store[s.code] = s; ns++;
  }
  const kept = keepStore();
  for (const x of Array.isArray(j.holdings) ? j.holdings : []) {
    const h = cleanHolding(x);
    if (!h || H.some(y => y.id === h.id)) { skip++; continue; }
    H.push(h); nh++;
    if (!await saveHolding(h)) fail++;
  }
  drawTop(); drawHold();
  sayBk(`保存した銘柄${ns}件と保有株${nh}件を読み込みました。`
    + (skip ? `すでにある、または読み取れない${skip}件はそのままにしました。` : '')
    + (!kept || fail ? '一部は保存できなかったため、開き直すと消えることがあります。' : ''));
});
