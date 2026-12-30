const router = require('express').Router();
const c = require('../controllers/playerController');
const validate = require('../middleware/validate');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { imageUpload } = require('../middleware/upload');
const { COUNTRIES, AVAILABILITY } = require('../utils/constants');

const rules = {
  position: { max: 40, label: 'Position' },
  experience: { type: 'number', min: 0, max: 60, default: 0, label: 'Experience' },
  country: { type: 'enum', enum: COUNTRIES, default: 'Bangladesh', label: 'Country' },
  district: { min: 2, max: 60, required: true, label: 'District / State' },
  availability: { type: 'enum', enum: AVAILABILITY, default: 'Available', label: 'Availability' },
  hireRate: { type: 'number', min: 0, max: 1000000, default: 0, label: 'Hire rate' },
  bio: { max: 800, label: 'Bio' },
  inGameId: { max: 60, label: 'In-game ID' },
  inGameRank: { max: 60, label: 'In-game rank' },
};

router.get('/', c.list);
router.get('/featured', c.featured);
router.get('/top-rated', c.topRated);
router.get('/mine', authenticate, c.mine);
router.get('/:id', optionalAuth, c.get);
router.post('/', authenticate, imageUpload('photo', 'xtrike/players'), validate({ sport: { type: 'objectId', required: true, label: 'Sport' }, ...rules }), c.create);
router.patch('/:id', authenticate, imageUpload('photo', 'xtrike/players'), validate(rules), c.update);
router.delete('/:id', authenticate, c.remove);

module.exports = router;
