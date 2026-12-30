const mongoose = require('mongoose');
const { TOURNAMENT_STATUS, FORMATS } = require('../utils/constants');

const { ObjectId } = mongoose.Schema.Types;

const tournamentSchema = new mongoose.Schema(
  {
    organizer: { type: ObjectId, ref: 'User', required: true, index: true },
    sport: { type: ObjectId, ref: 'Sport', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1500 },
    format: { type: String, enum: FORMATS, default: 'Knockout' },
    entryFee: { type: Number, min: 0, default: 0 },
    prize: { type: String, trim: true, maxlength: 120 },
    mode: { type: String, enum: ['Venue', 'Online'], default: 'Venue' },
    venue: { type: String, trim: true, maxlength: 160 },
    country: { type: String, trim: true, maxlength: 60, default: 'Bangladesh', index: true },
    district: { type: String, trim: true, maxlength: 60, index: true },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true },
    slots: { type: Number, required: true, min: 2, max: 1024 },
    acceptedCount: { type: Number, default: 0 },
    registrationDeadline: { type: Date, required: true },
    rules: { type: String, trim: true, maxlength: 3000 },
    banner: { type: String },
    bannerPublicId: { type: String },
    status: { type: String, enum: TOURNAMENT_STATUS, default: 'Pending', index: true },
    rejectionReason: { type: String, maxlength: 300 },
    results: {
      summary: { type: String, maxlength: 1000 },
      placements: [{ _id: false, position: Number, name: String, prize: String }],
      publishedAt: Date,
    },
  },
  { timestamps: true, toJSON: { transform: (d, r) => { delete r.__v; return r; } } }
);

/**
 * Public phase tag derived from stored status + dates (no cron needed):
 * Registration Open | Upcoming | Live | Completed (plus Pending / Rejected / Awaiting Results).
 */
function phaseOf(t, now = new Date()) {
  if (t.status === 'Pending' || t.status === 'Rejected' || t.status === 'Completed') return t.status;
  if (t.status === 'Live') return 'Live';
  const open = new Date(t.registrationDeadline) >= now && t.acceptedCount < t.slots;
  if (open) return 'Registration Open';
  if (new Date(t.startDate) > now) return 'Upcoming';
  if (new Date(t.endDate) >= now) return 'Live';
  return 'Awaiting Results';
}

const withPhase = (t) => {
  const o = t.toJSON ? t.toJSON() : t;
  return { ...o, phase: phaseOf(o) };
};

const Tournament = mongoose.model('Tournament', tournamentSchema, 'tournaments');
module.exports = Tournament;
module.exports.phaseOf = phaseOf;
module.exports.withPhase = withPhase;
