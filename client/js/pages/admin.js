import { api, getMeta, getSports } from '../lib/api.js';
import { boot } from '../lib/layout.js';
import { avatar, confirmDialog, emptyState, errorState, esc, fmtDate, fmtMoney, formObject, icon, openModal, options, refreshIcons, stars, statusBadge, timeAgo, toast, verifiedMark } from '../lib/ui.js';

const panel = document.getElementById('admin-panel');
let meta = null;

function setCounts(pending = {}) {
  [['players', pending.players], ['hires', pending.hires], ['tournaments', pending.tournaments], ['reviews', pending.reviews]].forEach(([k, n]) => {
    const el = document.getElementById(`c-${k}`);
    if (!el) return;
    el.textContent = n || 0;
    el.classList.toggle('hide', !n);
  });
}

function activateTab(name) {
  const valid = ['overview', 'players', 'hires', 'tournaments', 'users', 'sports', 'reviews'];
  const key = valid.includes(name) ? name : 'overview';
  document.querySelectorAll('#admin-nav button[data-panel]').forEach((b) => b.classList.toggle('active', b.dataset.panel === key));
  if (location.hash.slice(1) !== key) history.replaceState(null, '', `#${key}`);
  const map = { overview: renderOverview, players: renderPlayers, hires: renderHires, tournaments: renderTournaments, users: renderUsers, sports: renderSports, reviews: renderReviews };
  map[key]();
}

const bars = (obj = {}) => {
  const entries = Object.entries(obj);
  const max = Math.max(1, ...entries.map(([, n]) => n));
  return entries.length ? entries.map(([k, n]) => `<div class="bar-row"><span class="muted">${esc(k)}</span><div class="bar"><i style="width:${Math.round((n / max) * 100)}%"></i></div><strong class="mono tc">${n}</strong></div>`).join('') : '<p class="muted small">No data yet.</p>';
};

/* -------------------------------- overview -------------------------------- */
async function renderOverview() {
  panel.innerHTML = `<div class="panel-head"><h2>Admin Overview</h2></div><div class="grid grid-4"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>`;
  try {
    const [{ stats }, { activity }] = await Promise.all([api.get('/admin/stats'), api.get('/admin/activity')]);
    setCounts(stats.pending);
    panel.innerHTML = `
      <div class="panel-head"><h2>Admin Overview</h2><span class="badge warning">${stats.pending.total} pending approvals</span></div>
      <div class="grid grid-4">
        <button class="stat-card" data-go="users"><span class="ic">${icon('users')}</span><div class="num">${stats.users}</div><div class="lbl">Total users</div></button>
        <button class="stat-card" data-go="players"><span class="ic">${icon('id-card')}</span><div class="num">${stats.players}</div><div class="lbl">Approved players</div></button>
        <button class="stat-card" data-go="hires"><span class="ic">${icon('handshake')}</span><div class="num">${stats.hires}</div><div class="lbl">Hire requests</div></button>
        <button class="stat-card" data-go="tournaments"><span class="ic">${icon('trophy')}</span><div class="num">${stats.tournaments}</div><div class="lbl">Tournaments</div></button>
      </div>
      <div class="grid grid-2 gap-lg">
        <div class="card card-pad stack-sm">
          <h3>Players by category</h3>
          ${bars(stats.charts.profilesByCategory)}
          <hr class="divider">
          <h3>Hires by status</h3>
          ${bars(stats.charts.hiresByStatus)}
        </div>
        <div class="card card-pad stack-sm">
          <h3>Recent activity</h3>
          ${activity.map((a) => `<div class="activity"><span class="ic">${icon(a.icon || 'activity')}</span><div class="grow"><div>${esc(a.text)}</div><div class="xs muted">${timeAgo(a.at)}</div></div></div>`).join('') || '<p class="muted small">No recent activity.</p>'}
        </div>
      </div>`;
    refreshIcons(panel);
    panel.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => activateTab(b.dataset.go)));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/* -------------------------------- players -------------------------------- */
