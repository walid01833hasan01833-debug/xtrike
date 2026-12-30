const mongoose = require('mongoose');
const { CATEGORIES } = require('../utils/constants');

/**
 * One document per sport / game. `positions` and `fields` drive the profile form so new
 * sports (and sport-specific profile fields) can be added from the admin panel without code.
 */
const sportSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    slug: { type: String, required: true, unique: true, lowercase: true },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    group: { type: String, enum: ['Sports', 'Indoor', 'Esports'], default: 'Sports' },
    description: { type: String, trim: true, maxlength: 400 },
    positions: [{ type: String, trim: true, maxlength: 40 }],
    fields: [
      {
        _id: false,
        key: { type: String, required: true },
        label: { type: String, required: true },
        type: { type: String, enum: ['text', 'select'], default: 'text' },
        options: [String],
      },
    ],
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, toJSON: { transform: (d, r) => { delete r.__v; return r; } } }
);

sportSchema.index({ name: 1, category: 1 }, { unique: true });

module.exports = mongoose.model('Sport', sportSchema, 'sports');
