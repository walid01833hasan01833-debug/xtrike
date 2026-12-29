import { api, getUser, clearUser } from './api.js';
import { esc, icon, refreshIcons, timeAgo, toast } from './ui.js';

const NAV = [
  { href: '/players.html', label: 'Players' },
  { href: '/tournaments.html', label: 'Tournaments' },
  { href: '/leaderboard.html', label: 'Leaderboard' },
  { href: '/sport.html?c=cricket', label: 'Cricket', key: 'cricket' },
  { href: '/sport.html?c=football', label: 'Football', key: 'football' },
  { href: '/sport.html?c=esports', label: 'Esports', key: 'esports' },
  { href: '/sport.html?c=others', label: 'Others', key: 'others' },
];

const NOTIF_ICON = { profile: 'id-card', hire: 'handshake', tournament: 'trophy', registration: 'clipboard-list', rating: 'star', info: 'bell' };

function isActive(item, active) {
  if (!active) return false;
  return item.key ? active === item.key : active === item.href.replace('/', '').replace('.html', '');
}

function navHtml(user, active) {
  const links = NAV.map((i) => `<a href="${i.href}" class="${isActive(i, active) ? 'active' : ''}">${i.label}</a>`).join('');
  const right = user
    ? `
      <div class="dropdown" id="notif-dd">
        <button class="icon-btn" id="notif-btn" aria-label="Notifications" aria-haspopup="true">${icon('bell')}<span class="dot hide" id="notif-dot">0</span></button>
        <div class="dropdown-panel notif-panel">
          <div class="head"><strong>Notifications</strong><button class="btn btn-ghost btn-sm" id="notif-readall">Mark all read</button></div>
          <div class="notif-list" id="notif-list"></div>
          <a href="/dashboard.html#notifications" style="justify-content:center;border-top:1px solid var(--border);border-radius:0 0 10px 10px">View all</a>
        </div>
      </div>
      <div class="dropdown" id="user-dd">
        <button class="icon-btn" style="width:auto;gap:8px;padding:0 6px" id="user-btn" aria-haspopup="true" aria-label="Account menu">
          <span class="avatar sm">${user.avatar ? `<img src="${esc(user.avatar)}" alt="" style="width:100%;height:100%;object-fit:cover">` : esc(user.name.trim()[0].toUpperCase())}</span>
          ${icon('chevron-down', 'i-sm')}
        </button>
        <div class="dropdown-panel">
          <div class="menu-head"><div style="font-weight:600">${esc(user.name)}</div><div class="xs muted">${esc(user.email)}</div></div>
          ${user.role === 'admin' ? `<a href="/admin.html">${icon('shield-check')} Admin panel</a>` : ''}
          <a href="/dashboard.html">${icon('layout-dashboard')} My dashboard</a>
          <a href="/dashboard.html#settings">${icon('settings')} Account settings</a>
          <button class="item" id="logout-btn">${icon('log-out')} Log out</button>
        </div>
      </div>`
    : `<a class="btn btn-ghost btn-sm" href="/login.html">Log in</a><a class="btn btn-primary btn-sm nav-cta-desktop" href="/register.html">Join XTRIKE</a>`;

  return `
  <div class="container nav-inner">
    <a class="brand" href="/" aria-label="XTRIKE home"><img src="/assets/logo-mark.svg" alt=""><span>X<b>TRIKE</b></span></a>
    <nav class="nav-links" aria-label="Main">${links}</nav>
    <div class="nav-actions">${right}<button class="icon-btn nav-toggle" id="nav-toggle" aria-label="Menu" aria-expanded="false">${icon('menu')}</button></div>
  </div>
  <div class="nav-menu" id="nav-menu">
    ${NAV.map((i) => `<a href="${i.href}" class="${isActive(i, active) ? 'active' : ''}">${i.label}</a>`).join('')}
    <a href="/about.html">About & contact</a>
    ${user ? '' : '<div class="actions"><a class="btn btn-secondary" href="/login.html">Log in</a><a class="btn btn-primary" href="/register.html">Join XTRIKE</a></div>'}
  </div>`;
}

const footerHtml = () => `
<div class="container">
  <div class="footer-grid">
    <div>
      <a class="brand" href="/"><img src="/assets/logo-mark.svg" alt=""><span>X<b>TRIKE</b></span></a>
      <p class="muted small mt-1" style="max-width:38ch">Discover players, hire talent and run tournaments across Bangladesh - for cricket, football, esports, futsal, tape tennis and more.</p>
    </div>
    <div><h4>Sports</h4><ul><li><a href="/sport.html?c=cricket">Cricket</a></li><li><a href="/sport.html?c=football">Football</a></li><li><a href="/sport.html?c=esports">Esports</a></li><li><a href="/sport.html?c=others">Others</a></li></ul></div>
    <div><h4>Platform</h4><ul><li><a href="/players.html">Find players</a></li><li><a href="/tournaments.html">Tournaments</a></li><li><a href="/leaderboard.html">Leaderboard</a></li><li><a href="/tournament-new.html">Host a tournament</a></li></ul></div>
    <div><h4>Company</h4><ul><li><a href="/about.html">About XTRIKE</a></li><li><a href="/about.html#contact">Contact</a></li><li><a href="/register.html">Create account</a></li><li><a href="/login.html">Log in</a></li></ul></div>
  </div>
  <div class="footer-bottom"><span>© ${new Date().getFullYear()} XTRIKE. Built for Bangladeshi sport.</span><span>Payments are agreed between parties - XTRIKE only records the amount.</span></div>
</div>`;

