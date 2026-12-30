import { api, clearUser, getMeta, getSports } from '../lib/api.js';
import { boot, notifRow } from '../lib/layout.js';
import { avatar, confirmDialog, emptyState, errorState, esc, fieldError, fmtDate, fmtMoney, formObject, icon, openModal, options, refreshIcons, setBusy, setupLocationField, showFieldErrors, sportOptgroups, statusBadge, toast, verifiedMark } from '../lib/ui.js';

const panel = document.getElementById('dash-panel');
let user = null;
let meta = null;
let sports = [];

function activateTab(name) {
  const valid = ['overview', 'profiles', 'hires', 'received', 'tournaments', 'registrations', 'teams', 'notifications', 'settings'];
  const key = valid.includes(name) ? name : 'overview';
  document.querySelectorAll('#dash-nav button[data-panel]').forEach((b) => b.classList.toggle('active', b.dataset.panel === key));
  if (location.hash.slice(1) !== key) history.replaceState(null, '', `#${key}`);
  const handlers = {
    overview: renderOverview, profiles: renderProfiles, hires: renderSentHires, received: renderReceivedHires,
    tournaments: renderTournaments, registrations: renderRegistrations, teams: renderTeams,
    notifications: renderNotifications, settings: renderSettings,
  };
  handlers[key]();
}

/* -------------------------------- overview -------------------------------- */
async function renderOverview() {
  panel.innerHTML = `<div class="panel-head"><div><h2>Welcome, ${esc(user.name)}</h2><p class="muted small">Manage your profiles, hiring workflow, tournaments and squads from one place.</p></div></div><div class="grid grid-4"><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div></div>`;
  try {
    const [pr, sh, rh, tr, rg, nf] = await Promise.all([
      api.get('/players/mine'), api.get('/hires/sent'), api.get('/hires/received'),
      api.get('/tournaments/mine'), api.get('/registrations/mine'), api.get('/notifications/unread-count'),
    ]);
    panel.innerHTML = `
      <div class="panel-head">
        <div><h2>Welcome, ${esc(user.name)}</h2><p class="muted small">${esc(user.email)} · ${esc(user.district || 'District not set')}</p></div>
        <div class="row wrap">
          <button class="btn btn-primary btn-sm" id="ov-new-prof">${icon('plus')} New Profile</button>
          <a class="btn btn-secondary btn-sm" href="/tournament-new.html">${icon('trophy')} Host Tournament</a>
          <button class="btn btn-secondary btn-sm" data-go="settings">${icon('user-pen')} Edit Profile</button>
        </div>
      </div>
      ${(!user.phone || !user.district) ? `<div class="alert warn">${icon('alert-circle')}<div class="grow">Please add your <strong>phone number</strong> and <strong>district</strong> before creating a player profile or hosting a tournament.</div><button class="btn btn-primary btn-sm" id="ov-complete-acc">Complete now</button></div>` : ''}
      <div class="grid grid-4">
        <button class="stat-card" data-go="profiles"><span class="ic">${icon('id-card')}</span><div class="num">${pr.players.length}</div><div class="lbl">Player profiles</div></button>
        <button class="stat-card" data-go="hires"><span class="ic">${icon('send')}</span><div class="num">${sh.hires.length}</div><div class="lbl">Sent hire requests</div></button>
        <button class="stat-card warn" data-go="received"><span class="ic">${icon('inbox')}</span><div class="num">${rh.hires.filter((h) => h.status === 'Sent to Player').length}</div><div class="lbl">Pending responses</div></button>
        <button class="stat-card" data-go="tournaments"><span class="ic">${icon('trophy')}</span><div class="num">${tr.tournaments.length}</div><div class="lbl">My tournaments</div></button>
      </div>
      <div class="grid grid-2 gap-lg">
        <div class="card card-pad stack-sm">
          <h3>Quick status</h3>
          <div class="activity"><span class="ic">${icon('clipboard-list')}</span><div><strong>${rg.registrations.length}</strong> tournament registration${rg.registrations.length === 1 ? '' : 's'}</div></div>
          <div class="activity"><span class="ic">${icon('bell')}</span><div><strong>${nf.unread}</strong> unread notification${nf.unread === 1 ? '' : 's'}</div></div>
          <div class="activity"><span class="ic">${icon('badge-check')}</span><div><strong>${pr.players.filter((p) => p.status === 'Approved').length}</strong> approved profile${pr.players.filter((p) => p.status === 'Approved').length === 1 ? '' : 's'}</div></div>
        </div>
        <div class="card card-pad stack-sm">
          <h3>Recent incoming hires</h3>
          ${rh.hires.slice(0, 3).map((h) => `<div class="activity"><span class="ic">${icon('handshake')}</span><div class="grow"><div><strong>${esc(h.eventName)}</strong></div><div class="xs muted">${fmtDate(h.eventDate)} · ${fmtMoney(h.offeredPayment)}</div></div>${statusBadge(h.status)}</div>`).join('') || '<p class="muted small">No incoming hire requests yet.</p>'}
        </div>
      </div>`;
    refreshIcons(panel);
    panel.querySelector('#ov-new-prof').addEventListener('click', () => ensureAccountDetails(() => openProfileModal()));
    panel.querySelector('#ov-complete-acc')?.addEventListener('click', () => ensureAccountDetails(() => renderOverview()));
    panel.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => activateTab(b.dataset.go)));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/** Ensures phone & district are filled before creating a PlayerProfile. */
