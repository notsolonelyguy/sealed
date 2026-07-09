/* Sealed — all client-side. State travels in the URL hash (never sent to a
   server) and in short codes people paste back. No network calls here. */

(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  /* ---------- base64url of UTF-8 JSON ---------- */
  function b64urlEncode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(str) {
    str = str.replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    const bin = atob(str);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }
  const enc = (obj) => b64urlEncode(JSON.stringify(obj));
  const dec = (str) => JSON.parse(b64urlDecode(str));

  const CODE_PREFIX = 's~';

  /* ---------- routing by hash ---------- */
  function parseHash() {
    const h = location.hash.slice(1);
    if (!h) return { mode: 'create' };
    const params = new URLSearchParams(h);
    if (params.has('q')) return { mode: 'answer', data: safeDec(params.get('q')) };
    if (params.has('collect')) return { mode: 'reveal', data: safeDec(params.get('collect')) };
    return { mode: 'create' };
  }
  function safeDec(s) { try { return dec(s); } catch (e) { return null; } }

  function show(mode) {
    ['createView', 'answerView', 'revealView'].forEach((id) => {
      $(id).hidden = (id !== mode + 'View');
    });
    window.scrollTo(0, 0);
  }

  function baseUrl() {
    return location.origin + location.pathname;
  }

  /* ---------- create ---------- */
  $('askForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('qText').value.trim();
    if (!q) return;
    const by = $('qBy').value.trim();
    const payload = enc({ q, by });
    $('shareLink').value = baseUrl() + '#q=' + payload;
    $('collectLink').value = baseUrl() + '#collect=' + payload;
    $('askResult').hidden = false;
    $('askResult').scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth' });
  });

  $('goCollect').addEventListener('click', () => {
    const link = $('collectLink').value;
    const hash = link.slice(link.indexOf('#'));
    location.hash = hash;
    route();
  });

  /* ---------- answer ---------- */
  function initAnswer(data) {
    if (!data || !data.q) { show('create'); location.hash = ''; return; }
    // reset in case this link is re-opened in the same tab
    $('answerResult').hidden = true;
    $('answerForm').querySelector('button').disabled = false;
    $('askedBy').innerHTML = data.by
      ? `<b>${esc(data.by)}</b> is asking, and won't see your answer until everyone's in.`
      : `Someone is asking, and won't see your answer until everyone's in.`;
    $('theQuestion').textContent = data.q;
  }

  $('answerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const a = $('aText').value.trim();
    if (!a) return;
    const by = $('aBy').value.trim();
    const code = CODE_PREFIX + enc({ a, by });
    $('sealCode').value = code;
    $('answerResult').hidden = false;
    $('answeredNote').textContent = by
      ? `You answered as ${by}. You can close this tab once you've sent the code.`
      : `You answered anonymously. You can close this tab once you've sent the code.`;
    $('answerForm').querySelector('button').disabled = true;
    $('answerResult').scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth' });
  });

  /* ---------- reveal ---------- */
  function initReveal(data) {
    if (!data || !data.q) { show('create'); location.hash = ''; return; }
    $('revealResult').hidden = true;
    $('revealQuestion').textContent = data.q;
  }

  $('revealForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const answers = [];
    const host = $('hostAnswer').value.trim();
    if (host) answers.push({ a: host, by: 'you', host: true });

    const lines = $('codesIn').value.split('\n').map((l) => l.trim()).filter(Boolean);
    let bad = 0;
    for (const line of lines) {
      const raw = line.startsWith(CODE_PREFIX) ? line.slice(CODE_PREFIX.length) : line;
      try {
        const obj = dec(raw);
        if (obj && typeof obj.a === 'string') answers.push({ a: obj.a, by: obj.by || '' });
        else bad++;
      } catch (err) { bad++; }
    }

    if (!answers.length) {
      toast(bad ? "None of those codes could be read." : 'Paste at least one code, or add your own answer.');
      return;
    }

    // shuffle so paste order can't out anyone
    shuffle(answers);

    const list = $('answersList');
    list.innerHTML = '';
    for (const ans of answers) {
      const li = document.createElement('li');
      const txt = document.createElement('span');
      txt.className = 'a-text';
      txt.textContent = ans.a;
      li.appendChild(txt);
      const label = ans.by ? ans.by : 'anonymous';
      const by = document.createElement('span');
      by.className = 'a-by';
      by.textContent = ans.host ? 'you' : label;
      li.appendChild(by);
      list.appendChild(li);
    }
    $('revealHead').textContent = `Everyone, at once (${answers.length})`;
    $('revealResult').hidden = false;
    if (bad) toast(`Revealed ${answers.length}. ${bad} code${bad === 1 ? '' : 's'} couldn't be read and ${bad === 1 ? 'was' : 'were'} skipped.`);
    $('revealResult').scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth' });
  });

  $('revealAgain').addEventListener('click', () => {
    $('revealResult').hidden = true;
    $('codesIn').focus();
  });

  /* ---------- copy buttons ---------- */
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const el = $(btn.getAttribute('data-copy'));
      el.select();
      try { await navigator.clipboard.writeText(el.value); toast('Copied.'); }
      catch (e) { try { document.execCommand('copy'); toast('Copied.'); } catch (e2) { toast('Select it and copy manually.'); } }
    });
  });

  /* ---------- helpers ---------- */
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }
  function esc(s) { return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function prefersReduced() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3400);
  }

  /* ---------- boot ---------- */
  function route() {
    const r = parseHash();
    show(r.mode);
    if (r.mode === 'answer') initAnswer(r.data);
    if (r.mode === 'reveal') initReveal(r.data);
  }
  window.addEventListener('hashchange', route);
  route();
})();