function wireDropdowns() {
  document.addEventListener('click', (e) => {
    document.querySelectorAll('.dropdown.open').forEach((d) => { if (!d.contains(e.target)) d.classList.remove('open'); });
    const btn = e.target.closest('.dropdown > button');
    if (btn) btn.parentElement.classList.toggle('open');
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.dropdown.open').forEach((d) => d.classList.remove('open')); });
}

async function loadUnread() {
  try {
    const { unread } = await api.get('/notifications/unread-count');
    const dot = document.getElementById('notif-dot');
    if (dot) { dot.textContent = unread > 9 ? '9+' : unread; dot.classList.toggle('hide', !unread); }
  } catch { /* ignore */ }
}

export const notifRow = (n) => `
  <div class="notif-item ${n.read ? '' : 'unread'}" data-id="${n._id}" data-link="${esc(n.link || '')}">
    <span class="ic">${icon(NOTIF_ICON[n.type] || 'bell')}</span>
    <div class="grow"><div>${esc(n.message)}</div><time>${timeAgo(n.createdAt)}</time></div>
  </div>`;

function wireNotifications() {
  const list = document.getElementById('notif-list');
  const btn = document.getElementById('notif-btn');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    list.innerHTML = '<div class="notif-item">Loading…</div>';
    try {
      const { notifications } = await api.get('/notifications', { limit: 8 });
      list.innerHTML = notifications.length ? notifications.map(notifRow).join('') : '<div class="notif-item" style="justify-content:center">You are all caught up.</div>';
      refreshIcons(list);
    } catch { list.innerHTML = '<div class="notif-item">Could not load notifications.</div>'; }
  });
  list.addEventListener('click', async (e) => {
    const item = e.target.closest('.notif-item[data-id]');
    if (!item) return;
    try { await api.patch(`/notifications/${item.dataset.id}/read`); } catch { /* ignore */ }
    if (item.dataset.link) location.href = item.dataset.link; else { item.classList.remove('unread'); loadUnread(); }
  });
  document.getElementById('notif-readall').addEventListener('click', async (e) => {
    e.stopPropagation();
    await api.post('/notifications/read-all');
    list.querySelectorAll('.unread').forEach((n) => n.classList.remove('unread'));
    loadUnread();
  });
  loadUnread();
  setInterval(loadUnread, 60000);
}

function setupOfflineAndSW() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  let bar = document.getElementById('offline-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'offline-bar';
    bar.className = 'offline-bar hide';
    bar.setAttribute('role', 'status');
    bar.innerHTML = `${icon('wifi-off', 'i-sm')} <span>You are offline — showing cached content. Live actions require internet.</span>`;
    document.body.prepend(bar);
    refreshIcons(bar);
  }
  const sync = () => {
    const offline = navigator.onLine === false;
    bar.classList.toggle('hide', !offline);
    document.body.classList.toggle('is-offline', offline);
  };
  window.addEventListener('online', sync);
  window.addEventListener('offline', sync);
  sync();
}

/**
 * Renders shared chrome and resolves the session.
 * opts.auth: 'member' | 'admin' | undefined  (guards the page)
 */
export async function boot({ active, auth } = {}) {
  setupOfflineAndSW();
  const user = await getUser();
  const navEl = document.getElementById('site-nav');
  navEl.className = 'nav';
  navEl.innerHTML = navHtml(user, active);
  const foot = document.getElementById('site-footer');
  foot.className = 'footer';
  foot.innerHTML = footerHtml();

  document.getElementById('nav-toggle').addEventListener('click', (e) => {
    const m = document.getElementById('nav-menu');
    const open = m.classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', open);
  });
  wireDropdowns();
  if (user) {
    wireNotifications();
    document.getElementById('logout-btn').addEventListener('click', async () => {
      try { await api.post('/auth/logout'); } catch { /* ignore */ }
      clearUser();
      toast('You have been logged out', 'info');
      setTimeout(() => { location.href = '/'; }, 400);
    });
  }
  refreshIcons();

  if (auth && !user) {
    location.replace(`/login.html?next=${encodeURIComponent(location.pathname + location.search + location.hash)}`);
    return new Promise(() => {});
  }
  if (auth === 'admin' && user.role !== 'admin') {
    document.querySelector('main').innerHTML = `<div class="error-page"><div class="code">403</div><h2>Admins only</h2><p class="muted">You don't have permission to view this page.</p><a class="btn btn-primary" href="/">Back to home</a></div>`;
    return new Promise(() => {});
  }
  return user;
}
