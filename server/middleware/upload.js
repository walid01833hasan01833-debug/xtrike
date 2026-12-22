const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { uploadDir } = require('../config/env');
const { enabled: cloudinaryEnabled, uploadBuffer } = require('../services/cloudinary');
const { ApiError } = require('../utils/helpers');

const MAX_BYTES = 3 * 1024 * 1024; // 3 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1, fields: 40 },
  fileFilter(req, file, cb) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.mimetype)) {
      return cb(new ApiError(422, 'Only JPG, PNG or WebP images are allowed'));
    }
    cb(null, true);
  },
});

/** Detects the real image type from magic bytes (never trusts the client MIME). */
function detectExt(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return '.webp';
  return null;
}

/**
 * Accepts an optional single image under `field`, validates magic bytes, and uploads to
 * Cloudinary (when configured) or local /uploads. Sets req.uploadedPath & req.uploadedPublicId.
 */
function imageUpload(field, folder = 'xtrike') {
  const handler = upload.single(field);
  return (req, res, next) => {
    handler(req, res, async (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') return next(new ApiError(413, 'Image must be 3 MB or smaller'));
        return next(err instanceof ApiError || err.status ? err : new ApiError(422, err.message));
      }
      if (!req.file) return next();
      const ext = detectExt(req.file.buffer);
      if (!ext) return next(new ApiError(422, 'File is not a valid JPG, PNG or WebP image'));
      try {
        if (cloudinaryEnabled) {
          const { url, publicId } = await uploadBuffer(req.file.buffer, { folder });
          req.uploadedPath = url;
          req.uploadedPublicId = publicId;
          return next();
        }
        const name = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
        fs.mkdirSync(uploadDir, { recursive: true });
        await fs.promises.writeFile(path.join(uploadDir, name), req.file.buffer);
        req.uploadedPath = `/uploads/${name}`;
        req.uploadedPublicId = undefined;
        return next();
      } catch (e) {
        return next(e);
      }
    });
  };
}

module.exports = { imageUpload };
