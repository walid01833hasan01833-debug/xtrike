import { api, getMeta, getSports } from '../lib/api.js';
import { boot } from '../lib/layout.js';
import { debounce, emptyState, errorState, onRetry, options, pagination, param, refreshIcons, skeletons, tournamentCard } from '../lib/ui.js';

const $ = (id) => document.getElementById(id);

const state = {
  phase: param('phase') || '',
  sport: param('sport') || '',
  district: param('district') || '',
  fee: param('fee') || '',
  q: param('q') || '',
  page: Math.max(1, Number(param('page')) || 1),
};

async function load() {
  const grid = $('t-grid');
  grid.innerHTML = skeletons(6, 'tournament');
  $('t-count').textContent = 'Loading…';
  try {
    const res = await api.get('/tournaments', { ...state, limit: 9 });
    $('t-count').textContent = `${res.total} tournament${res.total === 1 ? '' : 's'} found`;
    grid.innerHTML = res.tournaments.length
      ? res.tournaments.map(tournamentCard).join('')
      : `<div style="grid-column:1/-1">${emptyState({ icon: 'trophy', title: 'No tournaments match', text: 'Try adjusting your filters or host your own tournament.', action: '<a class="btn btn-primary btn-sm" href="/tournament-new.html">Host a tournament</a>' })}</div>`;
    pagination($('t-pager'), res, (p) => { state.page = p; load(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  } catch (e) {
    $('t-count').textContent = '';
    grid.innerHTML = `<div style="grid-column:1/-1">${errorState(e.message)}</div>`;
  }
  refreshIcons(grid);
}

(async () => {
  await boot({ active: 'tournaments' });
  const [meta, sports] = await Promise.all([getMeta(), getSports()]);
  $('t-sport').innerHTML = options(sports.map((s) => ({ value: s.slug, label: `${s.name} (${s.category})` })), state.sport, 'All sports');
  $('t-district').innerHTML = options(meta.districts, state.district, 'All districts');
  $('t-fee').value = state.fee;
  $('t-q').value = state.q;
  $('phase-chips').querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c.dataset.phase === state.phase));

  $('phase-chips').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    state.phase = b.dataset.phase;
    state.page = 1;
    $('phase-chips').querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === b));
    load();
  });

  $('t-sport').addEventListener('change', () => { state.sport = $('t-sport').value; state.page = 1; load(); });
  $('t-district').addEventListener('change', () => { state.district = $('t-district').value; state.page = 1; load(); });
  $('t-fee').addEventListener('change', () => { state.fee = $('t-fee').value; state.page = 1; load(); });
  $('t-q').addEventListener('input', debounce(() => { state.q = $('t-q').value.trim(); state.page = 1; load(); }, 300));
  $('t-filters').addEventListener('submit', (e) => e.preventDefault());
  onRetry($('t-grid'), load);
  load();
})();
