const Sport = require('../models/Sport');
const { slugify, isObjectId, escapeRegex } = require('../utils/helpers');

/**
 * Default categorized sports & games catalog.
 * group: 'Sports' | 'Indoor' | 'Esports' (used for UI <optgroup> grouping)
 * category: 'Cricket' | 'Football' | 'Esports' | 'Others' (used for DB / category pages)
 */
const DEFAULT_SPORTS = [
  // Sports
  { name: 'Cricket', category: 'Cricket', group: 'Sports', positions: ['Batter', 'Bowler', 'All-rounder', 'Wicketkeeper'],
    fields: [{ key: 'batting_style', label: 'Batting style', type: 'select', options: ['Right-hand', 'Left-hand'] },
      { key: 'bowling_style', label: 'Bowling style', type: 'select', options: ['Right-arm fast', 'Right-arm medium', 'Right-arm off-spin', 'Left-arm orthodox', 'Leg-spin', 'Does not bowl'] }] },
  { name: 'Football', category: 'Football', group: 'Sports', positions: ['Goalkeeper', 'Defender', 'Midfielder', 'Winger', 'Striker'],
    fields: [{ key: 'preferred_foot', label: 'Preferred foot', type: 'select', options: ['Right', 'Left', 'Both'] }] },
  { name: 'Badminton', category: 'Others', group: 'Sports', positions: ['Singles', 'Doubles', 'Mixed Doubles'], fields: [] },
  { name: 'Basketball', category: 'Others', group: 'Sports', positions: ['Point Guard', 'Shooting Guard', 'Small Forward', 'Power Forward', 'Center'], fields: [] },
  { name: 'Volleyball', category: 'Others', group: 'Sports', positions: ['Setter', 'Spiker', 'Libero', 'Blocker'], fields: [] },
  { name: 'Tennis', category: 'Others', group: 'Sports', positions: ['Singles', 'Doubles'], fields: [] },
  { name: 'Hockey', category: 'Others', group: 'Sports', positions: ['Forward', 'Midfielder', 'Defender', 'Goalkeeper'], fields: [] },
  { name: 'Kabaddi', category: 'Others', group: 'Sports', positions: ['Raider', 'Defender', 'All-rounder'], fields: [] },
  { name: 'Athletics', category: 'Others', group: 'Sports', positions: ['Sprinter', 'Distance Runner', 'Jumper', 'Thrower'], fields: [] },
  { name: 'Futsal', category: 'Others', group: 'Sports', positions: ['Goalkeeper', 'Fixo', 'Ala', 'Pivot'], fields: [] },
  { name: 'Tape Tennis', category: 'Others', group: 'Sports', positions: ['Batter', 'Bowler', 'All-rounder'], fields: [] },

  // Indoor
  { name: 'Table Tennis', category: 'Others', group: 'Indoor', positions: ['Singles', 'Doubles'], fields: [] },
  { name: 'Chess', category: 'Others', group: 'Indoor', positions: ['Classical', 'Rapid', 'Blitz'], fields: [] },
  { name: 'Carrom', category: 'Others', group: 'Indoor', positions: ['Singles', 'Doubles'], fields: [] },
  { name: 'Pool / Snooker', category: 'Others', group: 'Indoor', positions: ['8-Ball', '9-Ball', 'Snooker'], fields: [] },
  { name: 'Bowling', category: 'Others', group: 'Indoor', positions: ['Solo', 'Team'], fields: [] },

  // Esports
  { name: 'PUBG Mobile', category: 'Esports', group: 'Esports', positions: ['IGL', 'Assaulter', 'Support', 'Sniper', 'Scout'],
    fields: [{ key: 'device', label: 'Device', type: 'select', options: ['Phone', 'Tablet', 'Emulator'] }] },
  { name: 'Free Fire', category: 'Esports', group: 'Esports', positions: ['Rusher', 'Support', 'Sniper', 'IGL'], fields: [] },
  { name: 'Valorant', category: 'Esports', group: 'Esports', positions: ['Duelist', 'Initiator', 'Controller', 'Sentinel', 'IGL'], fields: [] },
  { name: 'CS2', category: 'Esports', group: 'Esports', positions: ['Entry Fragger', 'AWPer', 'IGL', 'Support', 'Lurker'], fields: [] },
  { name: 'eFootball / PES', category: 'Esports', group: 'Esports', positions: ['Solo Player', 'Co-op'], fields: [] },
  { name: 'EA FC (FIFA)', category: 'Esports', group: 'Esports', positions: ['1v1', 'Pro Clubs'], fields: [] },
  { name: 'Mobile Legends (MLBB)', category: 'Esports', group: 'Esports', positions: ['Gold Laner', 'EXP Laner', 'Mid Laner', 'Jungler', 'Roamer'], fields: [] },
  { name: 'Call of Duty Mobile', category: 'Esports', group: 'Esports', positions: ['Slayer', 'Anchor', 'Objective', 'Sniper', 'IGL'], fields: [] },
  { name: 'Dota 2', category: 'Esports', group: 'Esports', positions: ['Carry', 'Midlaner', 'Offlaner', 'Soft Support', 'Hard Support'], fields: [] },
  { name: 'League of Legends', category: 'Esports', group: 'Esports', positions: ['Top', 'Jungle', 'Mid', 'ADC', 'Support'], fields: [] },
];

let ensured = false;
async function ensureDefaultSports() {
  if (ensured) return;
  try {
    for (const s of DEFAULT_SPORTS) {
      const slug = slugify(s.name);
      await Sport.updateOne(
        { slug },
        {
          $setOnInsert: {
            name: s.name,
            slug,
            category: s.category,
            positions: s.positions,
            fields: s.fields,
            active: true,
          },
          $set: { group: s.group },
        },
        { upsert: true }
      );
    }
    ensured = true;
  } catch (err) {
    console.error('[ensureDefaultSports] error:', err.message);
  }
}

/** Resolves a sport by ObjectId, slug, or case-insensitive name (auto-ensuring defaults). */
async function resolveSport(input) {
  if (!input) return null;
  await ensureDefaultSports();
  const raw = String(input).trim();
  if (isObjectId(raw)) {
    const byId = await Sport.findById(raw);
    if (byId) return byId;
  }
  const slug = slugify(raw);
  const rx = new RegExp(`^${escapeRegex(raw)}$`, 'i');
  return Sport.findOne({ $or: [{ slug }, { name: rx }] });
}

module.exports = { DEFAULT_SPORTS, ensureDefaultSports, resolveSport };
