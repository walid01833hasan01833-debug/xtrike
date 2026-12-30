const Tournament = require('../models/Tournament');
const { phaseOf, withPhase } = Tournament;
const Sport = require('../models/Sport');
const Registration = require('../models/Registration');
const PlayerProfile = require('../models/PlayerProfile');
const User = require('../models/User');
const { ApiError, asyncHandler, escapeRegex, isObjectId, parsePaging, pageMeta } = require('../utils/helpers');
const { CATEGORIES } = require('../utils/constants');
const { notify, notifyMany } = require('../services/notify');
const { deleteAsset } = require('../services/cloudinary');
const { resolveSport } = require('../services/defaultSports');

const POPULATE = [
  { path: 'sport', select: 'name slug category' },
  { path: 'organizer', select: 'name avatar' },
];
const PUBLIC_STATUSES = ['Approved', 'Live', 'Completed'];

async function sportIdsFor({ category, sport }) {
  if (sport) {
    const s = isObjectId(sport) ? await Sport.findById(sport) : await Sport.findOne({ slug: String(sport).toLowerCase() });
    return s ? [s._id] : [];
  }
  if (category) {
    const cat = CATEGORIES.find((c) => c.toLowerCase() === String(category).toLowerCase());
    if (!cat) return [];
    return (await Sport.find({ category: cat }).select('_id')).map((s) => s._id);
  }
  return null;
}

exports.list = asyncHandler(async (req, res) => {
  const q = req.query;
  const now = new Date();
  const filter = { status: { $in: PUBLIC_STATUSES } };
  const and = [];
  const ids = await sportIdsFor(q);
  if (ids) filter.sport = { $in: ids };
  if (q.country) filter.country = String(q.country);
  if (q.district) filter.district = String(q.district);
  if (q.from || q.to) {
    filter.startDate = {};
    if (q.from && !Number.isNaN(Date.parse(q.from))) filter.startDate.$gte = new Date(q.from);
    if (q.to && !Number.isNaN(Date.parse(q.to))) filter.startDate.$lte = new Date(`${q.to}T23:59:59.999Z`);
  }
  if (q.fee === 'free') filter.entryFee = 0;
  else if (q.fee === 'paid') filter.entryFee = { $gt: 0 };
  else if (q.maxFee) filter.entryFee = { $lte: Number(q.maxFee) || 0 };
  if (q.q) filter.name = new RegExp(escapeRegex(String(q.q).slice(0, 60)), 'i');

  switch (q.phase) {
    case 'open':
      filter.status = 'Approved';
      filter.registrationDeadline = { $gte: now };
      and.push({ $expr: { $lt: ['$acceptedCount', '$slots'] } });
      break;
    case 'upcoming':
      filter.status = 'Approved';
      filter.startDate = { ...(filter.startDate || {}), $gt: now };
      break;
    case 'live':
      and.push({ $or: [{ status: 'Live' }, { status: 'Approved', startDate: { $lte: now }, endDate: { $gte: now } }] });
      break;
    case 'completed':
      filter.status = 'Completed';
      break;
    default:
  }
  if (and.length) filter.$and = and;

  const { page, limit, skip } = parsePaging(q, 9, 36);
  const sort = q.sort === 'newest' ? { createdAt: -1 } : q.phase === 'completed' ? { endDate: -1 } : { startDate: 1 };
  const [rows, total] = await Promise.all([
    Tournament.find(filter).sort(sort).skip(skip).limit(limit).populate(POPULATE).lean(),
    Tournament.countDocuments(filter),
  ]);
  res.json({ success: true, tournaments: rows.map((t) => ({ ...t, phase: phaseOf(t) })), ...pageMeta(total, page, limit) });
});

