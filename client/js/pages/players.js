import { api, getMeta, getSports } from '../lib/api.js';
import { boot } from '../lib/layout.js';
import { debounce, emptyState, errorState, onRetry, options, pagination, param, playerCard, refreshIcons, skeletons } from '../lib/ui.js';

const $ = (id) => document.getElementById(id);

const state = {
  category: param('category') || '',
  sport: param('sport') || '',
  position: param('position') || '',
  district: param('district') || '',
  q: param('q') || '',
  maxRate: param('maxRate') || '',
  minRating: param('minRating') || '',
  sort: param('sort') || 'top',
  verified: param('verified') === '1' ? '1' : '',
  page: Math.max(1, Number(param('page')) || 1),
};

let allSports = [];

function renderChips() {
  const cats = [['', 'All'], ['Cricket', 'Cricket'], ['Football', 'Football'], ['Esports', 'Esports'], ['Others', 'Others']];
  $('cat-chips').innerHTML = cats.map(([val, lbl]) =>
    `<button type="button" class="chip ${state.category.toLowerCase() === val.toLowerCase() ? 'active' : ''}" data-cat="${val}">${lbl}</button>`
  ).join('');
}

function populateSports() {
  const filtered = state.category ? allSports.filter((s) => s.category.toLowerCase() === state.category.toLowerCase()) : allSports;
  $('f-sport').innerHTML = options(filtered.map((s) => ({ value: s.slug, label: s.name })), state.sport, 'All sports');
  populatePositions();
}

function populatePositions() {
  let posList = [];
  if (state.sport) {
    const sp = allSports.find((s) => s.slug === state.sport);
    posList = sp ? sp.positions : [];
  } else {
    const pool = state.category ? allSports.filter((s) => s.category.toLowerCase() === state.category.toLowerCase()) : allSports;
    posList = [...new Set(pool.flatMap((s) => s.positions || []))];
  }
  if (!posList.includes(state.position)) state.position = '';
  $('f-position').innerHTML = options(posList, state.position, 'All positions');
}

function syncUrl() {
  const q = new URLSearchParams();
  Object.entries(state).forEach(([k, v]) => {
    if (v && !(k === 'page' && v === 1) && !(k === 'sort' && v === 'top')) q.set(k, v);
  });
  const s = q.toString();
  history.replaceState(null, '', s ? `?${s}` : location.pathname);
}

async function load() {
  syncUrl();
  const grid = $('player-grid');
  grid.innerHTML = skeletons(8, 'player');
  $('result-count').textContent = 'Searching…';
  try {
    const res = await api.get('/players', {
      category: state.category, sport: state.sport, position: state.position,
      district: state.district, q: state.q, maxRate: state.maxRate,
      minRating: state.minRating, sort: state.sort, verified: state.verified,
      page: state.page, limit: 12,
    });
    const list = Array.isArray(res?.players) ? res.players : [];
    const total = Number(res?.total ?? list.length);
    $('result-count').textContent = `${total} player${total === 1 ? '' : 's'} found`;
    grid.innerHTML = list.length
      ? list.map(playerCard).join('')
      : `<div style="grid-column:1/-1">${emptyState({ icon: 'users', title: 'No players match these filters', text: 'Try widening your search or clearing filters.' })}</div>`;
    pagination($('pagination'), res, (p) => { state.page = p; load(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  } catch (e) {
    $('result-count').textContent = '';
    grid.innerHTML = `<div style="grid-column:1/-1">${errorState(e.message)}</div>`;
    $('pagination').innerHTML = '';
  }
  refreshIcons(grid);
}

(async () => {
  await boot({ active: 'players' });
  const [meta, sports] = await Promise.all([getMeta(), getSports()]);
  allSports = sports;
  $('f-district').innerHTML = options(meta.districts, state.district, 'All districts');
  $('f-q').value = state.q;
  $('f-maxRate').value = state.maxRate;
  $('f-minRating').value = state.minRating;
  $('f-sort').value = state.sort;
  $('f-verified').checked = state.verified === '1';
  renderChips();
  populateSports();

  $('cat-chips').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cat]');
    if (!b) return;
    state.category = b.dataset.cat;
    state.sport = '';
    state.position = '';
    state.page = 1;
    renderChips();
    populateSports();
    load();
  });

  $('f-sport').addEventListener('change', () => { state.sport = $('f-sport').value; state.position = ''; state.page = 1; populatePositions(); load(); });
  $('f-position').addEventListener('change', () => { state.position = $('f-position').value; state.page = 1; load(); });
  $('f-district').addEventListener('change', () => { state.district = $('f-district').value; state.page = 1; load(); });
  $('f-minRating').addEventListener('change', () => { state.minRating = $('f-minRating').value; state.page = 1; load(); });
  $('f-sort').addEventListener('change', () => { state.sort = $('f-sort').value; state.page = 1; load(); });
  $('f-verified').addEventListener('change', () => { state.verified = $('f-verified').checked ? '1' : ''; state.page = 1; load(); });
  $('f-q').addEventListener('input', debounce(() => { state.q = $('f-q').value.trim(); state.page = 1; load(); }, 300));
  $('f-maxRate').addEventListener('input', debounce(() => { state.maxRate = $('f-maxRate').value.trim(); state.page = 1; load(); }, 350));
  $('filter-form').addEventListener('submit', (e) => e.preventDefault());
  $('filter-toggle').addEventListener('click', () => $('filter-form').classList.toggle('collapsed'));

  $('reset-btn').addEventListener('click', () => {
    Object.assign(state, { category: '', sport: '', position: '', district: '', q: '', maxRate: '', minRating: '', sort: 'top', verified: '', page: 1 });
    $('f-q').value = ''; $('f-maxRate').value = ''; $('f-minRating').value = ''; $('f-sort').value = 'top'; $('f-verified').checked = false; $('f-district').value = '';
    renderChips(); populateSports(); load();
  });

  onRetry($('player-grid'), load);
  load();
})();
