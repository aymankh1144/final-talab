import {
  escapeHtml,
  extractYouTubeId,
  fetchJson,
  sanitizeUrl,
} from "./config.js";
import { initLayout } from "./layout.js";

let state = {
  settings: {},
  offers: [],
  videos: [],
  restaurants: [],
  screenshots: [],
};

const PRESET_LOGOS = new Set([
  "",
  "/assets/restaurants/chicken-house.webp",
  "/assets/restaurants/zakour.webp",
  "/assets/restaurants/abo-koko.webp",
  "/assets/restaurants/barakat.webp",
]);

const PRESET_SCREENSHOTS = new Set([
  "/assets/screenshots/splash.jpg",
  "/assets/screenshots/home.jpg",
  "/assets/screenshots/restaurant-mr-doner.jpg",
  "/assets/screenshots/restaurant-fararejo.jpg",
  "/assets/screenshots/dish.jpg",
  "/assets/screenshots/cart.jpg",
  "/assets/screenshots/checkout.jpg",
]);

function getPassword() {
  return sessionStorage.getItem("adminPass") || "";
}

function authHeaders(extra = {}) {
  return {
    "x-admin-password": getPassword(),
    ...extra,
  };
}

function showToast(msg) {
  const el = document.getElementById("toastBanner");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 2600);
}

async function runAdminAction(fn) {
  try {
    await fn();
  } catch (err) {
    showToast("❌ " + (err?.message || "فشل تنفيذ العملية"));
  }
}

function switchTab(tabName) {
  document.querySelectorAll(".admin-tab-panel").forEach((panel) => {
    panel.classList.toggle("hidden", panel.id !== `tab-${tabName}`);
  });
  document.querySelectorAll("#adminTabs button[data-tab]").forEach((btn) => {
    const active = btn.getAttribute("data-tab") === tabName;
    btn.className = active
      ? "px-5 py-2.5 rounded-2xl text-sm font-bold whitespace-nowrap bg-[#ff661c] text-white shadow"
      : "px-5 py-2.5 rounded-2xl text-sm font-bold whitespace-nowrap bg-white text-zinc-700 border border-zinc-200 hover:border-[#ff661c]";
  });
}

async function loadAllAdminData() {
  const [settings, offers, videos, restaurants, screenshots] = await Promise.all([
    fetchJson("/settings"),
    fetchJson("/content/offers?all=1", { headers: authHeaders() }),
    fetchJson("/content/videos?all=1", { headers: authHeaders() }),
    fetchJson("/content/restaurants?all=1", { headers: authHeaders() }),
    fetchJson("/content/screenshots?all=1", { headers: authHeaders() }).catch(() => []),
  ]);

  state = { settings, offers, videos, restaurants, screenshots };
  populateSettingsForm();
  renderCaptainVideos();
  renderOffersList();
  renderVideosList();
  renderRestaurantsList();
  renderScreensList();
}

function populateSettingsForm() {
  const s = state.settings || {};
  document.getElementById("whatsappNumber").value = s.whatsappNumber || "";
  document.getElementById("whatsappGroupUrl").value = s.whatsappGroupUrl || "";
  document.getElementById("facebookUrl").value = s.facebookUrl || "";
  document.getElementById("instagramUrl").value = s.instagramUrl || "";
  document.getElementById("appStoreUrl").value = s.appStoreUrl || "";
  document.getElementById("googlePlayUrl").value = s.googlePlayUrl || "";
  document.getElementById("captainDepositAmount").value = s.captainDepositAmount || "350 ألف ليرة";
  document.getElementById("telegramChatIds").value = Array.isArray(s.telegramChatIds)
    ? s.telegramChatIds.join("\n")
    : "";
  document.getElementById("partnerTelegramChatIds").value = Array.isArray(
    s.partnerTelegramChatIds,
  )
    ? s.partnerTelegramChatIds.join("\n")
    : "";
}

async function saveSettingsUpdates(updates, successMessage) {
  await fetchJson("/settings", {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(updates),
  });
  state.settings = { ...state.settings, ...updates };
  showToast(successMessage || "✅ تم الحفظ بنجاح");
}

function renderCaptainVideos() {
  const listEl = document.getElementById("captainVideosList");
  if (!listEl) return;
  const videos = Array.isArray(state.settings?.videos) ? state.settings.videos : [];
  if (videos.length === 0) {
    listEl.innerHTML = '<p class="text-sm text-zinc-500 col-span-full">لا توجد فيديوهات حالياً.</p>';
    return;
  }

  listEl.innerHTML = videos
    .map((rawUrl, index) => {
      const safe = sanitizeUrl(rawUrl, "#");
      const ytId = extractYouTubeId(safe);
      const thumb = ytId ? `https://img.youtube.com/vi/${ytId}/mqdefault.jpg` : "";
      return `
      <div class="bg-zinc-50 p-3.5 rounded-2xl border border-zinc-200 flex items-center gap-3">
        ${
          thumb
            ? `<img src="${escapeHtml(thumb)}" alt="فيديو" class="w-20 h-14 object-cover rounded-xl flex-shrink-0">`
            : '<div class="w-20 h-14 bg-zinc-200 rounded-xl flex-shrink-0"></div>'
        }
        <div class="min-w-0 flex-1">
          <p class="text-xs font-mono text-zinc-700 truncate" dir="ltr">${escapeHtml(safe)}</p>
          <button type="button" data-del-cap-video="${index}" class="mt-2 text-xs font-bold text-red-600 hover:underline">حذف الفيديو</button>
        </div>
      </div>`;
    })
    .join("");

  listEl.querySelectorAll("[data-del-cap-video]").forEach((btn) => {
    btn.addEventListener("click", () =>
      runAdminAction(async () => {
        const idx = Number(btn.getAttribute("data-del-cap-video"));
        const next = [...(state.settings.videos || [])];
        next.splice(idx, 1);
        await saveSettingsUpdates({ videos: next }, "✅ تم حذف فيديو الكباتن");
        renderCaptainVideos();
      }),
    );
  });
}

