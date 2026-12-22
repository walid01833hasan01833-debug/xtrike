const router = require('express').Router();
const c = require('../controllers/hireController');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

router.post('/:id/report', authenticate, validate({ reason: { required: true, min: 3, max: 300, label: 'Reason' } }), c.reportRating);

module.exports = router;
