const mongoose = require('mongoose');
const { REGISTRATION_STATUS } = require('../utils/constants');

const { ObjectId } = mongoose.Schema.Types;

const registrationSchema = new mongoose.Schema(
  {
    tournament: { type: ObjectId, ref: 'Tournament', required: true, index: true },
    registrant: { type: ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['player', 'team', 'squad'], required: true },
    playerProfile: { type: ObjectId, ref: 'PlayerProfile' },
    team: { type: ObjectId, ref: 'Team' },
    entryKey: { type: String, required: true }, // player:<id> | team:<id> -> prevents duplicates
    note: { type: String, trim: true, maxlength: 300 },
    status: { type: String, enum: REGISTRATION_STATUS, default: 'Pending', index: true },
    reason: { type: String, maxlength: 300 },
  },
  { timestamps: true, toJSON: { transform: (d, r) => { delete r.__v; return r; } } }
);

registrationSchema.index({ tournament: 1, entryKey: 1 }, { unique: true });

module.exports = mongoose.model('Registration', registrationSchema, 'registrations');
