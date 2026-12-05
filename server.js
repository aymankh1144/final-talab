require("dotenv").config();
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const FormData = require("form-data");
const fsSync = require("fs");
const fs = require("fs").promises;
const path = require("path");

const fetchFn = (...args) =>
  import("node-fetch").then(({ default: fetch }) => fetch(...args));

const CONTENT_TYPES = new Set(["offers", "videos", "restaurants", "screenshots"]);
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

/** Build a validated Multer disk-upload Express middleware. */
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

const DEFAULT_SETTINGS = {
  whatsappNumber: "",
  facebookUrl: "",
  instagramUrl: "",
  whatsappGroupUrl: "",
  appStoreUrl: "",
  googlePlayUrl: "",
  apkUrl: "",
  captainDepositAmount: "350 ألف ليرة",
  telegramChatIds: ["2024001342", "1927352258", "-1003849324453"],
  partnerTelegramChatIds: [],
  videos: [],
};

function createApp(options = {}) {
  const dataDir = options.dataDir || path.join(__dirname, "data");
  const publicDir = options.publicDir || path.join(__dirname, "public");
  const botToken =
    options.botToken !== undefined ? options.botToken : process.env.BOT_TOKEN;
  const adminPassword =
    options.adminPassword !== undefined
      ? options.adminPassword
      : process.env.ADMIN_PASSWORD || "admin123";

  const app = express();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
  });

  const maxVideoSizeBytes =
    typeof options.maxVideoSizeBytes === "number" && options.maxVideoSizeBytes > 0
      ? options.maxVideoSizeBytes
      : 100 * 1024 * 1024;
  const maxImageSizeBytes =
    typeof options.maxImageSizeBytes === "number" && options.maxImageSizeBytes > 0
      ? options.maxImageSizeBytes
      : 10 * 1024 * 1024;

  const handleVideoUpload = createDiskUploadMiddleware({
    destDir: path.join(publicDir, "assets", "videos"),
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
    destDir: path.join(publicDir, "assets", "screenshots"),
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

  app.use(cors());
  app.use(express.json({ limit: "2mb" }));

  const settingsFile = path.join(dataDir, "settings.json");

  async function readJsonFile(filePath, fallback) {
    try {
      const raw = await fs.readFile(filePath, "utf8");
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  async function writeJsonFile(filePath, data) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
  }

  function isAuthorized(req) {
    const authHeader = req.headers["x-admin-password"];
    return Boolean(authHeader && authHeader === adminPassword);
  }

  function requireAuth(req, res, next) {
    if (isAuthorized(req)) {
      return next();
    }
    return res.status(401).json({ error: "غير مصرح" });
  }

  // ======================= SEO & Static Files =======================
  app.get("/sitemap.xml", (req, res) => {
    res.setHeader("Content-Type", "application/xml");
    res.sendFile(path.join(publicDir, "sitemap.xml"));
  });

  app.get("/robots.txt", (req, res) => {
    res.setHeader("Content-Type", "text/plain");
    res.sendFile(path.join(publicDir, "robots.txt"));
  });

  // ======================= Clean Page Routes =======================
  app.get("/", (req, res) => {
    const host = (req.hostname || req.headers.host || "").toLowerCase();
    if (host.startsWith("drivers.")) {
      return res.redirect(302, "/captain");
    }
    return res.sendFile(path.join(publicDir, "index.html"));
  });

  app.get("/partner/join", (req, res) => {
    res.sendFile(path.join(publicDir, "partner-join.html"));
  });

  app.get("/captain", (req, res) => {
    res.sendFile(path.join(publicDir, "captain", "index.html"));
  });

  app.get("/captain/join", (req, res) => {
    res.sendFile(path.join(publicDir, "captain", "join.html"));
  });

  app.get("/captain/info", (req, res) => {
    res.sendFile(path.join(publicDir, "captain", "info.html"));
  });

  app.get("/captain/success", (req, res) => {
    res.sendFile(path.join(publicDir, "captain", "success.html"));
  });

  app.get("/admin", (req, res) => {
    res.sendFile(path.join(publicDir, "admin", "index.html"));
  });

  // Backward-compatible redirects from old drivers.talabatukplus.com URLs
  app.get("/join", (req, res) => res.redirect(301, "/captain/join"));
  app.get("/info", (req, res) => res.redirect(301, "/captain/info"));
  app.get("/success", (req, res) => res.redirect(301, "/captain/success"));

  app.use(express.static(publicDir));

  // ======================= Auth & Settings API =======================
  app.post("/api/login", (req, res) => {
    const { password } = req.body || {};
    if (password && password === adminPassword) {
      return res.json({ success: true });
    }
    return res
      .status(401)
      .json({ success: false, message: "كلمة المرور غير صحيحة" });
  });

  app.get("/api/settings", async (req, res) => {
    try {
      const settings = await readJsonFile(settingsFile, DEFAULT_SETTINGS);
      res.json({ ...DEFAULT_SETTINGS, ...settings });
    } catch (err) {
      console.error("Error reading settings:", err);
      res.status(500).json({ error: "Failed to read settings" });
    }
  });

  app.post("/api/settings", requireAuth, async (req, res) => {
    try {
      const updates = req.body || {};
      const current = await readJsonFile(settingsFile, DEFAULT_SETTINGS);
      const updated = { ...current, ...updates };
      await writeJsonFile(settingsFile, updated);
      res.json({ success: true });
    } catch (err) {
      console.error("Error writing settings:", err);
      res.status(500).json({ error: "Failed to save settings" });
    }
  });

  // ======================= Modular Content APIs =======================
  app.get("/api/content/:type", async (req, res) => {
    const { type } = req.params;
    if (!CONTENT_TYPES.has(type)) {
      return res.status(404).json({ error: "نوع المحتوى غير موجود" });
    }

    try {
      const filePath = path.join(dataDir, `${type}.json`);
      const items = await readJsonFile(filePath, []);
      const includeAll = req.query.all === "1" && isAuthorized(req);
      const result = includeAll
        ? items
        : items.filter((item) => item && item.active !== false);
      res.json(result);
    } catch (err) {
      console.error(`Error reading content (${type}):`, err);
      res.status(500).json({ error: "Failed to load content" });
    }
  });

  app.post("/api/content/:type", requireAuth, async (req, res) => {
    const { type } = req.params;
    if (!CONTENT_TYPES.has(type)) {
      return res.status(404).json({ error: "نوع المحتوى غير موجود" });
    }
    if (!Array.isArray(req.body)) {
      return res
        .status(400)
        .json({ error: "يجب إرسال مصفوفة صالحة من العناصر" });
    }

    try {
      const filePath = path.join(dataDir, `${type}.json`);
      await writeJsonFile(filePath, req.body);
      res.json({ success: true, count: req.body.length });
    } catch (err) {
      console.error(`Error writing content (${type}):`, err);
      res.status(500).json({ error: "Failed to save content" });
    }
  });

  // ======================= Video Upload API (/api/upload/video) =======================
  app.post("/api/upload/video", requireAuth, handleVideoUpload, (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "يرجى اختيار ملف فيديو صالح للرفع" });
    }
    return res.json({
      success: true,
      url: `/assets/videos/${req.file.filename}`,
      filename: req.file.filename,
      size: req.file.size,
    });
  });

  // ======================= Screenshot Upload API (/api/upload/screenshot) =======================
  app.post("/api/upload/screenshot", requireAuth, handleScreenshotUpload, (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "يرجى اختيار صورة صالحة للرفع" });
    }
    return res.json({
      success: true,
      url: `/assets/screenshots/${req.file.filename}`,
      filename: req.file.filename,
      size: req.file.size,
    });
  });

  // ======================= Driver Join API (/api/join) =======================
  app.post(
    "/api/join",
    upload.fields([
      { name: "photo", maxCount: 1 },
      { name: "idFront", maxCount: 1 },
      { name: "idBack", maxCount: 1 },
    ]),
    async (req, res) => {
      try {
        const message =
          typeof req.body?.message === "string" ? req.body.message.trim() : "";

        if (!message) {
          return res
            .status(400)
            .json({ ok: false, description: "بيانات الطلب مطلوبة." });
        }

        if (!botToken) {
          return res.status(503).json({
            ok: false,
            description:
              "خدمة الإرسال غير مهيأة حالياً (BOT_TOKEN غير مضبوط على الخادم).",
          });
        }

        const settings = await readJsonFile(settingsFile, DEFAULT_SETTINGS);
        const chatIds =
          Array.isArray(settings.telegramChatIds) &&
          settings.telegramChatIds.length > 0
            ? settings.telegramChatIds
            : DEFAULT_SETTINGS.telegramChatIds;

        const photoFile = req.files?.["photo"]?.[0];
        const idFrontFile = req.files?.["idFront"]?.[0];
        const idBackFile = req.files?.["idBack"]?.[0];

        async function sendPhoto(chatId, file, caption, parseMode) {
          const form = new FormData();
          form.append("chat_id", chatId);
          form.append("photo", file.buffer, {
            filename: file.originalname,
            contentType: file.mimetype,
          });
          if (caption) form.append("caption", caption);
          if (parseMode) form.append("parse_mode", parseMode);

          const r = await fetchFn(
            `https://api.telegram.org/bot${botToken}/sendPhoto`,
            { method: "POST", body: form },
          );
          return r.json();
        }

        async function sendText(chatId, text) {
          const r = await fetchFn(
            `https://api.telegram.org/bot${botToken}/sendMessage`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                chat_id: chatId,
                text,
                parse_mode: "Markdown",
              }),
            },
          );
          return r.json();
        }

        const sendPromises = chatIds.map(async (id) => {
          if (photoFile && idFrontFile && idBackFile) {
            const r1 = await sendPhoto(id, photoFile, message, "Markdown");
            const r2 = await sendPhoto(id, idFrontFile, "🪪 الوجه الأمامي للهوية");
            const r3 = await sendPhoto(id, idBackFile, "🪪 الوجه الخلفي للهوية");
            return {
              ok: Boolean(r1?.ok && r2?.ok && r3?.ok),
              responses: [r1, r2, r3],
            };
          }
          const r = await sendText(id, message);
          return { ok: Boolean(r?.ok), responses: [r] };
        });

        const results = await Promise.all(sendPromises);

        if (results.every((r) => r.ok)) {
          return res.json({ ok: true });
        }
        return res.status(500).json({
          ok: false,
          description: "Failed to send to some recipients",
          details: results,
        });
      } catch (error) {
        if (error.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({
            ok: false,
            description:
              "حجم الصورة كبير جداً. الحد الأقصى 10 ميغابايت لكل صورة.",
          });
        }
        console.error("Backend Error (/api/join):", error);
        return res
          .status(500)
          .json({ ok: false, description: "Internal Server Error" });
      }
    },
  );

  // ======================= Partner / Restaurant Join API =======================
  app.post("/api/partner-join", async (req, res) => {
    try {
      const cleanStr = (v) => (typeof v === "string" ? v.trim() : "");
      const body = req.body || {};
      const restaurantName = cleanStr(body.restaurantName);
      const ownerName = cleanStr(body.ownerName);
      const phone = cleanStr(body.phone);
      const area = cleanStr(body.area);
      const businessType = cleanStr(body.businessType);
      const notes = cleanStr(body.notes);

      if (!restaurantName || !ownerName || !phone || !area || !businessType) {
        return res.status(400).json({
          ok: false,
          description: "يرجى تعبئة جميع الحقول المطلوبة.",
        });
      }

      if (!botToken) {
        return res.status(503).json({
          ok: false,
          description:
            "خدمة الإرسال غير مهيأة حالياً (BOT_TOKEN غير مضبوط). يمكنك التواصل مباشرة عبر واتساب.",
        });
      }

      const settings = await readJsonFile(settingsFile, DEFAULT_SETTINGS);
      const chatIds =
        Array.isArray(settings.partnerTelegramChatIds) &&
        settings.partnerTelegramChatIds.length > 0
          ? settings.partnerTelegramChatIds
          : Array.isArray(settings.telegramChatIds) &&
              settings.telegramChatIds.length > 0
            ? settings.telegramChatIds
            : DEFAULT_SETTINGS.telegramChatIds;

      const text =
        `🍽️ طلب انضمام شريك/مطعم جديد (طلباتك بلس)\n\n` +
        `🏪 اسم المطعم/المتجر: ${restaurantName}\n` +
        `👤 اسم المسؤول: ${ownerName}\n` +
        `📱 الجوال/واتساب: ${phone}\n` +
        `📍 المنطقة: ${area}\n` +
        `🏷️ نوع النشاط: ${businessType}\n` +
        `📝 ملاحظات: ${notes || "لا يوجد"}`;

      const results = await Promise.all(
        chatIds.map(async (chatId) => {
          const r = await fetchFn(
            `https://api.telegram.org/bot${botToken}/sendMessage`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ chat_id: chatId, text }),
            },
          );
          return r.json();
        }),
      );

      if (results.every((r) => r?.ok)) {
        return res.json({ ok: true });
      }
      return res.status(500).json({
        ok: false,
        description: "تعذر إرسال الطلب إلى بعض المستقبلين.",
      });
    } catch (error) {
      console.error("Backend Error (/api/partner-join):", error);
      return res
        .status(500)
        .json({ ok: false, description: "Internal Server Error" });
    }
  });

  // Multer & generic error handler
  app.use((err, req, res, next) => {
    if (err && err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        ok: false,
        description: "حجم الصورة كبير جداً. الحد الأقصى 10 ميغابايت لكل صورة.",
      });
    }
    return next(err);
  });

  return app;
}

if (require.main === module) {
  const PORT = process.env.PORT || 3003;
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`Talabatuk Plus server running on port ${PORT}`);
  });
}

module.exports = { createApp };
