// 「会社を選ぶ」：あいうえお順・業種別・検索
// 会社の一覧そのものは js/data/companies.js にあります。

const KANA_ROWS = [['あ','あいうえおぁぃぅぇぉ'],['か','かきくけこ'],['さ','さしすせそ'],['た','たちつてと'],['な','なにぬねの'],
                   ['は','はひふへほ'],['ま','まみむめも'],['や','やゆよゃゅょ'],['ら','らりるれろ'],['わ','わをん']];
const noDakuten = c => c.normalize('NFD').replace(/[\u3099\u309a]/g,'').normalize('NFC');   // が→か など
const rowOf = yomi => { const c = noDakuten(yomi[0] || ''); const r = KANA_ROWS.find(r => r[1].includes(c)); return r ? r[0] : '他'; };
const toHira = s => s.replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));   // カタカナ→ひらがな
const jaSort = new Intl.Collator('ja');

const CO = COMPANIES.map(([code,name,yomi,ind]) => ({code, name, yomi, ind, row:rowOf(yomi)}))
                    .sort((a,b) => jaSort.compare(a.yomi, b.yomi));
let kanaSel = '';

function drawList() {
  const q = toHira($('q').value.trim().toLowerCase()), ind = $('ind').value;
  const list = CO.filter(c => (!ind || c.ind === ind) && (!kanaSel || c.row === kanaSel) &&
    (!q || c.yomi.includes(q) || c.name.toLowerCase().includes(q) || toHira(c.name).includes(q) || c.code.includes(q.toUpperCase())));
  $('clist').innerHTML = list.length
    ? list.map(c => `<button type="button" data-c="${esc(c.code)}">${esc(c.name)}<small>${esc(c.code)}・${esc(c.ind)}</small></button>`).join('')
    : '<p class="note">当てはまる会社が一覧にありません。銘柄コード欄にコードを入れて調べることもできます。</p>';
}

// 業種の選択肢と、あいうえおのボタンを作る
$('ind').insertAdjacentHTML('beforeend', [...new Set(CO.map(c => c.ind))].sort(jaSort.compare).map(i => `<option>${esc(i)}</option>`).join(''));
$('kana').innerHTML = ['', ...KANA_ROWS.map(r => r[0])].map(k => `<button type="button" data-k="${k}" aria-pressed="${k === ''}">${k || 'すべて'}</button>`).join('');

const wide = matchMedia('(min-width:1000px)');   // ラップトップは一覧を開いておく
$('pickBox').open = wide.matches;
wide.addEventListener('change', e => { $('pickBox').open = e.matches; });
$('q').addEventListener('input', () => { $('pickBox').open = true; drawList(); });
$('toReco').onclick = () => $('recoBox').scrollIntoView({behavior: smooth(), block:'start'});
$('ind').addEventListener('change', drawList);
$('kana').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  kanaSel = b.dataset.k; [...$('kana').children].forEach(x => x.setAttribute('aria-pressed', x === b)); drawList();
});
$('clist').addEventListener('click', e => {
  const b = e.target.closest('[data-c]'); if (!b) return;
  const c = CO.find(x => x.code === b.dataset.c); if (!wide.matches) $('pickBox').open = false;
  openCode(c.code, c.name);
});
drawList();
