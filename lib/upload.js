const multer = require("multer");
const fsSync = require("fs");
const path = require("path");

const ALLOWED_VIDEO_EXTENSIONS = new Set([".mp4", ".webm", ".mov"]);
const ALLOWED_VIDEO_MIMES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

const ALLOWED_IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

function createDiskUploadMiddleware({
  destDir,
  fieldName,
  filePrefix,
  allowedExtensions,
  allowedMimes,
  defaultExt,
  maxSizeBytes,
  invalidTypeError,
  oversizeError,
  genericError,
}) {
  const uploader = multer({
    storage: multer.diskStorage({
      destination(req, file, cb) {
        try {
          fsSync.mkdirSync(destDir, { recursive: true });
          cb(null, destDir);
        } catch (err) {
          cb(err);
        }
      },
      filename(req, file, cb) {
        const ext = path.extname(file.originalname || "").toLowerCase();
        const safeExt = allowedExtensions.has(ext) ? ext : defaultExt;
        const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        cb(null, `${filePrefix}-${uniqueSuffix}${safeExt}`);
      },
    }),
    limits: { fileSize: maxSizeBytes },
    fileFilter(req, file, cb) {
      const ext = path.extname(file.originalname || "").toLowerCase();
      const mime = (file.mimetype || "").toLowerCase();
      if (!allowedExtensions.has(ext) || !allowedMimes.has(mime)) {
        return cb(new Error(invalidTypeError));
      }
      return cb(null, true);
    },
  });

  return function handleUpload(req, res, next) {
    uploader.single(fieldName)(req, res, (err) => {
      if (err) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({ error: oversizeError });
        }
        return res.status(400).json({ error: err.message || genericError });
      }
      return next();
    });
  };
}

function createMediaUploadMiddlewares(dirs, options = {}) {
  const videosDestDir =
    typeof dirs === "string"
      ? path.join(dirs, "assets", "videos")
      : dirs.videosDir;
  const screenshotsDestDir =
    typeof dirs === "string"
      ? path.join(dirs, "assets", "screenshots")
      : dirs.screenshotsDir;

  const maxVideoSizeBytes =
    typeof options.maxVideoSizeBytes === "number" && options.maxVideoSizeBytes > 0
      ? options.maxVideoSizeBytes
      : 100 * 1024 * 1024;
  const maxImageSizeBytes =
    typeof options.maxImageSizeBytes === "number" && options.maxImageSizeBytes > 0
      ? options.maxImageSizeBytes
      : 10 * 1024 * 1024;

  const handleVideoUpload = createDiskUploadMiddleware({
    destDir: videosDestDir,
    fieldName: "video",
    filePrefix: "tutorial",
    allowedExtensions: ALLOWED_VIDEO_EXTENSIONS,
    allowedMimes: ALLOWED_VIDEO_MIMES,
    defaultExt: ".mp4",
    maxSizeBytes: maxVideoSizeBytes,
    invalidTypeError: "صيغة الفيديو غير مدعومة (المسموح: MP4, WebM, MOV فقط)",
    oversizeError: "حجم الفيديو كبير جداً (الحد الأقصى 100 ميغابايت)",
    genericError: "فشل رفع ملف الفيديو",
  });

  const handleScreenshotUpload = createDiskUploadMiddleware({
    destDir: screenshotsDestDir,
    fieldName: "screenshot",
    filePrefix: "screen",
    allowedExtensions: ALLOWED_IMAGE_EXTENSIONS,
    allowedMimes: ALLOWED_IMAGE_MIMES,
    defaultExt: ".jpg",
    maxSizeBytes: maxImageSizeBytes,
    invalidTypeError: "صيغة الصورة غير مدعومة (المسموح: JPG, PNG, WEBP فقط)",
    oversizeError: "حجم الصورة كبير جداً (الحد الأقصى 10 ميغابايت)",
    genericError: "فشل رفع لقطة الشاشة",
  });

  return { handleVideoUpload, handleScreenshotUpload };
}

module.exports = {
  createDiskUploadMiddleware,
  createMediaUploadMiddlewares,
};
