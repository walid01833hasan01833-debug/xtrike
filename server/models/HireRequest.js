const mongoose = require('mongoose');
const { HIRE_STATUS } = require('../utils/constants');

const { ObjectId } = mongoose.Schema.Types;

const hireRequestSchema = new mongoose.Schema(
  {
    hirer: { type: ObjectId, ref: 'User', required: true, index: true },
    playerProfile: { type: ObjectId, ref: 'PlayerProfile', required: true, index: true },
    playerUser: { type: ObjectId, ref: 'User', required: true, index: true }, // denormalised owner of the profile
    eventName: { type: String, required: true, trim: true, maxlength: 120 },
    eventDate: { type: Date, required: true },
    location: { type: String, required: true, trim: true, maxlength: 160 },
    offeredPayment: { type: Number, required: true, min: 0, max: 10000000 }, // BDT, recorded only
    details: { type: String, trim: true, maxlength: 800 },
    status: { type: String, enum: HIRE_STATUS, default: 'Pending Admin', index: true },
    reason: { type: String, maxlength: 300 }, // rejection / decline / cancel reason
    cancelledBy: { type: String, enum: ['admin', 'hirer'] },
    completedAt: { type: Date },
    rated: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: { transform: (d, r) => { delete r.__v; return r; } } }
);

module.exports = mongoose.model('HireRequest', hireRequestSchema, 'hireRequests');
