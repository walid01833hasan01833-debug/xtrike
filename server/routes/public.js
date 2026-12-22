const router = require('express').Router();
const Sport = require('../models/Sport');
const User = require('../models/User');
const PlayerProfile = require('../models/PlayerProfile');
const HireRequest = require('../models/HireRequest');
const Tournament = require('../models/Tournament');
const { asyncHandler, isObjectId } = require('../utils/helpers');
const { CATEGORIES } = require('../utils/constants');
const { buildLeaderboard, constants } = require('../services/ranking');

/** GET /api/leaderboard?category=&sport=&district=&period=all|month&limit= */
router.get('/leaderboard', asyncHandler(async (req, res) => {
  const { category, sport, district, period } = req.query;
  let sportIds = null;
  if (sport) {
    const s = isObjectId(sport) ? await Sport.findById(sport) : await Sport.findOne({ slug: String(sport).toLowerCase() });
    sportIds = s ? [s._id] : [];
  } else if (category) {
    const cat = CATEGORIES.find((c) => c.toLowerCase() === String(category).toLowerCase());
    sportIds = cat ? (await Sport.find({ category: cat }).select('_id')).map((s) => s._id) : [];
  }
  const rows = await buildLeaderboard({
    sportIds, district: district || undefined, period: period === 'month' ? 'month' : 'all',
    limit: Math.min(100, Number(req.query.limit) || 50),
  });
  res.json({ success: true, leaderboard: rows, formula: constants });
}));

/** Public platform counters for the home page. */
router.get('/stats', asyncHandler(async (req, res) => {
  const [players, members, hires, tournaments, sports] = await Promise.all([
    PlayerProfile.countDocuments({ status: 'Approved' }),
    User.countDocuments({ status: 'active' }),
    HireRequest.countDocuments({ status: 'Completed' }),
    Tournament.countDocuments({ status: { $in: ['Approved', 'Live', 'Completed'] } }),
    Sport.countDocuments({ active: true }),
  ]);
  res.json({ success: true, stats: { players, members, completedHires: hires, tournaments, sports } });
}));

module.exports = router;
