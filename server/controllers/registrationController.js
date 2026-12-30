const Team = require('../models/Team');
const Sport = require('../models/Sport');
const Tournament = require('../models/Tournament');
const Registration = require('../models/Registration');
const PlayerProfile = require('../models/PlayerProfile');
const { phaseOf } = Tournament;
const { ApiError, asyncHandler, isObjectId } = require('../utils/helpers');
const { notify } = require('../services/notify');
const { resolveSport } = require('../services/defaultSports');

/* ------------------------------ Teams / squads ------------------------------ */

function cleanMembers(raw) {
  let list = raw;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { list = []; } }
  if (!Array.isArray(list)) return [];
  return list.slice(0, 30).map((m) => ({
    name: String((m && m.name) || '').trim().slice(0, 80),
    role: String((m && m.role) || '').trim().slice(0, 40),
    inGameId: String((m && m.inGameId) || '').trim().slice(0, 60),
    phone: String((m && m.phone) || '').trim().slice(0, 20),
  })).filter((m) => m.name);
}

const POP = { path: 'sport', select: 'name slug category' };

exports.myTeams = asyncHandler(async (req, res) => {
  const teams = await Team.find({ captain: req.user._id }).sort({ createdAt: -1 }).populate(POP).lean();
  res.json({ success: true, teams });
});

exports.createTeam = asyncHandler(async (req, res) => {
  const sport = await resolveSport(req.valid.sport);
  if (!sport || !sport.active) throw new ApiError(404, 'Sport not found');
  const team = await Team.create({
    name: req.valid.name, sport: sport._id, captain: req.user._id,
    type: sport.category === 'Esports' ? 'squad' : 'team',
    members: cleanMembers(req.body.members),
  });
  res.status(201).json({ success: true, team });
});

async function ownTeam(req) {
  if (!isObjectId(req.params.id)) throw new ApiError(404, 'Team not found');
  const team = await Team.findById(req.params.id);
  if (!team) throw new ApiError(404, 'Team not found');
  if (String(team.captain) !== String(req.user._id)) throw new ApiError(403, 'Only the captain can manage this team');
  return team;
}

exports.updateTeam = asyncHandler(async (req, res) => {
  const team = await ownTeam(req);
  if (req.valid.name) team.name = req.valid.name;
  if (req.body.members !== undefined) team.members = cleanMembers(req.body.members);
  await team.save();
  res.json({ success: true, team });
});

exports.deleteTeam = asyncHandler(async (req, res) => {
  const team = await ownTeam(req);
  if (await Registration.exists({ team: team._id, status: { $in: ['Pending', 'Accepted'] } })) {
    throw new ApiError(409, 'This team has active tournament registrations');
  }
  await team.deleteOne();
  res.json({ success: true });
});

/* ------------------------------ Registrations ------------------------------ */

exports.register = asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, 'Tournament not found');
  const t = await Tournament.findById(req.params.id).populate('sport', 'category name');
  if (!t) throw new ApiError(404, 'Tournament not found');
  if (phaseOf(t) !== 'Registration Open') throw new ApiError(409, 'Registration is not open for this tournament');
  const { type, playerProfile, team, note } = req.valid;
  const isEsports = t.sport.category === 'Esports';
  let entryKey;
  const doc = { tournament: t._id, registrant: req.user._id, type, note, status: 'Pending' };

  if (type === 'player') {
    if (!playerProfile) throw new ApiError(422, 'Select one of your player profiles');
    const p = await PlayerProfile.findById(playerProfile);
    if (!p || String(p.user) !== String(req.user._id)) throw new ApiError(403, 'That is not your player profile');
    if (p.status !== 'Approved') throw new ApiError(409, 'Your profile must be approved before you can register');
    if (String(p.sport) !== String(t.sport._id)) throw new ApiError(422, `This tournament is for ${t.sport.name}. Use a ${t.sport.name} profile.`);
    doc.playerProfile = p._id;
    entryKey = `player:${p._id}`;
  } else {
    if (type === 'team' && isEsports) throw new ApiError(422, 'Esports tournaments accept squads, not teams');
    if (type === 'squad' && !isEsports) throw new ApiError(422, 'Squad registration is only for esports tournaments');
    if (!team) throw new ApiError(422, `Select one of your ${type}s`);
    const tm = await Team.findById(team);
    if (!tm || String(tm.captain) !== String(req.user._id)) throw new ApiError(403, 'That is not your team');
    if (String(tm.sport) !== String(t.sport._id)) throw new ApiError(422, `This ${type} was created for a different sport`);
    doc.team = tm._id;
    entryKey = `team:${tm._id}`;
  }
  const reg = await Registration.create({ ...doc, entryKey });
  await notify(t.organizer, { type: 'registration', message: `New ${type} registration for ${t.name}.`, link: '/dashboard.html#tournaments' });
  await notify(req.user._id, { type: 'registration', message: `Your registration for ${t.name} was sent to the organizer.`, link: '/dashboard.html#registrations' });
  res.status(201).json({ success: true, registration: reg, message: 'Registration submitted. The organizer will review it.' });
});

exports.mine = asyncHandler(async (req, res) => {
  const regs = await Registration.find({ registrant: req.user._id }).sort({ createdAt: -1 })
    .populate({ path: 'tournament', select: 'name banner startDate status sport', populate: { path: 'sport', select: 'name category' } })
    .populate({ path: 'playerProfile', select: 'playerName' })
    .populate({ path: 'team', select: 'name type' }).lean();
  res.json({ success: true, registrations: regs });
});

exports.decide = asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, 'Registration not found');
  const reg = await Registration.findById(req.params.id);
  if (!reg) throw new ApiError(404, 'Registration not found');
  const t = await Tournament.findById(reg.tournament);
  if (String(t.organizer) !== String(req.user._id)) throw new ApiError(403, 'Only the organizer can review registrations');
  if (t.status === 'Completed') throw new ApiError(409, 'This tournament is already completed');
  const { action, reason } = req.valid;
  const target = action === 'accept' ? 'Accepted' : 'Rejected';
  if (reg.status === target) throw new ApiError(409, `Registration is already ${target.toLowerCase()}`);

  if (target === 'Accepted') {
    const upd = await Tournament.findOneAndUpdate(
      { _id: t._id, $expr: { $lt: ['$acceptedCount', '$slots'] } }, { $inc: { acceptedCount: 1 } }, { new: true }
    );
    if (!upd) throw new ApiError(409, 'All slots are already filled');
  } else if (reg.status === 'Accepted') {
    await Tournament.updateOne({ _id: t._id, acceptedCount: { $gt: 0 } }, { $inc: { acceptedCount: -1 } });
  }
  reg.status = target;
  reg.reason = target === 'Rejected' ? reason : undefined;
  await reg.save();
  await notify(reg.registrant, {
    type: 'registration',
    message: `Your registration for ${t.name} was ${target.toLowerCase()}${reason && target === 'Rejected' ? `: ${reason}` : ''}.`,
    link: `/tournament.html?id=${t._id}`,
  });
  res.json({ success: true, registration: reg, message: `Registration ${target.toLowerCase()}` });
});

exports.withdraw = asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, 'Registration not found');
  const reg = await Registration.findById(req.params.id);
  if (!reg || String(reg.registrant) !== String(req.user._id)) throw new ApiError(404, 'Registration not found');
  if (reg.status === 'Accepted') {
    await Tournament.updateOne({ _id: reg.tournament, acceptedCount: { $gt: 0 } }, { $inc: { acceptedCount: -1 } });
  }
  await reg.deleteOne();
  res.json({ success: true });
});
