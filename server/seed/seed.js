/**
 * XTRIKE demo data seeder  (DEVELOPMENT ONLY - wipes all collections!)
 *   npm run seed
 */
const bcrypt = require('bcrypt');
const cfg = require('../config/env');
const connectDB = require('../config/db');
const User = require('../models/User');
const Sport = require('../models/Sport');
const PlayerProfile = require('../models/PlayerProfile');
const HireRequest = require('../models/HireRequest');
const Rating = require('../models/Rating');
const Tournament = require('../models/Tournament');
const Team = require('../models/Team');
const Registration = require('../models/Registration');
const Notification = require('../models/Notification');
const { recomputeProfileStats } = require('../services/ranking');

const DAY = 24 * 3600 * 1000;
const days = (n) => new Date(Date.now() + n * DAY);

const SPORTS = [
  { name: 'Cricket', category: 'Cricket', description: 'Batters, bowlers, all-rounders and keepers for club, corporate and tape-ball matches.',
    positions: ['Batter', 'Bowler', 'All-rounder', 'Wicketkeeper'],
    fields: [{ key: 'batting_style', label: 'Batting style', type: 'select', options: ['Right-hand', 'Left-hand'] },
      { key: 'bowling_style', label: 'Bowling style', type: 'select', options: ['Right-arm fast', 'Right-arm medium', 'Right-arm off-spin', 'Left-arm orthodox', 'Leg-spin', 'Does not bowl'] }] },
  { name: 'Football', category: 'Football', description: 'Goalkeepers, defenders, midfielders and strikers for 11-a-side and 7-a-side football.',
    positions: ['Goalkeeper', 'Defender', 'Midfielder', 'Winger', 'Striker'],
    fields: [{ key: 'preferred_foot', label: 'Preferred foot', type: 'select', options: ['Right', 'Left', 'Both'] }] },
  { name: 'PUBG', category: 'Esports', description: 'PUBG Mobile players and squads.', positions: ['IGL', 'Assaulter', 'Support', 'Sniper', 'Scout'],
    fields: [{ key: 'device', label: 'Device', type: 'select', options: ['Phone', 'Tablet', 'Emulator'] }] },
  { name: 'Free Fire', category: 'Esports', description: 'Free Fire players and squads.', positions: ['Rusher', 'Support', 'Sniper', 'IGL'], fields: [] },
  { name: 'eFootball', category: 'Esports', description: 'eFootball solo players.', positions: ['Solo Player'], fields: [] },
  { name: 'Other Esports Games', category: 'Esports', description: 'Any other competitive game.', positions: ['Player', 'IGL', 'Support'],
    fields: [{ key: 'game', label: 'Game', type: 'text', options: [] }] },
  { name: 'Futsal', category: 'Others', description: 'Fast 5-a-side indoor football.', positions: ['Goalkeeper', 'Fixo', 'Ala', 'Pivot'], fields: [] },
  { name: 'Tape Tennis', category: 'Others', description: "Bangladesh's favourite street cricket format.", positions: ['Batter', 'Bowler', 'All-rounder'], fields: [] },
  { name: 'Badminton', category: 'Others', description: 'Singles and doubles players.', positions: ['Singles', 'Doubles'], fields: [] },
  { name: 'Kabaddi', category: 'Others', description: 'The national game of Bangladesh.', positions: ['Raider', 'Defender', 'All-rounder'], fields: [] },
  { name: 'Volleyball', category: 'Others', description: 'Indoor and beach volleyball.', positions: ['Setter', 'Spiker', 'Libero', 'Blocker'], fields: [] },
];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// [name, sport, position, exp, district, availability, rate, verified, bio, extras]
const PLAYERS = [
  ['Rakibul Hasan', 'Cricket', 'Batter', 9, 'Dhaka', 'Available', 3500, true, 'Top-order batter with six seasons in Dhaka club leagues. Calm under pressure and strong against pace.', { details: { batting_style: 'Right-hand', bowling_style: 'Does not bowl' } }],
  ['Sabbir Ahmed', 'Cricket', 'Bowler', 7, 'Chattogram', 'Available', 3000, true, 'Right-arm quick, reliable in the death overs. Available for weekend tournaments anywhere in the country.', { details: { batting_style: 'Right-hand', bowling_style: 'Right-arm fast' } }],
  ['Nayeem Chowdhury', 'Cricket', 'All-rounder', 5, 'Sylhet', 'Busy', 2800, false, 'Left-arm spin and lower-order hitting. Captained Sylhet university team.', { details: { batting_style: 'Left-hand', bowling_style: 'Left-arm orthodox' } }],
  ['Imran Hossain', 'Cricket', 'Wicketkeeper', 8, 'Rajshahi', 'Available', 3200, false, 'Wicketkeeper-batter, quick hands and sharp stumpings.', { details: { batting_style: 'Right-hand', bowling_style: 'Does not bowl' } }],
  ['Mehedi Islam', 'Football', 'Goalkeeper', 6, 'Dhaka', 'Available', 2500, true, 'Commanding keeper, strong with distribution. Played in the Dhaka second division.', { details: { preferred_foot: 'Right' } }],
  ['Arif Rahman', 'Football', 'Striker', 7, 'Cumilla', 'Available', 2700, true, 'Clinical finisher, 30+ goals across district leagues.', { details: { preferred_foot: 'Left' } }],
  ['Shahin Mia', 'Football', 'Defender', 10, 'Sylhet', 'Available', 2200, false, 'Experienced centre-back, great in the air and reads the game well.', { details: { preferred_foot: 'Right' } }],
  ['Jahid Khan', 'Football', 'Midfielder', 4, 'Barishal', 'Busy', 2000, false, 'Box-to-box midfielder who covers every blade of grass.', { details: { preferred_foot: 'Both' } }],
  ['Fahim Reza', 'PUBG', 'IGL', 4, 'Dhaka', 'Available', 2000, true, 'In-game leader of a top-100 national squad. Strong rotations and mid-game calls.', { inGameId: 'SHD_Fahim', inGameRank: 'Conqueror', details: { device: 'Phone' } }],
  ['Tasnim Jahan', 'Free Fire', 'Rusher', 3, 'Chattogram', 'Available', 1500, true, 'Aggressive rusher, Grandmaster for four consecutive seasons.', { inGameId: 'NovaTJ', inGameRank: 'Grandmaster' }],
  ['Zihad Alam', 'eFootball', 'Solo Player', 3, 'Khulna', 'Available', 1200, false, 'Division 1 online player, placed top 8 in two local cups.', { inGameId: 'ZihadAlam10', inGameRank: 'Division 1' }],
  ['Sadia Akter', 'PUBG', 'Sniper', 3, 'Dhaka', 'Available', 1800, false, 'Precision sniper and scrim regular. Ace Master.', { inGameId: 'SadiaSniper', inGameRank: 'Ace Master', details: { device: 'Tablet' } }],
  ['Rubel Sarker', 'Futsal', 'Fixo', 5, 'Dhaka', 'Available', 2000, true, 'Defensive anchor with a long passing range; played in the Dhaka corporate futsal league.', {}],
  ['Nasir Uddin', 'Futsal', 'Ala', 4, 'Narayanganj', 'Available', 1800, false, 'Quick winger with great 1v1 skills.', {}],
  ['Masud Rana', 'Tape Tennis', 'Batter', 8, 'Gazipur', 'Available', 1800, true, 'Explosive tape tennis opener. Multiple man-of-the-match awards in Gazipur and Dhaka cups.', {}],
  ['Faisal Karim', 'Tape Tennis', 'All-rounder', 6, 'Mymensingh', 'Available', 1600, false, 'Handy with the bat and a tricky off-cutter bowler.', {}],
  ['Mou Sultana', 'Badminton', 'Singles', 6, 'Rangpur', 'Available', 1500, true, 'University champion in singles and a certified coach.', {}],
  ['Sohel Rana', 'Kabaddi', 'Raider', 9, 'Bogura', 'Available', 1700, false, 'Fast, fearless raider with a powerful bonus-line touch.', {}],
  ['Hridoy Das', 'Volleyball', 'Spiker', 5, 'Jashore', 'Available', 1400, false, 'Left-handed outside hitter, powerful jump serve.', {}],
  ['Anika Tabassum', 'Free Fire', 'Support', 2, 'Rajshahi', 'Available', 1000, false, 'Support player who thrives in clutch situations.', { inGameId: 'AnikaFF', inGameRank: 'Heroic' }],
];

