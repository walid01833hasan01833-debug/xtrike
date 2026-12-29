import { api, getMeta, getSports } from '../lib/api.js';
import { boot } from '../lib/layout.js';
import { avatar, emptyState, errorState, esc, options, param, refreshIcons, skeletons, stars, verifiedMark } from '../lib/ui.js';

const $ = (id) => document.getElementById(id);

const state = {
  category: param('category') || '',
  sport: param('sport') || '',
  district: param('district') || '',
  period: param('period') === 'month' ? 'month' : 'all',
};
let allSports = [];

function renderCats() {
  const cats = [['', 'All Sports'], ['Cricket', 'Cricket'], ['Football', 'Football'], ['Esports', 'Esports'], ['Others', 'Others']];
  $('lb-cats').innerHTML = cats.map(([v, l]) => `<button class="chip ${state.category.toLowerCase() === v.toLowerCase() ? 'active' : ''}" data-cat="${v}">${l}</button>`).join('');
}

function populateSports() {
  const list = state.category ? allSports.filter((s) => s.category.toLowerCase() === state.category.toLowerCase()) : allSports;
  $('lb-sport').innerHTML = options(list.map((s) => ({ value: s.slug, label: s.name })), state.sport, 'All sports in section');
}

async function load() {
  $('podium').innerHTML = '';
  $('lb-table').innerHTML = skeletons(6, 'row');
  try {
    const res = await api.get('/leaderboard', { ...state, limit: 50 });
    const rows = res.leaderboard || [];
    if (!rows.length) {
      $('lb-table').innerHTML = emptyState({ icon: 'chart-no-axes-column', title: 'No rankings for this filter', text: state.period === 'month' ? 'No completed hires or ratings recorded this month yet.' : 'Rankings appear after completed hires are rated.' });
      refreshIcons($('lb-table'));
      return;
    }

    if (rows.length >= 3) {
      const top = rows.slice(0, 3);
      $('podium').innerHTML = `<div class="podium">${top.map((r) => `
        <a class="card card-hover p${r.rank}" href="/player.html?id=${r.profile._id}">
          <span class="rank r${r.rank}">${r.rank}</span>
          ${avatar(r.profile.playerName, r.profile.photo, 'lg')}
          <div style="font-weight:700">${esc(r.profile.playerName)} ${r.profile.verified ? verifiedMark() : ''}</div>
          <div class="xs muted">${esc(r.profile.sport ? r.profile.sport.name : '')} · ${esc(r.profile.district)}</div>
          <div>${stars(r.avgRating)} <span class="xs muted mono">${r.avgRating.toFixed(1)}</span></div>
          <div class="score" style="font-size:1.6rem">${r.score.toFixed(1)}</div>
          <div class="xs muted">${r.completedHires} hire${r.completedHires === 1 ? '' : 's'}</div>
        </a>`).join('')}</div>`;
      refreshIcons($('podium'));
    }

    $('lb-table').innerHTML = `<div class="table-wrap"><table class="table lb">
      <thead><tr><th>Rank</th><th>Player</th><th>Sport</th><th>District</th><th>Rating</th><th>Completed Hires</th><th style="text-align:right">Score</th></tr></thead>
      <tbody>${rows.map((r) => `
        <tr>
          <td><span class="rank r${r.rank}">${r.rank}</span></td>
          <td><a class="cell-user" href="/player.html?id=${r.profile._id}">${avatar(r.profile.playerName, r.profile.photo, 'sm')}<div><b>${esc(r.profile.playerName)} ${r.profile.verified ? verifiedMark() : ''}</b><div class="xs muted">${esc(r.profile.position || '')}</div></div></a></td>
          <td><span class="badge accent">${esc(r.profile.sport ? r.profile.sport.name : '')}</span></td>
          <td>${esc(r.profile.district)}</td>
          <td>${stars(r.avgRating)} <span class="xs muted mono">${r.avgRating.toFixed(1)} (${r.ratingCount})</span></td>
          <td class="mono">${r.completedHires}</td>
          <td style="text-align:right"><span class="score">${r.score.toFixed(1)}</span></td>
        </tr>`).join('')}</tbody></table></div>`;
    refreshIcons($('lb-table'));
  } catch (e) {
    $('lb-table').innerHTML = errorState(e.message, false);
    refreshIcons($('lb-table'));
  }
}

(async () => {
  await boot({ active: 'leaderboard' });
  const [meta, sports] = await Promise.all([getMeta(), getSports()]);
  allSports = sports;
  $('lb-district').innerHTML = options(meta.districts, state.district, 'All districts');
  $('lb-period').querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c.dataset.period === state.period));
  renderCats();
  populateSports();
  load();

  $('lb-cats').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    state.category = b.dataset.cat;
    state.sport = '';
    renderCats();
    populateSports();
    load();
  });
  $('lb-period').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    state.period = b.dataset.period;
    $('lb-period').querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === b));
    load();
  });
  $('lb-sport').addEventListener('change', () => { state.sport = $('lb-sport').value; load(); });
  $('lb-district').addEventListener('change', () => { state.district = $('lb-district').value; load(); });
})();
