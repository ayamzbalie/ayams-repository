'use strict';

const state = { accounts: [], filter: 'all', query: '' };

const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

function senderName(from) {
  const m = String(from || '').match(/^\s*"?([^"<]+?)"?\s*</);
  return m ? m[1].trim() : String(from || '');
}

function whenText(ts, fallback) {
  if (!ts) return fallback || '';
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

function showNotice(text) {
  const el = $('notice');
  el.textContent = text;
  el.hidden = !text;
}

function renderAccounts() {
  $('filter-all').classList.toggle('active', state.filter === 'all');
  $('accounts').innerHTML = state.accounts.map((a) => `
    <div class="account ${state.filter === a.email ? 'active' : ''}" data-email="${esc(a.email)}">
      ${a.picture ? `<img src="${esc(a.picture)}" alt="">` : ''}
      <span class="who"><b>${esc(a.name)}</b><small>${esc(a.email)}</small></span>
      <button class="disconnect" type="button" data-disconnect="${esc(a.email)}" title="Putuskan akun" aria-label="Putuskan ${esc(a.email)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>`).join('');
  document.querySelectorAll('#accounts .account').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-disconnect]')) return;
      state.filter = el.dataset.email;
      renderAccounts();
      loadMessages();
    });
  });
  document.querySelectorAll('[data-disconnect]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const email = btn.dataset.disconnect;
      if (!confirm(`Putuskan ${email}?`)) return;
      await fetch(`/api/accounts?email=${encodeURIComponent(email)}`, { method: 'DELETE' });
      if (state.filter === email) state.filter = 'all';
      await loadAccounts();
      loadMessages();
    });
  });
}

async function loadAccounts() {
  const res = await fetch('/api/accounts');
  const data = await res.json().catch(()=>({}));
  state.accounts = data.accounts || [];
  renderAccounts();
}

async function loadMessages() {
  const status = $('status');
  const list = $('messages');
  if (!state.accounts.length) {
    status.textContent = 'Belum ada akun terhubung. Klik Hubungkan Gmail.';
    list.innerHTML = '';
    return;
  }
  status.textContent = 'Memuat…';
  const params = new URLSearchParams({ account: state.filter });
  if (state.query) params.set('q', state.query);
  try {
    const res = await fetch(`/api/messages?${params}`);
    const data = await res.json();
    const messages = data.messages || [];
    status.textContent = messages.length
      ? ''
      : 'Tidak ada email.';
    if (data.errors && data.errors.length) {
      showNotice(data.errors.map((e) => `${e.account}: ${e.message}`).join(' · '));
    }
    list.innerHTML = messages.map((m) => `
      <li class="message ${m.unread ? 'unread' : ''}" data-account="${esc(m.account)}" data-id="${esc(m.id)}">
        <span class="from">${esc(senderName(m.from))}</span>
        <span class="body">
          <span class="subject">${esc(m.subject)}</span>
          <span class="snippet"> — ${esc(m.snippet)}</span>
          ${state.filter === 'all' ? `<span class="tag">${esc(m.account)}</span>` : ''}
        </span>
        <span class="when">${esc(whenText(m.internalDate, m.date))}</span>
      </li>`).join('');
    list.querySelectorAll('.message').forEach((el) => {
      el.addEventListener('click', () => openMessage(el.dataset.account, el.dataset.id));
    });
  } catch (e) {
    status.textContent = `Gagal memuat: ${e.message}`;
  }
}

async function openMessage(account, id) {
  const reader = $('reader');
  reader.hidden = false;
  $('reader-subject').textContent = 'Memuat…';
  $('reader-meta').textContent = '';
  $('reader-attachments').textContent = '';
  $('reader-html').hidden = true;
  $('reader-text').hidden = true;
  reader.scrollIntoView({ behavior: 'smooth' });
  try {
    const res = await fetch(
      `/api/message?account=${encodeURIComponent(account)}&id=${encodeURIComponent(id)}`
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal membuka email');
    $('reader-subject').textContent = data.subject;
    $('reader-meta').textContent = `${data.from} → ${data.to} · ${data.date} · via ${data.account}`;
    $('reader-attachments').textContent = data.attachments.length
      ? `Lampiran: ${data.attachments.map((a) => a.filename).join(', ')}`
      : '';
    if (data.html) {
      const frame = $('reader-html');
      frame.srcdoc = data.html;
      frame.hidden = false;
    } else {
      const pre = $('reader-text');
      pre.textContent = data.text || '(isi kosong)';
      pre.hidden = false;
    }
  } catch (e) {
    $('reader-subject').textContent = `Gagal: ${e.message}`;
  }
}

$('filter-all').addEventListener('click', () => {
  state.filter = 'all';
  renderAccounts();
  loadMessages();
});
$('reader-close').addEventListener('click', () => { $('reader').hidden = true; });
$('search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  state.query = $('search-input').value.trim();
  loadMessages();
});

// Notice from OAuth redirect (#connected=... / #error=...)
(function () {
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get('connected')) showNotice(`Terhubung: ${hash.get('connected')}`);
  if (hash.get('error')) showNotice(`Gagal: ${hash.get('error')}`);
  if (location.hash) history.replaceState(null, '', location.pathname);
})();


async function boot(){
  const res=await fetch('/api/login');const data=await res.json().catch(()=>({}));
  if(!data.loggedIn){$('login').hidden=false;document.querySelector('.layout').hidden=true;return}
  $('login').hidden=true;document.querySelector('.layout').hidden=false;$('logout').hidden=false;
  await loadAccounts();loadMessages();
}
$('login-form').addEventListener('submit',async(e)=>{e.preventDefault();
  const res=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({password:$('login-password').value})});
  if(!res.ok){$('login-error').textContent='Password salah.';return}
  boot();
});
$('logout').addEventListener('click',async()=>{await fetch('/api/login',{method:'DELETE'});location.reload()});
boot();