async function saveContentArray(type, items, msg) {
  await fetchJson(`/content/${type}`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(items),
  });
  state[type] = items;
  showToast(msg || "✅ تم التحديث بنجاح");
}

// ==================== OFFERS ====================
function resetOfferForm() {
  document.getElementById("offerEditIndex").value = "-1";
  document.getElementById("offerFormTitle").textContent = "إضافة عرض جديد";
  document.getElementById("cancelOfferEditBtn").classList.add("hidden");
  document.getElementById("offerForm").reset();
  document.getElementById("offerActive").checked = true;
}

function renderOffersList() {
  const listEl = document.getElementById("offersAdminList");
  if (!listEl) return;
  if (state.offers.length === 0) {
    listEl.innerHTML = '<p class="col-span-full text-center py-8 text-zinc-500">لا توجد عروض مضافة.</p>';
    return;
  }

  listEl.innerHTML = state.offers
    .map(
      (offer, idx) => `
    <div class="bg-white p-5 rounded-3xl border border-zinc-200 shadow-sm flex flex-col justify-between gap-4">
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="px-3 py-1 rounded-full text-xs font-bold ${offer.highlightColor === "blue" ? "bg-blue-100 text-[#4458a8]" : "bg-orange-100 text-[#ff661c]"}">${escapeHtml(offer.badge)}</span>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${offer.active !== false ? "bg-green-100 text-green-700" : "bg-zinc-200 text-zinc-600"}">${offer.active !== false ? "مفعّل" : "مخفي"}</span>
        </div>
        <h3 class="font-bold text-lg text-zinc-900">${escapeHtml(offer.title)}</h3>
        <p class="text-xs text-zinc-600">${escapeHtml(offer.subtitle)}</p>
        ${offer.promoCode ? `<p class="text-xs font-mono text-zinc-500">الكود: ${escapeHtml(offer.promoCode)}</p>` : ""}
      </div>
      <div class="flex flex-wrap gap-2 pt-2 border-t border-zinc-100">
        <button type="button" data-offer-edit="${idx}" class="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold">تعديل</button>
        <button type="button" data-offer-toggle="${idx}" class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#4458a8] text-xs font-bold">${offer.active !== false ? "إخفاء" : "تفعيل"}</button>
        <button type="button" data-offer-del="${idx}" class="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold">حذف</button>
      </div>
    </div>`,
    )
    .join("");

  listEl.querySelectorAll("[data-offer-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-offer-edit"));
      const item = state.offers[idx];
      if (!item) return;
      document.getElementById("offerEditIndex").value = String(idx);
      document.getElementById("offerFormTitle").textContent = `تعديل العرض: ${item.title}`;
      document.getElementById("cancelOfferEditBtn").classList.remove("hidden");
      document.getElementById("offerTitle").value = item.title || "";
      document.getElementById("offerBadge").value = item.badge || "";
      document.getElementById("offerPromoCode").value = item.promoCode || "";
      document.getElementById("offerTag").value = item.tag || "";
      document.getElementById("offerSubtitle").value = item.subtitle || "";
      document.getElementById("offerColor").value = item.highlightColor === "blue" ? "blue" : "orange";
      document.getElementById("offerActive").checked = item.active !== false;
      document.getElementById("offerForm").scrollIntoView({ behavior: "smooth" });
    });
  });

  listEl.querySelectorAll("[data-offer-toggle]").forEach((btn) => {
    btn.addEventListener("click", () =>
      runAdminAction(async () => {
        const idx = Number(btn.getAttribute("data-offer-toggle"));
        const next = state.offers.map((o, i) =>
          i === idx ? { ...o, active: o.active === false } : o,
        );
        await saveContentArray("offers", next, "✅ تم تحديث حالة العرض");
        renderOffersList();
      }),
    );
  });

  listEl.querySelectorAll("[data-offer-del]").forEach((btn) => {
    btn.addEventListener("click", () =>
      runAdminAction(async () => {
        if (!confirm("هل تريد حذف هذا العرض نهائياً؟")) return;
        const idx = Number(btn.getAttribute("data-offer-del"));
        const next = state.offers.filter((_, i) => i !== idx);
        await saveContentArray("offers", next, "✅ تم حذف العرض");
        resetOfferForm();
        renderOffersList();
      }),
    );
  });
}