exports.mine = asyncHandler(async (req, res) => {
  const rows = await Tournament.find({ organizer: req.user._id }).sort({ createdAt: -1 }).populate(POPULATE).lean();
  const counts = await Registration.aggregate([
    { $match: { tournament: { $in: rows.map((r) => r._id) } } },
    { $group: { _id: { t: '$tournament', s: '$status' }, n: { $sum: 1 } } },
  ]);
  const byT = {};
  counts.forEach((c) => { (byT[c._id.t] = byT[c._id.t] || {})[c._id.s] = c.n; });
  res.json({ success: true, tournaments: rows.map((t) => ({ ...t, phase: phaseOf(t), registrationCounts: byT[t._id] || {} })) });
});

exports.get = asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, 'Tournament not found');
  const t = await Tournament.findById(req.params.id).populate(POPULATE).lean();
  if (!t) throw new ApiError(404, 'Tournament not found');
  const isOrganizer = req.user && String(t.organizer._id) === String(req.user._id);
  const isAdmin = req.user && req.user.role === 'admin';
  if (!PUBLIC_STATUSES.includes(t.status) && !isOrganizer && !isAdmin) throw new ApiError(404, 'Tournament not found');
  const participants = await Registration.find({ tournament: t._id, status: 'Accepted' })
    .populate({ path: 'playerProfile', select: 'playerName photo district' })
    .populate({ path: 'team', select: 'name type members' }).lean();
  let myRegistrations = [];
  if (req.user) myRegistrations = await Registration.find({ tournament: t._id, registrant: req.user._id }).select('status type').lean();
  res.json({
    success: true,
    tournament: { ...t, phase: phaseOf(t) },
    participants: participants.map((r) => ({
      _id: r._id, type: r.type,
      name: r.type === 'player' ? r.playerProfile && r.playerProfile.playerName : r.team && r.team.name,
      photo: r.playerProfile && r.playerProfile.photo,
      size: r.team ? r.team.members.length : undefined,
    })),
    myRegistrations,
    isOrganizer: !!isOrganizer,
  });
});

function checkDates(v) {
  if (v.endDate < v.startDate) throw new ApiError(422, 'End date cannot be before the start date');
  if (v.registrationDeadline > v.endDate) throw new ApiError(422, 'Registration deadline must be before the tournament ends');
  if (v.mode === 'Venue' && !v.venue) throw new ApiError(422, 'Venue is required for in-person tournaments');
  if (v.mode === 'Venue' && !v.district) throw new ApiError(422, 'District is required for in-person tournaments');
}

exports.create = asyncHandler(async (req, res) => {
  if (!req.user.phone || !req.user.district) {
    throw new ApiError(422, 'Please add your phone number and district in Edit Profile before hosting a tournament');
  }
  const v = req.valid;
  const sport = await resolveSport(v.sport);
  if (!sport || !sport.active) throw new ApiError(404, 'Sport not found');
  checkDates(v);
  if (v.registrationDeadline < new Date()) throw new ApiError(422, 'Registration deadline must be in the future');
  const t = await Tournament.create({
    ...v, sport: sport._id, organizer: req.user._id, status: 'Pending',
    district: v.mode === 'Online' ? undefined : v.district,
    venue: v.mode === 'Online' ? 'Online' : v.venue,
    banner: req.uploadedPath,
    bannerPublicId: req.uploadedPublicId,
  });
  const admins = await User.find({ role: 'admin', status: 'active' }).select('_id');
  await notifyMany(admins.map((a) => a._id), { type: 'tournament', message: `New tournament awaiting approval: ${t.name}`, link: '/admin.html#tournaments' });
  await notify(req.user._id, { type: 'tournament', message: `"${t.name}" was submitted and is awaiting admin approval.`, link: '/dashboard.html#tournaments' });
  res.status(201).json({ success: true, tournament: withPhase(t), message: 'Tournament submitted for admin approval' });
});

async function ownTournament(req) {
  if (!isObjectId(req.params.id)) throw new ApiError(404, 'Tournament not found');
  const t = await Tournament.findById(req.params.id);
  if (!t) throw new ApiError(404, 'Tournament not found');
  if (String(t.organizer) !== String(req.user._id)) throw new ApiError(403, 'Only the organizer can do that');
  return t;
}