function ensureAccountDetails(onDone) {
  if (user.phone && user.district) { onDone(); return; }
  const html = `
    <form id="req-acc-form" class="stack" novalidate>
      <p class="muted small">Add your contact number and location first so hirers and organizers can reach you.</p>
      <div class="field">
        <label for="ra-phone">Phone number <span class="req">*</span></label>
        <input class="input" id="ra-phone" name="phone" type="tel" value="${esc(user.phone || '')}" placeholder="+880 17XXXXXXXX" required>
        ${fieldError()}
      </div>
      <div class="form-grid two">
        <div class="field">
          <label for="ra-country">Country <span class="req">*</span></label>
          <select class="select" id="ra-country" name="country" required></select>
          ${fieldError()}
        </div>
        <div class="field">
          <label for="ra-dist" id="ra-dist-lbl">District <span class="req">*</span></label>
          <select class="select" id="ra-dist" name="district" required></select>
          ${fieldError()}
        </div>
      </div>
    </form>`;
  const m = openModal({
    title: 'Complete your contact details',
    body: html,
    footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="ra-save">Save &amp; continue</button>`,
  });
  setupLocationField({
    countryEl: m.el.querySelector('#ra-country'),
    regionEl: m.el.querySelector('#ra-dist'),
    regionLabelEl: m.el.querySelector('#ra-dist-lbl'),
    meta,
    initialCountry: user.country || 'Bangladesh',
    initialRegion: user.district || '',
    required: true,
  });
  const form = m.el.querySelector('#req-acc-form');
  const btn = m.el.querySelector('#ra-save');
  btn.addEventListener('click', async () => {
    showFieldErrors(form, {});
    const d = formObject(form);
    const errs = {};
    if (!d.phone || !d.phone.trim()) errs.phone = 'Phone number is required';
    if (!d.district || !d.district.trim()) errs.district = 'District is required';
    if (Object.keys(errs).length) { showFieldErrors(form, errs); return; }
    setBusy(btn, true, 'Saving…');
    try {
      const res = await api.patch('/auth/me', d);
      user = res.user;
      clearUser();
      toast('Profile details saved');
      m.close();
      onDone();
    } catch (err) {
      if (err.details) showFieldErrors(form, err.details);
      toast(err.message, 'error');
    } finally { setBusy(btn, false); }
  });
}

/* -------------------------------- profiles -------------------------------- */
function openProfileModal(existing = null) {
  const isEdit = !!existing;
  const html = `
    <form id="pf-form" class="stack" novalidate>
      <div class="form-grid two">
        <div class="field">
          <label for="pf-sport">Sport / Game <span class="req">*</span></label>
          <select class="select" id="pf-sport" name="sport" ${isEdit ? 'disabled' : ''}>${sportOptgroups(sports, existing ? existing.sport._id : '', 'Select sport / game', '_id')}</select>
          ${fieldError()}
        </div>
        <div class="field">
          <label for="pf-pos">Position / Role</label>
          <select class="select" id="pf-pos" name="position"></select>
          ${fieldError()}
        </div>
        <div class="field">
          <label for="pf-country">Country <span class="req">*</span></label>
          <select class="select" id="pf-country" name="country" required></select>
          ${fieldError()}
        </div>
        <div class="field">
          <label for="pf-dist" id="pf-dist-lbl">District <span class="req">*</span></label>
          <select class="select" id="pf-dist" name="district" required></select>
          ${fieldError()}
        </div>
        <div class="field">
          <label for="pf-avail">Availability</label>
          <select class="select" id="pf-avail" name="availability">${options(meta.availability, existing ? existing.availability : 'Available')}</select>
        </div>
        <div class="field">
          <label for="pf-exp">Experience (years)</label>
          <input class="input" id="pf-exp" name="experience" type="number" min="0" max="60" value="${existing ? existing.experience || 0 : 0}">
        </div>
        <div class="field">
          <label for="pf-rate">Hire rate (৳ per event)</label>
          <input class="input" id="pf-rate" name="hireRate" type="number" min="0" value="${existing ? existing.hireRate || 0 : 1500}">
        </div>
      </div>
      <div id="pf-esports" class="form-grid two hide">
        <div class="field">
          <label for="pf-ign">In-game ID <span class="req">*</span></label>
          <input class="input" id="pf-ign" name="inGameId" value="${esc(existing && existing.inGameId ? existing.inGameId : '')}">
          ${fieldError()}
        </div>
        <div class="field">
          <label for="pf-rank">In-game Rank</label>
          <input class="input" id="pf-rank" name="inGameRank" value="${esc(existing && existing.inGameRank ? existing.inGameRank : '')}">
        </div>
      </div>
      <div id="pf-extra" class="form-grid two"></div>
      <div class="field">
        <label for="pf-photo">Profile photo (JPG/PNG/WebP, max 3 MB)</label>
        <input class="input" id="pf-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp">
      </div>
      <div class="field">
        <label for="pf-bio">Bio</label>
        <textarea class="textarea" id="pf-bio" name="bio" placeholder="Share your experience, achievements and playing style…">${esc(existing && existing.bio ? existing.bio : '')}</textarea>
      </div>
    </form>`;

  const m = openModal({
    title: isEdit ? `Edit ${existing.sport.name} profile` : 'Create player profile',
    body: html, wide: true,
    footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="pf-save">${isEdit ? 'Save changes' : 'Submit for approval'}</button>`,
  });
  setupLocationField({
    countryEl: m.el.querySelector('#pf-country'),
    regionEl: m.el.querySelector('#pf-dist'),
    regionLabelEl: m.el.querySelector('#pf-dist-lbl'),
    meta,
    initialCountry: existing ? (existing.country || 'Bangladesh') : (user.country || 'Bangladesh'),
    initialRegion: existing ? existing.district : (user.district || ''),
    required: true,
  });
  const spSel = m.el.querySelector('#pf-sport');
  const posSel = m.el.querySelector('#pf-pos');
  const espWrap = m.el.querySelector('#pf-esports');
  const extraWrap = m.el.querySelector('#pf-extra');

  const syncSport = () => {
    const sp = sports.find((s) => String(s._id) === String(spSel.value));
    if (!sp) { posSel.innerHTML = ''; espWrap.classList.add('hide'); extraWrap.innerHTML = ''; return; }
    posSel.innerHTML = options(sp.positions || [], existing ? existing.position : '', 'Select role');
    espWrap.classList.toggle('hide', sp.category !== 'Esports');
    extraWrap.innerHTML = (sp.fields || []).map((f) => {
      const val = existing && existing.details ? existing.details[f.key] || '' : '';
      return `<div class="field"><label>${esc(f.label)}</label>${f.type === 'select'
        ? `<select class="select" data-extra="${esc(f.key)}">${options(f.options || [], val, 'Select')}</select>`
        : `<input class="input" data-extra="${esc(f.key)}" value="${esc(val)}">`
      }</div>`;
    }).join('');
  };
  spSel.addEventListener('change', syncSport);
  syncSport();

  const btn = m.el.querySelector('#pf-save');
  btn.addEventListener('click', async () => {
    const form = m.el.querySelector('#pf-form');
    showFieldErrors(form, {});
    const fd = new FormData(form);
    if (isEdit) fd.delete('sport');
    const details = {};
    m.el.querySelectorAll('[data-extra]').forEach((inp) => { if (inp.value) details[inp.dataset.extra] = inp.value; });
    fd.set('details', JSON.stringify(details));
    setBusy(btn, true, 'Saving…');
    try {
      const res = isEdit
        ? await api.upload(`/players/${existing._id}`, fd, 'PATCH')
        : await api.upload('/players', fd, 'POST');
      toast(res.message || 'Saved');
      m.close();
      renderProfiles();
    } catch (err) {
      if (err.details) showFieldErrors(form, err.details);
      toast(err.message, 'error');
    } finally { setBusy(btn, false); }
  });
}

