const Notification = require('../models/Notification');

/** Create a notification; never lets a failure break the main workflow. */
async function notify(userId, { type = 'info', message, link }) {
  try {
    if (!userId) return null;
    return await Notification.create({ user: userId, type, message, link });
  } catch (err) {
    console.error('[notify] failed:', err.message);
    return null;
  }
}

async function notifyMany(userIds, payload) {
  try {
    const unique = [...new Set(userIds.map(String))];
    if (!unique.length) return;
    await Notification.insertMany(unique.map((u) => ({ user: u, ...payload })), { ordered: false });
  } catch (err) {
    console.error('[notifyMany] failed:', err.message);
  }
}

module.exports = { notify, notifyMany };
