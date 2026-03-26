const crypto = require('crypto');

function getCloudinaryConfig() {
  const cloudName = String(process.env.BEDRIVA_CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = String(process.env.BEDRIVA_CLOUDINARY_API_KEY || '').trim();
  const apiSecret = String(process.env.BEDRIVA_CLOUDINARY_API_SECRET || '').trim();
  const baseFolder = String(process.env.BEDRIVA_CLOUDINARY_FOLDER || 'bedriva').trim();

  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }

  return {
    apiKey,
    apiSecret,
    baseFolder,
    cloudName,
  };
}

function signUpload(params, apiSecret) {
  const payload = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');

  return crypto.createHash('sha1').update(`${payload}${apiSecret}`).digest('hex');
}

async function uploadImageBuffer({ buffer, fileName, folder, mimeType }) {
  const config = getCloudinaryConfig();

  if (!config) {
    const error = new Error(
      'Cloud image upload is not configured. Set BEDRIVA_CLOUDINARY_CLOUD_NAME, BEDRIVA_CLOUDINARY_API_KEY, and BEDRIVA_CLOUDINARY_API_SECRET.'
    );
    error.status = 503;
    throw error;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signUpload(
    {
      folder,
      timestamp,
    },
    config.apiSecret
  );
  const formData = new FormData();

  formData.append(
    'file',
    new Blob([buffer], { type: mimeType || 'image/jpeg' }),
    fileName || `bedriva-${timestamp}.jpg`
  );
  formData.append('api_key', config.apiKey);
  formData.append('timestamp', String(timestamp));
  formData.append('signature', signature);
  formData.append('folder', folder);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );
  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.secure_url) {
    const error = new Error(
      payload?.error?.message || 'Image upload failed while sending the file to cloud storage.'
    );
    error.status = 502;
    throw error;
  }

  return {
    imageUrl: payload.secure_url,
    publicId: payload.public_id,
  };
}

module.exports = {
  getCloudinaryConfig,
  uploadImageBuffer,
};
