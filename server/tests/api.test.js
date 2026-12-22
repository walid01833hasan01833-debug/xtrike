const test = require('node:test');
const assert = require('node:assert/strict');

const BASE = process.env.TEST_BASE_URL || 'http://127.0.0.1:5000';

async function api(method, path, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* ignore */ }
  return { status: res.status, data };
}

test('XTRIKE end-to-end API workflow', async (t) => {
  const suffix = Date.now();
  let adminToken;
  let member1Token;
  let member2Token;
  let cricketId;
  let profileId;
  let hireId;
  let tournamentId;
  let regId;

  await t.test('health & public stats work', async () => {
    const h = await api('GET', '/health');
    assert.equal(h.status, 200);
    assert.equal(h.data.status, 'ok');

    const st = await api('GET', '/stats');
    assert.equal(st.status, 200);
    assert.ok(st.data.stats.sports >= 1);
  });

  await t.test('admin login succeeds and non-admin is blocked from admin routes', async () => {
    const login = await api('POST', '/auth/login', { body: { email: 'admin@xtrike.local', password: 'Admin@12345' } });
    assert.equal(login.status, 200);
    assert.equal(login.data.user.role, 'admin');
    adminToken = login.data.token;

    const noAuth = await api('GET', '/admin/stats');
    assert.equal(noAuth.status, 401);
  });

  await t.test('register two members and verify RBAC', async () => {
    const r1 = await api('POST', '/auth/register', {
      body: { name: 'Test Player', email: `tp.${suffix}@xtrike.local`, password: 'Password123', district: 'Dhaka', phone: '01711111111' },
    });
    assert.equal(r1.status, 201);
    member1Token = r1.data.token;

    const r2 = await api('POST', '/auth/register', {
      body: { name: 'Test Hirer', email: `th.${suffix}@xtrike.local`, password: 'Password123', district: 'Dhaka', phone: '01722222222' },
    });
    assert.equal(r2.status, 201);
    member2Token = r2.data.token;

    const forbid = await api('GET', '/admin/stats', { token: member1Token });
    assert.equal(forbid.status, 403);
  });

  await t.test('player profile creation -> pending -> admin approval -> public', async () => {
    const sp = await api('GET', '/sports');
    cricketId = sp.data.sports.find((s) => s.slug === 'cricket')._id;

    const created = await api('POST', '/players', {
      token: member1Token,
      body: { sport: cricketId, position: 'All-rounder', experience: 4, district: 'Dhaka', hireRate: 2000, bio: 'Automated test profile' },
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.player.status, 'Pending');
    profileId = created.data.player._id;

    // Duplicate sport profile blocked
    const dup = await api('POST', '/players', {
      token: member1Token,
      body: { sport: cricketId, position: 'Batter', district: 'Dhaka', hireRate: 1500 },
    });
    assert.equal(dup.status, 409);

    // Hidden from unauthenticated visitors while Pending
    const hidden = await api('GET', `/players/${profileId}`);
    assert.equal(hidden.status, 404);

    // Admin approves
    const app = await api('PATCH', `/admin/players/${profileId}/review`, { token: adminToken, body: { action: 'approve' } });
    assert.equal(app.status, 200);
    assert.equal(app.data.player.status, 'Approved');

    // Now visible publicly
    const pub = await api('GET', `/players/${profileId}`);
    assert.equal(pub.status, 200);
  });

  await t.test('full hiring workflow + rating restrictions', async () => {
    const future = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

    // Self-hire blocked
    const self = await api('POST', '/hires', {
      token: member1Token,
      body: { playerProfile: profileId, eventName: 'Self Test', eventDate: future, location: 'Dhaka', offeredPayment: 1000 },
    });
    assert.equal(self.status, 403);

    // Hirer submits request
    const h = await api('POST', '/hires', {
      token: member2Token,
      body: { playerProfile: profileId, eventName: `Test Match ${suffix}`, eventDate: future, location: 'Mirpur', offeredPayment: 2500 },
    });
    assert.equal(h.status, 201);
    assert.equal(h.data.hire.status, 'Pending Admin');
    hireId = h.data.hire._id;

    // Rating before completion blocked
    const earlyRate = await api('POST', `/hires/${hireId}/rating`, { token: member2Token, body: { stars: 5, review: 'Too early' } });
    assert.equal(earlyRate.status, 409);

    // Admin approves -> Sent to Player
    const a1 = await api('PATCH', `/admin/hires/${hireId}/review`, { token: adminToken, body: { action: 'approve' } });
    assert.equal(a1.status, 200);
    assert.equal(a1.data.hire.status, 'Sent to Player');

    // Player accepts
    const acc = await api('PATCH', `/hires/${hireId}/respond`, { token: member1Token, body: { action: 'accept' } });
    assert.equal(acc.status, 200);
    assert.equal(acc.data.hire.status, 'Accepted');

    // Hirer marks Completed
    const comp = await api('PATCH', `/hires/${hireId}/complete`, { token: member2Token });
    assert.equal(comp.status, 200);
    assert.equal(comp.data.hire.status, 'Completed');

    // Hirer submits rating
    const rate = await api('POST', `/hires/${hireId}/rating`, { token: member2Token, body: { stars: 5, review: 'Great player!' } });
    assert.equal(rate.status, 201);

    // Duplicate rating blocked
    const dupRate = await api('POST', `/hires/${hireId}/rating`, { token: member2Token, body: { stars: 4, review: 'Again' } });
    assert.equal(dupRate.status, 409);

    // Leaderboard reflects the rated profile
    const lb = await api('GET', '/leaderboard?sport=cricket');
    assert.equal(lb.status, 200);
    assert.ok(lb.data.leaderboard.some((r) => r.profile._id === profileId));
  });

  await t.test('tournament creation -> approval -> registration -> accept -> results', async () => {
    const d1 = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
    const d2 = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    const d3 = new Date(Date.now() + 16 * 86400000).toISOString().slice(0, 10);

    const tCreate = await api('POST', '/tournaments', {
      token: member2Token,
      body: {
        name: `Test Cup ${suffix}`, sport: cricketId, format: 'Knockout', entryFee: 500, prize: '৳10,000',
        mode: 'Venue', venue: 'Mirpur Ground', district: 'Dhaka', slots: 8,
        registrationDeadline: d1, startDate: d2, endDate: d3, rules: 'Standard T20 rules.',
      },
    });
    assert.equal(tCreate.status, 201);
    assert.equal(tCreate.data.tournament.status, 'Pending');
    tournamentId = tCreate.data.tournament._id;

    // Admin approves
    const app = await api('PATCH', `/admin/tournaments/${tournamentId}/review`, { token: adminToken, body: { action: 'approve' } });
    assert.equal(app.status, 200);

    // Player registers
    const reg = await api('POST', `/tournaments/${tournamentId}/register`, {
      token: member1Token,
      body: { type: 'player', playerProfile: profileId, note: 'Ready to play' },
    });
    assert.equal(reg.status, 201);
    regId = reg.data.registration._id;

    // Organizer accepts registration
    const dec = await api('PATCH', `/registrations/${regId}/decision`, { token: member2Token, body: { action: 'accept' } });
    assert.equal(dec.status, 200);
    assert.equal(dec.data.registration.status, 'Accepted');

    // Organizer publishes results
    const res = await api('POST', `/tournaments/${tournamentId}/results`, {
      token: member2Token,
      body: { summary: 'Great tournament!', placements: [{ position: 1, name: 'Test Player', prize: '৳10,000' }] },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.tournament.status, 'Completed');
  });

  await t.test('notifications were created for member1', async () => {
    const n = await api('GET', '/notifications', { token: member1Token });
    assert.equal(n.status, 200);
    assert.ok(n.data.notifications.length >= 2);
  });
});
