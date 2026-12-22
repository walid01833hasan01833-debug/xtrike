const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const ratingSchema = new mongoose.Schema(
  {
    hireRequest: { type: ObjectId, ref: 'HireRequest', required: true, unique: true }, // one rating per hire
    hirer: { type: ObjectId, ref: 'User', required: true },
    playerProfile: { type: ObjectId, ref: 'PlayerProfile', required: true, index: true },
    stars: { type: Number, required: true, min: 1, max: 5 },
    review: { type: String, trim: true, maxlength: 600 },
    reported: { type: Boolean, default: false, index: true },
    reportReason: { type: String, maxlength: 300 },
    removed: { type: Boolean, default: false, index: true }, // moderated away by admin
  },
  { timestamps: true, toJSON: { transform: (d, r) => { delete r.__v; return r; } } }
);

module.exports = mongoose.model('Rating', ratingSchema, 'ratings');
