/** Shared UI helpers and reusable components (vanilla JS). All user content is escaped. */

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const icon = (name, cls = '') => `<i data-lucide="${name}" class="${cls}"></i>`;
export function refreshIcons(root) {
  if (window.lucide) window.lucide.createIcons(root ? { nameAttr: 'data-lucide', root } : undefined);
}

export const SPORT_IMG = {
  Cricket: '/assets/img/cricket.jpg',
  Football: '/assets/img/football.svg',
  Esports: '/assets/img/esports.svg',
  Others: '/assets/img/others.svg',
};
export const SPORT_POPOUT = {
  cricket: '/assets/img/popout-cricket.webp?v=20261229',
  football: '/assets/img/popout-football.webp?v=20261229',
  esports: '/assets/img/popout-esports.webp?v=20261229',
  others: '/assets/img/popout-others.webp?v=20261229',
};
export const CATEGORY_META = {
  cricket: { name: 'Cricket', icon: 'trophy', blurb: 'Batters, bowlers, all-rounders and keepers for club, corporate and tape-ball matches.' },
  football: { name: 'Football', icon: 'goal', blurb: 'Goalkeepers, defenders, midfielders and strikers for 11-a-side and 7-a-side football.' },
  esports: { name: 'Esports', icon: 'gamepad-2', blurb: 'PUBG, Free Fire, eFootball and more - verified esports players and squads.' },
  others: { name: 'Others', icon: 'medal', blurb: 'Futsal, tape tennis, badminton, kabaddi, volleyball and every other local sport.' },
};

/* ------------------------------ formatting ------------------------------ */
const DATE = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' };
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', DATE) : '-');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-GB', { ...DATE, hour: '2-digit', minute: '2-digit' }) : '-');
export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
export const fmtMoney = (n) => `৳${Number(n || 0).toLocaleString('en-IN')}`;
export function timeAgo(d) {
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24); if (days < 30) return `${days}d ago`;
  return fmtDate(d);
}
export const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const param = (k) => new URLSearchParams(location.search).get(k);

/* ------------------------------- fragments ------------------------------- */
const BADGE_TONE = {
  Pending: 'warning', 'Pending Admin': 'warning', 'Awaiting Results': 'warning', Busy: 'warning', suspended: 'warning',
  Approved: 'success', Accepted: 'success', Completed: 'success', 'Registration Open': 'success', Available: 'success', active: 'success',
  Rejected: 'danger', Declined: 'danger', Cancelled: 'danger', Unavailable: 'danger', banned: 'danger',
  Live: 'accent', 'Sent to Player': 'accent', Upcoming: '',
};
export const statusBadge = (s) => `<span class="badge ${BADGE_TONE[s] ?? ''}">${esc(s)}</span>`;

export function avatar(name, photo, size = '') {
  if (photo) return `<img class="avatar ${size}" src="${esc(photo)}" alt="${esc(name)}" loading="lazy">`;
  return `<span class="avatar ${size}" aria-hidden="true">${esc(initials(name))}</span>`;
}
export const verifiedMark = () => `<span class="verified" title="Verified by XTRIKE">${icon('badge-check')}</span>`;
export function stars(value, max = 5) {
  const full = Math.round(value || 0);
  return `<span class="stars" aria-label="${Number(value || 0).toFixed(1)} out of 5">${Array.from({ length: max }, (_, i) => `<span class="${i < full ? '' : 'off'}">${icon('star')}</span>`).join('')}</span>`;
}

