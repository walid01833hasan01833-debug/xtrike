/**
 * Removes orphaned Cloudinary assets under the "xtrike/" prefix that are no longer
 * referenced by any User, PlayerProfile, or Tournament document.
 *
 * Usage:  npm run cleanup:cloudinary
 */
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { cloudinary, enabled } = require('../services/cloudinary');
const User = require('../models/User');
const PlayerProfile = require('../models/PlayerProfile');
const Tournament = require('../models/Tournament');

async function run() {
  if (!enabled) {
    console.log('[cleanup] Cloudinary is not configured. Set CLOUDINARY_* env vars first.');
    process.exit(0);
  }
  await connectDB();

  const [users, profiles, tournaments] = await Promise.all([
    User.find({ avatarPublicId: { $exists: true, $ne: null } }).select('avatarPublicId').lean(),
    PlayerProfile.find({ photoPublicId: { $exists: true, $ne: null } }).select('photoPublicId').lean(),
    Tournament.find({ bannerPublicId: { $exists: true, $ne: null } }).select('bannerPublicId').lean(),
  ]);

  const inUse = new Set([
    ...users.map((u) => u.avatarPublicId),
    ...profiles.map((p) => p.photoPublicId),
    ...tournaments.map((t) => t.bannerPublicId),
  ].filter(Boolean));

  let cursor;
  let checked = 0;
  let removed = 0;

  do {
    const res = await cloudinary.api.resources({
      type: 'upload',
      prefix: 'xtrike/',
      max_results: 100,
      next_cursor: cursor,
    });
    for (const asset of res.resources || []) {
      checked += 1;
      if (!inUse.has(asset.public_id)) {
        await cloudinary.uploader.destroy(asset.public_id, { resource_type: 'image' });
        removed += 1;
        console.log(`[cleanup] removed orphan: ${asset.public_id}`);
      }
    }
    cursor = res.next_cursor;
  } while (cursor);

  console.log(`[cleanup] done. checked=${checked}, removed=${removed}`);
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('[cleanup] error:', err.message);
  process.exit(1);
});
