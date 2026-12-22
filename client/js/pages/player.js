import { api, getUser } from '../lib/api.js';
import { boot } from '../lib/layout.js';
import { avatar, confirmDialog, emptyState, errorState, esc, fieldError, fmtDate, fmtMoney, formObject, icon, mobileCta, openModal, param, refreshIcons, setBusy, showFieldErrors, stars, statusBadge, toast, verifiedMark } from '../lib/ui.js';

const body = document.getElementById('page-body');

function openHireModal(player, user) {
  if (!user) {
    location.href = `/login.html?next=${encodeURIComponent(location.pathname + location.search)}`;
    return;
  }
  const today = new Date().toISOString().slice(0, 10);
  const formHtml = `
    <form id="hire-form" class="stack" novalidate>
      <div class="hint"><i data-lucide="shield-check"></i><div>Requests are reviewed by an admin before being sent to ${esc(player.playerName)}. Payment is agreed between parties and settled outside XTRIKE.</div></div>
      <div class="field">
        <label for="h-event">Event / Match name <span class="req">*</span></label>
        <input class="input" id="h-event" name="eventName" placeholder="e.g. Banani Premier Cup" required>
        ${fieldError()}
      </div>
      <div class="form-grid two">
        <div class="field">
          <label for="h-date">Event date <span class="req">*</span></label>
          <input class="input" id="h-date" name="eventDate" type="date" min="${today}" required>
          ${fieldError()}
        </div>
        <div class="field">
          <label for="h-pay">Offered payment (৳) <span class="req">*</span></label>
          <input class="input" id="h-pay" name="offeredPayment" type="number" min="0" value="${player.hireRate || 0}" required>
          ${fieldError()}
        </div>
      </div>
      <div class="field">
        <label for="h-loc">Location / Online <span class="req">*</span></label>
        <input class="input" id="h-loc" name="location" placeholder="Venue, district or Online" required>
        ${fieldError()}
      </div>
      <div class="field">
        <label for="h-details">Additional details</label>
        <textarea class="textarea" id="h-details" name="details" placeholder="Match format, reporting time, kit info…"></textarea>
        ${fieldError()}
      </div>
    </form>`;

  const m = openModal({
    title: `Hire ${player.playerName}`,
    body: formHtml,
    footer: `<button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="hire-submit">Submit request</button>`,
  });
  const form = m.el.querySelector('#hire-form');
  const btn = m.el.querySelector('#hire-submit');
  btn.addEventListener('click', async () => {
    showFieldErrors(form, {});
    const data = formObject(form);
    data.playerProfile = player._id;
    setBusy(btn, true, 'Submitting…');
    try {
      const res = await api.post('/hires', data);
      toast(res.message || 'Hire request submitted');
      m.close();
    } catch (err) {
      if (err.details) showFieldErrors(form, err.details);
      toast(err.message, 'error');
    } finally {
      setBusy(btn, false);
    }
  });
}

