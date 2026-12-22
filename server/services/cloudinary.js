const fs = require('fs');
const path = require('path');
const { v2: cloudinary } = require('cloudinary');
const cfg = require('../config/env');

const enabled = Boolean(
  cfg.cloudinary.cloudName && cfg.cloudinary.apiKey && cfg.cloudinary.apiSecret
);

if (enabled) {
  cloudinary.config({
    cloud_name: cfg.cloudinary.cloudName,
    api_key: cfg.cloudinary.apiKey,
    api_secret: cfg.cloudinary.apiSecret,
    secure: true,
  });
}

function uploadBuffer(buffer, { folder = 'xtrike' } = {}) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (err, result) => {
        if (err) return reject(err);
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(buffer);
  });
}

/** Deletes an asset by Cloudinary public_id (or removes a local /uploads/ file). Never throws. */
async function deleteAsset(publicId, localUrl) {
  try {
    if (publicId && enabled) {
      await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
    } else if (localUrl && String(localUrl).startsWith('/uploads/')) {
      const file = path.join(cfg.uploadDir, path.basename(localUrl));
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
  } catch (err) {
    console.error('[media] failed to delete asset:', publicId || localUrl, err.message);
  }
}

module.exports = { cloudinary, enabled, uploadBuffer, deleteAsset };
