const PlayerProfile = require('../models/PlayerProfile');
const Sport = require('../models/Sport');
const Rating = require('../models/Rating');
const { ApiError, asyncHandler, escapeRegex, isObjectId, parsePaging, pageMeta } = require('../utils/helpers');
const { CATEGORIES } = require('../utils/constants');
const { notify } = require('../services/notify');
const { deleteAsset } = require('../services/cloudinary');
const { resolveSport } = require('../services/defaultSports');

const POPULATE = [
  { path: 'user', select: 'name avatar district' },
  { path: 'sport', select: 'name slug category positions fields' },
];

async function sportIdsFor({ category, sport }) {
  if (sport) {
    const s = isObjectId(sport) ? await Sport.findById(sport) : await Sport.findOne({ slug: String(sport).toLowerCase() });
    return s ? [s._id] : [];
  }
  if (category) {
    const cat = CATEGORIES.find((c) => c.toLowerCase() === String(category).toLowerCase());
    if (!cat) return [];
    return (await Sport.find({ category: cat, active: true }).select('_id')).map((s) => s._id);
  }
  return null;
}

const SORTS = {
  top: { rankScore: -1, completedHires: -1 },
  rating: { avgRating: -1, ratingCount: -1 },
  hires: { completedHires: -1, avgRating: -1 },
  rateLow: { hireRate: 1 },
  rateHigh: { hireRate: -1 },
  newest: { createdAt: -1 },
};

exports.list = asyncHandler(async (req, res) => {
  const q = req.query;
  const filter = { status: 'Approved' };
  const ids = await sportIdsFor(q);
  if (ids) filter.sport = { $in: ids };
  if (q.country) filter.country = String(q.country);
  if (q.district) filter.district = String(q.district);
  if (q.position) filter.position = String(q.position);
  if (q.availability) filter.availability = String(q.availability);
  if (q.verified === '1') filter.verified = true;
  if (q.minRating) filter.avgRating = { $gte: Number(q.minRating) || 0 };
  if (q.minRate || q.maxRate) {
    filter.hireRate = {};
    if (q.minRate) filter.hireRate.$gte = Number(q.minRate) || 0;
    if (q.maxRate) filter.hireRate.$lte = Number(q.maxRate) || 0;
  }
  if (q.q) {
    const rx = new RegExp(escapeRegex(String(q.q).slice(0, 60)), 'i');
    filter.$or = [{ playerName: rx }, { position: rx }, { inGameId: rx }, { district: rx }];
  }
  const { page, limit, skip } = parsePaging(q, 12, 48);
  const sort = SORTS[q.sort] || SORTS.top;
  const [players, total] = await Promise.all([
    PlayerProfile.find(filter).sort(sort).skip(skip).limit(limit).populate(POPULATE).lean(),
    PlayerProfile.countDocuments(filter),
  ]);
  res.json({ success: true, players, ...pageMeta(total, page, limit) });
});

exports.featured = asyncHandler(async (req, res) => {
  const filter = { status: 'Approved', verified: true };
  const ids = await sportIdsFor(req.query);
  if (ids) filter.sport = { $in: ids };
  const limit = Math.min(12, Number(req.query.limit) || 8);
  let players = await PlayerProfile.find(filter).sort({ rankScore: -1 }).limit(limit).populate(POPULATE).lean();
  if (players.length < limit) {
    const rest = { status: 'Approved', _id: { $nin: players.map((p) => p._id) } };
    if (ids) rest.sport = { $in: ids };
    players = players.concat(await PlayerProfile.find(rest).sort({ rankScore: -1, createdAt: -1 }).limit(limit - players.length).populate(POPULATE).lean());
  }
  res.json({ success: true, players });
});

exports.topRated = asyncHandler(async (req, res) => {
  const filter = { status: 'Approved', ratingCount: { $gt: 0 } };
  const ids = await sportIdsFor(req.query);
  if (ids) filter.sport = { $in: ids };
  const players = await PlayerProfile.find(filter).sort({ rankScore: -1 }).limit(Math.min(12, Number(req.query.limit) || 8)).populate(POPULATE).lean();
  res.json({ success: true, players });
});

exports.mine = asyncHandler(async (req, res) => {
  const players = await PlayerProfile.find({ user: req.user._id }).sort({ createdAt: -1 }).populate(POPULATE).lean();
  res.json({ success: true, players });
});

