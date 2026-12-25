// 「会社の概要」：どんな会社か・主な事業・強み・配当の方針・基準に合っている背景・最近の出来事
// S.profile に入れて、銘柄といっしょに保存されます。

function drawProfile() {
  const P = S.profile, box = $('prof');
  const btn = label => AI.ready ? `<div class="row"><button type="button" id="profBtn">${label}</button></div><p class="msg" id="profMsg" role="status"></p>` : '';
  if (!P) {
    const can = AI.ready && validCode(S.code);
    box.innerHTML = can ? `<h2>会社の概要</h2><p class="note">この会社がどんな事業をしているかを、Claudeがウェブで調べてまとめます。</p>${btn('会社の概要を調べる')}` : '';
    box.hidden = !can; return;
  }
  box.hidden = false;
  const list = (title, items) => items.length ? `<h3>${title}</h3><ul>${items.map(t => `<li>${t}</li>`).join('')}</ul>` : '';
  box.innerHTML = `<h2>${esc(S.name || S.code)} の概要</h2>
${P.summary ? `<p>${esc(P.summary)}</p>` : ''}
${list('主な事業', bizList(P.business))}
${list('強み・特徴', strList(P.features).map(esc))}
${P.dividendPolicy ? `<h3>配当の方針</h3><p>${esc(P.dividendPolicy)}</p>` : ''}
${list('基準に合っている背景', bgList(P.background).map(b => `<b>${esc(b.criterion||'')}</b>：${esc(b.why||'')}`))}
${list('最近の主な出来事', strList(P.recent).map(esc))}
${sourceList(safeSources(P.sources))}
<p class="note">${esc(P.asOf || '')} 時点でClaudeがウェブで調べた内容です。出典で確かめてください。</p>
${btn('概要を調べ直す')}`;
}

let profileBusy = null;
async function getProfile() {
  if (!AI.ready || profileBusy) return;
  const c = S.code;
  leaveOtherCompany(c);
  const n = S.name || '';
  profileBusy = new AbortController();
  const msg = t => { if ($('profMsg')) $('profMsg').textContent = t; };
  msg('Claudeが会社の概要を調べています。1〜2分かかることがあります。');
  if ($('profBtn')) $('profBtn').disabled = true;
  try {
    const r = await AI.ask(PROMPTS.profile(c, n), profileBusy.signal);
    if (!r || typeof r !== 'object') throw {message:'形式'};
    if (S.code !== c) return;   // 調べている間に別の会社に変わった
    S.profile = {summary: typeof r.summary === 'string' ? r.summary : '', business:r.business, features:r.features,
                 dividendPolicy: typeof r.dividendPolicy === 'string' ? r.dividendPolicy : '',
                 background:r.background, recent:r.recent, sources:r.sources, asOf:today()};
    if (!S.name && typeof r.name === 'string') S.name = r.name.slice(0,40);
    claim(); drawTop(); drawProfile(); snap();
  } catch (e) {
    msg(AI.errText(e, 'うまく調べられませんでした。もう一度押してください。'));
    if ($('profBtn')) $('profBtn').disabled = false;
  } finally { profileBusy = null; }
}
$('prof').addEventListener('click', e => { if (e.target.id === 'profBtn') getProfile(); });