// ==================== VIDEOS ====================
function setVideoUploadStatus(text, tone = "neutral") {
  const statusEl = document.getElementById("videoUploadStatus");
  if (!statusEl) return;
  if (!text) {
    statusEl.textContent = "";
    statusEl.className = "hidden text-xs font-medium";
    return;
  }
  const toneClass =
    tone === "success"
      ? "text-green-700"
      : tone === "error"
        ? "text-red-600"
        : "text-zinc-600";
  statusEl.textContent = text;
  statusEl.className = `text-xs font-medium ${toneClass}`;
}

function resetVideoUploadUI() {
  const fileEl = document.getElementById("videoFileInput");
  const wrapEl = document.getElementById("videoUploadProgressWrap");
  const barEl = document.getElementById("videoUploadProgressBar");
  const textEl = document.getElementById("videoUploadProgressText");
  const btnEl = document.getElementById("uploadVideoBtn");
  if (fileEl) fileEl.value = "";
  if (wrapEl) wrapEl.classList.add("hidden");
  if (barEl) barEl.style.width = "0%";
  if (textEl) textEl.textContent = "جاري الرفع 0%";
  if (btnEl) btnEl.disabled = false;
  setVideoUploadStatus("");
}

function uploadMultipartFile(endpoint, fieldName, file, fallbackErr, onProgress) {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append(fieldName, file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);
    xhr.setRequestHeader("x-admin-password", getPassword());

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && typeof onProgress === "function") {
        const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    });

    xhr.addEventListener("load", () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || "{}");
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && data?.url) {
        resolve(data);
      } else {
        reject(new Error(data?.error || data?.message || fallbackErr));
      }
    });

    xhr.addEventListener("error", () => {
      reject(new Error("تعذر الاتصال بالخادم أثناء الرفع"));
    });

    xhr.send(formData);
  });
}

function uploadTutorialVideoFile(file, onProgress) {
  return uploadMultipartFile("/api/upload/video", "video", file, "فشل رفع الفيديو", onProgress);
}

function uploadScreenshotFile(file, onProgress) {
  return uploadMultipartFile("/api/upload/screenshot", "screenshot", file, "فشل رفع لقطة الشاشة", onProgress);
}

function resetVideoForm() {
  document.getElementById("videoEditIndex").value = "-1";
  document.getElementById("videoFormTitle").textContent = "إضافة فيديو شرح جديد";
  document.getElementById("cancelVideoEditBtn").classList.add("hidden");
  document.getElementById("videoForm").reset();
  document.getElementById("videoActive").checked = true;
  resetVideoUploadUI();
}

function renderVideosList() {
  const listEl = document.getElementById("videosAdminList");
  if (!listEl) return;
  if (state.videos.length === 0) {
    listEl.innerHTML = '<p class="col-span-full text-center py-8 text-zinc-500">لا توجد فيديوهات مضافة.</p>';
    return;
  }

  listEl.innerHTML = state.videos
    .map((vid, idx) => {
      const ytId = vid.sourceType === "youtube" ? extractYouTubeId(vid.src) : null;
      const thumb = sanitizeUrl(
        vid.poster || (ytId ? `https://img.youtube.com/vi/${ytId}/mqdefault.jpg` : ""),
        "",
      );
      return `
      <div class="bg-white p-5 rounded-3xl border border-zinc-200 shadow-sm flex flex-col justify-between gap-4">
        <div class="flex gap-3 items-start">
          ${
            thumb
              ? `<img src="${escapeHtml(thumb)}" alt="${escapeHtml(vid.title)}" class="w-20 h-20 rounded-2xl object-cover bg-zinc-900 flex-shrink-0">`
              : '<div class="w-20 h-20 rounded-2xl bg-zinc-900 text-white flex items-center justify-center text-xs flex-shrink-0">MP4</div>'
          }
          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-zinc-100 text-zinc-700">${vid.orientation === "portrait" ? "9:16 عمودي" : "16:9 أفقي"}</span>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-orange-50 text-[#ff661c]">${vid.sourceType === "youtube" ? "YouTube" : "MP4"}</span>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${vid.active !== false ? "bg-green-100 text-green-700" : "bg-zinc-200 text-zinc-600"}">${vid.active !== false ? "مفعّل" : "مخفي"}</span>
            </div>
            <h3 class="font-bold text-base text-zinc-900">${escapeHtml(vid.title)}</h3>
            <p class="text-xs text-zinc-500 truncate" dir="ltr">${escapeHtml(vid.src)}</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2 pt-2 border-t border-zinc-100">
          <button type="button" data-vid-edit="${idx}" class="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold">تعديل</button>
          <button type="button" data-vid-toggle="${idx}" class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#4458a8] text-xs font-bold">${vid.active !== false ? "إخفاء" : "تفعيل"}</button>
          <button type="button" data-vid-del="${idx}" class="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold">حذف</button>
        </div>
      </div>`;
    })
    .join("");

  listEl.querySelectorAll("[data-vid-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-vid-edit"));
      const item = state.videos[idx];
      if (!item) return;
      resetVideoUploadUI();
      document.getElementById("videoEditIndex").value = String(idx);
      document.getElementById("videoFormTitle").textContent = `تعديل الفيديو: ${item.title}`;
      document.getElementById("cancelVideoEditBtn").classList.remove("hidden");
      document.getElementById("videoTitle").value = item.title || "";
      document.getElementById("videoDuration").value = item.duration || "";
      document.getElementById("videoSourceType").value = item.sourceType === "youtube" ? "youtube" : "mp4";
      document.getElementById("videoOrientation").value = item.orientation === "portrait" ? "portrait" : "landscape";
      document.getElementById("videoSrc").value = item.src || "";
      document.getElementById("videoPoster").value = item.poster || "";
      document.getElementById("videoDescription").value = item.description || "";
      document.getElementById("videoActive").checked = item.active !== false;
      document.getElementById("videoForm").scrollIntoView({ behavior: "smooth" });
    });
  });

  listEl.querySelectorAll("[data-vid-toggle]").forEach((btn) => {
    btn.addEventListener("click", () =>
      runAdminAction(async () => {
        const idx = Number(btn.getAttribute("data-vid-toggle"));
        const next = state.videos.map((v, i) =>
          i === idx ? { ...v, active: v.active === false } : v,
        );
        await saveContentArray("videos", next, "✅ تم تحديث حالة الفيديو");
        renderVideosList();
      }),
    );
  });

  listEl.querySelectorAll("[data-vid-del]").forEach((btn) => {
    btn.addEventListener("click", () =>
      runAdminAction(async () => {
        if (!confirm("هل تريد حذف هذا الفيديو نهائياً؟")) return;
        const idx = Number(btn.getAttribute("data-vid-del"));
        const next = state.videos.filter((_, i) => i !== idx);
        await saveContentArray("videos", next, "✅ تم حذف الفيديو");
        resetVideoForm();
        renderVideosList();
      }),
    );
  });
}

