# XTRIKE — Sports Discovery, Player Hiring & Tournament Platform

A full-stack web application for Bangladeshi sports built with **HTML5, CSS3, Vanilla JavaScript, Node.js, Express.js, MongoDB and Mongoose**.

Players can create sport-specific profiles across Cricket, Football, Esports (PUBG, Free Fire, eFootball, etc.) and Others (Futsal, Tape Tennis, Badminton, Kabaddi, Volleyball), get discovered and hired, earn verified ratings, and compete in tournaments.

> **Payment scope note:** Payment amounts are recorded only. Actual payments happen outside XTRIKE (cash, bKash, Nagad, etc.). Online payment gateways, live scores, video streaming, Bangla/English toggle, sponsors, and coach/referee hiring are outside v1 scope.

---

## Tech Stack

- **Frontend:** HTML5, CSS3 (mobile-first dark design system), Vanilla ES-module JavaScript, locally served `lucide` icons & `@fontsource` fonts (`Inter` + `Barlow Condensed`).
- **Backend:** Node.js, Express.js 4, Helmet, CORS, rate-limiting, NoSQL sanitization.
- **Database:** MongoDB + Mongoose 8 (9 collections: `users`, `sports`, `playerProfiles`, `hireRequests`, `ratings`, `tournaments`, `teams`, `registrations`, `notifications`).
- **Auth & Security:** `bcrypt` password hashing, JWT in `httpOnly` cookie (with `Bearer` header fallback for Postman/tests), role-based access control (`member`, `admin`).
- **File Uploads:** `multer` 2 with magic-byte image validation (JPG/PNG/WebP, 3 MB limit).

---

## Quick Start (Local Development)

### 1. Prerequisites
- Node.js **18+**
- Docker (for local MongoDB) — **or** a MongoDB Atlas connection string

### 2. Install dependencies & configure `.env`
```bash
npm install
npm run setup
```
`npm run setup` creates `.env` from `.env.example` with a freshly generated `JWT_SECRET`.

### 3. Start MongoDB
**Option A — Docker (recommended for local dev/testing):**
```bash
docker run -d --name xtrike-mongo -p 27017:27017 -v xtrike-mongo-data:/data/db mongo:7
```

**Option B — MongoDB Atlas (cloud alternative):**
Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas), whitelist your IP, create a database user, and update `MONGODB_URI` in `.env`:
```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/xtrike?retryWrites=true&w=majority
```

### 4. Seed demo data (development only)
```bash
npm run seed
```
> ⚠️ **Warning:** `npm run seed` wipes all existing collections and refuses to run when `NODE_ENV=production`.

### 5. Run the server
```bash
npm start
# or with auto-reload:
npm run dev
```
Open **http://localhost:5000** in your browser.

### 6. Run end-to-end API tests
With the server and MongoDB running:
```bash
npm test
```

---

## Development Demo Accounts

> **DEVELOPMENT ONLY — Never use these credentials in production.**

| Role | Email | Password | Notes |
|---|---|---|---|
| Admin | `admin@xtrike.local` | `Admin@12345` | Full approval queues, user/sport/review management |
| Member | `kamal.hossain@xtrike.local` | `Member@12345` | Hirer, tournament organizer, pending player profile |
| Member | `rakibul.hasan@xtrike.local` | `Member@12345` | Verified top-rated Cricket player |

Additional seeded members use `Member@12345`.

---

## Leaderboard Weighted Ranking Formula

Because the proposal requires a weighted ranking without fixing an equation, XTRIKE uses this transparent formula:

```text
bayes   = (n * avg + 3 * 3.5) / (n + 3)
hireFac = min(1, ln(1 + hires) / ln(1 + 30))
score   = 100 * (0.70 * bayes / 5 + 0.30 * hireFac)
```

- `n`: count of non-removed verified ratings
- `avg`: average star rating (1–5)
- `hires`: completed hires
- Effect: a single 5-star review scores ~60, while 30 completed hires at 4.5★ score ~92.

---

## Project Structure

```text
xtrike/
├── client/
│   ├── assets/           # Logo mark & sports imagery
│   ├── css/main.css      # Design system & responsive styles
│   ├── js/lib/           # API wrapper, shared UI helpers, nav/footer layout
│   ├── js/pages/         # Page-specific modules
│   └── pages/            # HTML pages served at site root
├── server/
│   ├── config/           # Environment & MongoDB connection
│   ├── controllers/      # REST API handlers
│   ├── middleware/       # Auth, validation, upload, security, error handler
│   ├── models/           # 9 Mongoose schemas
│   ├── routes/           # Express routers
│   ├── seed/seed.js      # Development demo data seeder
│   ├── services/         # Notifications & leaderboard ranking service
│   ├── utils/            # Constants & helpers
│   ├── app.js            # Express app factory
│   ├── server.js         # Entry point
│   └── setup.js          # .env generator
├── tests/api.test.js     # End-to-end API tests (node:test)
├── uploads/              # Uploaded profile photos & tournament banners
├── .env.example
├── .gitignore
└── package.json
```

---

## Completed Features

- Responsive Homepage with hero, 4 sport category cards, featured & top-rated players, upcoming & recent tournaments, how it works, live platform stats, CTA & footer.
- Dynamic Sports Categories (`Cricket`, `Football`, `Esports`, `Others`) driven by the `sports` collection (new sports/games can be added from Admin without code changes).
- Player Directory with search, category, sport, position, district, hire rate, min rating, verified filter, sorting & pagination.
- Detailed Player Profile with esports fields (`inGameId`, `inGameRank`), sport-specific details, verified reviews, review reporting, and Hire Player modal.
- Secure Authentication (`register`, `login`, `logout`, `me`, update profile/avatar, change password).
- End-to-End Hiring Workflow (`Pending Admin` → `Sent to Player` → `Accepted`/`Declined`/`Cancelled` → `Completed` → 1–5★ Rating with duplicate prevention).
- Tournament Management & Registration (Player / Team / Esports Squad, organizer review of rosters, Go Live, publish final results).
- Weighted Leaderboards (by category, sport, district, `All Time` / `This Month`).
- Member Dashboard (Overview, My Profiles, Sent Hires, Received Hires, My Tournaments, Registrations, Teams & Squads, Notifications, Settings).
- Admin Dashboard (Overview with charts & activity, Player approval + Verified badge, Hire approval, Tournament approval, User suspend/ban/restore, Sports & Games CRUD, Review moderation).
- About & Contact page and 404 page.
