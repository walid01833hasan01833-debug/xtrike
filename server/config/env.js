const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const serverEnv = path.join(__dirname, '..', '.env');
const rootEnv = path.join(__dirname, '..', '..', '.env');
require('dotenv').config({ path: fs.existsSync(serverEnv) ? serverEnv : rootEnv });

const isProd = process.env.NODE_ENV === 'production';

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.startsWith('change-me')) {
  if (isProd) {
    throw new Error('JWT_SECRET must be set to a long random value in production.');
  }
  jwtSecret = crypto.randomBytes(48).toString('hex');
  console.warn('[xtrike] JWT_SECRET not set - using an ephemeral secret (sessions reset on restart).');
}

module.exports = {
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/xtrike',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProd,
  cookieSameSite: process.env.COOKIE_SAMESITE || (isProd ? 'none' : 'lax'),
  // Comma-separated list of extra origins allowed for CORS (supports CLIENT_ORIGIN or CORS_ORIGIN)
  clientOrigins: [
    'https://xtrike.vercel.app',
    ...[process.env.CLIENT_ORIGIN || '', process.env.CORS_ORIGIN || '']
      .flatMap((v) => v.split(','))
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean),
  ].filter((v, i, arr) => arr.indexOf(v) === i),
  allowVercelPreviews: process.env.ALLOW_VERCEL_PREVIEWS === 'true',
  uploadDir: path.join(__dirname, '..', '..', 'uploads'),
  clientDir: path.join(__dirname, '..', '..', 'client'),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '1053144637255-0k9aj0dcdbn46584fj8jt564mn6ufbvu.apps.googleusercontent.com').trim(),
  adminEmails: new Set(
    (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  ),
};
