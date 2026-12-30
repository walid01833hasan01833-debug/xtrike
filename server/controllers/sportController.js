const Sport = require('../models/Sport');
const PlayerProfile = require('../models/PlayerProfile');
const Tournament = require('../models/Tournament');
const { ApiError, asyncHandler, slugify, isObjectId } = require('../utils/helpers');
const { CATEGORIES, DISTRICTS, COUNTRIES, REGIONS_BY_COUNTRY, AVAILABILITY, FORMATS } = require('../utils/constants');
const { ensureDefaultSports } = require('../services/defaultSports');

/** "Label=opt1,opt2" -> select field, "Label" -> text field (one per line) */
function parseFields(text) {
  if (!text) return [];
  return String(text).split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 8).map((line) => {
    const [label, opts] = line.split('=');
    const options = opts ? opts.split(',').map((o) => o.trim()).filter(Boolean) : [];
    return {
      key: slugify(label).replace(/-/g, '_').slice(0, 30) || 'field',
      label: label.trim().slice(0, 40),
      type: options.length ? 'select' : 'text',
      options,
    };
  });
}

const parsePositions = (text) =>
  String(text || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20);

exports.meta = (req, res) =>
  res.json({
    success: true,
    categories: CATEGORIES,
    districts: DISTRICTS,
    countries: COUNTRIES,
    regionsByCountry: REGIONS_BY_COUNTRY,
    availability: AVAILABILITY,
    formats: FORMATS,
  });

exports.list = asyncHandler(async (req, res) => {
  await ensureDefaultSports();
  const filter = {};
  const includeInactive = req.query.all === '1' && req.user && req.user.role === 'admin';
  if (!includeInactive) filter.active = true;
  if (req.query.category && CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
  const sports = await Sport.find(filter).sort({ group: 1, category: 1, name: 1 }).lean();
  res.json({ success: true, sports });
});

exports.create = asyncHandler(async (req, res) => {
  const { name, category, description, active } = req.valid;
  const slug = slugify(name);
  if (await Sport.exists({ slug })) throw new ApiError(409, 'A sport or game with this name already exists');
  const sport = await Sport.create({
    name, category, description, slug, active: active !== false,
    positions: parsePositions(req.body.positions),
    fields: parseFields(req.body.fields),
  });
  res.status(201).json({ success: true, sport });
});

exports.update = asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(400, 'Invalid id');
  const sport = await Sport.findById(req.params.id);
  if (!sport) throw new ApiError(404, 'Sport not found');
  const { name, category, description, active } = req.valid;
  if (name) { sport.name = name; }
  if (category) sport.category = category;
  if (description !== undefined) sport.description = description;
  if (req.body.active !== undefined) sport.active = active;
  if (req.body.positions !== undefined) sport.positions = parsePositions(req.body.positions);
  if (req.body.fields !== undefined) sport.fields = parseFields(req.body.fields);
  await sport.save();
  res.json({ success: true, sport });
});

exports.remove = asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(400, 'Invalid id');
  const sport = await Sport.findById(req.params.id);
  if (!sport) throw new ApiError(404, 'Sport not found');
  const used = (await PlayerProfile.exists({ sport: sport._id })) || (await Tournament.exists({ sport: sport._id }));
  if (used) {
    sport.active = false; // keep history intact, just hide it
    await sport.save();
    return res.json({ success: true, deactivated: true, message: 'Sport is in use, so it was deactivated instead of deleted' });
  }
  await sport.deleteOne();
  res.json({ success: true, deleted: true });
});
