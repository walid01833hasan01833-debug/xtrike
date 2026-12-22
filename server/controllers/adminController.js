const User = require('../models/User');
const PlayerProfile = require('../models/PlayerProfile');
const HireRequest = require('../models/HireRequest');
const Tournament = require('../models/Tournament');
const Rating = require('../models/Rating');
const Registration = require('../models/Registration');
const Sport = require('../models/Sport');
const { phaseOf } = Tournament;
const { ApiError, asyncHandler, escapeRegex, isObjectId, parsePaging, pageMeta } = require('../utils/helpers');
const { notify, notifyMany } = require('../services/notify');
const { recomputeProfileStats } = require('../services/ranking');

const find = async (Model, id, label) => {
  if (!isObjectId(id)) throw new ApiError(404, `${label} not found`);
  const doc = await Model.findById(id);
  if (!doc) throw new ApiError(404, `${label} not found`);
  return doc;
};

/* --------------------------------- overview --------------------------------- */

exports.stats = asyncHandler(async (req, res) => {
  const [users, players, hires, tournaments, pPlayers, pHires, pTournaments, reported,
    profilesByCategory, hiresByStatus, tournamentsByStatus] = await Promise.all([
    User.countDocuments(),
    PlayerProfile.countDocuments({ status: 'Approved' }),
    HireRequest.countDocuments(),
    Tournament.countDocuments(),
    PlayerProfile.countDocuments({ status: 'Pending' }),
    HireRequest.countDocuments({ status: 'Pending Admin' }),
    Tournament.countDocuments({ status: 'Pending' }),
    Rating.countDocuments({ reported: true, removed: false }),
    PlayerProfile.aggregate([
      { $match: { status: 'Approved' } },
      { $lookup: { from: 'sports', localField: 'sport', foreignField: '_id', as: 's' } },
      { $unwind: '$s' },
      { $group: { _id: '$s.category', n: { $sum: 1 } } },
    ]),
    HireRequest.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    Tournament.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.n]));
  res.json({
    success: true,
    stats: {
      users, players, hires, tournaments,
      pending: { players: pPlayers, hires: pHires, tournaments: pTournaments, reviews: reported, total: pPlayers + pHires + pTournaments + reported },
      charts: { profilesByCategory: toMap(profilesByCategory), hiresByStatus: toMap(hiresByStatus), tournamentsByStatus: toMap(tournamentsByStatus) },
    },
  });
});

exports.activity = asyncHandler(async (req, res) => {
  const [users, profiles, hires, tournaments, ratings, regs] = await Promise.all([
    User.find().sort({ createdAt: -1 }).limit(6).select('name createdAt').lean(),
    PlayerProfile.find().sort({ createdAt: -1 }).limit(6).select('playerName status createdAt sport').populate('sport', 'name').lean(),
    HireRequest.find().sort({ createdAt: -1 }).limit(6).select('eventName status createdAt').lean(),
    Tournament.find().sort({ createdAt: -1 }).limit(6).select('name status createdAt').lean(),
    Rating.find().sort({ createdAt: -1 }).limit(6).select('stars createdAt').lean(),
    Registration.find().sort({ createdAt: -1 }).limit(6).select('type createdAt').populate('tournament', 'name').lean(),
  ]);
  const items = [
    ...users.map((u) => ({ icon: 'user-plus', text: `${u.name} joined XTRIKE`, at: u.createdAt })),
    ...profiles.map((p) => ({ icon: 'id-card', text: `${p.playerName} created a ${p.sport ? p.sport.name : ''} profile (${p.status})`, at: p.createdAt })),
    ...hires.map((h) => ({ icon: 'handshake', text: `Hire request "${h.eventName}" is ${h.status}`, at: h.createdAt })),
    ...tournaments.map((t) => ({ icon: 'trophy', text: `Tournament "${t.name}" is ${t.status}`, at: t.createdAt })),
    ...ratings.map((r) => ({ icon: 'star', text: `A ${r.stars}-star review was posted`, at: r.createdAt })),
    ...regs.map((r) => ({ icon: 'clipboard-list', text: `New ${r.type} registration for ${r.tournament ? r.tournament.name : 'a tournament'}`, at: r.createdAt })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 14);
  res.json({ success: true, activity: items });
});

/* ---------------------------------- players ---------------------------------- */

exports.players = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePaging(req.query, 15, 50);
  const filter = {};
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.q) filter.playerName = new RegExp(escapeRegex(String(req.query.q).slice(0, 60)), 'i');
  const [players, total] = await Promise.all([
    PlayerProfile.find(filter).sort({ status: 1, createdAt: -1 }).skip(skip).limit(limit)
      .populate('user', 'name email phone').populate('sport', 'name category').lean(),
    PlayerProfile.countDocuments(filter),
  ]);
  res.json({ success: true, players, ...pageMeta(total, page, limit) });
});

