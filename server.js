require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const { readJsonStrict, writeJsonAtomic } = require("./lib/storage");
const { createRateLimiter } = require("./lib/rate-limit");
const {
  CONTENT_TYPES,
  DEFAULT_SETTINGS,
  resolveAdminPassword,
  isAuthorizedRequest,
  constantTimeMatch,
  filterPublicSettings,
  validateSettingsUpdates,
  validateContentItems,
  validateDriverJoinPayload,
  validatePartnerJoinPayload,
} = require("./lib/validation");
const {
  formatDriverTelegramHtml,
  formatPartnerTelegramHtml,
  sendTelegramMessages,
} = require("./lib/telegram");
const { createMediaUploadMiddlewares } = require("./lib/upload");

const defaultFetchFn = (...args) =>
  import("node-fetch").then(({ default: fetch }) => fetch(...args));

function resolveTrustProxy(explicitOption) {
  if (explicitOption !== undefined) return explicitOption;
  const raw = String(process.env.TRUST_PROXY ?? "").trim().toLowerCase();
  if (!raw || raw === "0" || raw === "false") return false;
  if (raw === "true") return true;
  if (/^\d+$/.test(raw)) return Number(raw);
  return false;
}

function createApp(options = {}) {
  const dataDir =
    options.dataDir || process.env.DATA_DIR || path.join(__dirname, "data");
  const publicDir = options.publicDir || path.join(__dirname, "public");
  const uploadsDir = options.uploadsDir || process.env.UPLOADS_DIR || "";
  const videosUrlPrefix = uploadsDir ? "/uploads/videos" : "/assets/videos";
  const screenshotsUrlPrefix = uploadsDir
    ? "/uploads/screenshots"
    : "/assets/screenshots";
  const botToken =
    options.botToken !== undefined ? options.botToken : process.env.BOT_TOKEN;
  const adminPassword = resolveAdminPassword(options.adminPassword);
  const fetchFn = options.fetchFn || defaultFetchFn;

  if (!adminPassword && options.adminPassword === undefined) {
    console.warn(
      "[security] ADMIN_PASSWORD is not configured; /api/login and admin endpoints are disabled.",
    );
  }

  const app = express();
  app.set("trust proxy", resolveTrustProxy(options.trustProxy));
  app.use(cors());
  app.use(express.json({ limit: "2mb" }));

  const settingsFile = path.join(dataDir, "settings.json");
  const { handleVideoUpload, handleScreenshotUpload } = createMediaUploadMiddlewares(
    {
      videosDir: uploadsDir
        ? path.join(uploadsDir, "videos")
        : path.join(publicDir, "assets", "videos"),
      screenshotsDir: uploadsDir
        ? path.join(uploadsDir, "screenshots")
        : path.join(publicDir, "assets", "screenshots"),
    },
    options,
  );

  const loginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxAttempts: 10,
    onlyCountFailures: true,
    message: "تم تجاوز الحد المسموح لمحاولات الدخول، يرجى الانتظار والمحاولة لاحقاً.",
    ...(options.loginRateLimit || {}),
  });

  const joinLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxAttempts: 12,
    message: "تم إرسال عدة طلبات متتالية، يرجى الانتظار بضع دقائق ثم المحاولة مجدداً.",
    ...(options.joinRateLimit || {}),
  });

  const isAuthorized = (req) => isAuthorizedRequest(req, adminPassword);

  function requireAuth(req, res, next) {
    if (!adminPassword) {
      return res.status(503).json({
        error: "لوحة الإدارة غير مفعّلة: لم يتم ضبط متغير البيئة ADMIN_PASSWORD",
      });
    }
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

  if (uploadsDir) {
    app.use("/uploads", express.static(uploadsDir));
  }
  app.use(express.static(publicDir));

  // ======================= Auth & Settings API =======================
  app.post("/api/login", loginLimiter, (req, res) => {
    if (!adminPassword) {
      return res.status(503).json({
        success: false,
        message: "لوحة الإدارة غير مفعّلة: لم يتم ضبط ADMIN_PASSWORD",
      });
    }
    const { password } = req.body || {};
    if (constantTimeMatch(password, adminPassword)) {
      return res.json({ success: true });
    }
    return res
      .status(401)
      .json({ success: false, message: "كلمة المرور غير صحيحة" });
  });

  app.get("/api/settings", async (req, res) => {
    try {
      const settings = await readJsonStrict(settingsFile, DEFAULT_SETTINGS);
      if (isAuthorized(req)) {
        const { apkUrl: _ignoredApkUrl, ...adminView } = {
          ...DEFAULT_SETTINGS,
          ...settings,
        };
        return res.json(adminView);
      }
      return res.json(filterPublicSettings(settings));
    } catch (err) {
      console.error("Error reading settings:", err);
      return res.status(500).json({ error: "تعذر قراءة ملف الإعدادات" });
    }
  });

  app.post("/api/settings", requireAuth, async (req, res) => {
    const validated = validateSettingsUpdates(req.body);
    if (!validated.ok) {
      return res.status(400).json({ error: validated.error });
    }

    try {
      const current = await readJsonStrict(settingsFile, DEFAULT_SETTINGS);
      const { apkUrl: _ignoredApkUrl, ...updated } = {
        ...DEFAULT_SETTINGS,
        ...current,
        ...validated.data,
      };
      await writeJsonAtomic(settingsFile, updated);
      return res.json({ success: true });
    } catch (err) {
      console.error("Error writing settings:", err);
      return res.status(500).json({ error: "تعذر حفظ الإعدادات" });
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
      const items = await readJsonStrict(filePath, []);
      const includeAll = req.query.all === "1" && isAuthorized(req);
      const result = includeAll
        ? items
        : items.filter((item) => item && item.active !== false);
      return res.json(result);
    } catch (err) {
      console.error(`Error reading content (${type}):`, err);
      return res.status(500).json({ error: "تعذر تحميل المحتوى" });
    }
  });

  app.post("/api/content/:type", requireAuth, async (req, res) => {
    const { type } = req.params;
    if (!CONTENT_TYPES.has(type)) {
      return res.status(404).json({ error: "نوع المحتوى غير موجود" });
    }

    const validated = validateContentItems(type, req.body);
    if (!validated.ok) {
      return res.status(400).json({ error: validated.error });
    }

    try {
      const filePath = path.join(dataDir, `${type}.json`);
      await writeJsonAtomic(filePath, validated.data);
      return res.json({ success: true, count: validated.data.length });
    } catch (err) {
      console.error(`Error writing content (${type}):`, err);
      return res.status(500).json({ error: "تعذر حفظ المحتوى" });
    }
  });

  // ======================= Media Upload APIs =======================
  app.post("/api/upload/video", requireAuth, handleVideoUpload, (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "يرجى اختيار ملف فيديو صالح للرفع" });
    }
    return res.json({
      success: true,
      url: `${videosUrlPrefix}/${req.file.filename}`,
      filename: req.file.filename,
      size: req.file.size,
    });
  });

  app.post(
    "/api/upload/screenshot",
    requireAuth,
    handleScreenshotUpload,
    (req, res) => {
      if (!req.file) {
        return res.status(400).json({ error: "يرجى اختيار صورة صالحة للرفع" });
      }
      return res.json({
        success: true,
        url: `${screenshotsUrlPrefix}/${req.file.filename}`,
        filename: req.file.filename,
        size: req.file.size,
      });
    },
  );

  // ======================= Driver Join API (/api/join) =======================
  app.post("/api/join", joinLimiter, async (req, res) => {
    try {
      const validated = validateDriverJoinPayload(req.body);
      if (!validated.ok) {
        return res.status(400).json({ ok: false, description: validated.description });
      }

      if (!botToken) {
        return res.status(503).json({
          ok: false,
          description:
            "خدمة الإرسال غير مهيأة حالياً (BOT_TOKEN غير مضبوط على الخادم).",
        });
      }

      const settings = await readJsonStrict(settingsFile, DEFAULT_SETTINGS);
      const chatIds =
        Array.isArray(settings.telegramChatIds) && settings.telegramChatIds.length > 0
          ? settings.telegramChatIds
          : DEFAULT_SETTINGS.telegramChatIds;

      const text = formatDriverTelegramHtml(
        validated.data,
        settings.captainDepositAmount || DEFAULT_SETTINGS.captainDepositAmount,
      );

      const allOk = await sendTelegramMessages({
        botToken,
        chatIds,
        text,
        parseMode: "HTML",
        fetchFn,
      });

      if (allOk) {
        return res.json({ ok: true });
      }
      return res.status(502).json({
        ok: false,
        description: "تعذر إرسال الطلب إلى بعض المستقبلين.",
      });
    } catch (error) {
      console.error("Backend Error (/api/join):", error);
      return res
        .status(500)
        .json({ ok: false, description: "حدث خطأ داخلي في الخادم" });
    }
  });

  // ======================= Partner / Restaurant Join API =======================
  app.post("/api/partner-join", joinLimiter, async (req, res) => {
    try {
      const validated = validatePartnerJoinPayload(req.body);
      if (!validated.ok) {
        return res.status(400).json({ ok: false, description: validated.description });
      }

      if (!botToken) {
        return res.status(503).json({
          ok: false,
          description:
            "خدمة الإرسال غير مهيأة حالياً (BOT_TOKEN غير مضبوط). يمكنك التواصل مباشرة عبر واتساب.",
        });
      }

      const settings = await readJsonStrict(settingsFile, DEFAULT_SETTINGS);
      const chatIds =
        Array.isArray(settings.partnerTelegramChatIds) &&
        settings.partnerTelegramChatIds.length > 0
          ? settings.partnerTelegramChatIds
          : Array.isArray(settings.telegramChatIds) &&
              settings.telegramChatIds.length > 0
            ? settings.telegramChatIds
            : DEFAULT_SETTINGS.telegramChatIds;

      const text = formatPartnerTelegramHtml(validated.data);
      const allOk = await sendTelegramMessages({
        botToken,
        chatIds,
        text,
        parseMode: "HTML",
        fetchFn,
      });

      if (allOk) {
        return res.json({ ok: true });
      }
      return res.status(502).json({
        ok: false,
        description: "تعذر إرسال الطلب إلى بعض المستقبلين.",
      });
    } catch (error) {
      console.error("Backend Error (/api/partner-join):", error);
      return res
        .status(500)
        .json({ ok: false, description: "حدث خطأ داخلي في الخادم" });
    }
  });

  // Clean JSON error handlers (never leak stack traces or paths)
  app.use((err, req, res, next) => {
    if (err && err.type === "entity.parse.failed") {
      return res.status(400).json({
        ok: false,
        error: "صيغة JSON المرسلة غير صالحة",
      });
    }
    if (err && err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        ok: false,
        error: "حجم الملف المرفوع يتجاوز الحد المسموح به",
      });
    }
    if (err) {
      console.error("Unhandled Express error:", err);
      return res.status(500).json({
        ok: false,
        error: "حدث خطأ داخلي في الخادم",
      });
    }
    return next();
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
