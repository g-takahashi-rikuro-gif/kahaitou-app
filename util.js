// どの画面でも使う小さな道具
const $ = id => document.getElementById(id);

// 文字をそのまま表示するために、HTMLの記号を置きかえる（外から来た文字は必ずこれを通す）
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// 「1,234円」「12.5%」「▲30」「赤字」などを数字に。読めないときは null
const num = s => {
  s = String(s ?? '').replace(/[,，円%％\s]/g,'').replace(/[－−▲△]/g,'-');
  if (s === '' || s === '-' || /赤字|N\/?A/i.test(s)) return null;
  const n = Number(s); return isFinite(n) ? n : null;
};
const fmt = (v,u) => v == null ? '—' : (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('ja-JP') : String(+(+v).toFixed(2))) + u;
const yen = n => Math.round(n).toLocaleString('ja-JP') + '円';
const today = () => { const t = new Date(); return `${t.getFullYear()}-${t.getMonth()+1}-${t.getDate()}`; };
const pDate = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s||''); return m ? new Date(+m[1], +m[2]-1, +m[3]) : null; };
const validCode = c => /^[0-9A-Z]{4}$/.test(String(c||'').toUpperCase());
const clone = o => JSON.parse(JSON.stringify(o));

// 3月決算の会社で、いま発表ずみのはずの一番新しい決算期（6月以降は今年、それより前は去年）
const latestFY = () => { const t = new Date(); return t.getMonth()+1 >= 6 ? t.getFullYear() : t.getFullYear()-1; };

// Claudeの答えに入っている文字のリストや出典を、安全な形にそろえる
const strList = (a,n=8) => (Array.isArray(a) ? a : []).filter(x => typeof x === 'string' && x.trim()).slice(0,n);
const safeSources = (a,n=6) => (Array.isArray(a) ? a : [])
  .filter(s => s && typeof s.url === 'string' && /^https:\/\//.test(s.url)).slice(0,n)
  .map(s => ({url:s.url, title: typeof s.title === 'string' ? s.title.slice(0,80) : s.url}));
const sourceList = (src, prefix='出典：') => src.length ? `<ul class="src">${src.map(x => `<li>${prefix}<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a></li>`).join('')}</ul>` : '';
const bizList = (a,n=6) => (Array.isArray(a) ? a : []).slice(0,n)
  .map(b => typeof b === 'string' ? esc(b) : `<b>${esc(b?.name||'')}</b>${b?.desc ? `：${esc(b.desc)}` : ''}`).filter(Boolean);
const bgList = (a,n=8) => (Array.isArray(a) ? a : []).filter(b => b && typeof b === 'object').slice(0,n);

// Claudeにウェブ検索で調べてもらう窓口（ページ上でだけ動く）
const AI = {
  sampler: null,
  async init() {
    const s = await window.claude?.use?.('sample');
    if (!s) return false;
    let lim = {}; try { lim = await s.limits(); } catch (e) {}
    if (!lim.webSearch) return false;
    this.sampler = s; return true;
  },
  get ready() { return !!this.sampler; },
  ask(prompt, signal) { return this.sampler.json(prompt, {webSearch:true, signal}); },
  // うまくいかなかったときに出す文
  errText(e, fallback) {
    if (e?.name === 'AbortError') return '中止しました。';
    if (e?.code === 'rate_limited') return 'いまは調べられる回数の上限です。しばらくしてからもう一度押してください。';
    if (e?.code === 'not_granted') return 'Claudeに調べてもらう機能が許可されていません。';
    return fallback;
  },
};
