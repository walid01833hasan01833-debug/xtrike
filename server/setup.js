/* Creates .env with a random JWT secret if one does not exist yet. Run: npm run setup */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  console.log('.env already exists - leaving it untouched.');
} else {
  const example = fs.readFileSync(path.join(__dirname, '..', '.env.example'), 'utf8');
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(envPath, example.replace('change-me-to-a-long-random-string', secret), { mode: 0o600 });
  console.log('Created .env with a freshly generated JWT_SECRET.');
}
fs.mkdirSync(path.join(__dirname, '..', 'uploads'), { recursive: true });
