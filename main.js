// アプリの起動：画面の切りかえ、Claudeの準備、前の状態の復元
// （ファイルは index.html の下で、data → util → prompts → 各画面 → main の順に読み込みます）

// 画面の切りかえ：#analyze（銘柄を分析） / #dividends（わたしの配当）
function route() {
  const div = location.hash === '#dividends';
  $('viewA').hidden = div; $('viewB').hidden = !div;
  $('tabA').setAttribute('aria-current', div ? 'false' : 'page');
  $('tabB').setAttribute('aria-current', div ? 'page' : 'false');
  if (div) drawHold();
}
addEventListener('hashchange', route);

// Claudeに調べてもらう機能が使えるときだけ、ボタンを出す
AI.init().then(ok => {
  if (!ok) { $('recoMsg').textContent = 'この画面ではウェブ検索が使えないため、おすすめは出せません。'; return; }
  $('ask').hidden = false; $('hLook').hidden = false; $('recoBtn').disabled = false;
  drawProfile(); drawFresh();
});

loadHoldings();

// ページが新しくなっても、見ていた銘柄をそのまま出す
function snap() { window.claude?.hot?.snapshot?.(() => ({S})); }
const start = d => { if (d && d.S && d.S.data) S = d.S; all(); route(); };
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
