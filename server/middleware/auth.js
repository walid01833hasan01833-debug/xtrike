const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { jwtSecret } = require('../config/env');
const { ApiError, asyncHandler } = require('../utils/helpers');

const COOKIE = 'xtrike_token';

function tokenFrom(req) {
  if (req.cookies && req.cookies[COOKIE]) return req.cookies[COOKIE];
  const h = req.headers.authorization;
  if (h && h.startsWith('Bearer ')) return h.slice(7);
  return null;
}

async function loadUser(req) {
  const token = tokenFrom(req);
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, jwtSecret);
  } catch {
    return null;
  }
  const user = await User.findById(payload.sub);
  return user || null;
}

/** Requires a valid, active session. */
const authenticate = asyncHandler(async (req, res, next) => {
  const user = await loadUser(req);
  if (!user) throw new ApiError(401, 'Please log in to continue');
  if (user.status !== 'active') {
    throw new ApiError(403, `Your account is ${user.status}${user.statusReason ? `: ${user.statusReason}` : ''}`);
  }
  req.user = user;
  next();
});

/** Attaches req.user when logged in, never fails. */
const optionalAuth = asyncHandler(async (req, res, next) => {
  const user = await loadUser(req);
  if (user && user.status === 'active') req.user = user;
  next();
});

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new ApiError(403, 'You do not have permission to do that'));
  next();
};

module.exports = { authenticate, optionalAuth, requireRole, COOKIE };