exports.reviewPlayer = asyncHandler(async (req, res) => {
  const p = await find(PlayerProfile, req.params.id, 'Profile');
  const { action, reason } = req.valid;
  if (action === 'reject' && !reason) throw new ApiError(422, 'Please provide a reason for rejection');
  p.status = action === 'approve' ? 'Approved' : 'Rejected';
  p.rejectionReason = action === 'reject' ? reason : undefined;
  if (action === 'reject') p.verified = false;
  await p.save();
  await notify(p.user, {
    type: 'profile',
    message: action === 'approve'
      ? 'Your player profile was approved and is now public.'
      : `Your player profile was rejected: ${reason}`,
    link: action === 'approve' ? `/player.html?id=${p._id}` : '/dashboard.html#profiles',
  });
  res.json({ success: true, player: p, message: `Profile ${p.status.toLowerCase()}` });
});

exports.verifyPlayer = asyncHandler(async (req, res) => {
  const p = await find(PlayerProfile, req.params.id, 'Profile');
  if (p.status !== 'Approved') throw new ApiError(409, 'Only approved profiles can be verified');
  p.verified = req.valid.verified;
  await p.save();
  if (p.verified) await notify(p.user, { type: 'profile', message: 'Congratulations! Your profile now has the Verified badge.', link: `/player.html?id=${p._id}` });
  res.json({ success: true, player: p, message: p.verified ? 'Verified badge assigned' : 'Verified badge removed' });
});

/* ------------------------------------ hires ------------------------------------ */

exports.hires = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePaging(req.query, 15, 50);
  const filter = req.query.status ? { status: String(req.query.status) } : {};
  const [hires, total] = await Promise.all([
    HireRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .populate('hirer', 'name email phone').populate('playerUser', 'name')
      .populate({ path: 'playerProfile', select: 'playerName sport', populate: { path: 'sport', select: 'name' } }).lean(),
    HireRequest.countDocuments(filter),
  ]);
  res.json({ success: true, hires, ...pageMeta(total, page, limit) });
});

exports.reviewHire = asyncHandler(async (req, res) => {
  const h = await find(HireRequest, req.params.id, 'Hire request');
  if (h.status !== 'Pending Admin') throw new ApiError(409, `This request is already ${h.status}`);
  const { action, reason } = req.valid;
  if (action === 'reject' && !reason) throw new ApiError(422, 'Please provide a reason for rejection');
  if (action === 'approve') {
    h.status = 'Sent to Player';
  } else {
    h.status = 'Cancelled';
    h.cancelledBy = 'admin';
    h.reason = reason;
  }
  await h.save();
  if (action === 'approve') {
    await notify(h.hirer, { type: 'hire', message: `Your hire request "${h.eventName}" was approved and sent to the player.`, link: '/dashboard.html#hires' });
    await notify(h.playerUser, { type: 'hire', message: `New hire request: "${h.eventName}". Review and respond.`, link: '/dashboard.html#received' });
  } else {
    await notify(h.hirer, { type: 'hire', message: `Your hire request "${h.eventName}" was rejected: ${reason}`, link: '/dashboard.html#hires' });
  }
  res.json({ success: true, hire: h, message: action === 'approve' ? 'Request sent to player' : 'Request rejected' });
});

/* --------------------------------- tournaments --------------------------------- */

exports.tournaments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePaging(req.query, 15, 50);
  const filter = req.query.status ? { status: String(req.query.status) } : {};
  const [rows, total] = await Promise.all([
    Tournament.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .populate('organizer', 'name email').populate('sport', 'name category').lean(),
    Tournament.countDocuments(filter),
  ]);
  res.json({ success: true, tournaments: rows.map((t) => ({ ...t, phase: phaseOf(t) })), ...pageMeta(total, page, limit) });
});