// ==================== RESTAURANTS ====================
function resetRestaurantForm() {
  document.getElementById("restaurantEditIndex").value = "-1";
  document.getElementById("restaurantFormTitle").textContent = "إضافة مطعم جديد";
  document.getElementById("cancelRestaurantEditBtn").classList.add("hidden");
  document.getElementById("restaurantForm").reset();
  document.getElementById("restActive").checked = true;
}

function renderRestaurantsList() {
  const listEl = document.getElementById("restaurantsAdminList");
  if (!listEl) return;
  if (state.restaurants.length === 0) {
    listEl.innerHTML = '<p class="col-span-full text-center py-8 text-zinc-500">لا توجد مطاعم مضافة.</p>';
    return;
  }

  listEl.innerHTML = state.restaurants
    .map((rest, idx) => {
      const safeLogo = rest.logo ? sanitizeUrl(rest.logo, "") : "";
      const logoThumb = safeLogo
        ? `<img src="${escapeHtml(safeLogo)}" alt="${escapeHtml(rest.name)}" class="w-11 h-11 rounded-xl object-contain bg-zinc-50 border border-zinc-200 p-1 flex-shrink-0">`
        : `<div class="w-11 h-11 rounded-xl bg-gradient-to-br from-[#4458a8] to-[#ff661c] text-white flex items-center justify-center flex-shrink-0 text-[10px] font-bold">بدون شعار</div>`;

      return `
      <div class="bg-white p-5 rounded-3xl border border-zinc-200 shadow-sm flex flex-col justify-between gap-4">
        <div class="flex items-center gap-3">
          ${logoThumb}
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <h3 class="font-bold text-base text-zinc-900 truncate">${escapeHtml(rest.name)}</h3>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${rest.active !== false ? "bg-green-100 text-green-700" : "bg-zinc-200 text-zinc-600"}">${rest.active !== false ? "مفعّل" : "مخفي"}</span>
            </div>
            <p class="text-xs text-zinc-500 truncate">${escapeHtml(rest.category)}</p>
            <p class="text-xs text-zinc-600 mt-0.5">📍 ${escapeHtml(rest.area)} • ⏱️ ${escapeHtml(rest.prepTime)}</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2 pt-2 border-t border-zinc-100">
          <button type="button" data-rest-edit="${idx}" class="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold">تعديل</button>
          <button type="button" data-rest-toggle="${idx}" class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#4458a8] text-xs font-bold">${rest.active !== false ? "إخفاء" : "تفعيل"}</button>
          <button type="button" data-rest-del="${idx}" class="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold">حذف</button>
        </div>
      </div>`;
    })
    .join("");

  listEl.querySelectorAll("[data-rest-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-rest-edit"));
      const item = state.restaurants[idx];
      if (!item) return;
      document.getElementById("restaurantEditIndex").value = String(idx);
      document.getElementById("restaurantFormTitle").textContent = `تعديل المطعم: ${item.name}`;
      document.getElementById("cancelRestaurantEditBtn").classList.remove("hidden");
      document.getElementById("restName").value = item.name || "";
      document.getElementById("restCategory").value = item.category || "";
      document.getElementById("restArea").value = item.area || "";
      document.getElementById("restPrepTime").value = item.prepTime || "";
      const logoVal = item.logo || "";
      if (PRESET_LOGOS.has(logoVal)) {
        document.getElementById("restLogoPreset").value = logoVal;
        document.getElementById("restLogoUrl").value = logoVal;
      } else {
        document.getElementById("restLogoPreset").value = "custom";
        document.getElementById("restLogoUrl").value = logoVal;
      }
      document.getElementById("restFeatured").checked = Boolean(item.featured);
      document.getElementById("restActive").checked = item.active !== false;
      document.getElementById("restaurantForm").scrollIntoView({ behavior: "smooth" });
    });
  });

  listEl.querySelectorAll("[data-rest-toggle]").forEach((btn) => {
    btn.addEventListener("click", () =>
      runAdminAction(async () => {
        const idx = Number(btn.getAttribute("data-rest-toggle"));
        const next = state.restaurants.map((r, i) =>
          i === idx ? { ...r, active: r.active === false } : r,
        );
        await saveContentArray("restaurants", next, "✅ تم تحديث حالة المطعم");
        renderRestaurantsList();
      }),
    );
  });

  listEl.querySelectorAll("[data-rest-del]").forEach((btn) => {
    btn.addEventListener("click", () =>
      runAdminAction(async () => {
        if (!confirm("هل تريد حذف هذا المطعم نهائياً؟")) return;
        const idx = Number(btn.getAttribute("data-rest-del"));
        const next = state.restaurants.filter((_, i) => i !== idx);
        await saveContentArray("restaurants", next, "✅ تم حذف المطعم");
        resetRestaurantForm();
        renderRestaurantsList();
      }),
    );
  });
}

