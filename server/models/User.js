const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    password: { type: String, select: false },
    googleId: { type: String, sparse: true },
    emailVerified: { type: Boolean, default: false },
    phone: { type: String, trim: true, maxlength: 20 },
    country: { type: String, trim: true, maxlength: 60, default: 'Bangladesh', index: true },
    district: { type: String, trim: true, maxlength: 60 },
    role: { type: String, enum: ['member', 'admin'], default: 'member', index: true },
    status: { type: String, enum: ['active', 'suspended', 'banned'], default: 'active', index: true },
    statusReason: { type: String, maxlength: 300 },
    avatar: { type: String },
    avatarPublicId: { type: String },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model('User', userSchema, 'users');