exports.update = asyncHandler(async (req, res) => {
  const t = await ownTournament(req);
  if (!['Pending', 'Rejected'].includes(t.status)) throw new ApiError(409, 'Only pending or rejected tournaments can be edited');
  const v = req.valid;
  checkDates(v);
  const { sport, ...rest } = v;
  Object.assign(t, rest, { district: v.mode === 'Online' ? undefined : v.district, venue: v.mode === 'Online' ? 'Online' : v.venue });
  const oldBanner = t.banner;
  const oldPublicId = t.bannerPublicId;
  if (req.uploadedPath) {
    t.banner = req.uploadedPath;
    t.bannerPublicId = req.uploadedPublicId;
  }
  let message = 'Tournament updated';
  if (t.status === 'Rejected') { t.status = 'Pending'; t.rejectionReason = undefined; message = 'Tournament resubmitted for approval'; }
  await t.save();
  if (req.uploadedPath && (oldPublicId || oldBanner)) await deleteAsset(oldPublicId, oldBanner);
  res.json({ success: true, tournament: withPhase(t), message });
});

/** Organizer moves an approved tournament to Live. */
exports.start = asyncHandler(async (req, res) => {
  const t = await ownTournament(req);
  if (t.status !== 'Approved') throw new ApiError(409, 'Only approved tournaments can be started');
  t.status = 'Live';
  await t.save();
  const regs = await Registration.find({ tournament: t._id, status: 'Accepted' }).select('registrant');
  await notifyMany(regs.map((r) => r.registrant), { type: 'tournament', message: `${t.name} is now live!`, link: `/tournament.html?id=${t._id}` });
  res.json({ success: true, tournament: withPhase(t), message: 'Tournament is now live' });
});

exports.publishResults = asyncHandler(async (req, res) => {
  const t = await ownTournament(req);
  if (!['Approved', 'Live'].includes(t.status)) throw new ApiError(409, 'Results can only be published for approved or live tournaments');
  const { summary } = req.valid;
  let placements = [];
  try {
    const raw = typeof req.body.placements === 'string' ? JSON.parse(req.body.placements) : req.body.placements;
    placements = (Array.isArray(raw) ? raw : []).slice(0, 10).map((p, i) => ({
      position: Number(p.position) || i + 1,
      name: String(p.name || '').trim().slice(0, 80),
      prize: String(p.prize || '').trim().slice(0, 60),
    })).filter((p) => p.name);
  } catch { placements = []; }
  if (!placements.length) throw new ApiError(422, 'Add at least one placement (e.g. 1st place winner)');
  t.results = { summary, placements, publishedAt: new Date() };
  t.status = 'Completed';
  await t.save();
  const regs = await Registration.find({ tournament: t._id, status: 'Accepted' }).select('registrant');
  await notifyMany(regs.map((r) => r.registrant), { type: 'tournament', message: `Results are out for ${t.name}.`, link: `/tournament.html?id=${t._id}` });
  res.json({ success: true, tournament: withPhase(t), message: 'Results published. Tournament completed.' });
});

exports.registrations = asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, 'Tournament not found');
  const t = await Tournament.findById(req.params.id);
  if (!t) throw new ApiError(404, 'Tournament not found');
  if (String(t.organizer) !== String(req.user._id) && req.user.role !== 'admin') throw new ApiError(403, 'Only the organizer can view registrations');
  const registrations = await Registration.find({ tournament: t._id }).sort({ createdAt: -1 })
    .populate({ path: 'registrant', select: 'name email phone' })
    .populate({ path: 'playerProfile', select: 'playerName photo district position inGameId inGameRank' })
    .populate({ path: 'team', select: 'name type members' }).lean();
  res.json({ success: true, registrations, tournament: { _id: t._id, name: t.name, slots: t.slots, acceptedCount: t.acceptedCount } });
});

exports.PUBLIC_STATUSES = PUBLIC_STATUSES;
exports.relevantPlayerUsers = async (sportId) =>
  (await PlayerProfile.find({ sport: sportId, status: 'Approved' }).select('user').limit(500).lean()).map((p) => p.user);