// ==================== SCREENSHOTS ====================
function setScreenUploadStatus(text, tone = "neutral") {
  const statusEl = document.getElementById("screenUploadStatus");
  if (!statusEl) return;
  if (!text) {
    statusEl.textContent = "";
    statusEl.className = "hidden text-xs font-medium";
    return;
  }
  const toneClass =
    tone === "success"
      ? "text-green-700"
      : tone === "error"
        ? "text-red-600"
        : "text-zinc-600";
  statusEl.textContent = text;
  statusEl.className = `text-xs font-medium ${toneClass}`;
}

function resetScreenUploadUI() {
  const fileEl = document.getElementById("screenFileInput");
  const btnEl = document.getElementById("uploadScreenBtn");
  if (fileEl) fileEl.value = "";
  if (btnEl) btnEl.disabled = false;
  setScreenUploadStatus("");
}

function resetScreenForm() {
  document.getElementById("screenEditIndex").value = "-1";
  document.getElementById("screenFormTitle").textContent = "إضافة أو تعديل لقطة شاشة";
  document.getElementById("cancelScreenEditBtn").classList.add("hidden");
  document.getElementById("screenForm").reset();
  document.getElementById("screenActive").checked = true;
  document.getElementById("screenRole").value = "primary";
  document.getElementById("screenPreset").value = "custom";
  resetScreenUploadUI();
}

