const crypto = require("crypto");

const CONTENT_TYPES = new Set(["offers", "videos", "restaurants", "screenshots"]);

const DEFAULT_SETTINGS = {
  whatsappNumber: "",
  facebookUrl: "",
  instagramUrl: "",
  whatsappGroupUrl: "",
  appStoreUrl: "",
  googlePlayUrl: "",
  captainDepositAmount: "350 ألف ليرة",
  telegramChatIds: ["2024001342", "1927352258", "-1003849324453"],
  partnerTelegramChatIds: [],
  videos: [],
};

const PRIVATE_SETTINGS_KEYS = new Set(["telegramChatIds", "partnerTelegramChatIds"]);

const STRING_SETTINGS_KEYS = [
  "whatsappNumber",
  "facebookUrl",
  "instagramUrl",
  "whatsappGroupUrl",
  "appStoreUrl",
  "googlePlayUrl",
  "captainDepositAmount",
];

const ARRAY_SETTINGS_KEYS = ["telegramChatIds", "partnerTelegramChatIds", "videos"];

function resolveAdminPassword(explicitOption) {
  if (explicitOption !== undefined) {
    return typeof explicitOption === "string" && explicitOption.length > 0
      ? explicitOption
      : null;
  }
  const fromEnv = process.env.ADMIN_PASSWORD;
  return typeof fromEnv === "string" && fromEnv.length > 0 ? fromEnv : null;
}

function constantTimeMatch(provided, expected) {
  if (typeof provided !== "string" || typeof expected !== "string" || !provided || !expected) {
    return false;
  }
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isAuthorizedRequest(req, adminPassword) {
  return constantTimeMatch(req.headers?.["x-admin-password"], adminPassword);
}

function filterPublicSettings(settings) {
  const merged = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  const result = {};
  for (const [key, val] of Object.entries(merged)) {
    if (!PRIVATE_SETTINGS_KEYS.has(key) && key !== "apkUrl") {
      result[key] = val;
    }
  }
  return result;
}

function validateSettingsUpdates(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "صيغة تحديث الإعدادات غير صالحة" };
  }

  const sanitized = {};
  for (const key of STRING_SETTINGS_KEYS) {
    if (key in body) {
      if (typeof body[key] !== "string") {
        return { ok: false, error: `القيمة غير صالحة للحقل: ${key}` };
      }
      sanitized[key] = body[key].trim().slice(0, 500);
    }
  }

  for (const key of ARRAY_SETTINGS_KEYS) {
    if (key in body) {
      if (!Array.isArray(body[key]) || body[key].length > 100) {
        return { ok: false, error: `القائمة غير صالحة للحقل: ${key}` };
      }
      if (!body[key].every((entry) => typeof entry === "string")) {
        return { ok: false, error: `يجب أن تحتوي قائمة ${key} على نصوص فقط` };
      }
      sanitized[key] = body[key].map((entry) => entry.trim().slice(0, 500)).filter(Boolean);
    }
  }

  return { ok: true, data: sanitized };
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function reqStr(val, max = 300) {
  return typeof val === "string" ? val.trim().slice(0, max) : "";
}

function validateContentItems(type, items) {
  if (!Array.isArray(items)) {
    return { ok: false, error: "يجب إرسال مصفوفة صالحة من العناصر" };
  }
  if (items.length > 200) {
    return { ok: false, error: "تجاوز عدد العناصر الحد المسموح به (200)" };
  }

  const normalized = [];
  for (let i = 0; i < items.length; i++) {
    const raw = items[i];
    if (!isPlainObject(raw)) {
      return { ok: false, error: `العنصر رقم ${i + 1} غير صالح` };
    }

    const active = raw.active !== false;
    const baseId = reqStr(raw.id, 100) || `${type}-${Date.now()}-${i}`;

    if (type === "offers") {
      const title = reqStr(raw.title, 200);
      const badge = reqStr(raw.badge, 100);
      if (!title || !badge) {
        return { ok: false, error: `العرض رقم ${i + 1} يجب أن يحتوي على عنوان وشارة` };
      }
      normalized.push({
        id: baseId,
        title,
        badge,
        promoCode: reqStr(raw.promoCode, 60),
        tag: reqStr(raw.tag, 60),
        subtitle: reqStr(raw.subtitle, 500),
        highlightColor: raw.highlightColor === "blue" ? "blue" : "orange",
        active,
      });
    } else if (type === "videos") {
      const title = reqStr(raw.title, 200);
      const src = reqStr(raw.src, 500);
      const sourceType = raw.sourceType === "youtube" ? "youtube" : "mp4";
      if (!title || !src) {
        return { ok: false, error: `الفيديو رقم ${i + 1} يجب أن يحتوي على عنوان ومسار` };
      }
      normalized.push({
        id: baseId,
        title,
        duration: reqStr(raw.duration, 20),
        sourceType,
        orientation: raw.orientation === "portrait" ? "portrait" : "landscape",
        src,
        poster: reqStr(raw.poster, 500),
        description: reqStr(raw.description, 500),
        active,
      });
    } else if (type === "restaurants") {
      const name = reqStr(raw.name, 160);
      if (!name) {
        return { ok: false, error: `المطعم رقم ${i + 1} يجب أن يحتوي على اسم` };
      }
      normalized.push({
        id: baseId,
        name,
        category: reqStr(raw.category, 160),
        area: reqStr(raw.area, 160),
        prepTime: reqStr(raw.prepTime, 60),
        logo: reqStr(raw.logo, 500),
        featured: Boolean(raw.featured),
        active,
      });
    } else if (type === "screenshots") {
      const label = reqStr(raw.label, 100);
      const src = reqStr(raw.src, 500);
      if (!label || !src) {
        return { ok: false, error: `اللقطة رقم ${i + 1} يجب أن تحتوي على اسم وصورة` };
      }
      normalized.push({
        id: baseId,
        role: raw.role === "secondary" ? "secondary" : "primary",
        label,
        caption: reqStr(raw.caption, 250),
        src,
        active,
      });
    }
  }

  return { ok: true, data: normalized };
}