async function run() {
  if (cfg.isProd) throw new Error('Refusing to seed: NODE_ENV=production');
  await connectDB();
  console.log('Seeding XTRIKE demo data (this wipes existing data)...');
  await Promise.all([User, Sport, PlayerProfile, HireRequest, Rating, Tournament, Team, Registration, Notification].map((M) => M.deleteMany({})));

  const hash = await bcrypt.hash('Member@12345', 12);
  const adminHash = await bcrypt.hash('Admin@12345', 12);

  const admin = await User.create({ name: 'XTRIKE Admin', email: 'admin@xtrike.local', password: adminHash, role: 'admin', district: 'Dhaka', phone: '01700000000' });

  const sportDocs = {};
  for (const s of SPORTS) sportDocs[s.name] = await Sport.create({ ...s, slug: slug(s.name) });

  const emailOf = (n) => `${n.toLowerCase().replace(/[^a-z]+/g, '.')}@xtrike.local`;
  const phone = (i) => `0171${String(1000000 + i * 7311).slice(0, 7)}`;
  const users = {};
  let i = 0;
  for (const p of PLAYERS) {
    users[p[0]] = await User.create({ name: p[0], email: emailOf(p[0]), password: hash, district: p[4], phone: phone(i++) });
  }
  const managers = {};
  for (const [name, district] of [['Kamal Hossain', 'Dhaka'], ['Nusrat Jahan', 'Chattogram'], ['Rafiq Ahmed', 'Sylhet'], ['Tahmid Sheikh', 'Rajshahi']]) {
    managers[name] = await User.create({ name, email: emailOf(name), password: hash, district, phone: phone(i++) });
  }
  await User.create({ name: 'Banned Demo User', email: 'banned.user@xtrike.local', password: hash, district: 'Dhaka', status: 'banned', statusReason: 'Fake listings (demo)' });

  // ---- player profiles
  const profiles = {};
  for (const [name, sport, position, experience, district, availability, hireRate, verified, bio, extra] of PLAYERS) {
    profiles[name] = await PlayerProfile.create({
      user: users[name]._id, sport: sportDocs[sport]._id, playerName: name, position, experience, district,
      availability, hireRate, verified, bio, status: 'Approved', details: extra.details || {},
      inGameId: extra.inGameId, inGameRank: extra.inGameRank,
    });
  }
  // a second sport for one user + pending + rejected examples (shows multi-profile accounts and admin queue)
  await PlayerProfile.create({ user: users['Rubel Sarker']._id, sport: sportDocs['Tape Tennis']._id, playerName: 'Rubel Sarker', position: 'Bowler', experience: 3, district: 'Dhaka', hireRate: 1500, bio: 'Also plays tape tennis in the evenings.', status: 'Approved' });
  const pendingUsers = [['Kamal Hossain', 'Cricket', 'Bowler', 'Dhaka'], ['Nusrat Jahan', 'Volleyball', 'Setter', 'Chattogram'], ['Rafiq Ahmed', 'Futsal', 'Pivot', 'Sylhet']];
  for (const [n, sp, pos, d] of pendingUsers) {
    await PlayerProfile.create({ user: managers[n]._id, sport: sportDocs[sp]._id, playerName: n, position: pos, experience: 2, district: d, hireRate: 1200, bio: 'Recently joined, looking for local match opportunities.', status: 'Pending' });
  }
  await PlayerProfile.create({ user: managers['Tahmid Sheikh']._id, sport: sportDocs.Badminton._id, playerName: 'Tahmid Sheikh', position: 'Doubles', experience: 1, district: 'Rajshahi', hireRate: 900, bio: 'New to the circuit.', status: 'Rejected', rejectionReason: 'Please add a clearer bio and more details on your experience.' });

  // ---- hires + ratings
  const km = managers['Kamal Hossain']; const nj = managers['Nusrat Jahan']; const ra = managers['Rafiq Ahmed']; const ts = managers['Tahmid Sheikh'];
  const completed = [
    // [hirer, player, event, daysAgo, stars, review]
    [km, 'Rakibul Hasan', 'Gulshan Corporate Cup', 5, 5, 'Rakibul anchored the chase brilliantly. Professional and on time.'],
    [nj, 'Rakibul Hasan', 'CTG Friendly League Final', 40, 5, 'A cool head in a tight finish. Highly recommended.'],
    [ra, 'Rakibul Hasan', 'Sylhet Tea Garden Trophy', 70, 4, 'Great batting, arrived a little late.'],
    [km, 'Sabbir Ahmed', 'Uttara Premier Match', 12, 5, 'Three wickets in the death overs. Superb.'],
    [ts, 'Sabbir Ahmed', 'Rajshahi Mango Cup', 55, 4, 'Reliable and hard working.'],
    [km, 'Mehedi Islam', 'Banani 7-a-side Cup', 8, 5, 'Saved a penalty in the final. Excellent keeper.'],
    [nj, 'Mehedi Islam', 'Port City Charity Match', 30, 4, 'Great communication with the defence.'],
    [km, 'Arif Rahman', 'Dhaka Veterans Challenge', 20, 5, 'Scored twice. Exactly the striker we needed.'],
    [ra, 'Fahim Reza', 'PUBG Showdown Scrims', 3, 5, 'Excellent in-game leadership; our squad ranked top 3.'],
    [nj, 'Fahim Reza', 'PUBG Clash Qualifier', 18, 5, 'Brilliant calls. Would hire again.'],
    [km, 'Tasnim Jahan', 'Free Fire Weekend Cup', 9, 5, 'Fast, aggressive and a great teammate.'],
    [km, 'Masud Rana', 'Tongi Tape Tennis Bash', 6, 5, 'Smashed 62 off 24 balls. Crowd favourite.'],
    [ts, 'Masud Rana', 'Joydebpur Night Series', 35, 4, 'Superb hitter, a little expensive but worth it.'],
    [nj, 'Masud Rana', 'Mymensingh Open', 90, 5, 'Match winner.'],
    [ra, 'Rubel Sarker', 'Dhaka Corporate Futsal', 14, 4, 'Solid defensively.'],
    [km, 'Mou Sultana', 'Rangpur Badminton Invitational', 25, 5, 'Calm, composed and very professional.'],
    [nj, 'Shahin Mia', 'Sylhet Football Festival', 45, 4, 'Dominant at the back.'],
    [km, 'Sohel Rana', 'Bogura Kabaddi League', 60, 3, 'Good raids but missed practice before the match.'],
  ];
  for (const [hirer, player, eventName, ago, stars, review] of completed) {
    const prof = profiles[player];
    const hire = await HireRequest.create({
      hirer: hirer._id, playerProfile: prof._id, playerUser: prof.user, eventName, eventDate: days(-ago), location: `${prof.district} Sports Complex`,
      offeredPayment: prof.hireRate, details: 'Please arrive 30 minutes early.', status: 'Completed', completedAt: days(-ago + 1), rated: true,
    });
    await Rating.create({ hireRequest: hire._id, hirer: hirer._id, playerProfile: prof._id, stars, review, createdAt: days(-ago + 1) });
  }
  // one reported review for the moderation queue
  const rep = await Rating.findOne({ stars: 3 });
  if (rep) { rep.reported = true; rep.reportReason = 'Review is unfair; I was at practice (demo).'; await rep.save(); }

  const hireDefs = [
    [km, 'Imran Hossain', 'Pending Admin', 'Mirpur Super Series', 10],
    [nj, 'Zihad Alam', 'Pending Admin', 'eFootball Weekly Cup', 6],
    [ra, 'Nasir Uddin', 'Sent to Player', 'Narayanganj Futsal Night', 7],
    [km, 'Hridoy Das', 'Sent to Player', 'Jashore Volleyball Meet', 12],
    [ts, 'Arif Rahman', 'Accepted', 'Cumilla Derby', 4],
    [nj, 'Sabbir Ahmed', 'Accepted', 'Halishahar Premier Match', 9],
    [ra, 'Sadia Akter', 'Declined', 'PUBG Girls Cup', 5],
    [km, 'Jahid Khan', 'Cancelled', 'Barishal Friendly', 8],
  ];
  for (const [hirer, player, status, eventName, ahead] of hireDefs) {
    const prof = profiles[player];
    await HireRequest.create({
      hirer: hirer._id, playerProfile: prof._id, playerUser: prof.user, eventName, eventDate: days(ahead), location: `${prof.district} Stadium`,
      offeredPayment: prof.hireRate + 200, details: 'Kit provided. Lunch included.', status,
      reason: status === 'Declined' ? 'Schedule clash with another event.' : status === 'Cancelled' ? 'Rejected by admin: incomplete event details.' : undefined,
      cancelledBy: status === 'Cancelled' ? 'admin' : undefined,
    });
  }
  for (const p of Object.values(profiles)) await recomputeProfileStats(p._id);

  // ---- teams & squads
  const teams = {
    cumilla: await Team.create({ name: 'Cumilla United FC', type: 'team', captain: km._id, sport: sportDocs.Football._id,
      members: ['Arif Rahman', 'Shamim Ali', 'Rasel Mia', 'Tuhin Das', 'Imtiaz Karim', 'Biplob Roy', 'Sajib Khan'].map((n, k) => ({ name: n, role: k === 0 ? 'Striker' : 'Player' })) }),
    wolves: await Team.create({ name: 'Dhaka Wolves', type: 'squad', captain: ra._id, sport: sportDocs.PUBG._id,
      members: [['Fahim Reza', 'IGL', 'SHD_Fahim'], ['Sadia Akter', 'Sniper', 'SadiaSniper'], ['Hasan Mahmud', 'Assaulter', 'HM_Wolf'], ['Rifat Hossain', 'Support', 'RifatSup']].map(([name, role, inGameId]) => ({ name, role, inGameId })) }),
    titans: await Team.create({ name: 'Chattogram Titans', type: 'squad', captain: nj._id, sport: sportDocs['Free Fire']._id,
      members: [['Tasnim Jahan', 'Rusher', 'NovaTJ'], ['Mahin Uddin', 'Sniper', 'MahinSnp'], ['Rakib Chowdhury', 'Support', 'RakibCTG'], ['Iqbal Hasan', 'IGL', 'IqbalIGL']].map(([name, role, inGameId]) => ({ name, role, inGameId })) }),
    stars: await Team.create({ name: 'Gulshan Strikers', type: 'team', captain: km._id, sport: sportDocs.Futsal._id,
      members: ['Rubel Sarker', 'Nasir Uddin', 'Sabit Rahman', 'Mizan Ali', 'Ovi Das'].map((n) => ({ name: n, role: 'Player' })) }),
  };

  // ---- tournaments
  const T = async (organizer, sport, name, o) => Tournament.create({ organizer: organizer._id, sport: sportDocs[sport]._id, name, ...o });
  const t = {};
  t.tape = await T(km, 'Tape Tennis', 'Dhaka Premier Tape Tennis Cup', {
    description: 'The biggest night-time tape tennis knockout of the season, played under lights at Mirpur.', format: 'Knockout', entryFee: 1500,
    prize: '৳60,000 + trophy', mode: 'Venue', venue: 'Mirpur Stadium Ground 2', district: 'Dhaka', startDate: days(18), endDate: days(21), slots: 16, registrationDeadline: days(12),
    rules: '8 overs per side. Tape tennis ball only. Teams of 8 players. Umpire decisions are final.', status: 'Approved' });
  t.futsal = await T(nj, 'Futsal', 'Chattogram Futsal Championship', {
    description: 'Fast, skilful 5-a-side futsal action in the port city.', format: 'Group + Knockout', entryFee: 2000, prize: '৳40,000', mode: 'Venue',
    venue: 'Port City Indoor Arena', district: 'Chattogram', startDate: days(25), endDate: days(27), slots: 12, registrationDeadline: days(20),
    rules: '5-a-side, 20 minute matches. Squad of up to 9 players.', status: 'Approved' });
  t.cricket = await T(ra, 'Cricket', 'Sylhet Cricket Carnival', {
    description: 'T20 carnival among Sylhet division clubs and corporate sides.', format: 'League', entryFee: 5000, prize: '৳1,00,000', mode: 'Venue',
    venue: 'Sylhet District Stadium', district: 'Sylhet', startDate: days(32), endDate: days(40), slots: 8, registrationDeadline: days(26),
    rules: 'T20 format. 15-member squads. White ball, coloured kit.', status: 'Approved' });
  t.pubg = await T(ra, 'PUBG', 'PUBG Mobile Bangladesh Clash', {
    description: 'Online squad tournament with weekly lobbies and a grand final.', format: 'Battle Royale', entryFee: 0, prize: '৳75,000', mode: 'Online', venue: 'Online',
    startDate: days(-1), endDate: days(6), slots: 24, registrationDeadline: days(-3), rules: 'Squads of 4. Custom room IDs shared on WhatsApp. No emulators.', status: 'Live' });
  t.ff = await T(nj, 'Free Fire', 'Free Fire Grand Showdown', {
    description: 'Open Free Fire squad tournament, all districts welcome.', format: 'Battle Royale', entryFee: 300, prize: '৳50,000', mode: 'Online', venue: 'Online',
    startDate: days(14), endDate: days(15), slots: 16, registrationDeadline: days(9), rules: 'Squads of 4. Mobile only. Fair play enforced.', status: 'Approved' });
  t.football = await T(km, 'Football', 'Winter Football League', {
    description: '7-a-side winter league, completed last month.', format: 'League', entryFee: 3000, prize: '৳80,000', mode: 'Venue',
    venue: 'Cumilla Stadium', district: 'Cumilla', startDate: days(-30), endDate: days(-20), slots: 8, registrationDeadline: days(-35), rules: '7-a-side, 40 minute matches.',
    status: 'Completed', acceptedCount: 2,
    results: { summary: 'Cumilla United FC lifted the trophy after a 3-1 final.', placements: [{ position: 1, name: 'Cumilla United FC', prize: '৳50,000' }, { position: 2, name: 'Dhaka Rovers', prize: '৳20,000' }], publishedAt: days(-19) } });
  t.volley = await T(ts, 'Volleyball', 'Volleyball Summer Slam', {
    description: 'Open volleyball tournament in Rajshahi.', format: 'Knockout', entryFee: 800, prize: '৳15,000', mode: 'Venue', venue: 'Rajshahi College Court', district: 'Rajshahi',
    startDate: days(40), endDate: days(41), slots: 8, registrationDeadline: days(33), rules: '6-a-side best of 3 sets.', status: 'Approved' });
  t.efoot = await T(nj, 'eFootball', 'eFootball Cup Season 2', {
    description: 'Online 1v1 eFootball cup.', format: 'Knockout', entryFee: 100, prize: '৳10,000', mode: 'Online', venue: 'Online', startDate: days(20), endDate: days(21),
    slots: 32, registrationDeadline: days(15), rules: '1v1 knockout. Default match settings.', status: 'Pending' });
  t.bad = await T(ts, 'Badminton', 'Rajshahi Badminton Open', {
    description: 'Open singles and doubles.', format: 'Knockout', entryFee: 500, prize: '৳12,000', mode: 'Venue', venue: 'Rajshahi Indoor Stadium', district: 'Rajshahi',
    startDate: days(30), endDate: days(31), slots: 16, registrationDeadline: days(24), rules: 'Best of 3 games to 21.', status: 'Rejected', rejectionReason: 'Please add exact venue address and an entry-fee refund policy.' });

  // ---- registrations
  const reg = async (tour, status, doc) => {
    const r = await Registration.create({ tournament: tour._id, status, ...doc, entryKey: doc.team ? `team:${doc.team}` : `player:${doc.playerProfile}` });
    if (status === 'Accepted' && tour.status !== 'Completed') await Tournament.updateOne({ _id: tour._id }, { $inc: { acceptedCount: 1 } });
    return r;
  };
  await reg(t.pubg, 'Accepted', { registrant: ra._id, type: 'squad', team: teams.wolves._id });
  await reg(t.ff, 'Accepted', { registrant: nj._id, type: 'squad', team: teams.titans._id });
  await reg(t.futsal, 'Pending', { registrant: km._id, type: 'team', team: teams.stars._id });
  await reg(t.football, 'Accepted', { registrant: km._id, type: 'team', team: teams.cumilla._id });
  await reg(t.tape, 'Accepted', { registrant: users['Masud Rana']._id, type: 'player', playerProfile: profiles['Masud Rana']._id });
  await reg(t.tape, 'Pending', { registrant: users['Faisal Karim']._id, type: 'player', playerProfile: profiles['Faisal Karim']._id, note: 'Available all four days.' });
  await reg(t.futsal, 'Accepted', { registrant: users['Rubel Sarker']._id, type: 'player', playerProfile: profiles['Rubel Sarker']._id });
  await reg(t.cricket, 'Rejected', { registrant: users['Nayeem Chowdhury']._id, type: 'player', playerProfile: profiles['Nayeem Chowdhury']._id, reason: 'Squad entries only for this event.' });

  // ---- notifications
  const note = (user, type, message, link, read = false) => Notification.create({ user: user._id, type, message, link, read });
  await note(users['Rakibul Hasan'], 'profile', 'Your player profile was approved and is now public.', `/player.html?id=${profiles['Rakibul Hasan']._id}`, true);
  await note(users['Rakibul Hasan'], 'rating', 'Kamal Hossain rated you 5/5 for "Gulshan Corporate Cup".', `/player.html?id=${profiles['Rakibul Hasan']._id}`);
  await note(users['Nasir Uddin'], 'hire', 'New hire request: "Narayanganj Futsal Night". Review and respond.', '/dashboard.html#received');
  await note(users['Hridoy Das'], 'hire', 'New hire request: "Jashore Volleyball Meet". Review and respond.', '/dashboard.html#received');
  await note(km, 'tournament', '"Dhaka Premier Tape Tennis Cup" was approved and is now public. Registration is open.', `/tournament.html?id=${t.tape._id}`);
  await note(km, 'registration', 'New team registration for Chattogram Futsal Championship.', '/dashboard.html#tournaments');
  await note(nj, 'hire', 'Sabbir Ahmed accepted your hire request for "Halishahar Premier Match".', '/dashboard.html#hires');
  await note(admin, 'hire', 'New hire request: Mirpur Super Series (Imran Hossain)', '/admin.html#hires');
  await note(admin, 'tournament', 'New tournament awaiting approval: eFootball Cup Season 2', '/admin.html#tournaments');

  console.log('Done. Demo accounts (DEVELOPMENT ONLY):');
  console.log('  admin  : admin@xtrike.local / Admin@12345');
  console.log('  member : kamal.hossain@xtrike.local / Member@12345   (hirer + organizer)');
  console.log('  member : rakibul.hasan@xtrike.local / Member@12345   (cricketer)');
  process.exit(0);
}

run().catch((e) => { console.error(e); process.exit(1); });
