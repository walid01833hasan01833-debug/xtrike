const router = require('express').Router();
const c = require('../controllers/authController');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/security');
const { imageUpload } = require('../middleware/upload');
const { COUNTRIES } = require('../utils/constants');

const PASSWORD = {
  type: 'string', required: true, min: 8, max: 72, label: 'Password',
  pattern: /^(?=.*[A-Za-z])(?=.*\d).+$/, patternMsg: 'Password must contain at least one letter and one number',
};
const PHONE = { type: 'string', pattern: /^[+\d][\d\s-]{6,18}$/, patternMsg: 'Enter a valid phone number', label: 'Phone' };

router.post('/register', authLimiter, validate({
  name: { required: true, min: 2, max: 80, label: 'Name' },
  email: { type: 'email', required: true },
  password: PASSWORD,
  phone: { ...PHONE, required: true },
  country: { type: 'enum', enum: COUNTRIES, default: 'Bangladesh', label: 'Country' },
  district: { min: 2, max: 60, required: true, label: 'District / State' },
  googleToken: { max: 4096, label: 'Google token' },
}), c.register);

router.post('/login', authLimiter, validate({
  email: { type: 'email', required: true },
  password: { required: true, max: 72, label: 'Password' },
}), c.login);

router.post('/google', authLimiter, validate({
  credential: { required: true, min: 20, max: 4096, label: 'Google credential' },
}), c.googleAuth);

const completeRules = validate({
  pendingToken: { min: 20, max: 4096, label: 'Pending token' },
  googleToken: { min: 20, max: 4096, label: 'Google verification token' },
  password: { type: 'string', required: true, min: 6, max: 72, label: 'Password' },
  confirmPassword: { type: 'string', min: 6, max: 72, label: 'Confirm password' },
});

router.post('/google/complete-signup', authLimiter, completeRules, c.googleComplete);
router.post('/google/complete', authLimiter, completeRules, c.googleComplete);

router.post('/logout', c.logout);
router.get('/me', authenticate, c.me);

router.patch('/me', authenticate, imageUpload('avatar', 'xtrike/avatars'), validate({
  name: { min: 2, max: 80, label: 'Name' },
  phone: PHONE,
  country: { type: 'enum', enum: COUNTRIES, label: 'Country' },
  district: { min: 2, max: 60, label: 'District / State' },
}), c.updateMe);

router.delete('/me', authenticate, c.deleteMe);

router.post('/password', authenticate, authLimiter, validate({
  currentPassword: { required: true, max: 72, label: 'Current password' },
  newPassword: { ...PASSWORD, label: 'New password' },
}), c.changePassword);

module.exports = router;
