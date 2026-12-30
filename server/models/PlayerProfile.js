const mongoose = require('mongoose');
const { PROFILE_STATUS, AVAILABILITY } = require('../utils/constants');

const { ObjectId } = mongoose.Schema.Types;

const playerProfileSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true, index: true },
    sport: { type: ObjectId, ref: 'Sport', required: true, index: true },
    playerName: { type: String, required: true, trim: true }, // denormalised for search
    position: { type: String, trim: true, maxlength: 40 },
    experience: { type: Number, min: 0, max: 60, default: 0 },
    country: { type: String, trim: true, maxlength: 60, default: 'Bangladesh', index: true },
    district: { type: String, required: true, trim: true, maxlength: 60, index: true },
    availability: { type: String, enum: AVAILABILITY, default: 'Available' },
    hireRate: { type: Number, min: 0, max: 1000000, default: 0 }, // BDT per match/event
    bio: { type: String, trim: true, maxlength: 800 },
    photo: { type: String },
    photoPublicId: { type: String },
    // esports
    inGameId: { type: String, trim: true, maxlength: 60 },
    inGameRank: { type: String, trim: true, maxlength: 60 },
    // sport specific extras (batting style, preferred foot, ...)
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    verified: { type: Boolean, default: false, index: true },
    status: { type: String, enum: PROFILE_STATUS, default: 'Pending', index: true },
    rejectionReason: { type: String, maxlength: 300 },
    avgRating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    completedHires: { type: Number, default: 0 },
    rankScore: { type: Number, default: 0, index: true }, // all-time weighted score
  },
  { timestamps: true, toJSON: { transform: (d, r) => { delete r.__v; return r; } } }
);

// one profile per user per sport
playerProfileSchema.index({ user: 1, sport: 1 }, { unique: true });
playerProfileSchema.index({ status: 1, sport: 1, rankScore: -1 });

module.exports = mongoose.model('PlayerProfile', playerProfileSchema, 'playerProfiles');
