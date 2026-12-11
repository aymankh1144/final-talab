import { escapeHtml, extractYouTubeId, fetchJson, sanitizeUrl, SITE_DEFAULTS } from "./config.js";
import { authHeaders, runAdminAction, showToast } from "./admin-shared.js";

export function populateSettingsForm(state) {
  const s = state.settings || {};
  document.getElementById("whatsappNumber").value = s.whatsappNumber || "";
  document.getElementById("whatsappGroupUrl").value = s.whatsappGroupUrl || "";
  document.getElementById("facebookUrl").value = s.facebookUrl || "";
  document.getElementById("instagramUrl").value = s.instagramUrl || "";
  document.getElementById("appStoreUrl").value = s.appStoreUrl || "";
  document.getElementById("googlePlayUrl").value = s.googlePlayUrl || "";
  document.getElementById("captainDepositAmount").value =
    s.captainDepositAmount || SITE_DEFAULTS.captainDepositAmount;
  document.getElementById("telegramChatIds").value = Array.isArray(s.telegramChatIds)
    ? s.telegramChatIds.join("\n")
    : "";
  document.getElementById("partnerTelegramChatIds").value = Array.isArray(
    s.partnerTelegramChatIds,
  )
    ? s.partnerTelegramChatIds.join("\n")
    : "";
}

async function saveSettingsUpdates(state, updates, successMessage) {
  await fetchJson("/settings", {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(updates),
  });
  state.settings = { ...state.settings, ...updates };
  showToast(successMessage || "✅ تم الحفظ بنجاح");
}

export function renderCaptainVideos(state) {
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
        await saveSettingsUpdates(state, { videos: next }, "✅ تم حذف فيديو الكباتن");
        renderCaptainVideos(state);
      }),
    );
  });
}

export function bindSettingsHandlers(state) {
  document.getElementById("saveGeneralSettingsBtn")?.addEventListener("click", () =>
    runAdminAction(async () => {
      const parseLines = (id) =>
        document
          .getElementById(id)
          .value.split("\n")
          .map((l) => l.trim())
          .filter(Boolean);

      await saveSettingsUpdates(
        state,
        {
          whatsappNumber: document.getElementById("whatsappNumber").value.trim(),
          whatsappGroupUrl: document.getElementById("whatsappGroupUrl").value.trim(),
          facebookUrl: document.getElementById("facebookUrl").value.trim(),
          instagramUrl: document.getElementById("instagramUrl").value.trim(),
          appStoreUrl: document.getElementById("appStoreUrl").value.trim(),
          googlePlayUrl: document.getElementById("googlePlayUrl").value.trim(),
          captainDepositAmount:
            document.getElementById("captainDepositAmount").value.trim() ||
            SITE_DEFAULTS.captainDepositAmount,
          telegramChatIds: parseLines("telegramChatIds"),
          partnerTelegramChatIds: parseLines("partnerTelegramChatIds"),
        },
        "✅ تم حفظ الإعدادات العامة بنجاح",
      );
    }),
  );

  document.getElementById("addCaptainVideoBtn")?.addEventListener("click", () =>
    runAdminAction(async () => {
      const input = document.getElementById("newCaptainVideoUrl");
      const url = input.value.trim();
      if (!url) return showToast("أدخل رابط الفيديو أولاً");
      const next = [...(state.settings.videos || []), url];
      await saveSettingsUpdates(state, { videos: next }, "✅ تمت إضافة فيديو الكباتن");
      input.value = "";
      renderCaptainVideos(state);
    }),
  );
}
