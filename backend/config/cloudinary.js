import { v2 as cloudinary } from 'cloudinary';

let configured = false;

export const initCloudinary = () => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (
    !cloudName ||
    !apiKey ||
    !apiSecret ||
    cloudName === 'your_cloud_name' ||
    apiKey === 'your_api_key' ||
    apiSecret === 'your_api_secret'
  ) {
    configured = false;
    console.warn(
      '[Cloudinary] Credentials not configured in .env. Image upload to Cloudinary will remain disabled until configured.'
    );
    return false;
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  configured = true;
  console.log(`[Cloudinary] Configured for cloud: ${cloudName}`);
  return true;
};

export const isCloudinaryConfigured = () => configured;

export const verifyCloudinaryConnection = async () => {
  if (!configured) {
    return {
      configured: false,
      verified: false,
      uploadFolder: process.env.CLOUDINARY_UPLOAD_FOLDER || 'birthday-comic',
    };
  }

  try {
    const ping = await cloudinary.api.ping();
    return {
      configured: true,
      verified: ping?.status === 'ok',
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      uploadFolder: process.env.CLOUDINARY_UPLOAD_FOLDER || 'birthday-comic',
    };
  } catch {
    return {
      configured: true,
      verified: false,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      uploadFolder: process.env.CLOUDINARY_UPLOAD_FOLDER || 'birthday-comic',
    };
  }
};

export const getCloudinaryStatus = () => ({
  configured,
  cloudName: configured ? process.env.CLOUDINARY_CLOUD_NAME : null,
  uploadFolder: process.env.CLOUDINARY_UPLOAD_FOLDER || 'birthday-comic',
});

/**
 * Generate optimized and thumbnail URLs using Cloudinary transformations.
 */
export const buildTransformedUrls = (publicId) => {
  if (!configured || !publicId) {
    return { optimizedUrl: '', thumbnailUrl: '' };
  }

  const optimizedUrl = cloudinary.url(publicId, {
    fetch_format: 'auto',
    quality: 'auto:good',
    width: 1600,
    crop: 'limit',
    secure: true,
  });

  const thumbnailUrl = cloudinary.url(publicId, {
    fetch_format: 'auto',
    quality: 'auto:eco',
    width: 480,
    height: 480,
    crop: 'fill',
    gravity: 'auto',
    secure: true,
  });

  return { optimizedUrl, thumbnailUrl };
};

export default cloudinary;
