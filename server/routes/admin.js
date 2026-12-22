const router = require('express').Router();
const c = require('../controllers/adminController');
const validate = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');

router.use(authenticate, requireRole('admin'));

const decision = validate({
  action: { type: 'enum', enum: ['approve', 'reject'], required: true, label: 'Action' },
  reason: { max: 300, label: 'Reason' },
});

router.get('/stats', c.stats);
router.get('/activity', c.activity);
router.get('/sports-usage', c.sportsUsage);

router.get('/players', c.players);
router.patch('/players/:id/review', decision, c.reviewPlayer);
router.patch('/players/:id/verify', validate({ verified: { type: 'boolean', required: true } }), c.verifyPlayer);

router.get('/hires', c.hires);
router.patch('/hires/:id/review', decision, c.reviewHire);

router.get('/tournaments', c.tournaments);
router.patch('/tournaments/:id/review', decision, c.reviewTournament);

router.get('/users', c.users);
router.patch('/users/:id/status', validate({
  status: { type: 'enum', enum: ['active', 'suspended', 'banned'], required: true, label: 'Status' },
  reason: { max: 300, label: 'Reason' },
}), c.setUserStatus);

router.get('/ratings', c.ratings);
router.delete('/ratings/:id', c.removeRating);
router.patch('/ratings/:id/dismiss', c.dismissReport);

module.exports = router;
