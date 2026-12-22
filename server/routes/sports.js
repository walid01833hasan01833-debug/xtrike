const router = require('express').Router();
const c = require('../controllers/sportController');
const validate = require('../middleware/validate');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { CATEGORIES } = require('../utils/constants');

router.get('/meta', c.meta);
router.get('/', optionalAuth, c.list);

const admin = [authenticate, requireRole('admin')];
router.post('/', ...admin, validate({
  name: { required: true, min: 2, max: 60, label: 'Name' },
  category: { type: 'enum', enum: CATEGORIES, required: true, label: 'Category' },
  description: { max: 400, label: 'Description' },
  active: { type: 'boolean' },
}), c.create);
router.patch('/:id', ...admin, validate({
  name: { min: 2, max: 60, label: 'Name' },
  category: { type: 'enum', enum: CATEGORIES, label: 'Category' },
  description: { max: 400, label: 'Description' },
  active: { type: 'boolean' },
}), c.update);
router.delete('/:id', ...admin, c.remove);

module.exports = router;
