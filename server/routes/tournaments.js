const router = require('express').Router();
const c = require('../controllers/tournamentController');
const r = require('../controllers/registrationController');
const validate = require('../middleware/validate');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { imageUpload } = require('../middleware/upload');
const { COUNTRIES, FORMATS } = require('../utils/constants');

const rules = {
  name: { required: true, min: 3, max: 120, label: 'Tournament name' },
  description: { max: 1500, label: 'Description' },
  format: { type: 'enum', enum: FORMATS, default: 'Knockout', label: 'Format' },
  entryFee: { type: 'number', min: 0, max: 1000000, default: 0, label: 'Entry fee' },
  prize: { max: 120, label: 'Prize' },
  mode: { type: 'enum', enum: ['Venue', 'Online'], default: 'Venue', label: 'Mode' },
  venue: { max: 160, label: 'Venue' },
  country: { type: 'enum', enum: COUNTRIES, default: 'Bangladesh', label: 'Country' },
  district: { min: 2, max: 60, label: 'District / State' },
  startDate: { type: 'date', required: true, label: 'Start date' },
  endDate: { type: 'date', required: true, label: 'End date' },
  slots: { type: 'number', int: true, min: 2, max: 1024, required: true, label: 'Slots' },
  registrationDeadline: { type: 'date', required: true, label: 'Registration deadline' },
  rules: { max: 3000, label: 'Rules' },
};

router.get('/', c.list);
router.get('/mine', authenticate, c.mine);
router.get('/:id', optionalAuth, c.get);

router.post('/', authenticate, imageUpload('banner', 'xtrike/tournaments'), validate({ sport: { type: 'objectId', required: true, label: 'Sport' }, ...rules }), c.create);
router.patch('/:id', authenticate, imageUpload('banner', 'xtrike/tournaments'), validate(rules), c.update);
router.patch('/:id/start', authenticate, c.start);
router.post('/:id/results', authenticate, validate({ summary: { max: 1000, label: 'Summary' } }), c.publishResults);
router.get('/:id/registrations', authenticate, c.registrations);

router.post('/:id/register', authenticate, validate({
  type: { type: 'enum', enum: ['player', 'team', 'squad'], required: true, label: 'Registration type' },
  playerProfile: { type: 'objectId', label: 'Player profile' },
  team: { type: 'objectId', label: 'Team' },
  note: { max: 300, label: 'Note' },
}), r.register);

module.exports = router;

// Registration + team routers (mounted separately)
const regRouter = require('express').Router();
regRouter.use(authenticate);
regRouter.get('/mine', r.mine);
regRouter.patch('/:id/decision', validate({
  action: { type: 'enum', enum: ['accept', 'reject'], required: true, label: 'Action' },
  reason: { max: 300, label: 'Reason' },
}), r.decide);
regRouter.delete('/:id', r.withdraw);

const teamRouter = require('express').Router();
teamRouter.use(authenticate);
teamRouter.get('/mine', r.myTeams);
teamRouter.post('/', validate({ name: { required: true, min: 2, max: 60, label: 'Team name' }, sport: { type: 'objectId', required: true, label: 'Sport' } }), r.createTeam);
teamRouter.patch('/:id', validate({ name: { min: 2, max: 60, label: 'Team name' } }), r.updateTeam);
teamRouter.delete('/:id', r.deleteTeam);

module.exports.registrationRouter = regRouter;
module.exports.teamRouter = teamRouter;
