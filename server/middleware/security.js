const rateLimit = require('express-rate-limit');

/**
 * NoSQL-injection guard: removes any key starting with "$" or containing "." from
 * req.body / req.query / req.params (mutating in place; compatible with Express 4).
 */
function clean(obj) {
  if (!obj || typeof obj !== 'object') return;
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete obj[key];
    } else {
      clean(obj[key]);
    }
  }
}

function sanitize(req, res, next) {
  clean(req.body);
  clean(req.query);
  clean(req.params);
  next();
}

const mk = (windowMs, max, message) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
  });

const authLimiter = mk(15 * 60 * 1000, Number(process.env.AUTH_RATE_MAX) || 30, 'Too many attempts. Please try again in a few minutes.');
const apiLimiter = mk(60 * 1000, 300, 'Too many requests. Please slow down.');

module.exports = { sanitize, authLimiter, apiLimiter };
