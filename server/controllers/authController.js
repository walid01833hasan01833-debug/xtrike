const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { jwtSecret, jwtExpiresIn, cookieSecure, cookieSameSite } = require('../config/env');
const { COOKIE } = require('../middleware/auth');
const { ApiError, asyncHandler } = require('../utils/helpers');
const PlayerProfile = require('../models/PlayerProfile');
const Tournament = require('../models/Tournament');
const Notification = require('../models/Notification');
const { deleteAsset } = require('../services/cloudinary');

const cookieOpts = () => ({
  httpOnly: true,
  sameSite: cookieSameSite,
  secure: cookieSameSite === 'none' ? true : cookieSecure,
  maxAge: 7 * 24 * 3600 * 1000,
  path: '/',
});

function issue(res, user) {
  const token = jwt.sign({ sub: String(user._id), role: user.role }, jwtSecret, { expiresIn: jwtExpiresIn });
  res.cookie(COOKIE, token, cookieOpts());
  return token;
}

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, district } = req.valid;
  if (await User.exists({ email })) throw new ApiError(409, 'An account with this email already exists');
  const hash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email, password: hash, phone, district, role: 'member' });
  const token = issue(res, user);
  res.status(201).json({ success: true, user, token });
});

// Pre-computed dummy hash so unknown emails take as long as wrong passwords (timing safety)
const DUMMY = bcrypt.hashSync('xtrike-dummy-password', 12);

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.valid;
  const user = await User.findOne({ email }).select('+password');
  const ok = await bcrypt.compare(password, user ? user.password : DUMMY);
  if (!user || !ok) throw new ApiError(401, 'Incorrect email or password');
  if (user.status !== 'active') {
    throw new ApiError(403, `Your account is ${user.status}${user.statusReason ? `: ${user.statusReason}` : ''}`);
  }
  const token = issue(res, user);
  res.json({ success: true, user, token });
});

exports.logout = (req, res) => {
  res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined });
  res.json({ success: true });
};

exports.me = (req, res) => res.json({ success: true, user: req.user });

exports.updateMe = asyncHandler(async (req, res) => {
  const { name, phone, district } = req.valid;
  if (name !== undefined) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  if (district !== undefined) req.user.district = district;
  if (req.uploadedPath) {
    const oldUrl = req.user.avatar;
    const oldPublicId = req.user.avatarPublicId;
    req.user.avatar = req.uploadedPath;
    req.user.avatarPublicId = req.uploadedPublicId;
    await req.user.save();
    if (oldPublicId || oldUrl) await deleteAsset(oldPublicId, oldUrl);
  } else {
    await req.user.save();
  }
  if (name !== undefined) await PlayerProfile.updateMany({ user: req.user._id }, { playerName: name });
  res.json({ success: true, user: req.user });
});

exports.deleteMe = asyncHandler(async (req, res) => {
  const user = req.user;
  const profiles = await PlayerProfile.find({ user: user._id }).select('photo photoPublicId').lean();
  const tournaments = await Tournament.find({ organizer: user._id }).select('banner bannerPublicId').lean();

  await Promise.all([
    deleteAsset(user.avatarPublicId, user.avatar),
    ...profiles.map((p) => deleteAsset(p.photoPublicId, p.photo)),
    ...tournaments.map((t) => deleteAsset(t.bannerPublicId, t.banner)),
  ]);

  await Promise.all([
    PlayerProfile.deleteMany({ user: user._id }),
    Notification.deleteMany({ user: user._id }),
    user.deleteOne(),
  ]);

  res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined });
  res.json({ success: true, message: 'Account deleted' });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.valid;
  const user = await User.findById(req.user._id).select('+password');
  if (!(await bcrypt.compare(currentPassword, user.password))) throw new ApiError(401, 'Current password is incorrect');
  user.password = await bcrypt.hash(newPassword, 12);
  await user.save();
  res.json({ success: true, message: 'Password updated' });
});
