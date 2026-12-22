import { api, getUser } from '../lib/api.js';
import { boot } from '../lib/layout.js';
import { SPORT_IMG, avatar, emptyState, errorState, esc, fieldError, fmtDate, fmtMoney, icon, mobileCta, openModal, options, param, refreshIcons, setBusy, statusBadge, toast } from '../lib/ui.js';

const body = document.getElementById('page-body');

async function openRegisterModal(t, user) {
  if (!user) {
    location.href = `/login.html?next=${encodeURIComponent(location.pathname + location.search)}`;
    return;
  }
  const isEsports = t.sport && t.sport.category === 'Esports';
  let myProfiles = [];
  let myTeams = [];
  try {
    const [pr, tm] = await Promise.all([api.get('/players/mine'), api.get('/teams/mine')]);
    myProfiles = (pr.players || []).filter((p) => p.status === 'Approved' && p.sport && String(p.sport._id) === String(t.sport._id));
    myTeams = (tm.teams || []).filter((x) => x.sport && String(x.sport._id) === String(t.sport._id));
  } catch (e) {
    toast(e.message, 'error');
    return;
  }

  const groupType = isEsports ? 'squad' : 'team';
  const groupLabel = isEsports ? 'Esports Squad' : 'Team';

  const html = `
    <form id="reg-form" class="stack" novalidate>
      <div class="field">
        <label for="reg-type">Registration type <span class="req">*</span></label>
        <select class="select" id="reg-type" name="type">
          <option value="player">Individual Player</option>
          <option value="${groupType}">${groupLabel}</option>
        </select>
      </div>
      <div class="field" id="wrap-profile">
        <label for="reg-profile">Select your approved ${esc(t.sport.name)} profile <span class="req">*</span></label>
        ${myProfiles.length
          ? `<select class="select" id="reg-profile" name="playerProfile">${options(myProfiles.map((p) => ({ value: p._id, label: `${p.playerName} (${p.position || p.district})` })), myProfiles[0]._id)}</select>`
          : `<div class="alert warn">${icon('alert-circle')}<div>You don't have an approved ${esc(t.sport.name)} profile yet. <a class="accent" href="/dashboard.html#profiles">Create one in your dashboard</a>.</div></div>`
        }
      </div>
      <div class="field hide" id="wrap-team">
        <label for="reg-team">Select your ${esc(t.sport.name)} ${esc(groupLabel.toLowerCase())} <span class="req">*</span></label>
        ${myTeams.length
          ? `<select class="select" id="reg-team" name="team">${options(myTeams.map((x) => ({ value: x._id, label: `${x.name} (${x.members.length} members)` })), myTeams[0]._id)}</select>`
          : `<div class="alert warn">${icon('alert-circle')}<div>You haven't created a ${esc(t.sport.name)} ${esc(groupLabel.toLowerCase())} yet. <a class="accent" href="/dashboard.html#teams">Create one in your dashboard</a>.</div></div>`
        }
      </div>
      <div class="field">
        <label for="reg-note">Note to organizer (optional)</label>
        <textarea class="textarea" id="reg-note" name="note" maxlength="300" placeholder="Any extra details for the organizer…"></textarea>
        ${fieldError()}
      </div>
    </form>`;

  const m = openModal({
    title: `Register for ${t.name}`,
    body: html,
    footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="reg-submit">Submit registration</button>`,
  });
  const typeSel = m.el.querySelector('#reg-type');
  const wp = m.el.querySelector('#wrap-profile');
  const wt = m.el.querySelector('#wrap-team');
  typeSel.addEventListener('change', () => {
    const isP = typeSel.value === 'player';
    wp.classList.toggle('hide', !isP);
    wt.classList.toggle('hide', isP);
  });

  const btn = m.el.querySelector('#reg-submit');
  btn.addEventListener('click', async () => {
    const payload = { type: typeSel.value, note: m.el.querySelector('#reg-note').value.trim() };
    if (payload.type === 'player') {
      const sel = m.el.querySelector('#reg-profile');
      if (!sel) { toast('Create an approved profile for this sport first', 'error'); return; }
      payload.playerProfile = sel.value;
    } else {
      const sel = m.el.querySelector('#reg-team');
      if (!sel) { toast(`Create a ${groupLabel.toLowerCase()} for this sport first`, 'error'); return; }
      payload.team = sel.value;
    }
    setBusy(btn, true, 'Submitting…');
    try {
      const res = await api.post(`/tournaments/${t._id}/register`, payload);
      toast(res.message || 'Registration submitted');
      m.close();
      location.reload();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });
}

