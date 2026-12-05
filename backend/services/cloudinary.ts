import { v2 as cloudinary } from 'cloudinary';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface UploadedImageResult {
  url: string;
  storage: 'cloudinary' | 'local-dev';
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

export const LOCAL_UPLOADS_DIR = path.resolve(process.cwd(), 'backend', 'uploads');

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    (process.env.CLOUDINARY_CLOUD_NAME || '').trim() &&
      (process.env.CLOUDINARY_API_KEY || '').trim() &&
      (process.env.CLOUDINARY_API_SECRET || '').trim()
  );
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export async function uploadImageBuffer(
  buffer: Buffer,
  mimeType: string,
  folder = 'ecotrack-ai'
): Promise<UploadedImageResult> {
  const ext = MIME_TO_EXT[mimeType.toLowerCase()];
  if (!ext) {
    throw new Error(`Unsupported image format: ${mimeType}. Allowed: JPEG, PNG, WEBP, GIF.`);
  }

  if (isCloudinaryConfigured()) {
    configureCloudinary();
    const dataUri = `data:${mimeType};base64,${buffer.toString('base64')}`;
    const result = await cloudinary.uploader.upload(dataUri, {
      folder,
      resource_type: 'image',
    });
    return { url: result.secure_url, storage: 'cloudinary' };
  }

  // Documented local development fallback — ephemeral on stateless cloud hosts;
  // configure CLOUDINARY_* env variables for persistent production storage.
  if (!fs.existsSync(LOCAL_UPLOADS_DIR)) {
    fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
  }
  const filename = `${crypto.randomUUID()}${ext}`;
  const targetPath = path.resolve(LOCAL_UPLOADS_DIR, filename);
  if (!targetPath.startsWith(LOCAL_UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload target path.');
  }
  await fs.promises.writeFile(targetPath, buffer);
  return { url: `/uploads/${filename}`, storage: 'local-dev' };
}
