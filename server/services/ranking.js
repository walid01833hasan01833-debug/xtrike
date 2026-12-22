/**
 * XTRIKE leaderboard ranking
 * --------------------------
 * The proposal asks for a weighted score of rating + completed hires but gives no formula,
 * so XTRIKE uses the following transparent one (documented in README):
 *
 *   bayes   = (n * avg + M * C) / (n + M)         -> rating smoothed toward a prior
 *   hireFac = min(1, ln(1 + hires) / ln(1 + H))    -> experience, saturating at H hires
 *   score   = 100 * ( 0.70 * bayes / 5  +  0.30 * hireFac )
 *
 *   n = number of (non-removed) ratings, avg = their mean stars, hires = completed hires
 *   C = 3.5 prior mean, M = 3 prior weight, H = 30 hires for the full experience credit
 *
 * Effect: one 5-star review scores ~60, while 30 hires at 4.5 average score ~92.
 */
const PlayerProfile = require('../models/PlayerProfile');
const Rating = require('../models/Rating');
const HireRequest = require('../models/HireRequest');

const PRIOR_MEAN = 3.5;
const PRIOR_WEIGHT = 3;
const HIRE_CAP = 30;
const W_RATING = 0.7;
const W_HIRES = 0.3;

function weightedScore(avg, n, hires) {
  if (!n && !hires) return 0;
  const bayes = (n * (avg || 0) + PRIOR_WEIGHT * PRIOR_MEAN) / (n + PRIOR_WEIGHT);
  const hireFac = Math.min(1, Math.log(1 + hires) / Math.log(1 + HIRE_CAP));
  return Math.round(100 * (W_RATING * (bayes / 5) + W_HIRES * hireFac) * 100) / 100;
}

/** Recompute and persist the denormalised stats on a player profile. */
async function recomputeProfileStats(profileId) {
  const [hires, agg] = await Promise.all([
    HireRequest.countDocuments({ playerProfile: profileId, status: 'Completed' }),
    Rating.aggregate([
      { $match: { playerProfile: profileId, removed: false } },
      { $group: { _id: null, avg: { $avg: '$stars' }, n: { $sum: 1 } } },
    ]),
  ]);
  const avg = agg[0] ? Math.round(agg[0].avg * 100) / 100 : 0;
  const n = agg[0] ? agg[0].n : 0;
  await PlayerProfile.updateOne(
    { _id: profileId },
    { avgRating: avg, ratingCount: n, completedHires: hires, rankScore: weightedScore(avg, n, hires) }
  );
}

/** Start of the current calendar month in Bangladesh time (UTC+6). */
function startOfMonthBD(now = new Date()) {
  const bd = new Date(now.getTime() + 6 * 3600 * 1000);
  return new Date(Date.UTC(bd.getUTCFullYear(), bd.getUTCMonth(), 1) - 6 * 3600 * 1000);
}

/**
 * Leaderboard rows. period: 'all' uses stored stats; 'month' recomputes from this
 * month's ratings and completed hires.
 */
async function buildLeaderboard({ sportIds, district, period = 'all', limit = 50 }) {
  const match = { status: 'Approved' };
  if (sportIds) match.sport = { $in: sportIds };
  if (district) match.district = district;

  const populate = [
    { path: 'user', select: 'name avatar' },
    { path: 'sport', select: 'name slug category' },
  ];

  if (period !== 'month') {
    match.$or = [{ ratingCount: { $gt: 0 } }, { completedHires: { $gt: 0 } }];
    const rows = await PlayerProfile.find(match).sort({ rankScore: -1, completedHires: -1, avgRating: -1 }).limit(limit).populate(populate).lean();
    return rows.map((p, i) => ({
      rank: i + 1, profile: p, score: p.rankScore, avgRating: p.avgRating, ratingCount: p.ratingCount, completedHires: p.completedHires,
    }));
  }

  const since = startOfMonthBD();
  const profiles = await PlayerProfile.find(match).select('_id').lean();
  const ids = profiles.map((p) => p._id);
  const [ratings, hires] = await Promise.all([
    Rating.aggregate([
      { $match: { playerProfile: { $in: ids }, removed: false, createdAt: { $gte: since } } },
      { $group: { _id: '$playerProfile', avg: { $avg: '$stars' }, n: { $sum: 1 } } },
    ]),
    HireRequest.aggregate([
      { $match: { playerProfile: { $in: ids }, status: 'Completed', completedAt: { $gte: since } } },
      { $group: { _id: '$playerProfile', n: { $sum: 1 } } },
    ]),
  ]);
  const stats = new Map();
  ratings.forEach((r) => stats.set(String(r._id), { avg: r.avg, n: r.n, hires: 0 }));
  hires.forEach((h) => {
    const s = stats.get(String(h._id)) || { avg: 0, n: 0, hires: 0 };
    s.hires = h.n;
    stats.set(String(h._id), s);
  });
  const scored = [...stats.entries()]
    .map(([id, s]) => ({ id, ...s, score: weightedScore(s.avg, s.n, s.hires) }))
    .sort((a, b) => b.score - a.score || b.hires - a.hires)
    .slice(0, limit);
  const docs = await PlayerProfile.find({ _id: { $in: scored.map((s) => s.id) } }).populate(populate).lean();
  const byId = new Map(docs.map((d) => [String(d._id), d]));
  return scored.map((s, i) => ({
    rank: i + 1,
    profile: byId.get(s.id),
    score: s.score,
    avgRating: Math.round((s.avg || 0) * 100) / 100,
    ratingCount: s.n,
    completedHires: s.hires,
  }));
}

module.exports = { weightedScore, recomputeProfileStats, buildLeaderboard, startOfMonthBD, constants: { PRIOR_MEAN, PRIOR_WEIGHT, HIRE_CAP, W_RATING, W_HIRES } };
