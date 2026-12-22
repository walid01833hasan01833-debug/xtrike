const router = require('express').Router();
const c = require('../controllers/hireController');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.post('/', validate({
  playerProfile: { type: 'objectId', required: true, label: 'Player' },
  eventName: { required: true, min: 3, max: 120, label: 'Event name' },
  eventDate: { type: 'date', required: true, label: 'Event date' },
  location: { required: true, min: 2, max: 160, label: 'Location' },
  offeredPayment: { type: 'number', required: true, min: 0, max: 10000000, label: 'Offered payment' },
  details: { max: 800, label: 'Details' },
}), c.create);

router.get('/sent', c.sent);
router.get('/received', c.received);

router.patch('/:id/respond', validate({
  action: { type: 'enum', enum: ['accept', 'decline'], required: true, label: 'Action' },
  reason: { max: 300, label: 'Reason' },
}), c.respond);
router.patch('/:id/cancel', validate({ reason: { max: 300, label: 'Reason' } }), c.cancel);
router.patch('/:id/complete', c.complete);
router.post('/:id/rating', validate({
  stars: { type: 'number', int: true, min: 1, max: 5, required: true, label: 'Rating' },
  review: { max: 600, label: 'Review' },
}), c.rate);

module.exports = router;