function renderScreensList() {
  const listEl = document.getElementById("screensAdminList");
  if (!listEl) return;
  if (!Array.isArray(state.screenshots) || state.screenshots.length === 0) {
    listEl.innerHTML = '<p class="col-span-full text-center py-8 text-zinc-500">لا توجد لقطات شاشة مضافة.</p>';
    return;
  }

  listEl.innerHTML = state.screenshots
    .map((item, idx) => {
      const safeSrc = sanitizeUrl(item.src, "");
      const isSecondary = item.role === "secondary";
      return `
      <div class="bg-white p-4 rounded-3xl border border-zinc-200 shadow-sm flex flex-col justify-between gap-3">
        <div class="flex gap-3 items-start">
          ${
            safeSrc
              ? `<img src="${escapeHtml(safeSrc)}" alt="${escapeHtml(item.label)}" class="w-14 h-28 rounded-xl object-cover bg-zinc-900 border border-zinc-200 flex-shrink-0">`
              : '<div class="w-14 h-28 rounded-xl bg-zinc-200 text-zinc-500 flex items-center justify-center text-[10px] flex-shrink-0">لا صورة</div>'
          }
          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${isSecondary ? "bg-blue-50 text-[#4458a8]" : "bg-orange-50 text-[#ff661c]"}">${isSecondary ? "الهاتف الجانبي" : "شاشة رئيسية"}</span>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${item.active !== false ? "bg-green-100 text-green-700" : "bg-zinc-200 text-zinc-600"}">${item.active !== false ? "مفعّلة" : "مخفية"}</span>
            </div>
            <h3 class="font-bold text-base text-zinc-900 truncate">${escapeHtml(item.label)}</h3>
            <p class="text-xs text-zinc-600 line-clamp-2">${escapeHtml(item.caption || "")}</p>
            <p class="text-[11px] font-mono text-zinc-400 truncate" dir="ltr">${escapeHtml(item.src || "")}</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5 pt-2 border-t border-zinc-100">
          <button type="button" data-screen-edit="${idx}" class="px-2.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold">تعديل</button>
          <button type="button" data-screen-toggle="${idx}" class="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#4458a8] text-xs font-bold">${item.active !== false ? "إخفاء" : "تفعيل"}</button>
          ${idx > 0 ? `<button type="button" data-screen-up="${idx}" class="px-2.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold" title="تحريك لأعلى">↑</button>` : ""}
          ${idx < state.screenshots.length - 1 ? `<button type="button" data-screen-down="${idx}" class="px-2.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold" title="تحريك لأسفل">↓</button>` : ""}
          <button type="button" data-screen-del="${idx}" class="px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold">حذف</button>
        </div>
      </div>`;
    })
    .join("");

  listEl.querySelectorAll("[data-screen-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-screen-edit"));
      const item = state.screenshots[idx];
      if (!item) return;
      resetScreenUploadUI();
      document.getElementById("screenEditIndex").value = String(idx);
      document.getElementById("screenFormTitle").textContent = `تعديل اللقطة: ${item.label}`;
      document.getElementById("cancelScreenEditBtn").classList.remove("hidden");
      document.getElementById("screenLabel").value = item.label || "";
      document.getElementById("screenRole").value = item.role === "secondary" ? "secondary" : "primary";
      const srcVal = item.src || "";
      document.getElementById("screenPreset").value = PRESET_SCREENSHOTS.has(srcVal) ? srcVal : "custom";
      document.getElementById("screenSrc").value = srcVal;
      document.getElementById("screenCaption").value = item.caption || "";
      document.getElementById("screenActive").checked = item.active !== false;
      document.getElementById("screenForm").scrollIntoView({ behavior: "smooth" });
    });
  });

  listEl.querySelectorAll("[data-screen-toggle]").forEach((btn) => {
    btn.addEventListener("click", () =>
      runAdminAction(async () => {
        const idx = Number(btn.getAttribute("data-screen-toggle"));
        const next = state.screenshots.map((s, i) =>
          i === idx ? { ...s, active: s.active === false } : s,
        );
        await saveContentArray("screenshots", next, "✅ تم تحديث حالة اللقطة");
        renderScreensList();
      }),
    );
  });

  const moveScreen = (idx, dir) =>
    runAdminAction(async () => {
      const target = idx + dir;
      if (target < 0 || target >= state.screenshots.length) return;
      const next = [...state.screenshots];
      [next[idx], next[target]] = [next[target], next[idx]];
      await saveContentArray("screenshots", next, "✅ تم تحديث ترتيب اللقطات");
      resetScreenForm();
      renderScreensList();
    });

  listEl.querySelectorAll("[data-screen-up]").forEach((btn) => {
    btn.addEventListener("click", () => moveScreen(Number(btn.getAttribute("data-screen-up")), -1));
  });
  listEl.querySelectorAll("[data-screen-down]").forEach((btn) => {
    btn.addEventListener("click", () => moveScreen(Number(btn.getAttribute("data-screen-down")), 1));
  });

  listEl.querySelectorAll("[data-screen-del]").forEach((btn) => {
    btn.addEventListener("click", () =>
      runAdminAction(async () => {
        if (!confirm("هل تريد حذف هذه اللقطة نهائياً؟")) return;
        const idx = Number(btn.getAttribute("data-screen-del"));
        const next = state.screenshots.filter((_, i) => i !== idx);
        await saveContentArray("screenshots", next, "✅ تم حذف اللقطة");
        resetScreenForm();
        renderScreensList();
      }),
    );
  });
}