(async () => {
  await boot({ active: 'tournaments' });
  const id = param('id');
  if (!id) {
    body.innerHTML = `<div class="container" style="padding:48px 20px">${emptyState({ icon: 'trophy', title: 'Missing tournament ID', action: '<a class="btn btn-primary btn-sm" href="/tournaments.html">Browse tournaments</a>' })}</div>`;
    refreshIcons(body);
    return;
  }

  const user = await getUser();
  try {
    const { tournament: t, participants, myRegistrations, isOrganizer } = await api.get(`/tournaments/${id}`);
    document.title = `${t.name} | XTRIKE`;
    const cat = t.sport ? t.sport.category : 'Others';
    const bannerImg = t.banner || SPORT_IMG[cat] || SPORT_IMG.Others;
    const pct = Math.min(100, Math.round(((t.acceptedCount || 0) / t.slots) * 100));
    const where = t.mode === 'Online' ? 'Online' : `${t.venue || ''}${t.district ? `, ${t.district}` : ''}`;
    const canReg = t.phase === 'Registration Open';

    body.innerHTML = `
      <div class="banner-hero" style="background-image:url('${esc(bannerImg)}');height:280px">
        <div class="container" style="position:relative;z-index:2;height:100%;display:flex;flex-direction:column;justify-content:flex-end;padding-bottom:28px">
          <div class="crumbs"><a href="/">Home</a> <span>/</span> <a href="/tournaments.html">Tournaments</a> <span>/</span> <span>${esc(t.sport ? t.sport.name : '')}</span></div>
          <div class="row wrap" style="gap:10px;margin-bottom:8px">
            ${statusBadge(t.phase)}
            <span class="badge accent">${esc(t.sport ? t.sport.name : '')}</span>
            <span class="badge">${esc(t.format)}</span>
          </div>
          <h1 style="font-size:clamp(2rem,5vw,3.1rem)">${esc(t.name)}</h1>
        </div>
      </div>

      <div class="container">
        ${t.status === 'Pending' || t.status === 'Rejected' ? `<div class="alert warn mt-3">${icon('clock')}<div>This tournament is <strong>${esc(t.status)}</strong>${t.rejectionReason ? `: ${esc(t.rejectionReason)}` : ' and is awaiting admin approval.'}</div></div>` : ''}
        <div class="detail-grid">
          <div class="stack gap-lg">
            ${t.status === 'Completed' && t.results && t.results.placements && t.results.placements.length ? `
              <div class="card card-pad stack" style="border-color:var(--accent-line)">
                <div class="row" style="gap:8px">${icon('award')}<h3>Final Results</h3></div>
                ${t.results.summary ? `<p class="muted">${esc(t.results.summary)}</p>` : ''}
                <div class="roster">
                  ${t.results.placements.map((pl) => `
                    <div>
                      <div class="row" style="gap:10px"><span class="rank r${pl.position}" style="width:30px;height:30px;font-size:1rem">${pl.position}</span><strong>${esc(pl.name)}</strong></div>
                      <span class="accent mono">${esc(pl.prize || '')}</span>
                    </div>`).join('')}
                </div>
              </div>` : ''}

            <div class="card card-pad stack">
              <h3>Overview</h3>
              <p class="muted" style="white-space:pre-line">${esc(t.description || 'No description provided.')}</p>
              <dl class="kv three">
                <div><dt>Dates</dt><dd>${fmtDate(t.startDate)} – ${fmtDate(t.endDate)}</dd></div>
                <div><dt>Deadline</dt><dd>${fmtDate(t.registrationDeadline)}</dd></div>
                <div><dt>Location</dt><dd>${esc(where)}</dd></div>
                <div><dt>Format</dt><dd>${esc(t.format)}</dd></div>
                <div><dt>Entry fee</dt><dd class="mono">${t.entryFee ? fmtMoney(t.entryFee) : 'Free'}</dd></div>
                <div><dt>Prize pool</dt><dd>${esc(t.prize || 'TBA')}</dd></div>
              </dl>
            </div>

            <div class="card card-pad stack">
              <h3>Rules &amp; Guidelines</h3>
              <div class="rules">${esc(t.rules || 'Standard sport rules apply.')}</div>
            </div>

            <div class="card card-pad stack">
              <h3>Accepted Participants (${participants.length})</h3>
              ${participants.length ? `<div class="roster">
                ${participants.map((p) => `
                  <div>
                    <div class="row" style="gap:10px">${avatar(p.name || 'Entry', p.photo, 'sm')}<strong>${esc(p.name || 'Entry')}</strong></div>
                    <span class="badge">${esc(p.type)}${p.size ? ` · ${p.size}` : ''}</span>
                  </div>`).join('')}
              </div>` : '<p class="muted small">No accepted entries yet.</p>'}
            </div>
          </div>

          <aside class="sticky stack">
            <div class="card card-pad stack">
              <div class="row between">
                <div><div class="xs muted">Entry fee</div><div class="price" style="font-size:2rem">${t.entryFee ? fmtMoney(t.entryFee) : 'Free'}</div></div>
                <div class="tc"><div class="xs muted">Slots filled</div><div class="big-rating" style="font-size:2rem">${t.acceptedCount || 0}/${t.slots}</div></div>
              </div>
              <div class="progress"><i style="width:${pct}%"></i></div>
              <div class="row" style="gap:10px">
                ${avatar(t.organizer ? t.organizer.name : 'Organizer', t.organizer ? t.organizer.avatar : '', 'sm')}
                <div><div class="xs muted">Organizer</div><div class="small" style="font-weight:600">${esc(t.organizer ? t.organizer.name : '')}</div></div>
              </div>
              ${myRegistrations && myRegistrations.length ? `<div class="alert info">${icon('circle-check')}<div>You have registered (${myRegistrations.map((r) => esc(`${r.type}: ${r.status}`)).join(', ')}).</div></div>` : ''}
              ${canReg ? `<button class="btn btn-primary btn-lg btn-block" id="reg-btn">${icon('clipboard-list')} Register now</button>` : `<button class="btn btn-secondary btn-block" disabled>${esc(t.phase)}</button>`}
              ${isOrganizer ? `<a class="btn btn-secondary btn-block" href="/dashboard.html#tournaments">${icon('settings')} Manage tournament</a>` : ''}
              <div class="hint">${icon('info')}<div>Entry fees are paid directly to the organizer. XTRIKE only records the amount.</div></div>
            </div>
          </aside>
        </div>
      </div>`;

    refreshIcons(body);
    const btn = document.getElementById('reg-btn');
    if (btn) {
      btn.addEventListener('click', () => openRegisterModal(t, user));
      mobileCta({ price: t.entryFee ? fmtMoney(t.entryFee) : 'Free', sub: `Entry fee · ${Math.max(0, t.slots - (t.acceptedCount || 0))} slots left`, label: 'Register now', iconName: 'clipboard-list', onClick: () => openRegisterModal(t, user) });
    }
  } catch (err) {
    body.innerHTML = `<div class="container" style="padding:48px 20px">${errorState(err.message, false)}<div class="tc mt-2"><a class="btn btn-secondary" href="/tournaments.html">Back to tournaments</a></div></div>`;
    refreshIcons(body);
  }
})();
