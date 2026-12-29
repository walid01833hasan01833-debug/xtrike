import { api } from '../lib/api.js';
import { boot } from '../lib/layout.js';
import { CATEGORY_META, SPORT_POPOUT, emptyState, errorState, icon, playerCard, refreshIcons, skeletons, tournamentCard } from '../lib/ui.js?v=20261229';

boot({ active: 'home' });

const $ = (id) => document.getElementById(id);

function sportCards() {
  const cats = [['cricket', 'Cricket'], ['football', 'Football'], ['esports', 'Esports'], ['others', 'Others']];
  const sub = { cricket: 'Batters · Bowlers · Keepers', football: 'Strikers · Keepers · Defenders', esports: 'PUBG · Free Fire · eFootball', others: 'Futsal · Tape Tennis · Kabaddi' };
  $('sport-cards').innerHTML = cats.map(([slug, name]) => `
    <a class="sport-card sport-pop-card sport-pop-${slug}" href="/sport.html?c=${slug}">
      <div class="sport-inner" aria-hidden="true"></div>
      <div class="sport-pop-visual" aria-hidden="true">
        <span class="sport-pop-shadow"></span>
        <img src="${SPORT_POPOUT[slug]}" alt="" loading="lazy" decoding="async">
      </div>
      <div class="sport-body">
        <div class="body">
          <span class="badge accent">${icon(CATEGORY_META[slug].icon)} ${sub[slug]}</span>
          <h3 class="mt-1">${name}</h3>
          <span class="go">Explore ${icon('arrow-right')}</span>
        </div>
      </div>
    </a>`).join('');
}

async function section(el, loader, render, empty, skType = 'player', skCount = 4) {
  const run = async () => {
    el.innerHTML = skeletons(skCount, skType);
    try {
      const items = await loader();
      el.innerHTML = items.length ? items.map(render).join('') : `<div style="grid-column:1/-1">${emptyState(empty)}</div>`;
    } catch (e) {
      el.innerHTML = `<div style="grid-column:1/-1">${errorState(e.message)}</div>`;
    }
    refreshIcons(el);
  };
  el.addEventListener('click', (ev) => { if (ev.target.closest('[data-retry]')) run(); });
  run();
}

sportCards();
section($('featured-players'), async () => {
  const res = await api.get('/players/featured', { limit: 4 });
  return Array.isArray(res?.players) ? res.players : [];
}, playerCard,
  { icon: 'users', title: 'No featured players yet', text: 'Approved, verified players will appear here.' }, 'player', 4);
section($('top-players'), async () => {
  const res = await api.get('/players/top-rated', { limit: 4 });
  return Array.isArray(res?.players) ? res.players : [];
}, playerCard,
  { icon: 'star', title: 'No ratings yet', text: 'Players appear here after their first completed, rated hire.' }, 'player', 4);
section($('upcoming-tournaments'), async () => {
  const res = await api.get('/tournaments', { phase: 'open', limit: 3 });
  return Array.isArray(res?.tournaments) ? res.tournaments : [];
}, tournamentCard,
  { icon: 'trophy', title: 'No open tournaments right now', text: 'Check back soon, or host your own.', action: '<a class="btn btn-primary btn-sm" href="/tournament-new.html">Host a tournament</a>' }, 'tournament', 3);
section($('recent-tournaments'), async () => {
  const res = await api.get('/tournaments', { sort: 'newest', limit: 3 });
  return Array.isArray(res?.tournaments) ? res.tournaments : [];
}, tournamentCard,
  { icon: 'trophy', title: 'Nothing posted yet', text: 'New approved tournaments show up here.' }, 'tournament', 3);

(async () => {
  $('platform-stats').innerHTML = skeletons(4, 'stat');
  try {
    const res = await api.get('/stats');
    const stats = res?.stats || {};
    const items = [['users', stats.players || 0, 'Approved players'], ['trophy', stats.tournaments || 0, 'Tournaments'], ['handshake', stats.completedHires || 0, 'Completed hires'], ['medal', stats.sports || 0, 'Sports & games']];
    $('platform-stats').innerHTML = items.map(([ic, n, l]) => `<div class="stat-card"><span class="ic">${icon(ic)}</span><div class="num">${Number(n).toLocaleString('en-IN')}</div><div class="lbl">${l}</div></div>`).join('');
  } catch (e) {
    $('platform-stats').innerHTML = `<div style="grid-column:1/-1">${errorState(e.message, false)}</div>`;
  }
  refreshIcons($('platform-stats'));
})();
