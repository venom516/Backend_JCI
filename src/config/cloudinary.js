const { v2: cloudinary } = require('cloudinary');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

cloudinary.signedRawDownloadUrl = (publicId, format, targetFilename) => {
  const timestamp = Math.floor(Date.now() / 1000);
  const expiresAt = timestamp + 3600;
  const safeFilename = String(targetFilename || publicId.split('/').pop() || 'document')
    .replace(/[^\w.-]/g, '_')
    .replace(/^[.]+|[.]+$/g, '');

  const params = cloudinary.utils.sign_request({
    timestamp,
    public_id: publicId,
    format: format || undefined,
    type: 'upload',
    attachment: true,
    expires_at: expiresAt,
    target_filename: safeFilename,
  });

  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, String(value));
    }
  });

  return `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/raw/download?${query.toString()}`;
};

module.exports = cloudinary;