async function renderProfiles() {
  panel.innerHTML = `<div class="panel-head"><h2>My Player Profiles</h2><button class="btn btn-primary btn-sm" id="add-prof">${icon('plus')} Create profile</button></div><div class="grid grid-2"><div class="skeleton"></div><div class="skeleton"></div></div>`;
  panel.querySelector('#add-prof').addEventListener('click', () => ensureAccountDetails(() => openProfileModal()));
  try {
    const { players } = await api.get('/players/mine');
    const grid = players.length ? `<div class="grid grid-2">${players.map((p) => `
      <div class="card item-card">
        <div class="head">
          <div class="row" style="gap:12px">
            ${avatar(p.playerName, p.photo, 'lg')}
            <div>
              <div style="font-weight:700">${esc(p.sport ? p.sport.name : '')} ${p.verified ? verifiedMark() : ''}</div>
              <div class="small muted">${esc(p.position || '-')} · ${esc(p.district)}</div>
              <div class="xs muted mono">${fmtMoney(p.hireRate)} · ${p.completedHires || 0} hires · ${p.ratingCount ? `${Number(p.avgRating).toFixed(1)}★` : 'Unrated'}</div>
            </div>
          </div>
          ${statusBadge(p.status)}
        </div>
        ${p.status === 'Rejected' && p.rejectionReason ? `<div class="alert error">${icon('info')}<div>${esc(p.rejectionReason)}</div></div>` : ''}
        <div class="item-actions">
          <a class="btn btn-secondary btn-sm" href="/player.html?id=${p._id}">${icon('eye')} View</a>
          <button class="btn btn-secondary btn-sm" data-edit="${p._id}">${icon('pencil')} Edit</button>
          <button class="btn btn-danger btn-sm" data-del="${p._id}">${icon('trash-2')} Delete</button>
        </div>
      </div>`).join('')}</div>`
      : emptyState({ icon: 'id-card', title: 'No player profiles yet', text: 'Create a profile for each sport you play to get discovered and hired.', action: '<button class="btn btn-primary btn-sm" id="add-prof-2">Create profile</button>' });
    panel.innerHTML = `<div class="panel-head"><h2>My Player Profiles</h2><button class="btn btn-primary btn-sm" id="add-prof">${icon('plus')} Create profile</button></div>${grid}`;
    refreshIcons(panel);
    panel.querySelector('#add-prof').addEventListener('click', () => ensureAccountDetails(() => openProfileModal()));
    const b2 = panel.querySelector('#add-prof-2'); if (b2) b2.addEventListener('click', () => ensureAccountDetails(() => openProfileModal()));
    panel.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openProfileModal(players.find((x) => x._id === b.dataset.edit))));
    panel.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Delete profile?', message: 'This cannot be undone.', confirmText: 'Delete', danger: true });
      if (!ok) return;
      try { await api.del(`/players/${b.dataset.del}`); toast('Profile deleted'); renderProfiles(); } catch (e) { toast(e.message, 'error'); }
    }));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/* -------------------------------- sent hires -------------------------------- */