export const skeletons = (n = 6, type = 'tall') => {
  if (type === 'player') {
    return Array.from({ length: n }, () => `
      <div class="card sk-card sk-player" aria-hidden="true">
        <div class="row" style="gap:12px"><span class="sk sk-circle"></span><div class="grow stack-sm"><span class="sk sk-line w70"></span><span class="sk sk-line w50"></span></div></div>
        <div class="row" style="gap:6px"><span class="sk sk-pill"></span><span class="sk sk-pill"></span></div>
        <div class="sk-stats"><span class="sk sk-line"></span><span class="sk sk-line"></span><span class="sk sk-line"></span></div>
        <span class="sk sk-btn"></span>
      </div>`).join('');
  }
  if (type === 'tournament') {
    return Array.from({ length: n }, () => `
      <div class="card sk-card sk-tournament" aria-hidden="true">
        <div class="sk sk-banner"></div>
        <div class="stack-sm" style="padding:16px 18px"><span class="sk sk-line w80"></span><span class="sk sk-line w60"></span><span class="sk sk-line w50"></span><span class="sk sk-btn" style="margin-top:8px"></span></div>
      </div>`).join('');
  }
  if (type === 'stat') {
    return Array.from({ length: n }, () => `
      <div class="stat-card sk-card" aria-hidden="true">
        <span class="sk sk-ic"></span><span class="sk sk-line w40" style="height:28px"></span><span class="sk sk-line w60"></span>
      </div>`).join('');
  }
  if (type === 'row') {
    return `<div class="card card-pad stack" aria-hidden="true">${Array.from({ length: n }, () => `<div class="row" style="gap:12px"><span class="sk sk-circle sm"></span><span class="sk sk-line w40"></span><span class="sk sk-line w20" style="margin-left:auto"></span></div>`).join('')}</div>`;
  }
  return Array.from({ length: n }, () => `<div class="skeleton ${type}" aria-hidden="true"></div>`).join('');
};
export const emptyState = ({ icon: ic = 'inbox', title, text = '', action = '' }) =>
  `<div class="state"><div class="ic">${icon(ic)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
export const errorState = (msg = 'Something went wrong while loading this section.', retry = true) =>
  `<div class="state err"><div class="ic">${icon('triangle-alert')}</div><h3>Couldn't load data</h3><p>${esc(msg)}</p>${retry ? `<button class="btn btn-secondary btn-sm" data-retry>${icon('rotate-cw')} Try again</button>` : ''}</div>`;

export function playerCard(p) {
  const sportName = p.sport ? p.sport.name : '';
  const href = `/player.html?id=${p._id}`;
  return `
  <article class="card card-hover player-card">
    <div class="top">
      <a href="${href}" aria-label="${esc(p.playerName)}">${avatar(p.playerName, p.photo, 'lg')}</a>
      <div class="grow">
        <a class="name" href="${href}">${esc(p.playerName)}${p.verified ? verifiedMark() : ''}</a>
        <div class="sub">${esc(p.position || sportName)} · ${esc(p.district)}</div>
        <div class="sub"><span class="avail ${esc(p.availability)}"></span>${esc(p.availability)}</div>
      </div>
    </div>
    <div class="tag-row">
      <span class="badge accent">${esc(sportName)}</span>
      ${p.inGameRank ? `<span class="badge">${icon('shield')} ${esc(p.inGameRank)}</span>` : ''}
      ${p.experience ? `<span class="badge">${p.experience} yr exp</span>` : ''}
    </div>
    <div class="stats">
      <div><b>${p.ratingCount ? Number(p.avgRating).toFixed(1) : '-'}</b><span>Rating</span></div>
      <div><b>${p.completedHires || 0}</b><span>Hires</span></div>
      <div><b>${fmtMoney(p.hireRate)}</b><span>Per hire</span></div>
    </div>
    <div class="foot"><a class="btn btn-secondary btn-block btn-sm" href="${href}">View profile ${icon('arrow-right')}</a></div>
  </article>`;
}

export function tournamentCard(t) {
  const cat = t.sport ? t.sport.category : 'Others';
  const img = t.banner || SPORT_IMG[cat] || SPORT_IMG.Others;
  const pct = Math.min(100, Math.round(((t.acceptedCount || 0) / t.slots) * 100));
  const where = t.mode === 'Online' ? 'Online' : `${t.venue || ''}${t.district ? `, ${t.district}` : ''}`;
  return `
  <article class="card card-hover t-card">
    <a class="banner" href="/tournament.html?id=${t._id}" style="background-image:url('${esc(img)}')" aria-label="${esc(t.name)}">
      ${statusBadge(t.phase)}
      <span class="sport">${esc(t.sport ? t.sport.name : '')}</span>
    </a>
    <div class="body">
      <h3><a href="/tournament.html?id=${t._id}">${esc(t.name)}</a></h3>
      <div class="meta-list">
        <div>${icon('calendar-days')} ${fmtDate(t.startDate)}${t.endDate && fmtDate(t.endDate) !== fmtDate(t.startDate) ? ` – ${fmtDate(t.endDate)}` : ''}</div>
        <div>${icon(t.mode === 'Online' ? 'globe' : 'map-pin')} ${esc(where)}</div>
        <div>${icon('trophy')} ${esc(t.prize || 'Prize TBA')}</div>
      </div>
      <div>
        <div class="row between xs muted" style="margin-bottom:6px"><span>${t.acceptedCount || 0} / ${t.slots} slots</span><span>${esc(t.format)}</span></div>
        <div class="progress"><i style="width:${pct}%"></i></div>
      </div>
      <div class="foot">
        <div><div class="xs muted">Entry fee</div><div class="price">${t.entryFee ? fmtMoney(t.entryFee) : 'Free'}</div></div>
        <a class="btn btn-secondary btn-sm" href="/tournament.html?id=${t._id}">Details ${icon('arrow-right')}</a>
      </div>
    </div>
  </article>`;
}

