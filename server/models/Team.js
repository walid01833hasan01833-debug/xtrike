const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

/** Teams (non-esports) and squads (esports) with a roster. */
const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    type: { type: String, enum: ['team', 'squad'], required: true },
    captain: { type: ObjectId, ref: 'User', required: true, index: true },
    sport: { type: ObjectId, ref: 'Sport', required: true },
    members: [
      {
        _id: false,
        name: { type: String, required: true, trim: true, maxlength: 80 },
        role: { type: String, trim: true, maxlength: 40 },
        inGameId: { type: String, trim: true, maxlength: 60 },
        phone: { type: String, trim: true, maxlength: 20 },
      },
    ],
  },
  { timestamps: true, toJSON: { transform: (d, r) => { delete r.__v; return r; } } }
);

teamSchema.path('members').validate((m) => m.length >= 1 && m.length <= 30, 'A roster needs between 1 and 30 members');

module.exports = mongoose.model('Team', teamSchema, 'teams');