function validateDriverJoinPayload(body) {
  if (!isPlainObject(body)) {
    return { ok: false, description: "بيانات الطلب غير صالحة." };
  }

  const name = reqStr(body.name, 100);
  const phone = reqStr(body.phone, 20).replace(/\s+/g, "");
  const nationalId = reqStr(body.nationalId, 20).replace(/\s+/g, "");
  const ageNum = Number(body.age);
  const governorate = reqStr(body.governorate, 60);
  const address = reqStr(body.address, 200);
  const educationLevel = reqStr(body.educationLevel, 100);
  const note = reqStr(body.note, 500);
  const vehicleType = reqStr(body.vehicleType, 60);
  const isNumbered = reqStr(body.isNumbered, 20);
  const plateNumber = reqStr(body.plateNumber, 40);
  const previousExperience = reqStr(body.previousExperience, 20);
  const aleppKnowledge = reqStr(body.aleppKnowledge, 20);
  const fundConfirm =
    body.fundConfirm === true || body.fundConfirm === "on" || body.fundConfirm === "true";

  if (name.length < 2) {
    return { ok: false, description: "يرجى إدخال الاسم الكامل بشكل صحيح." };
  }
  if (!/^09\d{8}$/.test(phone)) {
    return { ok: false, description: "رقم الجوال يجب أن يبدأ بـ 09 ويتكون من 10 أرقام." };
  }
  if (!/^\d{11}$/.test(nationalId)) {
    return { ok: false, description: "الرقم الوطني يجب أن يتكون من 11 رقماً." };
  }
  if (!Number.isInteger(ageNum) || ageNum < 18 || ageNum > 60) {
    return { ok: false, description: "العمر يجب أن يكون بين 18 و 60 عاماً." };
  }
  if (
    !governorate ||
    !address ||
    !educationLevel ||
    !vehicleType ||
    !isNumbered ||
    !previousExperience ||
    !aleppKnowledge
  ) {
    return { ok: false, description: "يرجى تعبئة جميع الحقول المطلوبة." };
  }
  if (!fundConfirm) {
    return { ok: false, description: "يجب الموافقة على شروط العمل ومبلغ التأمين." };
  }

  return {
    ok: true,
    data: {
      name,
      phone,
      nationalId,
      age: ageNum,
      governorate,
      address,
      educationLevel,
      note,
      vehicleType,
      isNumbered,
      plateNumber,
      previousExperience,
      aleppKnowledge,
    },
  };
}

function validatePartnerJoinPayload(body) {
  if (!isPlainObject(body)) {
    return { ok: false, description: "بيانات الطلب غير صالحة." };
  }

  const restaurantName = reqStr(body.restaurantName, 160);
  const ownerName = reqStr(body.ownerName, 120);
  const phone = reqStr(body.phone, 24).replace(/[\s-]+/g, "");
  const area = reqStr(body.area, 160);
  const businessType = reqStr(body.businessType, 100);
  const notes = reqStr(body.notes, 500);

  if (!restaurantName || !ownerName || !phone || !area || !businessType) {
    return { ok: false, description: "يرجى تعبئة جميع الحقول المطلوبة." };
  }
  if (!/^\+?\d{8,15}$/.test(phone)) {
    return { ok: false, description: "يرجى إدخال رقم هاتف أو واتساب صحيح." };
  }

  return {
    ok: true,
    data: { restaurantName, ownerName, phone, area, businessType, notes },
  };
}

module.exports = {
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
};
