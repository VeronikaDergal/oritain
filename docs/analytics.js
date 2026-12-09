// Counts visits, emails opened, time on each screen and the final decision with Amplitude, using no cookies.
// The only thing stored is Veronika's own opt-out: ?me=1 once marks this browser as hers, ?me=0 clears it.
// Leave KEY empty to switch tracking off. KEY is Amplitude's public browser key, never the Secret Key.
(() => {
  'use strict';
  const KEY = 'b41d8204dbbde3b4113e99908deac28e'; // public browser key of the separate Amplitude project for this game
  const REGION = 'US'; // 'US' or 'EU'
  const HOST = 'veronikadergal.github.io';
  const PATH = '/oritain/'; // GitHub Pages serves this game under this folder

  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const optedOut = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
  const me = new URLSearchParams(location.search).get('me');
  let mine = me === '1'; // Veronika's own visits
  try {
    if (me === '1') localStorage.setItem('veronika', '1');
    else if (me === '0') localStorage.removeItem('veronika');
    else mine = localStorage.getItem('veronika') === '1';
  } catch (e) { /* storage blocked: only the ?me=1 visit itself is skipped */ }
  const sending = !!KEY && location.hostname === HOST && location.pathname.startsWith(PATH) && !optedOut && !mine;
  const url = REGION === 'EU' ? 'https://api.eu.amplitude.com/2/httpapi' : 'https://api2.amplitude.com/2/httpapi';
  const id = () => (crypto.randomUUID ? crypto.randomUUID() : `v-${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const visit = id(); // lives only until this page is closed or reloaded
  const started = Date.now();

  window.track = (name, props = {}) => {
    if (local) console.info('[track]', name, JSON.stringify(props));
    if (!sending) return;
    const body = JSON.stringify({ api_key: KEY, events: [{
      event_type: name, device_id: visit, session_id: started, time: Date.now(), insert_id: id(), platform: 'Web',
      event_properties: { site: 'oritain', ...props },
    }] });
    try { fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => {}); } catch (e) { /* the game carries on */ }
  };

  const screen = () => location.hash.slice(1) || 'inbox';
  // Every other button and link: its fixed label and the screen it was on.
  addEventListener('click', e => {
    const el = e.target.closest && e.target.closest('a, button');
    if (!el || el.matches('.row-link, .next, .reply, .compose, .folder, .back, .hire, .reject, .star, .welcome button, .fwd, .forward button, .knob')) return; // these send their own events
    const label = el.textContent.trim();
    if (el.matches('a[href^="http"]')) window.track('link_clicked', { link: label, screen: screen() });
    else window.track('button_clicked', { button: label, screen: screen() });
  }, true);
})();