exports.get = asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, 'Player profile not found');
  const p = await PlayerProfile.findById(req.params.id).populate(POPULATE).lean();
  if (!p) throw new ApiError(404, 'Player profile not found');
  const isOwner = req.user && String(p.user._id) === String(req.user._id);
  const isAdmin = req.user && req.user.role === 'admin';
  if (p.status !== 'Approved' && !isOwner && !isAdmin) throw new ApiError(404, 'Player profile not found');
  const reviews = await Rating.find({ playerProfile: p._id, removed: false })
    .sort({ createdAt: -1 }).limit(30).populate({ path: 'hirer', select: 'name avatar' }).lean();
  res.json({ success: true, player: p, reviews, canEdit: !!(isOwner || isAdmin), isOwner: !!isOwner });
});

/** Validates sport-specific input and builds the writable profile fields. */
async function buildFields(req, sport) {
  const v = req.valid;
  if (sport.positions.length && v.position && !sport.positions.includes(v.position)) {
    throw new ApiError(422, `Position must be one of: ${sport.positions.join(', ')}`);
  }
  if (sport.category === 'Esports' && !v.inGameId) throw new ApiError(422, 'In-game ID is required for esports profiles');
  let raw = {};
  if (req.body.details) {
    try { raw = typeof req.body.details === 'string' ? JSON.parse(req.body.details) : req.body.details; } catch { raw = {}; }
  }
  const details = {};
  for (const f of sport.fields) {
    const val = raw && typeof raw[f.key] === 'string' ? raw[f.key].trim().slice(0, 60) : '';
    if (!val) continue;
    if (f.type === 'select' && !f.options.includes(val)) throw new ApiError(422, `${f.label} has an invalid option`);
    details[f.key] = val;
  }
  const out = {
    position: v.position, experience: v.experience, country: v.country || 'Bangladesh', district: v.district, availability: v.availability,
    hireRate: v.hireRate, bio: v.bio, details,
    inGameId: sport.category === 'Esports' ? v.inGameId : undefined,
    inGameRank: sport.category === 'Esports' ? v.inGameRank : undefined,
  };
  if (req.uploadedPath) {
    out.photo = req.uploadedPath;
    out.photoPublicId = req.uploadedPublicId;
  }
  return out;
}

exports.create = asyncHandler(async (req, res) => {
  if (!req.user.phone || !req.user.district) {
    throw new ApiError(422, 'Please add your phone number and district in Edit Profile before creating a player profile');
  }
  const sport = await resolveSport(req.valid.sport);
  if (!sport || !sport.active) throw new ApiError(404, 'Sport not found');
  if (await PlayerProfile.exists({ user: req.user._id, sport: sport._id })) {
    throw new ApiError(409, `You already have a ${sport.name} profile. Edit it instead.`);
  }
  const fields = await buildFields(req, sport);
  const profile = await PlayerProfile.create({ ...fields, user: req.user._id, sport: sport._id, playerName: req.user.name, status: 'Pending' });
  res.status(201).json({ success: true, player: profile, message: 'Profile submitted for admin approval' });
});

exports.update = asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, 'Player profile not found');
  const profile = await PlayerProfile.findById(req.params.id);
  if (!profile) throw new ApiError(404, 'Player profile not found');
  if (String(profile.user) !== String(req.user._id)) throw new ApiError(403, 'You can only edit your own profiles');
  const sport = await Sport.findById(profile.sport);
  const oldPhoto = profile.photo;
  const oldPublicId = profile.photoPublicId;
  const fields = await buildFields(req, sport);
  Object.entries(fields).forEach(([k, val]) => { if (val !== undefined) profile[k] = val; });
  if (sport.category !== 'Esports') { profile.inGameId = undefined; profile.inGameRank = undefined; }
  profile.markModified('details');
  let message = 'Profile updated';
  if (profile.status === 'Rejected') {
    profile.status = 'Pending';
    profile.rejectionReason = undefined;
    message = 'Profile resubmitted for approval';
  }
  await profile.save();
  if (req.uploadedPath && (oldPublicId || oldPhoto)) await deleteAsset(oldPublicId, oldPhoto);
  res.json({ success: true, player: profile, message });
});

exports.remove = asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, 'Player profile not found');
  const profile = await PlayerProfile.findById(req.params.id);
  if (!profile) throw new ApiError(404, 'Player profile not found');
  if (String(profile.user) !== String(req.user._id)) throw new ApiError(403, 'You can only delete your own profiles');
  const HireRequest = require('../models/HireRequest');
  const active = await HireRequest.exists({ playerProfile: profile._id, status: { $in: ['Pending Admin', 'Sent to Player', 'Accepted'] } });
  if (active) throw new ApiError(409, 'This profile has active hire requests. Resolve them before deleting.');
  if (profile.completedHires > 0) throw new ApiError(409, 'Profiles with completed hires cannot be deleted. Set availability to Unavailable instead.');
  await deleteAsset(profile.photoPublicId, profile.photo);
  await profile.deleteOne();
  res.json({ success: true });
});

exports.notifyOwner = notify;