function openRateModal(hire) {
  let picked = 5;
  const html = `
    <div class="stack">
      <p class="muted small">Rate your experience hiring <strong>${esc(hire.playerProfile ? hire.playerProfile.playerName : 'this player')}</strong> for <strong>${esc(hire.eventName)}</strong>.</p>
      <div class="rating-pick" id="star-pick">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-n="${n}" class="on">${icon('star')}</button>`).join('')}</div>
      <div class="field"><label for="rv-text">Review (optional)</label><textarea class="textarea" id="rv-text" maxlength="600" placeholder="How was their performance, punctuality and teamwork?"></textarea></div>
    </div>`;
  const m = openModal({
    title: 'Rate player', body: html,
    footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="rv-save">Submit rating</button>`,
  });
  const btns = m.el.querySelectorAll('#star-pick button');
  btns.forEach((b) => b.addEventListener('click', () => {
    picked = Number(b.dataset.n);
    btns.forEach((x) => x.classList.toggle('on', Number(x.dataset.n) <= picked));
  }));
  m.el.querySelector('#rv-save').addEventListener('click', async () => {
    const save = m.el.querySelector('#rv-save');
    setBusy(save, true, 'Submitting…');
    try {
      await api.post(`/hires/${hire._id}/rating`, { stars: picked, review: m.el.querySelector('#rv-text').value.trim() });
      toast('Rating submitted and leaderboard updated!');
      m.close();
      renderSentHires();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(save, false); }
  });
}

async function renderSentHires() {
  panel.innerHTML = `<div class="panel-head"><h2>Sent Hire Requests</h2><a class="btn btn-primary btn-sm" href="/players.html">${icon('search')} Find players</a></div><div class="skeleton tall"></div>`;
  try {
    const { hires } = await api.get('/hires/sent');
    const body = hires.length ? `<div class="stack">${hires.map((h) => `
      <div class="card item-card">
        <div class="head">
          <div>
            <h3>${esc(h.eventName)}</h3>
            <div class="small muted">Player: <a class="accent" href="/player.html?id=${h.playerProfile ? h.playerProfile._id : ''}">${esc(h.playerProfile ? h.playerProfile.playerName : '')}</a> · ${fmtDate(h.eventDate)} · ${esc(h.location)}</div>
            <div class="xs muted mono mt-1">Offered: ${fmtMoney(h.offeredPayment)}</div>
          </div>
          ${statusBadge(h.status)}
        </div>
        ${h.reason ? `<div class="small muted">Note: ${esc(h.reason)}</div>` : ''}
        <div class="item-actions">
          ${h.status === 'Accepted' ? `<button class="btn btn-success btn-sm" data-complete="${h._id}">${icon('check')} Mark Completed</button>` : ''}
          ${h.status === 'Completed' && !h.rated ? `<button class="btn btn-primary btn-sm" data-rate="${h._id}">${icon('star')} Rate player</button>` : ''}
          ${h.status === 'Completed' && h.rated ? '<span class="badge success">Rated</span>' : ''}
          ${['Pending Admin', 'Sent to Player', 'Accepted'].includes(h.status) ? `<button class="btn btn-danger btn-sm" data-cancel="${h._id}">Cancel</button>` : ''}
        </div>
      </div>`).join('')}</div>`
      : emptyState({ icon: 'send', title: 'No hire requests sent', text: 'Find a player in the directory and send your first hire request.', action: '<a class="btn btn-primary btn-sm" href="/players.html">Browse players</a>' });
    panel.innerHTML = `<div class="panel-head"><h2>Sent Hire Requests</h2><a class="btn btn-primary btn-sm" href="/players.html">${icon('search')} Find players</a></div>${body}`;
    refreshIcons(panel);
    panel.querySelectorAll('[data-complete]').forEach((b) => b.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Mark as completed?', message: 'Confirm the event is over. This unlocks rating for this hire.', confirmText: 'Mark completed' });
      if (!ok) return;
      try { await api.patch(`/hires/${b.dataset.complete}/complete`); toast('Hire completed!'); renderSentHires(); } catch (e) { toast(e.message, 'error'); }
    }));
    panel.querySelectorAll('[data-rate]').forEach((b) => b.addEventListener('click', () => openRateModal(hires.find((x) => x._id === b.dataset.rate))));
    panel.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', async () => {
      const reason = await confirmDialog({ title: 'Cancel hire request?', message: 'Optional reason for cancelling.', confirmText: 'Cancel request', danger: true, askReason: true });
      if (!reason) return;
      try { await api.patch(`/hires/${b.dataset.cancel}/cancel`, { reason: typeof reason === 'string' ? reason : '' }); toast('Request cancelled'); renderSentHires(); } catch (e) { toast(e.message, 'error'); }
    }));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/* ------------------------------ received hires ------------------------------ */
