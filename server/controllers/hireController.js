const HireRequest = require('../models/HireRequest');
const PlayerProfile = require('../models/PlayerProfile');
const Rating = require('../models/Rating');
const { ApiError, asyncHandler, isObjectId, parsePaging, pageMeta } = require('../utils/helpers');
const { notify } = require('../services/notify');
const { recomputeProfileStats } = require('../services/ranking');

const POPULATE = [
  { path: 'hirer', select: 'name email phone avatar' },
  { path: 'playerUser', select: 'name email phone avatar' },
  { path: 'playerProfile', select: 'playerName photo position sport district hireRate', populate: { path: 'sport', select: 'name slug category' } },
];

async function load(id) {
  if (!isObjectId(id)) throw new ApiError(404, 'Hire request not found');
  const hire = await HireRequest.findById(id);
  if (!hire) throw new ApiError(404, 'Hire request not found');
  return hire;
}
const done = (res, hire, message) =>
  HireRequest.populate(hire, POPULATE).then((h) => res.json({ success: true, hire: h, message }));

exports.create = asyncHandler(async (req, res) => {
  const v = req.valid;
  const profile = await PlayerProfile.findById(v.playerProfile);
  if (!profile || profile.status !== 'Approved') throw new ApiError(404, 'Player profile not found');
  if (String(profile.user) === String(req.user._id)) throw new ApiError(403, 'You cannot hire yourself');
  if (profile.availability === 'Unavailable') throw new ApiError(409, 'This player is currently unavailable for hire');
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (v.eventDate < today) throw new ApiError(422, 'Event date cannot be in the past');
  const dup = await HireRequest.exists({
    hirer: req.user._id, playerProfile: profile._id, eventDate: v.eventDate,
    status: { $in: ['Pending Admin', 'Sent to Player', 'Accepted'] },
  });
  if (dup) throw new ApiError(409, 'You already have an active request for this player on that date');
  const hire = await HireRequest.create({
    hirer: req.user._id, playerProfile: profile._id, playerUser: profile.user,
    eventName: v.eventName, eventDate: v.eventDate, location: v.location, offeredPayment: v.offeredPayment, details: v.details,
  });
  await notify(req.user._id, { type: 'hire', message: `Your hire request for ${profile.playerName} was submitted and is awaiting admin approval.`, link: '/dashboard.html#hires' });
  const User = require('../models/User');
  const admins = await User.find({ role: 'admin', status: 'active' }).select('_id');
  await Promise.all(admins.map((a) => notify(a._id, { type: 'hire', message: `New hire request: ${v.eventName} (${profile.playerName})`, link: '/admin.html#hires' })));
  res.status(201).json({ success: true, hire, message: 'Hire request submitted for admin approval' });
});

exports.sent = asyncHandler(async (req, res) => {
  const hires = await HireRequest.find({ hirer: req.user._id }).sort({ createdAt: -1 }).populate(POPULATE).lean();
  res.json({ success: true, hires });
});

exports.received = asyncHandler(async (req, res) => {
  // players only see requests after admin approval
  const hires = await HireRequest.find({ playerUser: req.user._id, status: { $ne: 'Pending Admin' } })
    .sort({ createdAt: -1 }).populate(POPULATE).lean();
  const visible = hires.filter((h) => !(h.status === 'Cancelled' && h.cancelledBy === 'admin'));
  res.json({ success: true, hires: visible });
});

/** Player accepts / declines an admin-approved request. */
exports.respond = asyncHandler(async (req, res) => {
  const hire = await load(req.params.id);
  if (String(hire.playerUser) !== String(req.user._id)) throw new ApiError(403, 'Only the hired player can respond to this request');
  if (hire.status !== 'Sent to Player') throw new ApiError(409, `This request is ${hire.status} and cannot be answered`);
  const { action, reason } = req.valid;
  hire.status = action === 'accept' ? 'Accepted' : 'Declined';
  if (action === 'decline') hire.reason = reason;
  await hire.save();
  await notify(hire.hirer, {
    type: 'hire',
    message: `${req.user.name} ${action === 'accept' ? 'accepted' : 'declined'} your hire request for "${hire.eventName}".`,
    link: '/dashboard.html#hires',
  });
  await done(res, hire, action === 'accept' ? 'Request accepted' : 'Request declined');
});

