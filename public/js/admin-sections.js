import { escapeHtml, extractYouTubeId, sanitizeUrl } from "./config.js";
import { bindMediaUploader, createContentCrudManager, showToast } from "./admin-shared.js";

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

function syncPresetSelector(selectId, inputId) {
  const selectEl = document.getElementById(selectId);
  const inputEl = document.getElementById(inputId);
  selectEl?.addEventListener("change", () => {
    if (selectEl.value !== "custom") {
      inputEl.value = selectEl.value;
    } else {
      inputEl?.focus();
    }
  });
}

export function createSectionManagers(state) {
  const offersCrud = createContentCrudManager({
    state,
    type: "offers",
    listElId: "offersAdminList",
    formId: "offerForm",
    editIndexId: "offerEditIndex",
    formTitleId: "offerFormTitle",
    cancelBtnId: "cancelOfferEditBtn",
    activeCheckboxId: "offerActive",
    addTitle: "إضافة عرض جديد",
    editTitlePrefix: "تعديل العرض",
    emptyMessage: "لا توجد عروض مضافة.",
    confirmDeleteMessage: "هل تريد حذف هذا العرض نهائياً؟",
    messages: {
      saved: "✅ تم حفظ العرض بنجاح",
      toggled: "✅ تم تحديث حالة العرض",
      deleted: "✅ تم حذف العرض",
    },
    renderCard: (offer, idx) => `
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
          <button type="button" data-crud-edit="${idx}" class="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold">تعديل</button>
          <button type="button" data-crud-toggle="${idx}" class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#4458a8] text-xs font-bold">${offer.active !== false ? "إخفاء" : "تفعيل"}</button>
          <button type="button" data-crud-del="${idx}" class="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold">حذف</button>
        </div>
      </div>`,
    fillForm: (item) => {
      document.getElementById("offerTitle").value = item.title || "";
      document.getElementById("offerBadge").value = item.badge || "";
      document.getElementById("offerPromoCode").value = item.promoCode || "";
      document.getElementById("offerTag").value = item.tag || "";
      document.getElementById("offerSubtitle").value = item.subtitle || "";
      document.getElementById("offerColor").value = item.highlightColor === "blue" ? "blue" : "orange";
      document.getElementById("offerActive").checked = item.active !== false;
    },
    readForm: (existing) => ({
      id: existing?.id || `offer-${Date.now()}`,
      title: document.getElementById("offerTitle").value.trim(),
      badge: document.getElementById("offerBadge").value.trim(),
      promoCode: document.getElementById("offerPromoCode").value.trim(),
      tag: document.getElementById("offerTag").value.trim(),
      subtitle: document.getElementById("offerSubtitle").value.trim(),
      highlightColor: document.getElementById("offerColor").value,
      active: document.getElementById("offerActive").checked,
    }),
  });

  const videoUploader = bindMediaUploader({
    fileInputId: "videoFileInput",
    uploadBtnId: "uploadVideoBtn",
    statusId: "videoUploadStatus",
    progressWrapId: "videoUploadProgressWrap",
    progressBarId: "videoUploadProgressBar",
    progressTextId: "videoUploadProgressText",
    endpoint: "/api/upload/video",
    fieldName: "video",
    fallbackError: "فشل رفع الفيديو",
    selectPrompt: "يرجى اختيار ملف فيديو أولاً (MP4 / WebM / MOV)",
    uploadingMessage: "جاري رفع ملف الفيديو إلى الخادم...",
    saveHintSuffix: "✅ تم رفع الفيديو بنجاح، اضغط حفظ الفيديو للاعتماد",
    sizeFormatter: (file) =>
      `الملف المحدد: ${file.name} (${(file.size / (1024 * 1024)).toFixed(1)} MB) — اضغط "رفع الفيديو الآن" أو "حفظ الفيديو"`,
    onUploaded: (result) => {
      document.getElementById("videoSrc").value = result.url;
      document.getElementById("videoSourceType").value = "mp4";
    },
  });

  const videosCrud = createContentCrudManager({
    state,
    type: "videos",
    listElId: "videosAdminList",
    formId: "videoForm",
    editIndexId: "videoEditIndex",
    formTitleId: "videoFormTitle",
    cancelBtnId: "cancelVideoEditBtn",
    activeCheckboxId: "videoActive",
    addTitle: "إضافة فيديو شرح جديد",
    editTitlePrefix: "تعديل الفيديو",
    emptyMessage: "لا توجد فيديوهات مضافة.",
    confirmDeleteMessage: "هل تريد حذف هذا الفيديو نهائياً؟",
    messages: {
      saved: "✅ تم حفظ الفيديو بنجاح",
      toggled: "✅ تم تحديث حالة الفيديو",
      deleted: "✅ تم حذف الفيديو",
    },
    onResetExtra: () => videoUploader.resetUI(),
    onBeforeEdit: () => videoUploader.resetUI(),
    beforeSubmit: () => videoUploader.uploadPendingIfAny(),
    renderCard: (vid, idx) => {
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
          <button type="button" data-crud-edit="${idx}" class="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold">تعديل</button>
          <button type="button" data-crud-toggle="${idx}" class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#4458a8] text-xs font-bold">${vid.active !== false ? "إخفاء" : "تفعيل"}</button>
          <button type="button" data-crud-del="${idx}" class="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold">حذف</button>
        </div>
      </div>`;
    },
    fillForm: (item) => {
      document.getElementById("videoTitle").value = item.title || "";
      document.getElementById("videoDuration").value = item.duration || "";
      document.getElementById("videoSourceType").value = item.sourceType === "youtube" ? "youtube" : "mp4";
      document.getElementById("videoOrientation").value = item.orientation === "portrait" ? "portrait" : "landscape";
      document.getElementById("videoSrc").value = item.src || "";
      document.getElementById("videoPoster").value = item.poster || "";
      document.getElementById("videoDescription").value = item.description || "";
      document.getElementById("videoActive").checked = item.active !== false;
    },
    readForm: (existing) => {
      const src = document.getElementById("videoSrc").value.trim();
      if (!src) {
        showToast("يرجى رفع ملف فيديو أو إدخال رابط الفيديو أولاً");
        return null;
      }
      return {
        id: existing?.id || `vid-${Date.now()}`,
        title: document.getElementById("videoTitle").value.trim(),
        duration: document.getElementById("videoDuration").value.trim(),
        sourceType: document.getElementById("videoSourceType").value,
        orientation: document.getElementById("videoOrientation").value,
        src,
        poster: document.getElementById("videoPoster").value.trim(),
        description: document.getElementById("videoDescription").value.trim(),
        active: document.getElementById("videoActive").checked,
      };
    },
  });

  const restaurantsCrud = createContentCrudManager({
    state,
    type: "restaurants",
    listElId: "restaurantsAdminList",
    formId: "restaurantForm",
    editIndexId: "restaurantEditIndex",
    formTitleId: "restaurantFormTitle",
    cancelBtnId: "cancelRestaurantEditBtn",
    activeCheckboxId: "restActive",
    addTitle: "إضافة مطعم جديد",
    editTitlePrefix: "تعديل المطعم",
    emptyMessage: "لا توجد مطاعم مضافة.",
    confirmDeleteMessage: "هل تريد حذف هذا المطعم نهائياً؟",
    messages: {
      saved: "✅ تم حفظ المطعم بنجاح",
      toggled: "✅ تم تحديث حالة المطعم",
      deleted: "✅ تم حذف المطعم",
    },
    renderCard: (rest, idx) => {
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
          <button type="button" data-crud-edit="${idx}" class="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold">تعديل</button>
          <button type="button" data-crud-toggle="${idx}" class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#4458a8] text-xs font-bold">${rest.active !== false ? "إخفاء" : "تفعيل"}</button>
          <button type="button" data-crud-del="${idx}" class="px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold">حذف</button>
        </div>
      </div>`;
    },
    fillForm: (item) => {
      document.getElementById("restName").value = item.name || "";
      document.getElementById("restCategory").value = item.category || "";
      document.getElementById("restArea").value = item.area || "";
      document.getElementById("restPrepTime").value = item.prepTime || "";
      const logoVal = item.logo || "";
      document.getElementById("restLogoPreset").value = PRESET_LOGOS.has(logoVal) ? logoVal : "custom";
      document.getElementById("restLogoUrl").value = logoVal;
      document.getElementById("restFeatured").checked = Boolean(item.featured);
      document.getElementById("restActive").checked = item.active !== false;
    },
    readForm: (existing) => ({
      id: existing?.id || `rest-${Date.now()}`,
      name: document.getElementById("restName").value.trim(),
      category: document.getElementById("restCategory").value.trim(),
      area: document.getElementById("restArea").value.trim(),
      prepTime: document.getElementById("restPrepTime").value.trim(),
      logo: document.getElementById("restLogoUrl").value.trim(),
      featured: document.getElementById("restFeatured").checked,
      active: document.getElementById("restActive").checked,
    }),
  });

  const screenUploader = bindMediaUploader({
    fileInputId: "screenFileInput",
    uploadBtnId: "uploadScreenBtn",
    statusId: "screenUploadStatus",
    endpoint: "/api/upload/screenshot",
    fieldName: "screenshot",
    fallbackError: "فشل رفع الصورة",
    selectPrompt: "يرجى اختيار صورة أولاً (JPG / PNG / WEBP)",
    uploadingMessage: "جاري رفع لقطة الشاشة إلى الخادم...",
    saveHintSuffix: "✅ تم رفع الصورة بنجاح، اضغط حفظ اللقطة للاعتماد",
    sizeFormatter: (file) =>
      `الصورة المحددة: ${file.name} (${Math.round(file.size / 1024)} KB) — اضغط "رفع الصورة الآن" أو "حفظ اللقطة"`,
    onUploaded: (result) => {
      document.getElementById("screenSrc").value = result.url;
      document.getElementById("screenPreset").value = "custom";
    },
  });

  const screensCrud = createContentCrudManager({
    state,
    type: "screenshots",
    listElId: "screensAdminList",
    formId: "screenForm",
    editIndexId: "screenEditIndex",
    formTitleId: "screenFormTitle",
    cancelBtnId: "cancelScreenEditBtn",
    activeCheckboxId: "screenActive",
    addTitle: "إضافة أو تعديل لقطة شاشة",
    editTitlePrefix: "تعديل اللقطة",
    emptyMessage: "لا توجد لقطات شاشة مضافة.",
    confirmDeleteMessage: "هل تريد حذف هذه اللقطة نهائياً؟",
    messages: {
      saved: "✅ تم حفظ لقطة الشاشة بنجاح",
      toggled: "✅ تم تحديث حالة اللقطة",
      reordered: "✅ تم تحديث ترتيب اللقطات",
      deleted: "✅ تم حذف اللقطة",
    },
    insertAtStart: false,
    allowReorder: true,
    onBeforeEdit: () => screenUploader.resetUI(),
    onResetExtra: () => {
      document.getElementById("screenRole").value = "primary";
      document.getElementById("screenPreset").value = "custom";
      screenUploader.resetUI();
    },
    beforeSubmit: () => screenUploader.uploadPendingIfAny(),
    renderCard: (item, idx, total) => {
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
          <button type="button" data-crud-edit="${idx}" class="px-2.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold">تعديل</button>
          <button type="button" data-crud-toggle="${idx}" class="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#4458a8] text-xs font-bold">${item.active !== false ? "إخفاء" : "تفعيل"}</button>
          ${idx > 0 ? `<button type="button" data-crud-up="${idx}" class="px-2.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold" title="تحريك لأعلى">↑</button>` : ""}
          ${idx < total - 1 ? `<button type="button" data-crud-down="${idx}" class="px-2.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-bold" title="تحريك لأسفل">↓</button>` : ""}
          <button type="button" data-crud-del="${idx}" class="px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold">حذف</button>
        </div>
      </div>`;
    },
    fillForm: (item) => {
      document.getElementById("screenLabel").value = item.label || "";
      document.getElementById("screenRole").value = item.role === "secondary" ? "secondary" : "primary";
      const srcVal = item.src || "";
      document.getElementById("screenPreset").value = PRESET_SCREENSHOTS.has(srcVal) ? srcVal : "custom";
      document.getElementById("screenSrc").value = srcVal;
      document.getElementById("screenCaption").value = item.caption || "";
      document.getElementById("screenActive").checked = item.active !== false;
    },
    readForm: (existing) => {
      const src = document.getElementById("screenSrc").value.trim();
      if (!src) {
        showToast("يرجى رفع صورة أو اختيار/إدخال رابط الصورة أولاً");
        return null;
      }
      return {
        id: existing?.id || `screen-${Date.now()}`,
        role: document.getElementById("screenRole").value === "secondary" ? "secondary" : "primary",
        label: document.getElementById("screenLabel").value.trim(),
        caption: document.getElementById("screenCaption").value.trim(),
        src,
        active: document.getElementById("screenActive").checked,
      };
    },
  });

  return {
    renderAllLists: () => {
      offersCrud.renderList();
      videosCrud.renderList();
      restaurantsCrud.renderList();
      screensCrud.renderList();
    },
    bindAllSectionForms: () => {
      offersCrud.bindForm();
      videoUploader.bindEvents();
      videosCrud.bindForm();
      syncPresetSelector("restLogoPreset", "restLogoUrl");
      restaurantsCrud.bindForm();
      syncPresetSelector("screenPreset", "screenSrc");
      screenUploader.bindEvents();
      screensCrud.bindForm();
    },
  };
}