function bindForms() {
  document.querySelectorAll("#adminTabs button[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-tab")));
  });

  document.getElementById("saveGeneralSettingsBtn")?.addEventListener("click", async () => {
    const parseLines = (id) =>
      document
        .getElementById(id)
        .value.split("\n")
        .map((l) => l.trim())
        .filter(Boolean);

    try {
      await saveSettingsUpdates(
        {
          whatsappNumber: document.getElementById("whatsappNumber").value.trim(),
          whatsappGroupUrl: document.getElementById("whatsappGroupUrl").value.trim(),
          facebookUrl: document.getElementById("facebookUrl").value.trim(),
          instagramUrl: document.getElementById("instagramUrl").value.trim(),
          appStoreUrl: document.getElementById("appStoreUrl").value.trim(),
          googlePlayUrl: document.getElementById("googlePlayUrl").value.trim(),
          captainDepositAmount:
            document.getElementById("captainDepositAmount").value.trim() || "350 ألف ليرة",
          telegramChatIds: parseLines("telegramChatIds"),
          partnerTelegramChatIds: parseLines("partnerTelegramChatIds"),
        },
        "✅ تم حفظ الإعدادات العامة بنجاح",
      );
    } catch (err) {
      showToast("❌ " + err.message);
    }
  });

  document.getElementById("addCaptainVideoBtn")?.addEventListener("click", () =>
    runAdminAction(async () => {
      const input = document.getElementById("newCaptainVideoUrl");
      const url = input.value.trim();
      if (!url) return showToast("أدخل رابط الفيديو أولاً");
      const next = [...(state.settings.videos || []), url];
      await saveSettingsUpdates({ videos: next }, "✅ تمت إضافة فيديو الكباتن");
      input.value = "";
      renderCaptainVideos();
    }),
  );

  // Offer Form
  document.getElementById("cancelOfferEditBtn")?.addEventListener("click", resetOfferForm);
  document.getElementById("offerForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    runAdminAction(async () => {
      const idx = Number(document.getElementById("offerEditIndex").value);
      const existing = idx >= 0 ? state.offers[idx] : null;
      const item = {
        id: existing?.id || `offer-${Date.now()}`,
        title: document.getElementById("offerTitle").value.trim(),
        badge: document.getElementById("offerBadge").value.trim(),
        promoCode: document.getElementById("offerPromoCode").value.trim(),
        tag: document.getElementById("offerTag").value.trim(),
        subtitle: document.getElementById("offerSubtitle").value.trim(),
        highlightColor: document.getElementById("offerColor").value,
        active: document.getElementById("offerActive").checked,
      };
      const next =
        idx >= 0
          ? state.offers.map((o, i) => (i === idx ? item : o))
          : [item, ...state.offers];
      await saveContentArray("offers", next, "✅ تم حفظ العرض بنجاح");
      resetOfferForm();
      renderOffersList();
    });
  });

  // Video Form & Direct File Upload
  async function performVideoUpload(file) {
    const btn = document.getElementById("uploadVideoBtn");
    const fileInput = document.getElementById("videoFileInput");
    const wrap = document.getElementById("videoUploadProgressWrap");
    const bar = document.getElementById("videoUploadProgressBar");
    const txt = document.getElementById("videoUploadProgressText");

    if (btn) btn.disabled = true;
    if (wrap) wrap.classList.remove("hidden");
    if (bar) bar.style.width = "0%";
    if (txt) txt.textContent = "جاري الرفع 0%";
    setVideoUploadStatus("جاري رفع ملف الفيديو إلى الخادم...");

    try {
      const result = await uploadTutorialVideoFile(file, (pct) => {
        if (bar) bar.style.width = `${pct}%`;
        if (txt) txt.textContent = `جاري الرفع ${pct}%`;
      });

      document.getElementById("videoSrc").value = result.url;
      document.getElementById("videoSourceType").value = "mp4";
      if (fileInput) fileInput.value = "";
      if (bar) bar.style.width = "100%";
      if (txt) txt.textContent = "تم الرفع 100%";
      setVideoUploadStatus(
        `✅ تم رفع الفيديو (${result.url})`,
        "success",
      );
      return result;
    } catch (err) {
      setVideoUploadStatus("❌ " + (err?.message || "فشل رفع الفيديو"), "error");
      throw err;
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  document.getElementById("videoFileInput")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setVideoUploadStatus("");
      return;
    }
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    setVideoUploadStatus(`الملف المحدد: ${file.name} (${sizeMb} MB) — اضغط "رفع الفيديو الآن" أو "حفظ الفيديو"`);
  });

  document.getElementById("uploadVideoBtn")?.addEventListener("click", () =>
    runAdminAction(async () => {
      const file = document.getElementById("videoFileInput")?.files?.[0];
      if (!file) {
        return showToast("يرجى اختيار ملف فيديو أولاً (MP4 / WebM / MOV)");
      }
      await performVideoUpload(file);
      showToast("✅ تم رفع الفيديو بنجاح، اضغط حفظ الفيديو للاعتماد");
    }),
  );

  document.getElementById("cancelVideoEditBtn")?.addEventListener("click", resetVideoForm);
  document.getElementById("videoForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    runAdminAction(async () => {
      const pendingFile = document.getElementById("videoFileInput")?.files?.[0];
      if (pendingFile) {
        await performVideoUpload(pendingFile);
      }

      const videoSrc = document.getElementById("videoSrc").value.trim();
      if (!videoSrc) {
        showToast("يرجى رفع ملف فيديو أو إدخال رابط الفيديو أولاً");
        return;
      }

      const idx = Number(document.getElementById("videoEditIndex").value);
      const existing = idx >= 0 ? state.videos[idx] : null;
      const item = {
        id: existing?.id || `vid-${Date.now()}`,
        title: document.getElementById("videoTitle").value.trim(),
        duration: document.getElementById("videoDuration").value.trim(),
        sourceType: document.getElementById("videoSourceType").value,
        orientation: document.getElementById("videoOrientation").value,
        src: videoSrc,
        poster: document.getElementById("videoPoster").value.trim(),
        description: document.getElementById("videoDescription").value.trim(),
        active: document.getElementById("videoActive").checked,
      };
      const next =
        idx >= 0
          ? state.videos.map((v, i) => (i === idx ? item : v))
          : [item, ...state.videos];
      await saveContentArray("videos", next, "✅ تم حفظ الفيديو بنجاح");
      resetVideoForm();
      renderVideosList();
    });
  });

  // Restaurant Form
  const presetEl = document.getElementById("restLogoPreset");
  const logoInputEl = document.getElementById("restLogoUrl");
  presetEl?.addEventListener("change", () => {
    if (presetEl.value !== "custom") {
      logoInputEl.value = presetEl.value;
    } else {
      logoInputEl.focus();
    }
  });

  document.getElementById("cancelRestaurantEditBtn")?.addEventListener("click", resetRestaurantForm);
  document.getElementById("restaurantForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    runAdminAction(async () => {
      const idx = Number(document.getElementById("restaurantEditIndex").value);
      const existing = idx >= 0 ? state.restaurants[idx] : null;
      const item = {
        id: existing?.id || `rest-${Date.now()}`,
        name: document.getElementById("restName").value.trim(),
        category: document.getElementById("restCategory").value.trim(),
        area: document.getElementById("restArea").value.trim(),
        prepTime: document.getElementById("restPrepTime").value.trim(),
        logo: document.getElementById("restLogoUrl").value.trim(),
        featured: document.getElementById("restFeatured").checked,
        active: document.getElementById("restActive").checked,
      };
      const next =
        idx >= 0
          ? state.restaurants.map((r, i) => (i === idx ? item : r))
          : [item, ...state.restaurants];
      await saveContentArray("restaurants", next, "✅ تم حفظ المطعم بنجاح");
      resetRestaurantForm();
      renderRestaurantsList();
    });
  });

  // Screenshots Form & Direct Upload
  const screenPresetEl = document.getElementById("screenPreset");
  const screenSrcEl = document.getElementById("screenSrc");
  screenPresetEl?.addEventListener("change", () => {
    if (screenPresetEl.value !== "custom") {
      screenSrcEl.value = screenPresetEl.value;
    } else {
      screenSrcEl.focus();
    }
  });

  async function performScreenUpload(file) {
    const btn = document.getElementById("uploadScreenBtn");
    const fileInput = document.getElementById("screenFileInput");
    if (btn) btn.disabled = true;
    setScreenUploadStatus("جاري رفع لقطة الشاشة إلى الخادم...");

    try {
      const result = await uploadScreenshotFile(file);
      document.getElementById("screenSrc").value = result.url;
      document.getElementById("screenPreset").value = "custom";
      if (fileInput) fileInput.value = "";
      setScreenUploadStatus(`✅ تم رفع الصورة (${result.url})`, "success");
      return result;
    } catch (err) {
      setScreenUploadStatus("❌ " + (err?.message || "فشل رفع الصورة"), "error");
      throw err;
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  document.getElementById("screenFileInput")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setScreenUploadStatus("");
      return;
    }
    const sizeKb = Math.round(file.size / 1024);
    setScreenUploadStatus(`الصورة المحددة: ${file.name} (${sizeKb} KB) — اضغط "رفع الصورة الآن" أو "حفظ اللقطة"`);
  });

  document.getElementById("uploadScreenBtn")?.addEventListener("click", () =>
    runAdminAction(async () => {
      const file = document.getElementById("screenFileInput")?.files?.[0];
      if (!file) {
        return showToast("يرجى اختيار صورة أولاً (JPG / PNG / WEBP)");
      }
      await performScreenUpload(file);
      showToast("✅ تم رفع الصورة بنجاح، اضغط حفظ اللقطة للاعتماد");
    }),
  );

  document.getElementById("cancelScreenEditBtn")?.addEventListener("click", resetScreenForm);
  document.getElementById("screenForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    runAdminAction(async () => {
      const pendingFile = document.getElementById("screenFileInput")?.files?.[0];
      if (pendingFile) {
        await performScreenUpload(pendingFile);
      }

      const src = document.getElementById("screenSrc").value.trim();
      if (!src) {
        showToast("يرجى رفع صورة أو اختيار/إدخال رابط الصورة أولاً");
        return;
      }

      const idx = Number(document.getElementById("screenEditIndex").value);
      const existing = idx >= 0 ? state.screenshots[idx] : null;
      const item = {
        id: existing?.id || `screen-${Date.now()}`,
        role: document.getElementById("screenRole").value === "secondary" ? "secondary" : "primary",
        label: document.getElementById("screenLabel").value.trim(),
        caption: document.getElementById("screenCaption").value.trim(),
        src,
        active: document.getElementById("screenActive").checked,
      };
      const next =
        idx >= 0
          ? state.screenshots.map((s, i) => (i === idx ? item : s))
          : [...state.screenshots, item];
      await saveContentArray("screenshots", next, "✅ تم حفظ لقطة الشاشة بنجاح");
      resetScreenForm();
      renderScreensList();
    });
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  await initLayout({ activeSection: "home", showFloatingWhatsapp: false });
  bindForms();

  const loginSection = document.getElementById("loginSection");
  const adminContent = document.getElementById("adminContent");
  const loginForm = document.getElementById("loginForm");
  const loginError = document.getElementById("loginError");
  const logoutBtn = document.getElementById("logoutBtn");

  async function enterDashboard() {
    loginSection.classList.add("hidden");
    adminContent.classList.remove("hidden");
    await loadAllAdminData();
  }

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.classList.add("hidden");
    const password = document.getElementById("adminPassword").value;
    try {
      await fetchJson("/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      sessionStorage.setItem("adminPass", password);
      await enterDashboard();
    } catch (err) {
      loginError.textContent = err.message || "كلمة المرور غير صحيحة";
      loginError.classList.remove("hidden");
    }
  });

  logoutBtn?.addEventListener("click", () => {
    sessionStorage.removeItem("adminPass");
    adminContent.classList.add("hidden");
    loginSection.classList.remove("hidden");
    document.getElementById("adminPassword").value = "";
  });
});