(async () => {
  await boot({ active: 'players' });
  const id = param('id');
  if (!id) {
    body.innerHTML = emptyState({ icon: 'user-x', title: 'Missing player ID', text: 'Select a player from the directory.', action: '<a class="btn btn-primary btn-sm" href="/players.html">Browse players</a>' });
    refreshIcons(body);
    return;
  }

  const user = await getUser();
  try {
    const { player: p, reviews, isOwner } = await api.get(`/players/${id}`);
    document.title = `${p.playerName} (${p.sport ? p.sport.name : 'Player'}) | XTRIKE`;
    const isEsports = p.sport && p.sport.category === 'Esports';
    const extraPairs = [];
    if (isEsports) {
      if (p.inGameId) extraPairs.push(['In-game ID', p.inGameId]);
      if (p.inGameRank) extraPairs.push(['In-game Rank', p.inGameRank]);
    }
    if (p.sport && Array.isArray(p.sport.fields) && p.details) {
      p.sport.fields.forEach((f) => {
        if (p.details[f.key]) extraPairs.push([f.label, p.details[f.key]]);
      });
    }

    const catSlug = p.sport ? p.sport.category.toLowerCase() : 'others';
    const canHire = !isOwner && p.status === 'Approved' && p.availability !== 'Unavailable';

    body.innerHTML = `
      <div class="crumbs mb-2">
        <a href="/">Home</a> <span>/</span>
        <a href="/sport.html?c=${catSlug}">${esc(p.sport ? p.sport.category : 'Sport')}</a> <span>/</span>
        <span>${esc(p.playerName)}</span>
      </div>
      ${p.status !== 'Approved' ? `<div class="alert warn mb-2">${icon('clock')}<div>This profile is currently <strong>${esc(p.status)}</strong>${p.rejectionReason ? `: ${esc(p.rejectionReason)}` : ' and is only visible to you and admins.'}</div></div>` : ''}
      <div class="detail-grid" style="padding-top:8px">
        <div class="stack gap-lg">
          <div class="card card-pad stack">
            <div class="profile-head">
              ${avatar(p.playerName, p.photo, 'xl')}
              <div class="grow stack-sm">
                <div class="row wrap" style="gap:8px">
                  <h2 style="font-size:2.1rem">${esc(p.playerName)}</h2>
                  ${p.verified ? verifiedMark() : ''}
                  ${statusBadge(p.availability)}
                </div>
                <div class="muted">${esc(p.position || (p.sport ? p.sport.name : ''))} · ${esc(p.district)}</div>
                <div class="row wrap" style="gap:8px">
                  <span class="badge accent">${esc(p.sport ? p.sport.name : '')}</span>
                  ${p.verified ? `<span class="badge accent">${icon('badge-check')} Verified</span>` : ''}
                  ${p.status !== 'Approved' ? statusBadge(p.status) : ''}
                </div>
              </div>
            </div>
            <hr class="divider" style="margin:4px 0">
            <dl class="kv three">
              <div><dt>Sport</dt><dd>${esc(p.sport ? p.sport.name : '-')}</dd></div>
              <div><dt>Position / Role</dt><dd>${esc(p.position || '-')}</dd></div>
              <div><dt>Experience</dt><dd>${p.experience || 0} yr${p.experience === 1 ? '' : 's'}</dd></div>
              <div><dt>District</dt><dd>${esc(p.district)}</dd></div>
              <div><dt>Hire rate</dt><dd class="mono">${fmtMoney(p.hireRate)}</dd></div>
              <div><dt>Rank score</dt><dd class="mono accent">${Number(p.rankScore || 0).toFixed(1)}</dd></div>
              ${extraPairs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
            </dl>
            <div>
              <h3 class="mb-2">About</h3>
              <p class="muted" style="white-space:pre-line">${esc(p.bio || 'No bio provided yet.')}</p>
            </div>
          </div>

          <div class="card card-pad stack">
            <div class="row between wrap">
              <h3>Verified reviews (${reviews.length})</h3>
              <div class="row" style="gap:8px">
                <span class="big-rating" style="font-size:2rem">${p.ratingCount ? Number(p.avgRating).toFixed(1) : '-'}</span>
                ${p.ratingCount ? stars(p.avgRating) : '<span class="xs muted">No ratings yet</span>'}
              </div>
            </div>
            <div id="reviews-list">
              ${reviews.length ? reviews.map((r) => `
                <div class="review">
                  <div class="row between wrap">
                    <div class="row" style="gap:10px">
                      ${avatar(r.hirer ? r.hirer.name : 'Hirer', r.hirer ? r.hirer.avatar : '', 'sm')}
                      <div><strong>${esc(r.hirer ? r.hirer.name : 'Hirer')}</strong><div class="xs muted">${fmtDate(r.createdAt)}</div></div>
                    </div>
                    <div class="row" style="gap:10px">
                      ${stars(r.stars)}
                      ${isOwner && !r.reported ? `<button class="btn btn-ghost btn-sm" data-report="${r._id}" title="Report review">${icon('flag')} Report</button>` : ''}
                      ${r.reported ? '<span class="badge warning">Reported</span>' : ''}
                    </div>
                  </div>
                  ${r.review ? `<p class="muted small mt-1">${esc(r.review)}</p>` : ''}
                </div>`).join('') : emptyState({ icon: 'message-square', title: 'No reviews yet', text: 'Reviews can only be submitted after a completed hire.' })}
            </div>
          </div>
        </div>

        <aside class="sticky stack">
          <div class="card card-pad stack">
            <div class="row between">
              <div><div class="xs muted">Starting hire rate</div><div class="price" style="font-size:2rem">${fmtMoney(p.hireRate)}</div></div>
              <div class="tc"><div class="xs muted">Completed hires</div><div class="big-rating" style="font-size:2rem">${p.completedHires || 0}</div></div>
            </div>
            ${canHire
              ? `<button class="btn btn-primary btn-lg btn-block" id="hire-btn">${icon('handshake')} Hire ${esc(p.playerName.split(' ')[0])}</button>`
              : isOwner
                ? `<a class="btn btn-secondary btn-block" href="/dashboard.html#profiles">${icon('pencil')} Manage my profile</a>`
                : `<button class="btn btn-secondary btn-block" disabled>${p.availability === 'Unavailable' ? 'Currently unavailable' : 'Not open for hire'}</button>`
            }
            <a class="btn btn-ghost btn-sm btn-block" href="/leaderboard.html?sport=${encodeURIComponent(p.sport ? p.sport.slug : '')}">${icon('chart-no-axes-column')} View ${esc(p.sport ? p.sport.name : 'sport')} leaderboard</a>
            <div class="hint">${icon('info')}<div>Only completed hires can be rated. Payments are arranged directly between hirer and player.</div></div>
          </div>
        </aside>
      </div>`;

    refreshIcons(body);
    const hireBtn = document.getElementById('hire-btn');
    if (hireBtn) {
      hireBtn.addEventListener('click', () => openHireModal(p, user));
      mobileCta({ price: fmtMoney(p.hireRate), sub: 'Hire rate', label: `Hire ${p.playerName.split(' ')[0]}`, iconName: 'handshake', onClick: () => openHireModal(p, user) });
    }

    body.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-report]');
      if (!btn) return;
      const reason = await confirmDialog({
        title: 'Report this review',
        message: 'Tell moderators why this review is abusive or misleading.',
        confirmText: 'Report review', danger: true, askReason: true, reasonRequired: true,
      });
      if (!reason) return;
      try {
        await api.post(`/ratings/${btn.dataset.report}/report`, { reason });
        toast('Review reported to moderators');
        btn.outerHTML = '<span class="badge warning">Reported</span>';
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  } catch (err) {
    body.innerHTML = errorState(err.message, false) + '<div class="tc mt-2"><a class="btn btn-secondary" href="/players.html">Back to directory</a></div>';
    refreshIcons(body);
  }
})();