export function pagination(el, { page, pages }, onChange) {
  if (!pages || pages <= 1) { el.innerHTML = ''; return; }
  const set = new Set([1, pages, page, page - 1, page + 1]);
  const nums = [...set].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  let html = `<button data-p="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Previous">${icon('chevron-left')}</button>`;
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) html += '<span class="muted">…</span>';
    html += `<button data-p="${n}" class="${n === page ? 'active' : ''}">${n}</button>`;
  });
  html += `<button data-p="${page + 1}" ${page === pages ? 'disabled' : ''} aria-label="Next">${icon('chevron-right')}</button>`;
  el.innerHTML = html;
  refreshIcons(el);
  el.onclick = (e) => {
    const b = e.target.closest('button[data-p]');
    if (b && !b.disabled) onChange(Number(b.dataset.p));
  };
}

/* -------------------------------- toasts -------------------------------- */
export function toast(message, type = 'success') {
  let box = document.querySelector('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `${icon(type === 'success' ? 'circle-check' : type === 'error' ? 'circle-alert' : 'info')}<div>${esc(message)}</div>`;
  box.appendChild(el);
  refreshIcons(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 300); }, type === 'error' ? 5500 : 3200);
}

/* --------------------------------- modal --------------------------------- */
export function openModal({ title, body, footer = '', wide = false, onClose }) {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `
    <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
      <div class="modal-body"></div>
      ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
    </div>`;
  const bodyEl = overlay.querySelector('.modal-body');
  if (typeof body === 'string') bodyEl.innerHTML = body; else bodyEl.appendChild(body);
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  refreshIcons(overlay);
  const prev = document.activeElement;
  const close = () => {
    overlay.remove();
    if (!document.querySelector('.overlay')) document.body.style.overflow = '';
    document.removeEventListener('keydown', onKey);
    if (prev && prev.focus) prev.focus();
    if (onClose) onClose();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
  overlay.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  const first = overlay.querySelector('input:not([type=hidden]), select, textarea, button.btn');
  if (first) setTimeout(() => first.focus(), 30);
  return { el: overlay, body: bodyEl, close };
}

/** Resolves to the (trimmed) reason / true when confirmed, or null when dismissed. */
export function confirmDialog({ title, message, confirmText = 'Confirm', danger = false, askReason = false, reasonRequired = false, reasonLabel = 'Reason' }) {
  return new Promise((resolve) => {
    let settled = false;
    const m = openModal({
      title,
      body: `<p class="muted">${esc(message)}</p>${askReason ? `<div class="field mt-2"><label for="cd-reason">${esc(reasonLabel)}${reasonRequired ? ' <span class="req">*</span>' : ' (optional)'}</label><textarea id="cd-reason" class="textarea" maxlength="300"></textarea><div class="field-error" id="cd-err"></div></div>` : ''}`,
      footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="cd-ok">${esc(confirmText)}</button>`,
      onClose: () => { if (!settled) resolve(null); },
    });
    m.el.querySelector('#cd-ok').addEventListener('click', () => {
      const reason = askReason ? m.el.querySelector('#cd-reason').value.trim() : '';
      if (askReason && reasonRequired && !reason) { m.el.querySelector('#cd-err').textContent = 'Please enter a reason'; return; }
      settled = true; resolve(reason || true); m.close();
    });
  });
}

/* --------------------------------- forms --------------------------------- */
export function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spinner"></span>${label ? ` ${esc(label)}` : ''}`; }
  else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; refreshIcons(btn); }
}
export function showFieldErrors(form, details = {}) {
  form.querySelectorAll('.invalid').forEach((e) => e.classList.remove('invalid'));
  form.querySelectorAll('.field-error').forEach((e) => { e.textContent = ''; });
  Object.entries(details).forEach(([k, msg]) => {
    const input = form.querySelector(`[name="${k}"]`);
    if (!input) return;
    input.classList.add('invalid');
    const holder = input.closest('.field');
    const err = holder && holder.querySelector('.field-error');
    if (err) err.textContent = msg;
  });
}
export const formObject = (form) => Object.fromEntries(new FormData(form).entries());
export const fieldError = () => '<div class="field-error" role="alert"></div>';
export const options = (list, selected, placeholder) =>
  `${placeholder !== undefined ? `<option value="">${esc(placeholder)}</option>` : ''}${list.map((o) => {
    const v = typeof o === 'object' ? o.value : o; const l = typeof o === 'object' ? o.label : o;
    return `<option value="${esc(v)}" ${String(v) === String(selected) ? 'selected' : ''}>${esc(l)}</option>`;
  }).join('')}`;

/** Renders categorized <optgroup> options for Sports, Indoor, and Esports. */
export function sportOptgroups(sports, selected = '', placeholder = 'Select sport / game', valueField = '_id') {
  const INDOOR_SLUGS = new Set(['table-tennis', 'chess', 'carrom', 'pool-snooker', 'bowling']);
  const groups = { Sports: [], Indoor: [], Esports: [] };
  (sports || []).forEach((s) => {
    const g = s.group || (s.category === 'Esports' ? 'Esports' : INDOOR_SLUGS.has(s.slug) ? 'Indoor' : 'Sports');
    (groups[g] || groups.Sports).push(s);
  });
  const head = placeholder !== undefined ? `<option value="">${esc(placeholder)}</option>` : '';
  return head + Object.entries(groups)
    .filter(([, list]) => list.length)
    .map(([label, list]) => `<optgroup label="${esc(label)}">${list.map((s) => {
      const val = s[valueField] ?? s._id ?? s.slug;
      return `<option value="${esc(val)}" ${String(val) === String(selected) ? 'selected' : ''}>${esc(s.name)}</option>`;
    }).join('')}</optgroup>`)
    .join('');
}

/**
 * Wires a cascading Country -> District / State-Region control.
 * Swaps cleanly between <select> (preset regions) and <input> (custom region/city).
 */
export function setupLocationField({ countryEl, regionEl, regionLabelEl, meta, initialCountry = 'Bangladesh', initialRegion = '', required = false }) {
  if (!countryEl || !regionEl || !meta) return;
  const countries = meta.countries || ['Bangladesh', 'Other'];
  const regionsMap = meta.regionsByCountry || { Bangladesh: meta.districts || [] };
  countryEl.innerHTML = options(countries, initialCountry || 'Bangladesh');

  let currentControl = regionEl;
  const controlId = regionEl.id;
  const controlName = regionEl.getAttribute('name') || 'district';

  const renderRegion = (country, presetVal = '') => {
    const isBD = country === 'Bangladesh';
    if (regionLabelEl) {
      regionLabelEl.innerHTML = `${isBD ? 'District' : 'State / Region'}${required ? ' <span class="req">*</span>' : ''}`;
    }
    const list = regionsMap[country];
    if (Array.isArray(list) && list.length) {
      if (currentControl.tagName !== 'SELECT') {
        const sel = document.createElement('select');
        sel.className = 'select';
        sel.id = controlId;
        sel.name = controlName;
        if (required) sel.required = true;
        currentControl.replaceWith(sel);
        currentControl = sel;
      }
      const placeholder = isBD ? 'Select district' : 'Select state / region';
      currentControl.innerHTML = options(list, list.includes(presetVal) ? presetVal : '', placeholder);
    } else {
      if (currentControl.tagName !== 'INPUT') {
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = 'input';
        inp.id = controlId;
        inp.name = controlName;
        inp.placeholder = 'Enter state, city or region';
        if (required) inp.required = true;
        currentControl.replaceWith(inp);
        currentControl = inp;
      }
      currentControl.value = presetVal || '';
    }
  };

  renderRegion(countryEl.value, initialRegion);
  countryEl.addEventListener('change', () => renderRegion(countryEl.value, ''));
}

/** Wires retry buttons rendered by errorState(). */
export function onRetry(container, fn) {
  container.addEventListener('click', (e) => { if (e.target.closest('[data-retry]')) fn(); });
}

/** Sticky bottom action bar shown on phones only (CSS hides it on desktop). */
export function mobileCta({ price, sub = '', label, iconName, onClick }) {
  document.querySelector('.mobile-cta')?.remove();
  const bar = document.createElement('div');
  bar.className = 'mobile-cta';
  bar.innerHTML = `<div><div class="xs muted">${esc(sub)}</div><div class="price">${esc(price)}</div></div><button class="btn btn-primary btn-lg">${iconName ? icon(iconName) : ''} ${esc(label)}</button>`;
  bar.querySelector('button').addEventListener('click', onClick);
  document.body.appendChild(bar);
  document.body.classList.add('has-cta');
  refreshIcons(bar);
}
