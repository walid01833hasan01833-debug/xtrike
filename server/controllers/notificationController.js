const Notification = require('../models/Notification');
const { ApiError, asyncHandler, isObjectId, parsePaging, pageMeta } = require('../utils/helpers');

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePaging(req.query, 20, 50);
  const filter = { user: req.user._id };
  if (req.query.unread === '1') filter.read = false;
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);
  res.json({ success: true, notifications: items, unread, ...pageMeta(total, page, limit) });
});

exports.unreadCount = asyncHandler(async (req, res) => {
  res.json({ success: true, unread: await Notification.countDocuments({ user: req.user._id, read: false }) });
});

exports.markRead = asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, 'Notification not found');
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { read: true }, { new: true });
  if (!n) throw new ApiError(404, 'Notification not found');
  res.json({ success: true, notification: n });
});

exports.markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ success: true });
});

exports.remove = asyncHandler(async (req, res) => {
  if (!isObjectId(req.params.id)) throw new ApiError(404, 'Notification not found');
  await Notification.deleteOne({ _id: req.params.id, user: req.user._id });
  res.json({ success: true });
});
