const fs = require('fs');
const cfg = require('./config/env');
const connectDB = require('./config/db');
const createApp = require('./app');

(async () => {
  try {
    fs.mkdirSync(cfg.uploadDir, { recursive: true });
    await connectDB();
    console.log('[xtrike] MongoDB connected');
    createApp().listen(cfg.port, () => console.log(`[xtrike] running at http://localhost:${cfg.port}`));
  } catch (err) {
    console.error('[xtrike] failed to start:', err.message);
    process.exit(1);
  }
})();
