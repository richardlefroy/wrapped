(() => {
const D = window.WRAPPED, G = D.group, PEOPLE = D.people;
const app = document.getElementById('app'), tip = document.getElementById('tip');
const fmt = n => Number(n).toLocaleString('en-AU');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct = (a, b) => Math.round(100 * (a - b) / b);
const signed = n => (n > 0 ? '+' : '') + n + '%';
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTHS_L = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOWS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const DOWS_L = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const hr = h => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`;
const argmax = a => a.indexOf(Math.max(...a));
const first = n => n.split(' ')[0].replace(/^./, c => c.toUpperCase());
const MEDIA_L = {photos:'photos', videos:'videos', gifs:'GIFs', stickers:'stickers', voice:'voice notes', docs:'docs'};

// Slide colour themes [background, text, isLight]
const T = {
  navy:['#1e3264','#fff'], lime:['#cdf564','#121212',1], freo:['#3a1f7a','#fff'], pink:['#b8135f','#fff'],
  orange:['#ff7a45','#121212',1], green:['#0b6b3a','#fff'], blue:['#2d46b9','#fff'], cream:['#f3e8d2','#121212',1],
  teal:['#0f5b5b','#fff'], black:['#121212','#cdf564'], lilac:['#c6b6f2','#121212',1], red:['#8a1c1c','#fff'],
};
const CARD = ['freo','pink','blue','green','orange','teal','lilac','navy','red','lime','cream'];

// ---------- charts (single series: identity is carried by labels, highlight = peak) ----------
function vbars(vals, opts = {}) {
  const max = Math.max(...vals, 1), hi = opts.hi ?? argmax(vals);
  const bars = vals.map((v, i) => `<div class="b${i === hi ? ' hl' : ''}" data-tip="${esc(opts.tipLabel(i))}: ${fmt(v)} messages" aria-label="${esc(opts.tipLabel(i))}: ${v}">
      ${i === hi ? `<span class="lab">${fmt(v)}</span>` : ''}<i style="height:${Math.max(1.5, 100 * v / max)}%"></i></div>`).join('');
  const ax = opts.axis.map(a => `<span>${a}</span>`).join('');
  return `<div class="chart"><div class="vbars" style="height:${opts.h || 150}px">${bars}</div><div class="axis ${opts.even ? 'even' : ''}">${ax}</div></div>`;
}
const hourChart = (h, o = {}) => vbars(h, {tipLabel: i => `${hr(i)}–${hr((i + 1) % 24)}`, axis: ['12am','6am','12pm','6pm','11pm'], ...o});
const monthChart = (m, o = {}) => vbars(m, {tipLabel: i => MONTHS_L[i], axis: MONTHS.map(x => x[0]), even: 1, ...o});
const dowChart = (d, o = {}) => vbars(d, {tipLabel: i => DOWS_L[i], axis: DOWS, even: 1, ...o});
function hbars(rows, o = {}) {
  const max = Math.max(...rows.map(r => r.v), 1);
  return `<div class="hbars">${rows.map(r => `<div class="hb" data-tip="${esc(r.l)}: ${esc(r.tip ?? fmt(r.v))}">
    <span class="l">${esc(r.l)}</span><span class="t"><i style="width:${100 * r.v / max}%"></i></span><span class="v">${esc(r.vl ?? fmt(r.v))}</span></div>`).join('')}</div>`;
}
// tooltip
document.addEventListener('pointermove', e => {
  const t = e.target.closest && e.target.closest('[data-tip]');
  if (!t) { tip.style.opacity = 0; return; }
  tip.textContent = t.dataset.tip; tip.style.opacity = 1;
  const r = tip.getBoundingClientRect();
  tip.style.left = Math.min(innerWidth - r.width - 8, e.clientX + 12) + 'px';
  tip.style.top = Math.max(8, e.clientY - r.height - 12) + 'px';
});

// ---------- derived group numbers ----------
const peakHour = argmax(G.hours), peakMonth = argmax(G.months), peakDow = argmax(G.dows);
const mediaTotal = G.media.reduce((s, m) => s + m[1], 0);
const byName = Object.fromEntries(PEOPLE.map(p => [p.name, p]));

// ---------- story engine ----------
let story = null;
function playStory(slides, title, backHref = '#/') {
  let i = 0;
  app.innerHTML = `<div class="story"><div class="frame">
      <div class="bars">${slides.map(() => '<i></i>').join('')}</div>
      <div class="topbar"><span>${esc(title)}</span><a class="x" href="${backHref}" aria-label="Close">✕</a></div>
      <div class="stage"></div>
      <button class="tapzone prev" aria-label="Previous slide"></button><button class="tapzone next" aria-label="Next slide"></button>
      <div class="hint">tap to continue →</div></div></div>`;
  const frame = app.querySelector('.frame'), stage = app.querySelector('.stage'), barEls = [...app.querySelectorAll('.bars i')];
  const show = () => {
    const s = slides[i](), th = T[s.t || 'navy'];
    frame.style.setProperty('--sbg', th[0]); frame.style.setProperty('--sfg', th[1]);
    frame.classList.toggle('light', !!th[2]);
    stage.innerHTML = `<section class="slide">${s.html}</section>`;
    barEls.forEach((b, k) => b.className = k < i ? 'done' : k === i ? 'on' : '');
    app.querySelector('.hint').style.display = i === slides.length - 1 ? 'none' : '';
    countUp(stage);
  };
  const go = d => { const n = i + d; if (n < 0 || n >= slides.length) return; i = n; show(); };
  app.querySelector('.prev').onclick = () => go(-1);
  app.querySelector('.next').onclick = () => go(1);
  story = {go};
  show();
}
document.addEventListener('keydown', e => {
  if (!story || !document.querySelector('.story')) return;
  if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); story.go(1); }
  if (e.key === 'ArrowLeft') story.go(-1);
  if (e.key === 'Escape') location.hash = '#/';
});
function countUp(root) {
  root.querySelectorAll('[data-count]').forEach(el => {
    const to = +el.dataset.count, suf = el.dataset.suffix || '', t0 = performance.now(), dur = 1100;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = fmt(to) + suf; return; }
    const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(Math.round(to * e)) + suf; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
const num = (n, cls = 'big', suf = '') => `<div class="${cls}" data-count="${n}" data-suffix="${suf}">0${suf}</div>`;
const S = (t, html) => () => ({t, html});

// ---------- group story ----------
function groupSlides() {
  const top = G.perPerson.slice(0, 18);
  const nicheRows = cat => `<div class="subjs niche">${G.niche.filter(n => n.cat === cat).map(n => `<div class="subj" data-tip="${n.c} messages across ${n.days} days · ${esc(n.top)} led the way">
      <span class="e">${n.emoji}</span><div><b>${esc(n.name)}</b><small>${esc(n.blurb)}</small></div><span class="v">${n.c}</span></div>`).join('')}</div>`;
  return [
    S('black', `<div class="eyebrow">Friendzone · 2026</div><div class="big md" style="color:#fff">Your year in the friendzone</div>
      <p class="p" style="color:#fff">${G.people} legends. 1 year. A frankly irresponsible number of messages about the Dockers.</p><p class="small" style="color:#fff">Tap the right side to go forward, left to go back.</p>`),
    S('freo', `<div class="k">Together you sent</div>${num(G.total)}<div class="h">messages</div>
      <p class="p">That's about <b>${Math.round(G.avgPerDay)}</b> a day.</p>`),
    S('lime', `<div class="k">The chat was alive on</div><div class="big md">${G.activeDays}</div><div class="h">days</div>
      <div class="statrow"><div class="stat"><b>${Math.round(G.avgPerDay)}</b><span>messages a day, on average</span></div>
      <div class="stat"><b>${G.streak.days} days</b><span>longest unbroken streak, from ${G.streak.start}</span></div></div>
      <p class="small">The longest it ever went quiet? Just ${G.silence.days} day. Nobody can stay away.</p>`),
    S('pink', `<div class="k">Busiest day of the year</div><div class="big sm">${G.busiestDay.date}</div>${num(G.busiestDay.count, 'big md')}<div class="h">messages in one day</div>
      <p class="p">The Semi-Final win over the Cats. ${G.longestConvo.count} messages in a single ${Math.round(G.longestConvo.mins / 60)}-hour burst from ${G.longestConvo.start}, with ${G.longestConvo.people} of you yelling at the telly.</p>`),
    S('green', `<div class="k">Game-day meltdowns ⚓️</div><div class="big">${G.gamedays.x}×</div><div class="h">busier on Freo game days</div>
      <p class="p">${G.gamedays.games} game days averaged <b>${G.gamedays.avgGame}</b> messages, against ${G.gamedays.avgOther} on a normal day. Game days were ${G.gamedays.share}% of the whole year's chat. And we talk more when we lose.</p>
      <div class="list">${G.gamedays.top.slice(0, 4).map(g => `<div class="li" style="font-size:15px">${esc(g.rd)} v ${esc(g.opp)}<span class="v">${fmt(g.c)}</span><span class="d">${g.res} ${g.score}</span></div>`).join('')}</div>
      <p class="small">Loudest across game days: ${G.gamedays.loudest.slice(0, 2).map(([n, c], i) => `${esc(n)} (${fmt(c)}${i ? '' : ' messages'})`).join(' and ')}</p>`),
    S('navy', `<div class="k">Peak chat o'clock</div><div class="big md">${hr(peakHour)}</div>
      <p class="p">The chat warms up at breakfast, hums all day and peaks at <b>${hr(peakHour)}</b>. It goes properly quiet between 1am and 3am. Mostly.</p>${hourChart(G.hours)}`),
    S('orange', `<div class="k">Biggest month</div><div class="big md">${MONTHS_L[peakMonth]}</div>
      <p class="p"><b>${fmt(G.months[peakMonth])}</b> messages. Finals footy will do that. The busiest single week started ${G.busiestWeek.start}: ${fmt(G.busiestWeek.count)} messages.</p>${monthChart(G.months)}`),
    S('teal', `<div class="k">Favourite day</div><div class="big md">${DOWS_L[peakDow]}</div>
      <p class="p">Knock-off drinks energy: <b>${fmt(G.dows[peakDow])}</b> messages on ${DOWS_L[peakDow]}s. Sunday's the recovery day.</p>${dowChart(G.dows)}`),
    S('cream', `<div class="k">The leaderboard</div><div class="h">Who carried the chat</div>
      <div class="list">${top.slice(0, 10).map((p, k) => `<div class="li"><span class="n">${k + 1}</span>${esc(p.n)}<span class="v">${fmt(p.c)}</span></div>`).join('')}</div>
      <p class="small">${esc(top[0].n)} and ${esc(top[1].n)} alone sent ${Math.round(100 * (top[0].c + top[1].c) / G.total)}% of everything.</p>`),
    S('blue', `<div class="k">What we talked about</div><div class="h">Top subjects</div>
      <div class="subjs">${G.topics.slice(0, 8).map(t => `<div class="subj" data-tip="${fmt(t.count)} messages (${t.pct}% of the chat) · busiest in ${MONTHS_L[t.month - 1]}">
        <span class="e">${t.emoji}</span><div><b>${esc(t.name)}</b><small>${esc(t.top.n)} led the way · ${t.terms.slice(0, 3).map(esc).join(', ')}</small></div><span class="v">${fmt(t.count)}</span></div>`).join('')}</div>`),
    S('orange', `<div class="k">The Ripple report 🍺</div>${num(G.ripple.fridays, 'big')}<div class="h">Fridays someone floated Ripple</div>
      <p class="p">That's ${G.ripple.fridays} of the ${G.ripple.allFridays} Fridays this year. <b>${esc(G.ripple.proposer[0][0])}</b> put it out there ${G.ripple.proposer[0][1]} times, with ${esc(G.ripple.proposer[1][0])} next on ${G.ripple.proposer[1][1]}.</p>
      <div class="statrow"><div class="stat"><b>${G.ripple.at4}</b><span>times we were told it's "at 4"</span></div>
      <div class="stat"><b data-count="${G.ripple.whatTime}">0</b><span>times someone still asked "what time?"</span></div></div>
      <div class="quote">"BUT AT WHAT TIME MAX?!?!"</div>
      <p class="small">Most likely to ask what time: ${esc(G.ripple.whatTimeBy[0][0])} (${G.ripple.whatTimeBy[0][1]}).${G.ripple.hater ? ` Resident Ripple hater: ${esc(G.ripple.hater[0])}, who said it sucks ${G.ripple.hater[1]} times.` : ''}</p>`),
    S('pink', `<div class="k">The birthday desk 🎂</div>${num(G.birthdays.wishes)}<div class="h">birthday wishes for ${G.birthdays.count} birthdays</div>
      <div class="statrow"><div class="stat"><b>${esc(G.birthdays.rows[0].n)}</b><span>most loved: wished by ${G.birthdays.rows[0].c} of you</span></div>
      <div class="stat"><b>${esc(G.birthdays.firsts[0][0])}</b><span>first to say it on ${G.birthdays.firsts[0][1]} of ${G.birthdays.count} birthdays</span></div>
      <div class="stat"><b>${G.birthdays.earliest.t}</b><span>earliest wish: ${esc(G.birthdays.earliest.n)}, for ${esc(G.birthdays.earliest.forWho)}</span></div>
      <div class="stat"><b>${esc(G.birthdays.sent[0][0])}</b><span>sent the most wishes (${G.birthdays.sent[0][1]})</span></div></div>
      ${G.birthdays.mystery.length ? `<p class="small">Birthday still a mystery: ${G.birthdays.mystery.map(esc).join(', ')}. Someone did ask.</p>` : ''}`),
    S('teal', `<div class="k">Read the room 🦗</div>${num(G.silences.leftOnRead, 'big md')}<div class="h">questions left on read</div>
      <p class="p">No reply for an hour or more. <b>${esc(G.silences.voidAsker.n)}</b> asked into the void most: ${G.silences.voidAsker.c} of ${G.silences.voidAsker.of} questions went unanswered.</p>
      <div class="k">Saddest unanswered</div><div class="quote">"${esc(G.silences.sad.s)}"</div>
      <p class="small">${esc(G.silences.sad.n)}, ${G.silences.sad.d}. Next reply: ${Math.round(G.silences.sad.hrs)} hours later.</p>
      <div class="statrow"><div class="stat"><b>${esc(G.silences.killer[0][0])}</b><span>conversation killer: last word before ${G.silences.killer[0][1]} silences of 3+ hours</span></div>
      <div class="stat"><b>${esc(G.silences.run.n)}</b><span>double-text champ: ${G.silences.run.c} messages in a row (${G.silences.run.d})</span></div></div>`),
    S('black', `<div class="k" style="color:#fff">The hall of in-jokes</div><div class="h">Running bits of 2026</div>
      <div class="list">${G.injokes.slice(0, 10).map(j => `<div class="li" style="font-size:15px"><span style="color:#fff">${esc(j.name)}</span><span class="v" style="font-size:13px;opacity:.7">${esc(j.top)}'s favourite</span><span class="d" style="background:rgba(205,245,100,.15)">${j.c}</span></div>`).join('')}</div>
      <p class="small" style="color:#fff">Number of messages mentioning each one.</p>`),
    S('freo', `<div class="k">Niche corner, part 1</div><div class="h">Catchphrases & running bits</div>${nicheRows('bits')}
      <p class="small">Number of messages mentioning each one.</p>`),
    S('lime', `<div class="k">Niche corner, part 2</div><div class="h">Niche obsessions</div>${nicheRows('obsessions')}
      <p class="small">Number of messages mentioning each one.</p>`),
    S('red', `<div class="k">🍆</div><div class="h">FBM Report</div>
      <div class="statrow"><div class="stat"><b data-count="${G.fbm.total}">0</b><span>times someone called FBM</span></div>
      <div class="stat"><b data-count="${G.eggplant.total}">0</b><span>🍆 sent, across ${G.eggplant.msgs} messages</span></div></div>
      <div class="k">FBM mentions</div>
      <div class="list">${G.fbm.by.slice(0, 3).map(([n, c]) => `<div class="li" style="font-size:15px">${esc(n)}<span class="v">${c}</span></div>`).join('')}</div>
      <div class="k">🍆 senders</div>
      <div class="list">${G.eggplant.by.slice(0, 3).map(([n, c]) => `<div class="li" style="font-size:15px">${esc(n)}<span class="v">${c}</span></div>`).join('')}</div>
      <p class="small">Peak FBM: ${G.fbm.peakDay.c} on ${G.fbm.peakDay.d}, the day Mark had to google what it meant. Most 🍆 in one message: ${esc(G.eggplant.record.n)}, ${G.eggplant.record.c} of them on ${G.eggplant.record.d}.${G.fbm.by[0][0] === G.eggplant.by[0][0] ? ` ${esc(G.fbm.by[0][0])} takes the double.` : ''}</p>`),
    ...(G.norks ? [S('orange', `<div class="k">The Nork Report 🍈</div>${num(G.norks.c, 'big')}<div class="h">messages about norks</div>
      <p class="p yr">Ahmad's official estimate was 69,000,000. We've checked, and it was slightly off. May was peak season, with ${G.norks.may} of the ${G.norks.c}.</p>
      <div class="k">Top contributors</div>
      <p class="p yr">${G.norks.by.map(([n, c]) => `${esc(n)} ${c}`).join(' · ')}</p>
      <div class="k">New to the dictionary</div>
      <div class="list">${G.norks.words.map(([w, n]) => `<div class="li" style="font-size:15px">${esc(w)}<span class="v">${esc(n)}</span></div>`).join('')}</div>`)] : []),
    S('freo', `<div class="k">The essayists</div><div class="h">Longest messages of the year</div>
      <div class="qlist">${G.longest.slice(0, 6).map(l => `<div class="q"><b>${esc(l.n)}</b> · ${l.wc} words · ${l.d}${l.s ? `<i>"${esc(l.s)}"</i>` : ''}</div>`).join('')}</div>`),
    S('navy', `<div class="k">The instigators</div><div class="h">Who breaks the silence</div>
      <p class="p">Who sends the first message after the chat's been quiet for 3+ hours.</p>
      ${hbars(G.starters.slice(0, 8).map(([n, c]) => ({l: n, v: c, tip: `${c} conversations started`})))}`),
    S('lime', `<div class="big sm">Now find out who you were.</div><p class="p">Everyone has their own Wrapped. Find your name.</p>
      <a class="btn primary" style="background:#121212;color:#cdf564" href="#/people">Find your Wrapped →</a>
      <a class="btn ghost small" href="#/stats" style="border-color:rgba(0,0,0,.25)">See all the stats</a>`),
  ];
}

// ---------- personal story ----------
function personSlides(p) {
  const fn = first(p.name), N = PEOPLE.length;
  const ph = argmax(p.hours), pdw = argmax(p.dows), pm = argmax(p.months);
  const nightTxt = p.nightPct >= 15 ? `${p.nightPct}% of your messages came after 10pm. Get some sleep.` : `Only ${p.nightPct}% of your messages came after 10pm. Sensible.`;
  const sig = p.signatureSubject && p.signatureSubject.x >= 1.3 ? p.signatureSubject : null;
  const mediaRows = Object.entries(p.media).sort((a, b) => b[1] - a[1]);
  const rk = (k, lbl) => `<span class="small">#${p.ranks[k]} of ${N} ${lbl}</span>`;
  return [
    S('black', `<div class="eyebrow">Friendzone Wrapped 2026</div><div class="big md" style="color:#fff">${esc(fn)},</div>
      <div class="h" style="color:#fff">this was your year in the friendzone.</div><p class="small" style="color:#fff">Tap to start →</p>`),
    S('freo', `<div class="k">You sent</div>${num(p.count)}<div class="h">messages</div>
      <p class="p">That's <b>${p.share}%</b> of the whole chat, which makes you <b>#${p.rank} of ${N}</b>.</p>`),
    S('navy', `<div class="k">Your prime time</div><div class="big md">${hr(ph)}</div>
      <p class="p">Your favourite day was <b>${DOWS_L[pdw]}</b> and your biggest month was <b>${MONTHS_L[pm]}</b> (${fmt(p.months[pm])} messages).</p>
      ${hourChart(p.hours, {h: 120})}<p class="small">${nightTxt} Your latest one: ${p.latest.t} on ${p.latest.d}.</p>`),
    S('orange', `<div class="k">Your biggest day</div><div class="big sm">${p.busiestDay.date}</div>${num(p.busiestDay.count, 'big md')}<div class="h">messages from you alone</div>
      ${p.busiestDay.words.length ? `<div class="chips">${p.busiestDay.words.map(w => `<span class="chip">${esc(w)}</span>`).join('')}</div>` : ''}
      <div class="statrow"><div class="stat"><b>${p.activeDays}</b><span>days you posted</span></div><div class="stat"><b>${p.streak.days} days</b><span>longest streak, from ${p.streak.start}</span></div></div>`),
    S('pink', `<div class="k">You typed</div>${num(p.words)}<div class="h">words</div>
      <p class="p">About <b>${p.avgWords}</b> words a message. ${rk('avgWords', 'for message length')}</p>
      <div class="k">Your longest message: ${p.longest.wc} words, ${p.longest.d}</div>
      ${p.longest.s ? `<div class="quote">"${esc(p.longest.s)}"</div>` : `<p class="small">(We're not quoting this one. You know the one.)</p>`}`),
    S('teal', `<div class="k">Your words</div><div class="h">Things you said way more than everyone else</div>
      <div class="chips">${p.signature.map(w => `<span class="chip">${esc(w)}</span>`).join('')}</div>
      <div class="k" style="margin-top:6px">Your most-used words</div>
      <div class="chips">${p.topWords.slice(0, 6).map(([w, c]) => `<span class="chip">${esc(w)} <span style="opacity:.6">${c}</span></span>`).join('')}</div>`),
    S('blue', `<div class="k">Your subjects</div>${p.topSubject ? `<div class="big sm">${esc(p.topSubject.name)} ${p.topSubject.emoji}</div>
      <p class="p">Your #1 subject: ${p.topSubject.c} of your messages.</p>` : ''}
      ${sig && sig.name !== (p.topSubject || {}).name ? `<div class="k" style="margin-top:8px">But your thing is</div><div class="h">${esc(sig.name)} ${sig.emoji}</div>
      <p class="p">You brought it up <b>${sig.x}×</b> as often as the rest of the chat (${sig.c} messages).</p>` : sig ? `<p class="p">And you brought it up <b>${sig.x}×</b> as often as the rest of the chat.</p>` : ''}`),
    S('red', `<div class="k">The vibes</div><div class="statrow">
      <div class="stat"><b>${fmt(p.questions)}</b><span>questions · #${p.ranks.questions}</span></div>
      <div class="stat"><b>${fmt(p.starters)}</b><span>chats started · #${p.ranks.starters}</span></div>
      <div class="stat"><b>${fmt(p.mediaTotal)}</b><span>${mediaRows.length ? mediaRows.map(([k, v]) => `${v} ${MEDIA_L[k] || k}`).join(', ') : 'photos & videos'} · #${p.ranks.mediaTotal}</span></div>
      <div class="stat"><b>${fmt(p.fbm)}</b><span>FBMs${p.fbm ? '' : ' (never once!)'}</span></div></div>
      <p class="small">Ranks are out of ${N}.${p.edited ? ` You also edited ${p.edited} message${p.edited > 1 ? 's' : ''} after sending.` : ''}</p>`),
    S('navy', `<div class="k">Your chat habits</div><div class="statrow">
      <div class="stat"><b>${fmt(p.killer)}</b><span>conversations killed (last word before 3+ quiet hours) · #${p.ranks.killer}</span></div>
      <div class="stat"><b>${p.maxRun}</b><span>your longest run of messages in a row · #${p.ranks.maxRun}</span></div>
      <div class="stat"><b>${p.leftOnRead}</b><span>questions you were left on read</span></div>
      <div class="stat"><b>${p.birthdayWishes}</b><span>birthday wishes sent${p.firstToWish ? ` (first in line ${p.firstToWish === 1 ? 'once' : p.firstToWish + ' times'})` : ''}</span></div></div>`),
    ...(p.story && p.footy ? [S('green', `<div class="k">The story of your year</div>
      <p class="p yr">${esc(p.story)}</p>
      <div class="k" style="margin-top:10px">If you were an AFL player, you'd be</div>
      <div><div class="h">${esc(p.footy.player)}</div><div class="small">${esc(p.footy.club)}</div></div>
      <p class="p yr">${esc(p.footy.why)}</p>`)] : []),
    S('lilac', `<div class="sumcard">
      <div class="full"><small>Friendzone Wrapped 2026</small><div class="title">${esc(p.name)}</div></div>
      <div><small>Messages</small><b>${fmt(p.count)} · #${p.rank}</b></div><div><small>Share of chat</small><b>${p.share}%</b></div>
      <div><small>Prime time</small><b>${hr(ph)} ${DOWS[pdw]}s</b></div><div><small>Biggest month</small><b>${MONTHS_L[pm]}</b></div>
      <div><small>Words</small><b>${fmt(p.words)}</b></div><div><small>Longest streak</small><b>${p.streak.days} days</b></div>
      <div class="full"><small>Days posted</small><b>${p.activeDays}</b></div>
      <div class="full"><small>Your thing</small><b>${(sig || p.topSubject) ? esc((sig || p.topSubject).name) + ' ' + (sig || p.topSubject).emoji : '–'}</b></div></div>
      <p class="small">Screenshot this and post it in the chat.</p>
      <a class="btn primary small" style="background:#121212;color:#cdf564" href="#/">See everyone's →</a>`),
  ];
}

// ---------- pages ----------
function home() {
  story = null;
  app.innerHTML = `<div class="home">
    <section class="hero"><div class="eyebrow">The Friendzone group chat</div>
      <h1>Friendzone<br>Wrapped <span>2026</span></h1>
      <p>${fmt(G.total)} messages. ${G.people} of you. ${G.activeDays} days with something to say. Here's how the year went down, for the group and for each of you.</p>
      <div class="cta-row"><a class="btn primary" href="#/group">▶ Play the group Wrapped</a><a class="btn ghost" href="#/stats">All the stats</a></div></section>
    <h2 class="section-h" id="people">Find your Wrapped</h2><p class="section-sub">Tap your name.</p>
    <div class="grid">${PEOPLE.map((p, k) => { const th = T[CARD[k % CARD.length]];
      return `<a class="pcard" href="#/p/${p.slug}" style="background:${th[0]};color:${th[1]}"><div class="rank">#${p.rank}</div>
        <div class="nm">${esc(p.name)}</div><div class="ct"><b>${fmt(p.count)}</b>messages</div></a>`; }).join('')}</div>
    <p class="foot">Based on the WhatsApp export of the chat, 1 Jan – ${esc(G.endDate)} 2026. Media isn't included, just a count of it. "Replies" = a message within 10 minutes of someone else's. "Conversation starter" = first message after 3+ quiet hours.</p></div>`;
  scrollTo(0, 0);
}

function stats() {
  story = null;
  const avgw = [...PEOPLE].sort((a, b) => b.avgWords - a.avgWords);
  const media = [...PEOPLE].sort((a, b) => b.mediaTotal - a.mediaTotal).filter(p => p.mediaTotal);
  app.innerHTML = `<div class="dash"><a class="back" href="#/">← Back</a>
    <h1>Friendzone chat: 2026 in numbers</h1><p class="meta">${fmt(G.total)} messages · ${G.people} members · ${G.activeDays} active days · 1 Jan – ${esc(G.endDate)}</p>
    <div class="tiles">
      <div class="tile"><b>${fmt(G.total)}</b><span>Total messages</span><small>1 Jan – ${esc(G.endDate)}</small></div>
      <div class="tile"><b>${G.activeDays}</b><span>Active days</span><small>${G.daysSoFar - G.activeDays} silent</small></div>
      <div class="tile"><b>${G.avgPerDay}</b><span>Avg msgs / day</span><small>${G.avgActive} on active days</small></div>
      <div class="tile"><b>${G.streak.days} days</b><span>Longest streak</span><small>from ${G.streak.start}</small></div>
      <div class="tile"><b>${G.silence.days} day</b><span>Longest silence</span><small>after ${G.silence.after}</small></div>
      <div class="tile"><b>${G.busiestDay.count} msgs</b><span>Busiest day</span><small>${G.busiestDay.date}</small></div>
    </div>
    <div class="panels">
      <div class="panel wide"><h3>Messages per person</h3>${hbars(G.perPerson.map(p => ({l: p.n, v: p.c, tip: `${fmt(p.c)} messages`})))}</div>
      <div class="panel"><h3>Messages by hour</h3>${hourChart(G.hours)}</div>
      <div class="panel"><h3>Messages by month</h3>${monthChart(G.months)}</div>
      <div class="panel"><h3>Messages by day of week</h3>${dowChart(G.dows)}</div>
      <div class="panel"><h3>Avg words per message</h3>${hbars(avgw.map(p => ({l: p.name, v: p.avgWords, vl: p.avgWords.toFixed(1)})))}</div>
      <div class="panel"><h3>Media shared</h3>${hbars(media.map(p => ({l: p.name, v: p.mediaTotal})))}</div>
      <div class="panel subjects"><h3>Top subjects (messages mentioning)</h3>${hbars(G.topics.map(t => ({l: `${t.name} ${t.emoji}`, v: t.count, tip: `${fmt(t.count)} messages · ${t.top.n} led the way`})))}</div>
      <div class="panel"><h3>The Ripple report</h3><div class="tiles" style="grid-template-columns:1fr 1fr">
        <div class="tile" style="background:#2a2a2a"><b>${G.ripple.fridays} / ${G.ripple.allFridays}</b><span>Fridays Ripple was floated</span></div>
        <div class="tile" style="background:#2a2a2a"><b>${G.ripple.whatTime}</b><span>"What time?" asked</span></div>
        <div class="tile" style="background:#2a2a2a"><b>${G.ripple.at4}</b><span>"at 4" mentions</span></div>
        <div class="tile" style="background:#2a2a2a"><b>${G.ripple.mentions}</b><span>Ripple mentions</span></div></div>
        <h3 style="margin-top:18px">Who floated it</h3>${hbars(G.ripple.proposer.map(([n, c]) => ({l: n, v: c, tip: `${c} Fridays`})))}</div>
      <div class="panel"><h3>Birthday desk: people who wished each birthday</h3>${hbars(G.birthdays.rows.map(r => ({l: r.n, v: r.c, tip: `${r.c} people wished ${r.n} · first: ${r.first} at ${r.firstAt}`})))}</div>
      <div class="panel"><h3>Hall of in-jokes (messages mentioning)</h3>${hbars(G.injokes.map(j => ({l: j.name, v: j.c, tip: `${j.c} · ${j.top}'s favourite`})))}</div>
      <div class="panel subjects"><h3>Niche corner (messages mentioning)</h3>${hbars([...G.niche, ...(G.norks ? [{name: 'Norks', emoji: '🍈', c: G.norks.c, days: G.norks.days, top: G.norks.top}] : [])].sort((a, b) => b.c - a.c).map(n => ({l: `${n.name} ${n.emoji}`, v: n.c, tip: `${n.c} messages across ${n.days} days · ${n.top} led the way`})))}</div>
      <div class="panel"><h3>Busiest Freo game days</h3>${hbars(G.gamedays.top.map(g => ({l: `${g.rd} v ${g.opp}`, v: g.c, vl: `${g.c} · ${g.res} ${g.score}`})))}
        <p class="small" style="color:var(--ink2);margin-top:12px">${G.gamedays.x}× busier than a normal day (${G.gamedays.avgGame} vs ${G.gamedays.avgOther} messages)</p></div>
      <div class="panel"><h3>Conversation killers (last word before 3+ quiet hours)</h3>${hbars(G.silences.killer.map(([n, c]) => ({l: n, v: c})))}
        <h3 style="margin-top:18px">Left on read the most</h3>${hbars(G.silences.mostLeft.map(([n, c]) => ({l: n, v: c})))}</div>
      <div class="panel"><h3>Conversation starters</h3>${hbars(G.starters.map(([n, c]) => ({l: n, v: c})))}</div>
      <div class="panel"><h3>"FBM" usage: ${G.fbm.total} times, ${G.fbm.by.length} members</h3>${hbars(G.fbm.by.map(([n, c]) => ({l: n, v: c})))}
        <p class="small" style="color:var(--ink2);margin-top:12px">${G.people - G.fbm.by.length} members never used it</p></div>
      <div class="panel wide"><h3>Top 10 longest messages (by word count)</h3><div class="qlist">${G.longest.map(l => `<div class="q"><b>${esc(l.n)}</b> · ${l.wc} words · ${l.d}${l.s ? `<i>"${esc(l.s)}"</i>` : ''}</div>`).join('')}</div></div>
      <div class="panel wide"><h3>Everyone, side by side</h3><div class="tablewrap"><table>
        <thead><tr><th>Name</th><th>Msgs</th><th>Share</th><th>Words</th><th>Avg words</th><th>Media</th><th>Questions</th><th>Started</th><th>Peak hour</th></tr></thead>
        <tbody>${PEOPLE.map(p => `<tr><td><a href="#/p/${p.slug}">${esc(p.name)}</a></td><td>${fmt(p.count)}</td><td>${p.share}%</td><td>${fmt(p.words)}</td><td>${p.avgWords}</td><td>${p.mediaTotal}</td><td>${p.questions}</td><td>${p.starters}</td><td>${hr(argmax(p.hours))}</td></tr>`).join('')}</tbody></table></div></div>
    </div></div>`;
  scrollTo(0, 0);
}

function route() {
  tip.style.opacity = 0;
  const h = location.hash.replace(/^#\/?/, '');
  if (h === 'group') return playStory(groupSlides(), 'Friendzone · 2026');
  if (h === 'stats') return stats();
  if (h === 'people') { home(); document.getElementById('people').scrollIntoView(); return; }
  if (h.startsWith('p/')) { const p = PEOPLE.find(x => x.slug === h.slice(2)); if (p) return playStory(personSlides(p), p.name); }
  home();
}
addEventListener('hashchange', route);
route();
})();