async function renderPlayers(statusFilter = 'Pending') {
  panel.innerHTML = `<div class="panel-head"><h2>Player Approval Queue</h2></div><div class="skeleton tall"></div>`;
  try {
    const { players } = await api.get('/admin/players', { status: statusFilter === 'all' ? '' : statusFilter, limit: 50 });
    const chips = ['Pending', 'Approved', 'Rejected', 'all'].map((s) => `<button class="chip ${statusFilter === s ? 'active' : ''}" data-sf="${s}">${s === 'all' ? 'All' : s}</button>`).join('');
    const body = players.length ? `<div class="table-wrap"><table class="table">
      <thead><tr><th>Player</th><th>Sport</th><th>District</th><th>Rate</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead>
      <tbody>${players.map((p) => `
        <tr>
          <td><div class="cell-user">${avatar(p.playerName, p.photo, 'sm')}<div><b>${esc(p.playerName)} ${p.verified ? verifiedMark() : ''}</b><div class="xs muted">${esc(p.user ? p.user.email : '')}</div></div></div></td>
          <td>${esc(p.sport ? p.sport.name : '')}</td>
          <td>${esc(p.district)}</td>
          <td class="mono">${fmtMoney(p.hireRate)}</td>
          <td>${statusBadge(p.status)}</td>
          <td><div class="actions">
            ${p.status !== 'Approved' ? `<button class="btn btn-success btn-sm" data-rev="${p._id}" data-act="approve">Approve</button>` : ''}
            ${p.status !== 'Rejected' ? `<button class="btn btn-danger btn-sm" data-rev="${p._id}" data-act="reject">Reject</button>` : ''}
            ${p.status === 'Approved' ? `<button class="btn btn-secondary btn-sm" data-ver="${p._id}" data-v="${!p.verified}">${p.verified ? 'Unverify' : 'Verify'}</button>` : ''}
          </div></td>
        </tr>`).join('')}</tbody></table></div>` : emptyState({ icon: 'id-card', title: 'No profiles here' });
    panel.innerHTML = `<div class="panel-head"><h2>Player Profiles</h2><div class="chips">${chips}</div></div>${body}`;
    refreshIcons(panel);
    panel.querySelectorAll('[data-sf]').forEach((b) => b.addEventListener('click', () => renderPlayers(b.dataset.sf)));
    panel.querySelectorAll('[data-rev]').forEach((b) => b.addEventListener('click', async () => {
      const action = b.dataset.act;
      let reason = '';
      if (action === 'reject') {
        const r = await confirmDialog({ title: 'Reject profile', message: 'Provide a reason so the player can improve it.', confirmText: 'Reject', danger: true, askReason: true, reasonRequired: true });
        if (!r) return;
        reason = r;
      }
      try { await api.patch(`/admin/players/${b.dataset.rev}/review`, { action, reason }); toast(`Profile ${action}d`); renderPlayers(statusFilter); } catch (e) { toast(e.message, 'error'); }
    }));
    panel.querySelectorAll('[data-ver]').forEach((b) => b.addEventListener('click', async () => {
      try { await api.patch(`/admin/players/${b.dataset.ver}/verify`, { verified: b.dataset.v === 'true' }); toast('Badge updated'); renderPlayers(statusFilter); } catch (e) { toast(e.message, 'error'); }
    }));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/* --------------------------------- hires --------------------------------- */
async function renderHires(statusFilter = 'Pending Admin') {
  panel.innerHTML = `<div class="panel-head"><h2>Hiring Approval Queue</h2></div><div class="skeleton tall"></div>`;
  try {
    const { hires } = await api.get('/admin/hires', { status: statusFilter === 'all' ? '' : statusFilter, limit: 50 });
    const chips = ['Pending Admin', 'Sent to Player', 'Accepted', 'Completed', 'all'].map((s) => `<button class="chip ${statusFilter === s ? 'active' : ''}" data-sf="${s}">${s === 'all' ? 'All' : s}</button>`).join('');
    const body = hires.length ? `<div class="table-wrap"><table class="table">
      <thead><tr><th>Event</th><th>Hirer</th><th>Player</th><th>Date</th><th>Offer</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead>
      <tbody>${hires.map((h) => `
        <tr>
          <td><strong>${esc(h.eventName)}</strong><div class="xs muted">${esc(h.location)}</div></td>
          <td>${esc(h.hirer ? h.hirer.name : '')}</td>
          <td>${esc(h.playerProfile ? h.playerProfile.playerName : '')}</td>
          <td>${fmtDate(h.eventDate)}</td>
          <td class="mono">${fmtMoney(h.offeredPayment)}</td>
          <td>${statusBadge(h.status)}</td>
          <td><div class="actions">
            ${h.status === 'Pending Admin' ? `<button class="btn btn-success btn-sm" data-rev="${h._id}" data-act="approve">Approve</button><button class="btn btn-danger btn-sm" data-rev="${h._id}" data-act="reject">Reject</button>` : ''}
          </div></td>
        </tr>`).join('')}</tbody></table></div>` : emptyState({ icon: 'handshake', title: 'No hire requests here' });
    panel.innerHTML = `<div class="panel-head"><h2>Hire Requests</h2><div class="chips">${chips}</div></div>${body}`;
    refreshIcons(panel);
    panel.querySelectorAll('[data-sf]').forEach((b) => b.addEventListener('click', () => renderHires(b.dataset.sf)));
    panel.querySelectorAll('[data-rev]').forEach((b) => b.addEventListener('click', async () => {
      const action = b.dataset.act;
      let reason = '';
      if (action === 'reject') {
        const r = await confirmDialog({ title: 'Reject hire request', message: 'Provide a reason for the hirer.', confirmText: 'Reject', danger: true, askReason: true, reasonRequired: true });
        if (!r) return;
        reason = r;
      }
      try { await api.patch(`/admin/hires/${b.dataset.rev}/review`, { action, reason }); toast(`Hire request ${action}d`); renderHires(statusFilter); } catch (e) { toast(e.message, 'error'); }
    }));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/* ------------------------------ tournaments ------------------------------ */
async function renderTournaments(statusFilter = 'Pending') {
  panel.innerHTML = `<div class="panel-head"><h2>Tournament Approval Queue</h2></div><div class="skeleton tall"></div>`;
  try {
    const { tournaments } = await api.get('/admin/tournaments', { status: statusFilter === 'all' ? '' : statusFilter, limit: 50 });
    const chips = ['Pending', 'Approved', 'Live', 'Completed', 'Rejected', 'all'].map((s) => `<button class="chip ${statusFilter === s ? 'active' : ''}" data-sf="${s}">${s === 'all' ? 'All' : s}</button>`).join('');
    const body = tournaments.length ? `<div class="table-wrap"><table class="table">
      <thead><tr><th>Tournament</th><th>Sport</th><th>Organizer</th><th>Start</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead>
      <tbody>${tournaments.map((t) => `
        <tr>
          <td><strong>${esc(t.name)}</strong><div class="xs muted">${t.mode === 'Online' ? 'Online' : esc(t.district || '')} · ${t.slots} slots</div></td>
          <td>${esc(t.sport ? t.sport.name : '')}</td>
          <td>${esc(t.organizer ? t.organizer.name : '')}</td>
          <td>${fmtDate(t.startDate)}</td>
          <td>${statusBadge(t.phase)}</td>
          <td><div class="actions">
            ${t.status === 'Pending' ? `<button class="btn btn-success btn-sm" data-rev="${t._id}" data-act="approve">Approve</button><button class="btn btn-danger btn-sm" data-rev="${t._id}" data-act="reject">Reject</button>` : `<a class="btn btn-secondary btn-sm" href="/tournament.html?id=${t._id}">View</a>`}
          </div></td>
        </tr>`).join('')}</tbody></table></div>` : emptyState({ icon: 'trophy', title: 'No tournaments here' });
    panel.innerHTML = `<div class="panel-head"><h2>Tournaments</h2><div class="chips">${chips}</div></div>${body}`;
    refreshIcons(panel);
    panel.querySelectorAll('[data-sf]').forEach((b) => b.addEventListener('click', () => renderTournaments(b.dataset.sf)));
    panel.querySelectorAll('[data-rev]').forEach((b) => b.addEventListener('click', async () => {
      const action = b.dataset.act;
      let reason = '';
      if (action === 'reject') {
        const r = await confirmDialog({ title: 'Reject tournament', message: 'Provide a reason for the organizer.', confirmText: 'Reject', danger: true, askReason: true, reasonRequired: true });
        if (!r) return;
        reason = r;
      }
      try { await api.patch(`/admin/tournaments/${b.dataset.rev}/review`, { action, reason }); toast(`Tournament ${action}d`); renderTournaments(statusFilter); } catch (e) { toast(e.message, 'error'); }
    }));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/* --------------------------------- users --------------------------------- */
async function renderUsers() {
  panel.innerHTML = `<div class="panel-head"><h2>User Management</h2></div><div class="skeleton tall"></div>`;
  try {
    const { users } = await api.get('/admin/users', { limit: 50 });
    panel.innerHTML = `<div class="panel-head"><h2>User Management</h2><span class="small muted">${users.length} users shown</span></div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>User</th><th>District</th><th>Role</th><th>Profiles</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead>
        <tbody>${users.map((u) => `
          <tr>
            <td><strong>${esc(u.name)}</strong><div class="xs muted">${esc(u.email)}</div></td>
            <td>${esc(u.district || '-')}</td>
            <td><span class="badge ${u.role === 'admin' ? 'accent' : ''}">${esc(u.role)}</span></td>
            <td class="mono">${u.profileCount || 0}</td>
            <td>${statusBadge(u.status)}</td>
            <td><div class="actions">
              ${u.role !== 'admin' ? `
                ${u.status !== 'active' ? `<button class="btn btn-success btn-sm" data-u="${u._id}" data-st="active">Restore</button>` : ''}
                ${u.status === 'active' ? `<button class="btn btn-secondary btn-sm" data-u="${u._id}" data-st="suspended">Suspend</button>` : ''}
                ${u.status !== 'banned' ? `<button class="btn btn-danger btn-sm" data-u="${u._id}" data-st="banned">Ban</button>` : ''}
              ` : '<span class="xs muted">Protected</span>'}
            </div></td>
          </tr>`).join('')}</tbody></table></div>`;
    refreshIcons(panel);
    panel.querySelectorAll('[data-u]').forEach((b) => b.addEventListener('click', async () => {
      const status = b.dataset.st;
      let reason = '';
      if (status !== 'active') {
        const r = await confirmDialog({ title: `${status === 'banned' ? 'Ban' : 'Suspend'} user?`, message: 'Enter a short reason.', confirmText: status === 'banned' ? 'Ban' : 'Suspend', danger: true, askReason: true });
        if (!r) return;
        reason = typeof r === 'string' ? r : '';
      }
      try { await api.patch(`/admin/users/${b.dataset.u}/status`, { status, reason }); toast(`User set to ${status}`); renderUsers(); } catch (e) { toast(e.message, 'error'); }
    }));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/* --------------------------------- sports --------------------------------- */
function openSportModal(existing = null) {
  const html = `
    <form id="sp-form" class="stack">
      <div class="form-grid two">
        <div class="field"><label>Name <span class="req">*</span></label><input class="input" name="name" value="${esc(existing ? existing.name : '')}" required></div>
        <div class="field"><label>Category <span class="req">*</span></label><select class="select" name="category">${options(meta.categories, existing ? existing.category : 'Others')}</select></div>
      </div>
      <div class="field"><label>Description</label><textarea class="textarea" name="description">${esc(existing ? existing.description || '' : '')}</textarea></div>
      <div class="field"><label>Positions / Roles (comma separated)</label><input class="input" name="positions" placeholder="e.g. Striker, Goalkeeper, Defender" value="${esc(existing && existing.positions ? existing.positions.join(', ') : '')}"></div>
      <div class="field"><label>Custom fields (one per line: Label=opt1,opt2)</label><textarea class="textarea" name="fields" placeholder="Preferred foot=Right,Left,Both">${esc(existing && existing.fields ? existing.fields.map((f) => f.options && f.options.length ? `${f.label}=${f.options.join(',')}` : f.label).join('\n') : '')}</textarea></div>
    </form>`;
  const m = openModal({
    title: existing ? `Edit ${existing.name}` : 'Add Sport / Game', body: html,
    footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="sp-save">${existing ? 'Save' : 'Add sport'}</button>`,
  });
  m.el.querySelector('#sp-save').addEventListener('click', async () => {
    const data = formObject(m.el.querySelector('#sp-form'));
    try {
      if (existing) await api.patch(`/sports/${existing._id}`, data);
      else await api.post('/sports', data);
      toast('Sport saved');
      m.close();
      renderSports();
    } catch (e) { toast(e.message, 'error'); }
  });
}

async function renderSports() {
  panel.innerHTML = `<div class="panel-head"><h2>Sports &amp; Games</h2><button class="btn btn-primary btn-sm" id="add-sp">${icon('plus')} Add sport</button></div><div class="skeleton tall"></div>`;
  try {
    const [{ sports }, { usage }] = await Promise.all([api.get('/sports', { all: 1 }), api.get('/admin/sports-usage')]);
    panel.innerHTML = `<div class="panel-head"><h2>Sports &amp; Games</h2><button class="btn btn-primary btn-sm" id="add-sp">${icon('plus')} Add sport</button></div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Name</th><th>Category</th><th>Positions</th><th>Players</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead>
        <tbody>${sports.map((s) => `
          <tr>
            <td><strong>${esc(s.name)}</strong></td>
            <td><span class="badge accent">${esc(s.category)}</span></td>
            <td class="xs muted">${esc((s.positions || []).slice(0, 4).join(', '))}</td>
            <td class="mono">${usage[s._id] || 0}</td>
            <td>${statusBadge(s.active ? 'active' : 'suspended')}</td>
            <td><div class="actions">
              <button class="btn btn-secondary btn-sm" data-ed="${s._id}">Edit</button>
              <button class="btn btn-danger btn-sm" data-del="${s._id}">${usage[s._id] ? 'Deactivate' : 'Delete'}</button>
            </div></td>
          </tr>`).join('')}</tbody></table></div>`;
    refreshIcons(panel);
    panel.querySelector('#add-sp').addEventListener('click', () => openSportModal());
    panel.querySelectorAll('[data-ed]').forEach((b) => b.addEventListener('click', () => openSportModal(sports.find((x) => x._id === b.dataset.ed))));
    panel.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      try { const res = await api.del(`/sports/${b.dataset.del}`); toast(res.message || 'Sport removed'); renderSports(); } catch (e) { toast(e.message, 'error'); }
    }));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/* --------------------------------- reviews --------------------------------- */
async function renderReviews(filter = 'reported') {
  panel.innerHTML = `<div class="panel-head"><h2>Review Moderation</h2></div><div class="skeleton tall"></div>`;
  try {
    const { ratings } = await api.get('/admin/ratings', { filter: filter === 'all' ? '' : filter, limit: 50 });
    const chips = [['reported', 'Reported'], ['all', 'All Reviews']].map(([v, l]) => `<button class="chip ${filter === v ? 'active' : ''}" data-rf="${v}">${l}</button>`).join('');
    const body = ratings.length ? `<div class="stack">${ratings.map((r) => `
      <div class="card item-card">
        <div class="head">
          <div>
            <strong>${esc(r.playerProfile ? r.playerProfile.playerName : 'Player')}</strong> ${stars(r.stars)}
            <div class="xs muted">By ${esc(r.hirer ? r.hirer.name : 'Hirer')} · ${fmtDate(r.createdAt)}</div>
          </div>
          ${r.reported ? '<span class="badge warning">Reported</span>' : ''}
        </div>
        ${r.review ? `<p class="small">${esc(r.review)}</p>` : ''}
        ${r.reportReason ? `<div class="alert warn">${icon('flag')}<div>Report reason: ${esc(r.reportReason)}</div></div>` : ''}
        <div class="item-actions">
          ${r.reported ? `<button class="btn btn-secondary btn-sm" data-dis="${r._id}">Dismiss report</button>` : ''}
          <button class="btn btn-danger btn-sm" data-rm="${r._id}">Remove review</button>
        </div>
      </div>`).join('')}</div>` : emptyState({ icon: 'check-circle', title: 'No reviews to moderate' });
    panel.innerHTML = `<div class="panel-head"><h2>Review Moderation</h2><div class="chips">${chips}</div></div>${body}`;
    refreshIcons(panel);
    panel.querySelectorAll('[data-rf]').forEach((b) => b.addEventListener('click', () => renderReviews(b.dataset.rf)));
    panel.querySelectorAll('[data-dis]').forEach((b) => b.addEventListener('click', async () => {
      try { await api.patch(`/admin/ratings/${b.dataset.dis}/dismiss`); toast('Report dismissed'); renderReviews(filter); } catch (e) { toast(e.message, 'error'); }
    }));
    panel.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Remove review?', message: 'Player rating and leaderboard will be recalculated.', confirmText: 'Remove', danger: true });
      if (!ok) return;
      try { await api.del(`/admin/ratings/${b.dataset.rm}`); toast('Review removed'); renderReviews(filter); } catch (e) { toast(e.message, 'error'); }
    }));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

(async () => {
  await boot({ auth: 'admin' });
  [meta] = await Promise.all([getMeta(), getSports()]);
  document.getElementById('admin-nav').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-panel]');
    if (b) activateTab(b.dataset.panel);
  });
  window.addEventListener('hashchange', () => activateTab(location.hash.slice(1)));
  activateTab(location.hash.slice(1) || 'overview');
})();
