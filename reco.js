// 「おすすめを出す」：配当利回り3.5%以上から、8つの基準に多く合う3〜5社を、その時点のウェブ検索で出す
// RECO には各社の概要を入れておき、「8項目のグラフで見る」で分析画面に引き継ぎます。

let RECO = {}, recoBusy = null;

function recoCard(x) {
  const code = String(x.code).toUpperCase(), price = num(x.price), yl = num(x.yield);
  const biz = bizList(x.business, 5), bg = bgList(x.background);
  const ul = (title, items) => items.length ? `<p class="note">${title}</p><ul>${items.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '';
  const more = (x.summary || biz.length || bg.length || x.dividendPolicy) ? `<details><summary>会社の概要と、基準に合っている背景</summary>`
    + (x.summary ? `<p>${esc(x.summary)}</p>` : '')
    + (biz.length ? `<p class="note">主な事業</p><ul>${biz.map(t => `<li>${t}</li>`).join('')}</ul>` : '')
    + (x.dividendPolicy ? `<p class="note">配当の方針</p><p>${esc(x.dividendPolicy)}</p>` : '')
    + (bg.length ? `<p class="note">基準に合っている背景</p><dl>${bg.map(b => `<dt>${esc(b.criterion||'')}</dt><dd>${esc(b.why||'')}</dd>`).join('')}</dl>` : '')
    + `</details>` : '';
  return `<div class="rc"><h3>${esc(x.name||'')} <small>${esc(code)}</small></h3><p class="note">${esc(x.industry||'')}</p>
<div class="fig"><span>株価 <b>${price == null ? '—' : esc(price.toLocaleString('ja-JP'))}</b> 円${x.priceDate ? `（${esc(x.priceDate)}）` : ''}</span><span>100株の目安 <b>${price == null ? '—' : esc(Math.round(price*100).toLocaleString('ja-JP'))}</b> 円</span><span>配当利回り <b>${yl == null ? '—' : esc(yl)}</b>％</span></div>
${ul('基準に合っている点', strList(x.good, 5))}
${more}
${ul('気になる点', strList(x.caution, 5))}
${sourceList(safeSources(x.sources, 4), '')}
<div class="row"><button type="button" data-rc="${esc(code)}" data-rn="${esc(x.name||'')}">8項目のグラフで見る</button></div></div>`;
}

async function getReco() {
  const btn = $('recoBtn');
  if (recoBusy) { recoBusy.abort(); return; }
  recoBusy = new AbortController(); btn.textContent = '探しています…（中止）';
  $('recoMsg').textContent = 'Claudeがウェブ検索で探しています。2〜3分かかることがあります。';
  const d = today();
  try {
    const r = await AI.ask(PROMPTS.reco(), recoBusy.signal);
    const items = (Array.isArray(r?.items) ? r.items : []).slice(0,5).filter(x => x && validCode(x.code));
    if (!items.length) throw {message:'empty'};
    RECO = {};
    for (const x of items) {
      RECO[String(x.code).toUpperCase()] = {summary: typeof x.summary === 'string' ? x.summary : '', business:x.business,
        dividendPolicy: typeof x.dividendPolicy === 'string' ? x.dividendPolicy : '', background:x.background,
        features:[], recent:[], sources:x.sources, asOf:d};
    }
    $('recoList').innerHTML = items.map(recoCard).join('');
    $('recoMsg').textContent = `${d} 時点の検索結果です。数字は出典で確かめてから使ってください。`;
  } catch (e) {
    $('recoMsg').textContent = AI.errText(e, 'うまく探せませんでした。少し時間をおいて、もう一度押してください。');
    if (e?.code === 'not_granted') btn.hidden = true;
  } finally { recoBusy = null; btn.textContent = 'おすすめを出す'; }
}
$('recoBtn').onclick = getReco;
$('recoList').addEventListener('click', e => {
  const b = e.target.closest('[data-rc]'); if (!b) return;
  openCode(b.dataset.rc, b.dataset.rn);
  if (!S.profile && RECO[b.dataset.rc]) { S.profile = RECO[b.dataset.rc]; drawProfile(); snap(); }
});