async function renderReceivedHires() {
  panel.innerHTML = `<div class="panel-head"><h2>Received Hire Requests</h2></div><div class="skeleton tall"></div>`;
  try {
    const { hires } = await api.get('/hires/received');
    const body = hires.length ? `<div class="stack">${hires.map((h) => `
      <div class="card item-card">
        <div class="head">
          <div>
            <h3>${esc(h.eventName)}</h3>
            <div class="small muted">From: <strong>${esc(h.hirer ? h.hirer.name : 'Hirer')}</strong> · ${fmtDate(h.eventDate)} · ${esc(h.location)}</div>
            <div class="xs muted mono mt-1">Offered payment: ${fmtMoney(h.offeredPayment)}${h.details ? ` · ${esc(h.details)}` : ''}</div>
          </div>
          ${statusBadge(h.status)}
        </div>
        ${h.status === 'Sent to Player' ? `
          <div class="item-actions">
            <button class="btn btn-success btn-sm" data-resp="${h._id}" data-act="accept">${icon('check')} Accept</button>
            <button class="btn btn-danger btn-sm" data-resp="${h._id}" data-act="decline">${icon('x')} Decline</button>
          </div>` : ''}
      </div>`).join('')}</div>`
      : emptyState({ icon: 'inbox', title: 'No incoming hire requests', text: 'Admin-approved requests for your profiles will show up here.' });
    panel.innerHTML = `<div class="panel-head"><h2>Received Hire Requests</h2></div>${body}`;
    refreshIcons(panel);
    panel.querySelectorAll('[data-resp]').forEach((b) => b.addEventListener('click', async () => {
      const action = b.dataset.act;
      let reason = '';
      if (action === 'decline') {
        const res = await confirmDialog({ title: 'Decline hire request?', message: 'Let the hirer know why you are declining.', confirmText: 'Decline', danger: true, askReason: true });
        if (!res) return;
        reason = typeof res === 'string' ? res : '';
      }
      try { await api.patch(`/hires/${b.dataset.resp}/respond`, { action, reason }); toast(`Request ${action}ed`); renderReceivedHires(); } catch (e) { toast(e.message, 'error'); }
    }));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/* ------------------------------ tournaments ------------------------------ */
async function openRegistrationsModal(tournamentId) {
  try {
    const { registrations, tournament } = await api.get(`/tournaments/${tournamentId}/registrations`);
    const html = registrations.length ? `<div class="stack">${registrations.map((r) => `
      <div class="card card-pad stack-sm" style="background:var(--bg)">
        <div class="row between wrap">
          <div>
            <strong>${esc(r.type === 'player' ? (r.playerProfile ? r.playerProfile.playerName : 'Player') : (r.team ? r.team.name : 'Team'))}</strong>
            <span class="badge">${esc(r.type)}</span>
            <div class="xs muted">By ${esc(r.registrant ? r.registrant.name : '')} ${r.note ? `· "${esc(r.note)}"` : ''}</div>
          </div>
          ${statusBadge(r.status)}
        </div>
        ${r.team && r.team.members ? `<div class="roster">${r.team.members.map((mem) => `<div><span>${esc(mem.name)}</span><span class="xs muted">${esc(mem.role || '')} ${mem.inGameId ? `(${esc(mem.inGameId)})` : ''}</span></div>`).join('')}</div>` : ''}
        <div class="item-actions">
          ${r.status !== 'Accepted' ? `<button class="btn btn-success btn-sm" data-dec="${r._id}" data-act="accept">${icon('check')} Accept</button>` : ''}
          ${r.status !== 'Rejected' ? `<button class="btn btn-danger btn-sm" data-dec="${r._id}" data-act="reject">${icon('x')} Reject</button>` : ''}
        </div>
      </div>`).join('')}</div>`
      : emptyState({ icon: 'clipboard-list', title: 'No registrations yet' });
    const m = openModal({ title: `Registrations — ${tournament.name} (${tournament.acceptedCount}/${tournament.slots})`, body: html, wide: true });
    m.el.querySelectorAll('[data-dec]').forEach((b) => b.addEventListener('click', async () => {
      try {
        let reason = '';
        if (b.dataset.act === 'reject') {
          const r = await confirmDialog({ title: 'Reject registration?', message: 'Optional reason for rejecting.', confirmText: 'Reject', danger: true, askReason: true });
          if (!r) return;
          reason = typeof r === 'string' ? r : '';
        }
        await api.patch(`/registrations/${b.dataset.dec}/decision`, { action: b.dataset.act, reason });
        toast(`Registration ${b.dataset.act}ed`);
        m.close();
        openRegistrationsModal(tournamentId);
      } catch (e) { toast(e.message, 'error'); }
    }));
  } catch (e) { toast(e.message, 'error'); }
}

function openResultsModal(t) {
  const html = `
    <form id="res-form" class="stack">
      <div class="field"><label>Summary</label><textarea class="textarea" name="summary" placeholder="Short summary of the tournament…"></textarea></div>
      <div class="field"><label>1st Place Winner <span class="req">*</span></label><input class="input" name="p1" required placeholder="Team or player name"></div>
      <div class="form-grid two">
        <div class="field"><label>1st Place Prize</label><input class="input" name="pr1" placeholder="e.g. ৳50,000"></div>
        <div class="field"><label>2nd Place Runner-up</label><input class="input" name="p2" placeholder="Optional"></div>
      </div>
      <div class="field"><label>2nd Place Prize</label><input class="input" name="pr2" placeholder="e.g. ৳20,000"></div>
    </form>`;
  const m = openModal({
    title: `Publish results — ${t.name}`, body: html,
    footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="res-save">Publish &amp; Complete</button>`,
  });
  m.el.querySelector('#res-save').addEventListener('click', async () => {
    const f = m.el.querySelector('#res-form');
    const d = formObject(f);
    const placements = [];
    if (d.p1) placements.push({ position: 1, name: d.p1, prize: d.pr1 });
    if (d.p2) placements.push({ position: 2, name: d.p2, prize: d.pr2 });
    try {
      await api.post(`/tournaments/${t._id}/results`, { summary: d.summary, placements });
      toast('Results published!');
      m.close();
      renderTournaments();
    } catch (e) { toast(e.message, 'error'); }
  });
}

async function renderTournaments() {
  panel.innerHTML = `<div class="panel-head"><h2>My Tournaments</h2><a class="btn btn-primary btn-sm" href="/tournament-new.html">${icon('plus')} Host tournament</a></div><div class="skeleton tall"></div>`;
  try {
    const { tournaments } = await api.get('/tournaments/mine');
    const body = tournaments.length ? `<div class="stack">${tournaments.map((t) => `
      <div class="card item-card">
        <div class="head">
          <div>
            <h3><a href="/tournament.html?id=${t._id}">${esc(t.name)}</a></h3>
            <div class="small muted">${esc(t.sport ? t.sport.name : '')} · ${fmtDate(t.startDate)} · ${t.acceptedCount || 0}/${t.slots} slots</div>
            <div class="xs muted mt-1">Pending entries: ${t.registrationCounts.Pending || 0} · Accepted: ${t.registrationCounts.Accepted || 0}</div>
          </div>
          ${statusBadge(t.phase)}
        </div>
        ${t.status === 'Rejected' && t.rejectionReason ? `<div class="alert error">${icon('info')}<div>${esc(t.rejectionReason)}</div></div>` : ''}
        <div class="item-actions">
          <a class="btn btn-secondary btn-sm" href="/tournament.html?id=${t._id}">${icon('eye')} View</a>
          ${['Pending', 'Rejected'].includes(t.status) ? `<a class="btn btn-secondary btn-sm" href="/tournament-new.html?edit=${t._id}">${icon('pencil')} Edit</a>` : ''}
          ${['Approved', 'Live', 'Completed'].includes(t.status) ? `<button class="btn btn-secondary btn-sm" data-regs="${t._id}">${icon('clipboard-list')} Registrations</button>` : ''}
          ${t.status === 'Approved' ? `<button class="btn btn-success btn-sm" data-start="${t._id}">${icon('play')} Go Live</button>` : ''}
          ${['Approved', 'Live'].includes(t.status) ? `<button class="btn btn-primary btn-sm" data-results="${t._id}">${icon('award')} Publish Results</button>` : ''}
        </div>
      </div>`).join('')}</div>`
      : emptyState({ icon: 'trophy', title: 'No tournaments hosted yet', text: 'Create your first tournament and collect online registrations.', action: '<a class="btn btn-primary btn-sm" href="/tournament-new.html">Host a tournament</a>' });
    panel.innerHTML = `<div class="panel-head"><h2>My Tournaments</h2><a class="btn btn-primary btn-sm" href="/tournament-new.html">${icon('plus')} Host tournament</a></div>${body}`;
    refreshIcons(panel);
    panel.querySelectorAll('[data-regs]').forEach((b) => b.addEventListener('click', () => openRegistrationsModal(b.dataset.regs)));
    panel.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', async () => {
      try { await api.patch(`/tournaments/${b.dataset.start}/start`); toast('Tournament is now Live!'); renderTournaments(); } catch (e) { toast(e.message, 'error'); }
    }));
    panel.querySelectorAll('[data-results]').forEach((b) => b.addEventListener('click', () => openResultsModal(tournaments.find((x) => x._id === b.dataset.results))));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/* ----------------------------- registrations ----------------------------- */
async function renderRegistrations() {
  panel.innerHTML = `<div class="panel-head"><h2>My Registrations</h2></div><div class="skeleton tall"></div>`;
  try {
    const { registrations } = await api.get('/registrations/mine');
    const body = registrations.length ? `<div class="stack">${registrations.map((r) => `
      <div class="card item-card">
        <div class="head">
          <div>
            <h3><a href="/tournament.html?id=${r.tournament ? r.tournament._id : ''}">${esc(r.tournament ? r.tournament.name : 'Tournament')}</a></h3>
            <div class="small muted">${esc(r.type)} · ${r.type === 'player' ? esc(r.playerProfile ? r.playerProfile.playerName : '') : esc(r.team ? r.team.name : '')}</div>
          </div>
          ${statusBadge(r.status)}
        </div>
        ${r.reason ? `<div class="xs muted">Reason: ${esc(r.reason)}</div>` : ''}
        <div class="item-actions">
          <button class="btn btn-danger btn-sm" data-wd="${r._id}">Withdraw</button>
        </div>
      </div>`).join('')}</div>`
      : emptyState({ icon: 'clipboard-list', title: 'No registrations yet', text: 'Browse open tournaments and register as a player, team or squad.', action: '<a class="btn btn-primary btn-sm" href="/tournaments.html">Find tournaments</a>' });
    panel.innerHTML = `<div class="panel-head"><h2>My Registrations</h2></div>${body}`;
    refreshIcons(panel);
    panel.querySelectorAll('[data-wd]').forEach((b) => b.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Withdraw registration?', message: 'Your slot will be released.', confirmText: 'Withdraw', danger: true });
      if (!ok) return;
      try { await api.del(`/registrations/${b.dataset.wd}`); toast('Registration withdrawn'); renderRegistrations(); } catch (e) { toast(e.message, 'error'); }
    }));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/* ------------------------------ teams / squads ------------------------------ */
function openTeamModal() {
  const html = `
    <form id="tm-form" class="stack">
      <div class="form-grid two">
        <div class="field"><label>Team / Squad name <span class="req">*</span></label><input class="input" name="name" required></div>
        <div class="field"><label>Sport / Game <span class="req">*</span></label><select class="select" name="sport">${sportOptgroups(sports, '', 'Select sport / game', '_id')}</select></div>
      </div>
      <div class="field">
        <label>Roster members <span class="req">*</span></label>
        <div id="mem-rows"></div>
        <button type="button" class="btn btn-secondary btn-sm mt-1" id="add-mem">${icon('plus')} Add member</button>
      </div>
    </form>`;
  const m = openModal({
    title: 'Create Team / Esports Squad', body: html, wide: true,
    footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="tm-save">Create</button>`,
  });
  const rowsEl = m.el.querySelector('#mem-rows');
  const addRow = (val = '') => {
    const d = document.createElement('div');
    d.className = 'member-row';
    d.innerHTML = `<input class="input" placeholder="Player name" value="${esc(val)}" data-mn required><input class="input" placeholder="Role / In-game ID" data-mr><button type="button" class="btn btn-ghost btn-icon" data-rm>${icon('x')}</button>`;
    d.querySelector('[data-rm]').addEventListener('click', () => d.remove());
    rowsEl.appendChild(d);
    refreshIcons(d);
  };
  addRow(user.name);
  m.el.querySelector('#add-mem').addEventListener('click', () => addRow());
  m.el.querySelector('#tm-save').addEventListener('click', async () => {
    const f = m.el.querySelector('#tm-form');
    const d = formObject(f);
    const members = [...rowsEl.querySelectorAll('.member-row')].map((r) => ({ name: r.querySelector('[data-mn]').value.trim(), role: r.querySelector('[data-mr]').value.trim() })).filter((x) => x.name);
    if (!members.length) { toast('Add at least one member', 'error'); return; }
    try {
      await api.post('/teams', { name: d.name, sport: d.sport, members });
      toast('Team created!');
      m.close();
      renderTeams();
    } catch (e) { toast(e.message, 'error'); }
  });
}

async function renderTeams() {
  panel.innerHTML = `<div class="panel-head"><h2>My Teams &amp; Squads</h2><button class="btn btn-primary btn-sm" id="add-tm">${icon('plus')} Create team</button></div><div class="skeleton tall"></div>`;
  try {
    const { teams } = await api.get('/teams/mine');
    const body = teams.length ? `<div class="grid grid-2">${teams.map((t) => `
      <div class="card item-card">
        <div class="head">
          <div><h3>${esc(t.name)}</h3><div class="xs muted">${esc(t.sport ? t.sport.name : '')} · ${t.members.length} member${t.members.length === 1 ? '' : 's'}</div></div>
          <span class="badge accent">${esc(t.type)}</span>
        </div>
        <div class="roster">${t.members.slice(0, 5).map((mem) => `<div><span>${esc(mem.name)}</span><span class="xs muted">${esc(mem.role || mem.inGameId || '')}</span></div>`).join('')}</div>
        <div class="item-actions"><button class="btn btn-danger btn-sm" data-del="${t._id}">${icon('trash-2')} Delete</button></div>
      </div>`).join('')}</div>`
      : emptyState({ icon: 'users', title: 'No teams or squads yet', text: 'Create a team or esports squad to enter group tournaments.', action: '<button class="btn btn-primary btn-sm" id="add-tm-2">Create team</button>' });
    panel.innerHTML = `<div class="panel-head"><h2>My Teams &amp; Squads</h2><button class="btn btn-primary btn-sm" id="add-tm">${icon('plus')} Create team</button></div>${body}`;
    refreshIcons(panel);
    panel.querySelector('#add-tm').addEventListener('click', openTeamModal);
    const b2 = panel.querySelector('#add-tm-2'); if (b2) b2.addEventListener('click', openTeamModal);
    panel.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Delete team?', message: 'This cannot be undone.', confirmText: 'Delete', danger: true });
      if (!ok) return;
      try { await api.del(`/teams/${b.dataset.del}`); toast('Team deleted'); renderTeams(); } catch (e) { toast(e.message, 'error'); }
    }));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/* ------------------------------ notifications ------------------------------ */
async function renderNotifications() {
  panel.innerHTML = `<div class="panel-head"><h2>Notifications</h2><button class="btn btn-secondary btn-sm" id="n-all">Mark all read</button></div><div class="skeleton tall"></div>`;
  try {
    const { notifications } = await api.get('/notifications', { limit: 40 });
    const list = notifications.length ? `<div class="card">${notifications.map(notifRow).join('')}</div>`
      : emptyState({ icon: 'bell', title: 'All caught up', text: 'You have no notifications yet.' });
    panel.innerHTML = `<div class="panel-head"><h2>Notifications</h2><button class="btn btn-secondary btn-sm" id="n-all">Mark all read</button></div>${list}`;
    refreshIcons(panel);
    panel.querySelector('#n-all').addEventListener('click', async () => { await api.post('/notifications/read-all'); toast('All marked as read'); renderNotifications(); });
    panel.querySelectorAll('.notif-item[data-id]').forEach((item) => item.addEventListener('click', async () => {
      try { await api.patch(`/notifications/${item.dataset.id}/read`); } catch { /* ignore */ }
      if (item.dataset.link) location.href = item.dataset.link; else item.classList.remove('unread');
    }));
  } catch (e) { panel.innerHTML = errorState(e.message, false); refreshIcons(panel); }
}

/* -------------------------------- settings -------------------------------- */
function renderSettings() {
  panel.innerHTML = `
    <div class="panel-head"><h2>Account Settings</h2></div>
    <div class="grid grid-2 gap-lg">
      <form class="card card-pad stack" id="prof-set">
        <h3>Personal Info</h3>
        <div class="field"><label>Full name</label><input class="input" name="name" value="${esc(user.name)}" required></div>
        <div class="field"><label>Phone</label><input class="input" name="phone" value="${esc(user.phone || '')}"></div>
        <div class="form-grid two">
          <div class="field"><label>Country</label><select class="select" id="set-country" name="country"></select></div>
          <div class="field"><label id="set-dist-lbl">District</label><select class="select" id="set-dist" name="district"></select></div>
        </div>
        <div class="field"><label>Avatar image (optional)</label><input class="input" name="avatar" type="file" accept="image/jpeg,image/png,image/webp"></div>
        <button type="submit" class="btn btn-primary" id="save-set">Save changes</button>
      </form>
      <form class="card card-pad stack" id="pw-set">
        <h3>Change Password</h3>
        <div class="field"><label>Current password</label><input class="input" name="currentPassword" type="password" required></div>
        <div class="field"><label>New password</label><input class="input" name="newPassword" type="password" required minlength="8"></div>
        <button type="submit" class="btn btn-secondary" id="save-pw">Update password</button>
      </form>
    </div>`;
  setupLocationField({
    countryEl: panel.querySelector('#set-country'),
    regionEl: panel.querySelector('#set-dist'),
    regionLabelEl: panel.querySelector('#set-dist-lbl'),
    meta,
    initialCountry: user.country || 'Bangladesh',
    initialRegion: user.district || '',
    required: false,
  });
  panel.querySelector('#prof-set').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = panel.querySelector('#save-set');
    setBusy(btn, true, 'Saving…');
    try {
      const res = await api.upload('/auth/me', new FormData(e.target), 'PATCH');
      user = res.user; clearUser();
      toast('Account updated');
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(btn, false); }
  });
  panel.querySelector('#pw-set').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = panel.querySelector('#save-pw');
    setBusy(btn, true, 'Updating…');
    try {
      await api.post('/auth/password', formObject(e.target));
      e.target.reset();
      toast('Password updated');
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(btn, false); }
  });
}

(async () => {
  user = await boot({ auth: 'member' });
  [meta, sports] = await Promise.all([getMeta(), getSports()]);
  document.getElementById('dash-nav').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-panel]');
    if (b) activateTab(b.dataset.panel);
  });
  window.addEventListener('hashchange', () => activateTab(location.hash.slice(1)));
  activateTab(location.hash.slice(1) || 'overview');
})();