exports.reviewTournament = asyncHandler(async (req, res) => {
  const t = await find(Tournament, req.params.id, 'Tournament');
  if (t.status !== 'Pending') throw new ApiError(409, `This tournament is already ${t.status}`);
  const { action, reason } = req.valid;
  if (action === 'reject' && !reason) throw new ApiError(422, 'Please provide a reason for rejection');
  t.status = action === 'approve' ? 'Approved' : 'Rejected';
  t.rejectionReason = action === 'reject' ? reason : undefined;
  await t.save();
  if (action === 'approve') {
    await notify(t.organizer, { type: 'tournament', message: `"${t.name}" was approved and is now public. Registration is open.`, link: `/tournament.html?id=${t._id}` });
    const profiles = await PlayerProfile.find({ sport: t.sport, status: 'Approved' }).select('user').limit(500).lean();
    await notifyMany(profiles.map((p) => p.user).filter((u) => String(u) !== String(t.organizer)),
      { type: 'tournament', message: `New tournament: ${t.name}`, link: `/tournament.html?id=${t._id}` });
  } else {
    await notify(t.organizer, { type: 'tournament', message: `"${t.name}" was rejected: ${reason}`, link: '/dashboard.html#tournaments' });
  }
  res.json({ success: true, tournament: t, message: `Tournament ${t.status.toLowerCase()}` });
});

/* ----------------------------------- users ----------------------------------- */

exports.users = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePaging(req.query, 15, 50);
  const filter = {};
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q).slice(0, 60)), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  const ids = users.map((u) => u._id);
  const counts = await PlayerProfile.aggregate([{ $match: { user: { $in: ids } } }, { $group: { _id: '$user', n: { $sum: 1 } } }]);
  const byUser = Object.fromEntries(counts.map((c) => [c._id, c.n]));
  res.json({ success: true, users: users.map((u) => { delete u.password; return { ...u, profileCount: byUser[u._id] || 0 }; }), ...pageMeta(total, page, limit) });
});

exports.setUserStatus = asyncHandler(async (req, res) => {
  const u = await find(User, req.params.id, 'User');
  if (String(u._id) === String(req.user._id)) throw new ApiError(403, 'You cannot change your own account status');
  if (u.role === 'admin') throw new ApiError(403, 'Admin accounts cannot be suspended or banned here');
  const { status, reason } = req.valid;
  u.status = status;
  u.statusReason = status === 'active' ? undefined : reason;
  await u.save();
  res.json({ success: true, user: u, message: `User is now ${status}` });
});

/* ----------------------------------- reviews ----------------------------------- */

exports.ratings = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePaging(req.query, 15, 50);
  const filter = { removed: false };
  if (req.query.filter === 'reported') filter.reported = true;
  const [ratings, total] = await Promise.all([
    Rating.find(filter).sort({ reported: -1, createdAt: -1 }).skip(skip).limit(limit)
      .populate('hirer', 'name').populate({ path: 'playerProfile', select: 'playerName' }).lean(),
    Rating.countDocuments(filter),
  ]);
  res.json({ success: true, ratings, ...pageMeta(total, page, limit) });
});

exports.removeRating = asyncHandler(async (req, res) => {
  const r = await find(Rating, req.params.id, 'Review');
  r.removed = true;
  await r.save();
  await recomputeProfileStats(r.playerProfile);
  res.json({ success: true, message: 'Review removed and rankings recalculated' });
});

exports.dismissReport = asyncHandler(async (req, res) => {
  const r = await find(Rating, req.params.id, 'Review');
  r.reported = false;
  r.reportReason = undefined;
  await r.save();
  res.json({ success: true, message: 'Report dismissed' });
});

exports.sportsUsage = asyncHandler(async (req, res) => {
  const rows = await PlayerProfile.aggregate([{ $group: { _id: '$sport', players: { $sum: 1 } } }]);
  const sports = await Sport.find().select('_id').lean();
  res.json({ success: true, usage: Object.fromEntries(sports.map((s) => [s._id, (rows.find((r) => String(r._id) === String(s._id)) || {}).players || 0])) });
});
