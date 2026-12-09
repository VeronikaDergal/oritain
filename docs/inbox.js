// Turns the page into a small mail app: a message list with folders, search and stars,
// one email open at a time, and a dodging Reject button on the route screen.
// Without JavaScript the page still works: the list links jump to every email, shown in order.
(() => {
  'use strict';
  const track = (name, props) => { if (window.track) window.track(name, props); };
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  document.documentElement.classList.add('js');

  const main = $('#main');
  const emails = $$('.reader .email');
  const rows = $$('.row');
  const folders = $$('.folder');
  const count = $('[data-count]');
  const title = $('[data-title]');
  const range = $('[data-range]');
  const empty = $('[data-empty]');
  const live = $('#live');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const read = new Set();
  let folder = 'inbox', query = '';
  // Search looks through each email's full text, as a mail app would.
  const haystack = Object.fromEntries(rows.map(r => [r.dataset.email, `${r.textContent} ${document.getElementById(r.dataset.email).textContent}`.toLowerCase().replace(/\s+/g, ' ')]));

  /* ---------- time on each screen ---------- */
  let current = null, since = 0, paused = null;
  function leave() {
    if (!current) return;
    const seconds = Math.round((performance.now() - since) / 1000);
    if (seconds >= 1) track('screen_time', { screen: current, seconds });
    current = null;
  }
  function enter(name) { if (name === current) return; leave(); current = name; since = performance.now(); }
  // Time in another tab doesn't count: stop the clock when the page is hidden, restart it on return.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { paused = current; leave(); }
    else if (paused) { enter(paused); paused = null; }
  });
  addEventListener('pagehide', leave);

  /* ---------- the message list ---------- */
  function drawList() {
    let shown = 0;
    rows.forEach(r => {
      const fits = (folder !== 'priority' || r.classList.contains('priority'))
        && (!query || haystack[r.dataset.email].includes(query));
      r.hidden = !fits;
      if (fits) shown++;
    });
    title.textContent = query ? 'Search results' : folder === 'priority' ? 'Priority' : 'Inbox';
    range.textContent = shown ? `1–${shown} of ${shown}` : '';
    empty.hidden = shown > 0;
  }
  function markRead(id) {
    if (read.has(id)) return;
    read.add(id);
    const row = rows.find(r => r.dataset.email === id);
    if (row) row.classList.remove('unread');
    const left = rows.length - read.size;
    count.textContent = left || '';
  }

  /* ---------- routing ---------- */
  function show(how) {
    const id = location.hash.slice(1) || 'inbox';
    const email = emails.find(e => e.id === id);
    if (id === 'inbox' || id === 'priority') folder = id;
    const active = email && email.id === 'route' ? 'route' : folder;
    folders.forEach(f => { if (f.dataset.folder === active) f.setAttribute('aria-current', 'page'); else f.removeAttribute('aria-current'); });
    emails.forEach(e => e.classList.toggle('open', e === email));
    main.classList.toggle('reading', !!email);

    if (!email) {
      drawList();
      enter(folder === 'priority' ? 'priority folder' : 'inbox');
      if (how !== 'start') { scrollTo(0, 0); title.tabIndex = -1; title.focus({ preventScroll: true }); live.textContent = title.textContent; }
      if (how !== 'start') track('folder_opened', { folder });
      return;
    }
    if (email.id !== 'route') markRead(email.id);
    enter(email.dataset.name);
    if (email.id === 'route') track('route_viewed', { emails_read: read.size, how });
    else track('email_opened', { email: email.dataset.name, number: Number(email.id.slice(1)), how });
    scrollTo(0, 0);
    if (how !== 'start') { $('h2', email).focus({ preventScroll: true }); live.textContent = `Opened: ${email.dataset.name}`; }
  }
  // Where a click came from, so the report can tell list clicks from "Next" and "Reply" buttons.
  let via = 'link';
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    via = a.matches('.row-link') ? 'list' : a.matches('.next') ? 'next' : a.matches('.reply') ? 'reply' : a.matches('.compose') ? 'reply button' : a.matches('.folder') ? 'folder' : a.matches('.back') ? 'back' : 'link';
    if (a.matches('[data-clear]')) { search.value = ''; query = ''; }
    if (a.getAttribute('href') === (location.hash || '#inbox')) { e.preventDefault(); show(via); }
  }, true);
  addEventListener('hashchange', () => { show(via); via = 'link'; });

  /* ---------- search and stars ---------- */
  const form = $('.search'), search = $('#q');
  form.hidden = false;
  let searchTimer = 0;
  form.addEventListener('submit', e => e.preventDefault());
  search.addEventListener('input', () => {
    query = search.value.trim().toLowerCase();
    if (main.classList.contains('reading')) { via = 'search'; location.hash = folder; }
    else drawList();
    clearTimeout(searchTimer);
    if (query) searchTimer = setTimeout(() => track('searched', { term: query.slice(0, 40) }), 1200);
  });
  $$('.star').forEach(btn => {
    btn.hidden = false;
    btn.addEventListener('click', () => {
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      const row = btn.closest('.row');
      track('email_starred', { email: $('.subject', row).textContent, starred: on });
    });
  });

  /* ---------- route this application ---------- */
  const hire = $('[data-hire]'), arena = $('[data-arena]'), yes = $('[data-yes]'), lead = $('[data-lead]');
  const address = $('[data-mail]').href.slice(7).split('?')[0];
  hire.hidden = false; arena.hidden = false; yes.hidden = true;

  const COPY = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="6.5" y="6.5" width="10" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 13V4.5A1.5 1.5 0 0 1 5.5 3H12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  // Email links open nothing for people who use webmail, so the button copies the address and says so.
  function copyButton(cls) {
    const wrap = document.createElement('span'); wrap.className = 'copy-wrap';
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = `btn copy ${cls}`;
    btn.innerHTML = `<span class="icon">${COPY}</span>Copy my email`;
    const tip = document.createElement('span'); tip.className = 'toast'; tip.setAttribute('role', 'status');
    let timer = 0;
    btn.addEventListener('click', () => {
      const say = t => { tip.textContent = t; tip.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => tip.classList.remove('on'), 4000); };
      if (navigator.clipboard) navigator.clipboard.writeText(address).then(() => say(`Copied: ${address}`), () => say(`My email: ${address}`));
      else say(`My email: ${address}`);
    });
    wrap.append(btn, tip);
    return wrap;
  }
  $('[data-mail]').replaceWith(copyButton(''));

  // "Reply to Veronika" opens a small card with the email address and a copy icon.
  const pop = document.createElement('div');
  pop.className = 'reply-pop'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'My email');
  pop.innerHTML = `<span class="reply-addr">${address}</span><button type="button" class="reply-copy" aria-label="Copy my email">${COPY}</button><span class="reply-done" role="status"></span>`;
  document.body.append(pop);
  const popCopy = $('.reply-copy', pop), popDone = $('.reply-done', pop);
  let popFrom = null, popTimer = 0;
  const closePop = () => { pop.hidden = true; popDone.textContent = ''; if (popFrom) popFrom.setAttribute('aria-expanded', 'false'); popFrom = null; };
  const placePop = () => {
    const r = popFrom.getBoundingClientRect(), h = pop.offsetHeight, w = pop.offsetWidth;
    const below = r.bottom + 8 + h < innerHeight;
    pop.style.top = (below ? r.bottom + 8 : r.top - 8 - h) + 'px';
    pop.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
  };
  $$('.compose, .reply').forEach(btn => {
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', e => {
      e.preventDefault();
      if (popFrom === btn) { closePop(); return; }
      closePop();
      popFrom = btn; btn.setAttribute('aria-expanded', 'true');
      pop.hidden = false; placePop(); popCopy.focus();
      track('reply_opened', { from: btn.matches('.compose') ? 'sidebar' : 'email' });
    });
  });
  popCopy.addEventListener('click', () => {
    const done = t => { popDone.textContent = t; clearTimeout(popTimer); popTimer = setTimeout(closePop, 1800); };
    const ok = () => { track('reply_copied', {}); done('Copied'); };
    if (navigator.clipboard) navigator.clipboard.writeText(address).then(ok, () => getSelection().selectAllChildren($('.reply-addr', pop)));
    else getSelection().selectAllChildren($('.reply-addr', pop));
  });
  document.addEventListener('click', e => { if (popFrom && !pop.contains(e.target) && !popFrom.contains(e.target)) closePop(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && popFrom) { const b = popFrom; closePop(); b.focus(); } });
  addEventListener('scroll', () => { if (popFrom) closePop(); }, true);
  addEventListener('resize', () => { if (popFrom) closePop(); });

  hire.addEventListener('click', () => {
    track('invite_clicked', { emails_read: read.size });
    // The question and both buttons give way to the contact options.
    $('[data-choices]').hidden = true; lead.hidden = true; yes.hidden = false;
    $('[data-undo-invite]').onclick = () => {
      track('invite_undone', {});
      yes.hidden = true; lead.hidden = false; $('[data-choices]').hidden = false;
      hire.focus();
    };
    const t = $('p', yes); t.tabIndex = -1; t.focus();
  });

  const reject = $('[data-reject]');
  let dodges = 0, swallow = false;
  const dodging = () => dodges < 7 && !calm.matches;
  function dodge(e) {
    dodges++;
    track('reject_dodged', { times: dodges });
    const box = arena.getBoundingClientRect(), w = reject.offsetWidth, h = reject.offsetHeight;
    const px = e.clientX - box.left, py = e.clientY - box.top;
    let best = null;
    for (let i = 0; i < 24; i++) {
      const x = Math.random() * Math.max(0, box.width - w), y = Math.random() * Math.max(0, box.height - h);
      const far = Math.hypot(x + w / 2 - px, (y + h / 2 - py) * 1.5);
      if (!best || far > best.far) best = { x, y, far };
    }
    reject.style.left = `${best.x}px`; reject.style.top = `${best.y}px`;
  }
  reject.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && dodging()) dodge(e); });
  reject.addEventListener('pointerdown', e => { swallow = dodging(); if (swallow) { e.preventDefault(); dodge(e); } });
  reject.addEventListener('click', e => {
    if (swallow && e.detail > 0) { swallow = false; return; }
    track('reject_confirmed', { dodged: dodges, emails_read: read.size });
    const msg = document.createElement('div'); msg.className = 'caught'; msg.tabIndex = -1;
    const p = document.createElement('p'); p.textContent = 'OK, you got me. Where did I lose you? I would really like to know, so tell me by email.';
    const links = document.createElement('p'); links.className = 'links'; links.append(copyButton('quiet'));
    // Changed your mind? Puts the question and both buttons back.
    const undo = document.createElement('button'); undo.type = 'button'; undo.className = 'back-link'; undo.textContent = 'Changed your mind? Go back';
    undo.addEventListener('click', () => {
      track('reject_undone', {});
      // Everything goes back as it was, and Reject runs away again.
      dodges = 0;
      reject.style.left = ''; reject.style.top = '';
      arena.replaceChildren(reject); arena.classList.remove('still');
      hire.hidden = false; lead.hidden = false;
      hire.focus();
    });
    msg.append(p, links, undo);
    arena.replaceChildren(msg); arena.classList.add('still');
    hire.hidden = true; lead.hidden = true;
    msg.focus({ preventScroll: true });
  });

  /* ---------- the round video message ----------
     A circle can't fit the browser's own control bar, so JS swaps it for a
     play button and a progress ring. Without JS the normal controls stay. */
  $$('.video').forEach(fig => {
    const v = $('video', fig);
    v.removeAttribute('controls');
    const wrap = document.createElement('div');
    wrap.className = 'bubble';
    v.before(wrap);
    wrap.append(v);
    wrap.insertAdjacentHTML('beforeend',
      '<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="48"/><circle class="fill" cx="50" cy="50" r="48"/></svg>' +
      '<span class="knob" role="slider" tabindex="0" aria-label="Video position" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-valuetext="0:00"></span>' +
      '<button type="button" class="play" aria-label="Play video"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M8 5v14l11-7z"/><path class="i-pause" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg></button>');
    const btn = $('.play', wrap);
    const fill = $('.ring .fill', wrap);
    const knob = $('.knob', wrap);
    const label = fig.closest('.vmsg') ? $('.vmsg-title small', fig.closest('.vmsg')) : null;
    const labelText = label ? label.textContent : '';
    const len = 2 * Math.PI * 48;
    fill.style.strokeDasharray = len;
    const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

    // Draw the ring and put the knob at the current moment (12 o'clock = start, clockwise).
    const draw = () => {
      const p = v.duration ? v.currentTime / v.duration : 0;
      fill.style.strokeDashoffset = len * (1 - p);
      const w = wrap.clientWidth, r = (w + 12) * 0.48, a = p * 2 * Math.PI;
      knob.style.left = `${w / 2 + r * Math.sin(a)}px`;
      knob.style.top = `${w / 2 - r * Math.cos(a)}px`;
      knob.setAttribute('aria-valuemax', Math.round(v.duration || 0));
      knob.setAttribute('aria-valuenow', Math.round(v.currentTime));
      knob.setAttribute('aria-valuetext', fmt(v.currentTime));
      if (label) label.textContent = v.currentTime > 0 && v.duration ? `Video message · ${fmt(v.currentTime)} / ${fmt(v.duration)}` : labelText;
    };
    ['loadedmetadata', 'timeupdate', 'seeked'].forEach(ev => v.addEventListener(ev, draw));
    addEventListener('resize', draw);
    draw();

    let dragged = false;
    const toggle = () => (v.paused || v.ended ? v.play() : v.pause());
    btn.addEventListener('click', toggle);
    v.addEventListener('click', () => { if (dragged) { dragged = false; return; } toggle(); });
    const sync = () => {
      const on = !v.paused && !v.ended;
      wrap.classList.toggle('playing', on);
      btn.setAttribute('aria-label', on ? 'Pause video' : 'Play video');
    };
    ['play', 'pause', 'ended'].forEach(ev => v.addEventListener(ev, sync));

    // Drag the knob, or press anywhere on the ring, to jump to that moment.
    const timeAt = e => {
      const b = wrap.getBoundingClientRect();
      let a = Math.atan2(e.clientX - (b.left + b.width / 2), -(e.clientY - (b.top + b.height / 2)));
      if (a < 0) a += 2 * Math.PI;
      return Math.min(v.duration - 0.1, a / (2 * Math.PI) * v.duration);
    };
    let dragging = false, resume = false;
    wrap.addEventListener('pointerdown', e => {
      if (!v.duration) return;
      const b = wrap.getBoundingClientRect();
      const d = Math.hypot(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2));
      if (e.target !== knob && d < b.width / 2 - 12) { dragged = false; return; }
      dragging = dragged = true;
      resume = !v.paused;
      v.pause();
      wrap.setPointerCapture(e.pointerId);
      wrap.classList.add('seeking');
      v.currentTime = timeAt(e);
      e.preventDefault();
    });
    wrap.addEventListener('pointermove', e => { if (dragging) v.currentTime = timeAt(e); });
    const stop = () => {
      if (!dragging) return;
      dragging = false;
      wrap.classList.remove('seeking');
      track('video_seeked', { to: Math.round(v.currentTime) });
      if (resume) v.play();
    };
    wrap.addEventListener('pointerup', stop);
    wrap.addEventListener('pointercancel', stop);

    // Keyboard: arrows move 5 seconds, Home goes back to the start.
    knob.addEventListener('keydown', e => {
      if (!v.duration) return;
      const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
      if (step) v.currentTime = Math.max(0, Math.min(v.duration - 0.1, v.currentTime + step));
      else if (e.key === 'Home') v.currentTime = 0;
      else if (e.key === 'End') v.currentTime = v.duration - 0.1;
      else return;
      e.preventDefault();
    });
  });

  $$('video').forEach(v => {
    v.addEventListener('play', () => track('video_played', { at: Math.round(v.currentTime) }));
    v.addEventListener('ended', () => track('video_finished', {}));
    v.addEventListener('pause', () => { if (!v.ended) track('video_paused', { at: Math.round(v.currentTime) }); });
  });

  /* ---------- share with a teammate ----------
     Copies a short message with a link back here (tagged ?via=forward),
     so it can be pasted into email, Slack or Teams. */
  const fwd = $('.forward');
  const shareMsg = $('[data-share-msg]', fwd);
  const copyBtn = $('[data-copy-share]', fwd);
  let fwdFrom = '';
  $$('.fwd').forEach(b => b.addEventListener('click', () => {
    const art = b.closest('.email');
    fwdFrom = art ? art.dataset.name : '';
    copyBtn.textContent = 'Copy message';
    track('share_opened', { email: fwdFrom });
    fwd.showModal();
    copyBtn.focus();
  }));
  // A click on the dimmed area outside the card closes it.
  fwd.addEventListener('click', e => { if (e.target === fwd) fwd.close(); });
  copyBtn.addEventListener('click', () => {
    // Copies both rich text (link stays clickable in email, Slack, Teams) and plain text.
    const text = shareMsg.innerText.trim();
    const html = shareMsg.innerHTML.trim();
    const done = () => {
      copyBtn.textContent = 'Copied. Paste it anywhere';
      $('#live').textContent = 'Message copied';
      setTimeout(() => fwd.close(), 1600);
    };
    const manual = () => { getSelection().selectAllChildren(shareMsg); copyBtn.textContent = 'Press Ctrl+C or Cmd+C to copy'; };
    track('share_copied', { email: fwdFrom });
    if (navigator.clipboard && window.ClipboardItem) {
      navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })])
        .then(done, () => navigator.clipboard.writeText(text).then(done, manual));
    } else if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, manual);
    else manual();
  });
  // Someone arriving from a shared link gets a line on the welcome card saying so.
  const shared = ['share', 'forward'].includes(new URLSearchParams(location.search).get('via'));
  if (shared) $('.welcome h2').insertAdjacentHTML('afterend', '<p class="forward-hello">A teammate shared this with you.</p>');

  track('page_viewed', { page: 'inbox', via: shared ? 'share' : 'direct', width: innerWidth < 600 ? 'phone' : innerWidth < 900 ? 'tablet' : 'desktop' });
  show('start');

  /* ---------- welcome card: once per visit, only when arriving at the inbox itself ---------- */
  const welcome = $('.welcome');
  let seen = false;
  try { seen = sessionStorage.getItem('welcomed') === '1'; } catch (e) { /* storage blocked: show it */ }
  if (welcome && welcome.showModal && !seen && !location.hash) {
    const before = current;
    enter('welcome card');
    welcome.showModal();
    track('welcome_viewed', {});
    let how = 'escape';
    welcome.addEventListener('click', e => { if (e.target === welcome) { how = 'outside'; welcome.close(); } });
    $('button', welcome).addEventListener('click', () => { how = 'button'; });
    welcome.addEventListener('close', () => {
      try { sessionStorage.setItem('welcomed', '1'); } catch (e) { /* fine */ }
      track('welcome_closed', { how });
      enter(before || 'inbox');
    }, { once: true });
  }
})();
