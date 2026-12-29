const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const cfg = require('./config/env');
const { sanitize, apiLimiter } = require('./middleware/security');
const { notFound, errorHandler } = require('./middleware/error');

const tournamentRoutes = require('./routes/tournaments');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'script-src': ["'self'", 'https://accounts.google.com'],
        'style-src': ["'self'", "'unsafe-inline'", 'https://accounts.google.com'],
        'img-src': ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com', 'https://*.googleusercontent.com'],
        'font-src': ["'self'", 'data:'],
        'connect-src': ["'self'", 'https://accounts.google.com'],
        'frame-src': ["'self'", 'https://accounts.google.com'],
        'upgrade-insecure-requests': cfg.isProd ? [] : null,
      },
    },
    crossOriginResourcePolicy: { policy: 'same-origin' },
  }));

  const isAllowedOrigin = (origin) => {
    if (!origin) return true; // same-origin / curl / Postman
    const clean = origin.replace(/\/+$/, '');
    if (cfg.clientOrigins.includes(clean)) return true;
    if (cfg.allowVercelPreviews && /^https:\/\/[a-z0-9-]+(\.vercel\.app)$/i.test(clean)) return true;
    return false;
  };

  const corsOptions = {
    origin(origin, cb) {
      return cb(null, isAllowedOrigin(origin) ? origin || true : false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser());
  app.use(sanitize);

  app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok' }));
  app.use('/api', apiLimiter);
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/sports', require('./routes/sports'));
  app.use('/api/players', require('./routes/players'));
  app.use('/api/hires', require('./routes/hires'));
  app.use('/api/ratings', require('./routes/ratings'));
  app.use('/api/tournaments', tournamentRoutes);
  app.use('/api/registrations', tournamentRoutes.registrationRouter);
  app.use('/api/teams', tournamentRoutes.teamRouter);
  app.use('/api/notifications', require('./routes/notifications'));
  app.use('/api/admin', require('./routes/admin'));
  app.use('/api', require('./routes/public'));
  app.use('/api', notFound);

  // local static uploads fallback (used only when Cloudinary env vars are unset)
  app.use('/uploads', express.static(cfg.uploadDir, { maxAge: '7d', index: false, dotfiles: 'deny', setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff') }));

  // serve bundled client only when present (local monorepo dev); Render runs API-only
  if (fs.existsSync(cfg.clientDir)) {
    app.use('/vendor', express.static(path.join(cfg.clientDir, 'vendor'), { maxAge: '30d' }));
    app.use('/assets', express.static(path.join(cfg.clientDir, 'assets'), { maxAge: '1d' }));
    app.use('/css', express.static(path.join(cfg.clientDir, 'css')));
    app.use('/js', express.static(path.join(cfg.clientDir, 'js')));
    app.use(express.static(path.join(cfg.clientDir, 'pages'), { extensions: ['html'] }));
    app.use((req, res) => res.status(404).sendFile(path.join(cfg.clientDir, 'pages', '404.html')));
  } else {
    app.get('/', (req, res) => res.json({ success: true, service: 'xtrike-api', health: '/api/health' }));
    app.use(notFound);
  }
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