exports.cancel = asyncHandler(async (req, res) => {
  const hire = await load(req.params.id);
  if (String(hire.hirer) !== String(req.user._id)) throw new ApiError(403, 'Only the hirer can cancel this request');
  if (!['Pending Admin', 'Sent to Player', 'Accepted'].includes(hire.status)) throw new ApiError(409, `A ${hire.status} request cannot be cancelled`);
  const notifyPlayer = hire.status !== 'Pending Admin';
  hire.status = 'Cancelled';
  hire.cancelledBy = 'hirer';
  hire.reason = req.valid.reason;
  await hire.save();
  if (notifyPlayer) await notify(hire.playerUser, { type: 'hire', message: `The hire request for "${hire.eventName}" was cancelled by the hirer.`, link: '/dashboard.html#received' });
  await done(res, hire, 'Request cancelled');
});

/** Hirer (or admin) marks an accepted hire as completed after the event. */
exports.complete = asyncHandler(async (req, res) => {
  const hire = await load(req.params.id);
  const isHirer = String(hire.hirer) === String(req.user._id);
  if (!isHirer && req.user.role !== 'admin') throw new ApiError(403, 'Only the hirer or an admin can complete this hire');
  if (hire.status !== 'Accepted') throw new ApiError(409, 'Only accepted hires can be marked as completed');
  hire.status = 'Completed';
  hire.completedAt = new Date();
  await hire.save();
  await recomputeProfileStats(hire.playerProfile);
  await notify(hire.playerUser, { type: 'hire', message: `"${hire.eventName}" was marked as completed. The hirer can now rate you.`, link: '/dashboard.html#received' });
  await notify(hire.hirer, { type: 'hire', message: `"${hire.eventName}" is completed. Share a rating to help other hirers.`, link: '/dashboard.html#hires' });
  await done(res, hire, 'Hire marked as completed');
});

exports.rate = asyncHandler(async (req, res) => {
  const hire = await load(req.params.id);
  if (String(hire.hirer) !== String(req.user._id)) throw new ApiError(403, 'Only the hirer can rate this hire');
  if (hire.status !== 'Completed') throw new ApiError(409, 'Only completed hires can be rated');
  if (hire.rated || (await Rating.exists({ hireRequest: hire._id }))) throw new ApiError(409, 'You have already rated this hire');
  const { stars, review } = req.valid;
  const rating = await Rating.create({ hireRequest: hire._id, hirer: req.user._id, playerProfile: hire.playerProfile, stars, review });
  hire.rated = true;
  await hire.save();
  await recomputeProfileStats(hire.playerProfile);
  await notify(hire.playerUser, { type: 'rating', message: `${req.user.name} rated you ${stars}/5 for "${hire.eventName}".`, link: `/player.html?id=${hire.playerProfile}` });
  res.status(201).json({ success: true, rating, message: 'Thanks for your review' });
});

/** Report a review on one of my own profiles. */
exports.reportRating = asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, 'Review not found');
  const rating = await Rating.findById(req.params.id);
  if (!rating || rating.removed) throw new ApiError(404, 'Review not found');
  const profile = await PlayerProfile.findById(rating.playerProfile);
  if (!profile || String(profile.user) !== String(req.user._id)) throw new ApiError(403, 'You can only report reviews on your own profiles');
  rating.reported = true;
  rating.reportReason = req.valid.reason;
  await rating.save();
  res.json({ success: true, message: 'Review reported to moderators' });
});

exports.list = exports.sent;
exports.parsePaging = parsePaging;
exports.pageMeta = pageMeta;
