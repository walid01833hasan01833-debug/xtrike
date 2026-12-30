const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const { isProd, jwtSecret, jwtExpiresIn, cookieSecure, cookieSameSite, googleClientId, adminEmails } = require('../config/env');

const roleForEmail = (email) => (adminEmails.has(String(email || '').trim().toLowerCase()) ? 'admin' : 'member');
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
  const { name, password, phone, country, district, googleToken } = req.valid;
  let email = req.valid.email;
  let googleId;
  let emailVerified = false;
  let avatar;

  if (googleToken) {
    let g;
    try {
      g = jwt.verify(googleToken, jwtSecret);
    } catch {
      throw new ApiError(401, 'Google verification expired. Please continue with Google again.');
    }
    if (!g || g.purpose !== 'google_signup' || !g.email) {
      throw new ApiError(401, 'Invalid Google verification token');
    }
    email = String(g.email).toLowerCase().trim();
    googleId = g.sub;
    emailVerified = true;
    avatar = g.avatar || undefined;
    if (!phone) throw new ApiError(422, 'Phone number is required', { phone: 'Phone number is required' });
    if (!district) throw new ApiError(422, 'District / State is required', { district: 'District / State is required' });
  }

  if (await User.exists({ email })) throw new ApiError(409, 'An account with this email already exists');
  const hash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name,
    email,
    password: hash,
    phone,
    country: country || 'Bangladesh',
    district,
    googleId,
    emailVerified,
    avatar,
    role: 'member',
  });
  const token = issue(res, user);
  res.status(201).json({ success: true, user, token });
});

// Pre-computed dummy hash so unknown emails take as long as wrong passwords (timing safety)
const DUMMY = bcrypt.hashSync('xtrike-dummy-password', 12);

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.valid;
  const user = await User.findOne({ email }).select('+password');
  if (user && !user.password) {
    throw new ApiError(400, 'This account uses Google Sign-In. Please continue with Google.');
  }
  const ok = await bcrypt.compare(password, user ? user.password : DUMMY);
  if (!user || !ok) throw new ApiError(401, 'Incorrect email or password');
  if (user.status !== 'active') {
    throw new ApiError(403, `Your account is ${user.status}${user.statusReason ? `: ${user.statusReason}` : ''}`);
  }
  const token = issue(res, user);
  res.json({ success: true, user, token });
});

const googleClient = new OAuth2Client(googleClientId);

exports.googleAuth = asyncHandler(async (req, res) => {
  if (!googleClientId) throw new ApiError(500, 'Google Sign-In is not configured on the server');
  const { credential } = req.valid;

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: googleClientId,
    });
    payload = ticket.getPayload();
  } catch (err) {
    console.error('[googleAuth] verifyIdToken failed:', err.message);
    throw new ApiError(401, isProd ? 'Invalid or expired Google sign-in token' : `Google verification failed: ${err.message}`);
  }

  if (!payload || !payload.email || !payload.email_verified) {
    throw new ApiError(401, 'Google account email must be verified');
  }

  const email = payload.email.toLowerCase().trim();
  const name = String(payload.name || email.split('@')[0]).trim().slice(0, 80);
  const picture = payload.picture ? String(payload.picture) : undefined;

  const user = await User.findOne({ $or: [{ email }, { googleId: payload.sub }] });
  if (user) {
    if (user.status !== 'active') {
      throw new ApiError(403, `Your account is ${user.status}${user.statusReason ? `: ${user.statusReason}` : ''}`);
    }
    let dirty = false;
    if (adminEmails.has(email) && user.role !== 'admin') { user.role = 'admin'; dirty = true; }
    if (!user.googleId) { user.googleId = payload.sub; dirty = true; }
    if (!user.emailVerified) { user.emailVerified = true; dirty = true; }
    if (!user.avatar && picture) { user.avatar = picture; dirty = true; }
    if (dirty) await user.save();

    const token = issue(res, user);
    return res.json({ success: true, exists: true, user, token });
  }

  // New user (member or admin): do NOT create in MongoDB yet and do NOT set any auth cookie
  const pendingToken = jwt.sign(
    { purpose: 'google_signup', provider: 'google', sub: payload.sub, email, name, avatar: picture || '' },
    jwtSecret,
    { expiresIn: '15m' }
  );

  return res.json({
    success: true,
    exists: false,
    needsPasswordSetup: true,
    pendingToken,
    profile: { email, name, avatar: picture || '' },
  });
});

exports.googleComplete = asyncHandler(async (req, res) => {
  const pendingToken = req.valid.pendingToken || req.valid.googleToken;
  const { password, confirmPassword } = req.valid;
  if (!pendingToken) throw new ApiError(422, 'Google verification token is required');
  if (confirmPassword !== undefined && password !== confirmPassword) {
    throw new ApiError(422, 'Passwords do not match', { confirmPassword: 'Passwords do not match' });
  }

  let g;
  try {
    g = jwt.verify(pendingToken, jwtSecret);
  } catch {
    throw new ApiError(401, 'Google verification expired. Please continue with Gmail again.');
  }
  if (!g || g.purpose !== 'google_signup' || !g.email) {
    throw new ApiError(401, 'Invalid Google verification token');
  }

  const email = String(g.email).toLowerCase().trim();
  if (await User.exists({ email })) {
    throw new ApiError(409, 'An account with this email already exists. Please log in.');
  }

  const hash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name: String(g.name || email.split('@')[0]).trim().slice(0, 80),
    email,
    password: hash,
    googleId: g.sub,
    emailVerified: true,
    avatar: g.avatar || undefined,
    role: roleForEmail(email),
  });

  const token = issue(res, user);
  return res.status(201).json({ success: true, user, token });
});

exports.logout = (req, res) => {
  res.clearCookie(COOKIE, { ...cookieOpts(), maxAge: undefined });
  res.json({ success: true });
};

exports.me = (req, res) => res.json({ success: true, user: req.user });

exports.updateMe = asyncHandler(async (req, res) => {
  const { name, phone, country, district } = req.valid;
  if (name !== undefined) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  if (country !== undefined) req.user.country = country;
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
  if (!user.password) throw new ApiError(400, 'Google accounts do not have a password set');
  if (!(await bcrypt.compare(currentPassword, user.password))) throw new ApiError(401, 'Current password is incorrect');
  user.password = await bcrypt.hash(newPassword, 12);
  await user.save();
  res.json({ success: true, message: 'Password updated' });
});
