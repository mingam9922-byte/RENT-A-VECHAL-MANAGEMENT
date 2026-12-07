const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/appError');

const VEHICLE_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/vehicles');
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_FILES_PER_UPLOAD = 5;

const ALLOWED_MIME_TO_EXT = new Map([
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

// Ensure local upload directory exists.
fs.mkdirSync(VEHICLE_UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(VEHICLE_UPLOAD_DIR, { recursive: true });
    cb(null, VEHICLE_UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const canonicalExt = ALLOWED_MIME_TO_EXT.get((file.mimetype || '').toLowerCase()) || '.jpg';
    const uniqueName = `vehicle-${Date.now()}-${crypto.randomUUID()}${canonicalExt}`;
    cb(null, uniqueName);
  },
});

/**
 * Rejects disallowed MIME types, disallowed extensions, and executable files before saving.
 */
function fileFilter(req, file, cb) {
  const mime = (file.mimetype || '').toLowerCase();
  const ext = path.extname(file.originalname || '').toLowerCase();

  if (!ALLOWED_MIME_TO_EXT.has(mime) || !ALLOWED_EXTENSIONS.has(ext)) {
    return cb(
      new AppError('Invalid image file type. Only JPG, JPEG, PNG, and WEBP images are allowed.', 400)
    );
  }

  return cb(null, true);
}

const multerUploader = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: MAX_FILES_PER_UPLOAD,
  },
}).fields([
  { name: 'images', maxCount: MAX_FILES_PER_UPLOAD },
  { name: 'image', maxCount: 1 },
]);

/**
 * Checks the binary magic bytes of a file to ensure it is genuinely a JPG, PNG, or WEBP image.
 *
 * @param {string} filePath
 * @returns {Promise<boolean>}
 */
async function hasValidImageMagicBytes(filePath) {
  const handle = await fsp.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(12);
    const { bytesRead } = await handle.read(buffer, 0, 12, 0);
    if (bytesRead < 4) {
      return false;
    }

    // JPEG: FF D8 FF
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    const isPng =
      bytesRead >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a;
    // WEBP: "RIFF" .... "WEBP"
    const isWebp =
      bytesRead >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP';

    return isJpeg || isPng || isWebp;
  } finally {
    await handle.close();
  }
}

/**
 * Safely removes uploaded files from disk (used when validation or DB save fails).
 *
 * @param {Array<{ path?: string }>} files
 * @returns {Promise<void>}
 */
async function cleanupUploadedFiles(files) {
  if (!Array.isArray(files) || files.length === 0) {
    return;
  }

  await Promise.all(
    files.map((file) => {
      if (!file || !file.path) return Promise.resolve();
      return fsp.unlink(file.path).catch(() => {});
    })
  );
}

/**
 * Express middleware handling single or multiple vehicle image uploads with Multer + magic-byte validation.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function uploadVehicleImages(req, res, next) {
  multerUploader(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError('Image file size exceeds the 5 MB limit', 400));
        }
        if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
          return next(new AppError(`You can upload at most ${MAX_FILES_PER_UPLOAD} images at a time`, 400));
        }
        return next(new AppError(err.message || 'File upload failed', 400));
      }
      return next(err);
    }

    const collected = [];
    if (req.files && Array.isArray(req.files.images)) {
      collected.push(...req.files.images);
    }
    if (req.files && Array.isArray(req.files.image)) {
      collected.push(...req.files.image);
    }

    if (collected.length > MAX_FILES_PER_UPLOAD) {
      await cleanupUploadedFiles(collected);
      return next(new AppError(`You can upload at most ${MAX_FILES_PER_UPLOAD} images at a time`, 400));
    }

    try {
      for (const file of collected) {
        const validSignature = await hasValidImageMagicBytes(file.path);
        if (!validSignature) {
          await cleanupUploadedFiles(collected);
          return next(
            new AppError(
              'Invalid image file content. Only genuine JPG, JPEG, PNG, and WEBP files are allowed.',
              400
            )
          );
        }
      }

      req.uploadedImages = collected.map((file) => ({
        fileName: file.filename,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        path: file.path,
        imageUrl: `/uploads/vehicles/${file.filename}`,
      }));

      return next();
    } catch (verifyError) {
      await cleanupUploadedFiles(collected);
      return next(verifyError);
    }
  });
}

module.exports = {
  VEHICLE_UPLOAD_DIR,
  uploadVehicleImages,
  cleanupUploadedFiles,
  hasValidImageMagicBytes,
};
