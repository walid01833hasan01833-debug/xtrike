import { api, getMeta, getSports } from '../lib/api.js';
import { boot } from '../lib/layout.js';
import { CATEGORY_META, SPORT_IMG, avatar, debounce, emptyState, errorState, esc, options, pagination, param, playerCard, refreshIcons, skeletons, stars, tournamentCard, verifiedMark } from '../lib/ui.js';

const $ = (id) => document.getElementById(id);

const rawCat = (param('c') || 'cricket').toLowerCase();
const catKey = CATEGORY_META[rawCat] ? rawCat : 'cricket';
const metaInfo = CATEGORY_META[catKey];

let catSports = [];
let activeSport = param('sport') || '';
let page = 1;

function renderSubSports() {
  if (catSports.length <= 1) { $('sub-sports').innerHTML = ''; return; }
  $('sub-sports').innerHTML = `<button class="chip ${!activeSport ? 'active' : ''}" data-s="">All ${esc(metaInfo.name)}</button>` +
    catSports.map((s) => `<button class="chip ${activeSport === s.slug ? 'active' : ''}" data-s="${esc(s.slug)}">${esc(s.name)}</button>`).join('');
}

function populatePositions() {
  const pool = activeSport ? catSports.filter((s) => s.slug === activeSport) : catSports;
  const pos = [...new Set(pool.flatMap((s) => s.positions || []))];
  $('sp-pos').innerHTML = options(pos, '', 'All positions');
}

async function loadFeatured() {
  const el = $('featured-grid');
  el.innerHTML = skeletons(4, 'player');
  try {
    const res = await api.get('/players/featured', { category: metaInfo.name, sport: activeSport, limit: 4 });
    const list = Array.isArray(res?.players) ? res.players : [];
    el.innerHTML = list.length ? list.map(playerCard).join('') : `<div style="grid-column:1/-1">${emptyState({ icon: 'users', title: 'No featured players yet' })}</div>`;
  } catch (e) { el.innerHTML = `<div style="grid-column:1/-1">${errorState(e.message, false)}</div>`; }
  refreshIcons(el);
}

async function loadPlayers() {
  const el = $('players-grid');
  el.innerHTML = skeletons(8, 'player');
  try {
    const res = await api.get('/players', {
      category: metaInfo.name, sport: activeSport,
      position: $('sp-pos').value, district: $('sp-dist').value,
      q: $('sp-q').value.trim(), sort: $('sp-sort').value, page, limit: 12,
    });
    const list = Array.isArray(res?.players) ? res.players : [];
    el.innerHTML = list.length
      ? list.map(playerCard).join('')
      : `<div style="grid-column:1/-1">${emptyState({ icon: 'users', title: 'No players found', text: 'Try clearing some filters or invite players to create a profile.' })}</div>`;
    pagination($('players-pager'), res, (p) => { page = p; loadPlayers(); });
  } catch (e) { el.innerHTML = `<div style="grid-column:1/-1">${errorState(e.message, false)}</div>`; }
  refreshIcons(el);
}

async function loadTournaments() {
  const el = $('tournaments-grid');
  el.innerHTML = skeletons(6, 'tournament');
  try {
    const res = await api.get('/tournaments', { category: metaInfo.name, sport: activeSport, limit: 12 });
    el.innerHTML = res.tournaments.length
      ? res.tournaments.map(tournamentCard).join('')
      : `<div style="grid-column:1/-1">${emptyState({ icon: 'trophy', title: 'No tournaments yet', text: `Be the first to host a ${activeSport || metaInfo.name} tournament.`, action: '<a class="btn btn-primary btn-sm" href="/tournament-new.html">Host a tournament</a>' })}</div>`;
  } catch (e) { el.innerHTML = `<div style="grid-column:1/-1">${errorState(e.message, false)}</div>`; }
  refreshIcons(el);
}

async function loadLeaderboard() {
  const el = $('lb-body');
  el.innerHTML = skeletons(5, 'row');
  try {
    const res = await api.get('/leaderboard', {
      category: metaInfo.name, sport: activeSport, district: $('lb-dist').value, period: $('lb-period').value, limit: 30,
    });
    if (!res.leaderboard.length) {
      el.innerHTML = emptyState({ icon: 'chart-no-axes-column', title: 'No ranked players yet', text: 'Rankings appear after completed hires and verified ratings.' });
      refreshIcons(el);
      return;
    }
    el.innerHTML = `<div class="table-wrap"><table class="table lb">
      <thead><tr><th>Rank</th><th>Player</th><th>Sport</th><th>District</th><th>Rating</th><th>Hires</th><th style="text-align:right">Score</th></tr></thead>
      <tbody>${res.leaderboard.map((row) => `
        <tr>
          <td><span class="rank r${row.rank}">${row.rank}</span></td>
          <td><a class="cell-user" href="/player.html?id=${row.profile._id}">${avatar(row.profile.playerName, row.profile.photo, 'sm')}<div><b>${esc(row.profile.playerName)} ${row.profile.verified ? verifiedMark() : ''}</b><div class="xs muted">${esc(row.profile.position || '')}</div></div></a></td>
          <td><span class="badge accent">${esc(row.profile.sport ? row.profile.sport.name : '')}</span></td>
          <td>${esc(row.profile.district)}</td>
          <td>${stars(row.avgRating)} <span class="xs muted mono">${row.avgRating.toFixed(1)} (${row.ratingCount})</span></td>
          <td class="mono">${row.completedHires}</td>
          <td style="text-align:right"><span class="score">${row.score.toFixed(1)}</span></td>
        </tr>`).join('')}</tbody></table></div>`;
  } catch (e) { el.innerHTML = errorState(e.message, false); }
  refreshIcons(el);
}

function reloadAll() {
  loadFeatured(); loadPlayers(); loadTournaments(); loadLeaderboard();
}

(async () => {
  await boot({ active: catKey });
  document.title = `${metaInfo.name} | XTRIKE`;
  $('crumb-name').textContent = metaInfo.name;
  $('sport-title').textContent = metaInfo.name;
  $('sport-blurb').textContent = metaInfo.blurb;
  $('sport-hero').style.backgroundImage = `url('${SPORT_IMG[metaInfo.name]}')`;

  const [meta, sports] = await Promise.all([getMeta(), getSports()]);
  catSports = sports.filter((s) => s.category.toLowerCase() === catKey);
  $('sp-dist').innerHTML = options(meta.districts, '', 'All districts');
  $('lb-dist').innerHTML = options(meta.districts, '', 'All districts');

  renderSubSports();
  populatePositions();
  reloadAll();

  $('sub-sports').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-s]');
    if (!b) return;
    activeSport = b.dataset.s;
    page = 1;
    renderSubSports();
    populatePositions();
    reloadAll();
  });

  $('sport-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('.tab');
    if (!b) return;
    $('sport-tabs').querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === b));
    ['players', 'tournaments', 'leaderboard'].forEach((k) => $(`tab-${k}`).classList.toggle('hide', k !== b.dataset.tab));
  });

  $('sp-pos').addEventListener('change', () => { page = 1; loadPlayers(); });
  $('sp-dist').addEventListener('change', () => { page = 1; loadPlayers(); });
  $('sp-sort').addEventListener('change', () => { page = 1; loadPlayers(); });
  $('sp-q').addEventListener('input', debounce(() => { page = 1; loadPlayers(); }, 300));
  $('sp-filters').addEventListener('submit', (e) => e.preventDefault());
  $('lb-dist').addEventListener('change', loadLeaderboard);
  $('lb-period').addEventListener('change', loadLeaderboard);
})();
