import { fetchJson } from "./config.js";

export function getPassword() {
  return typeof sessionStorage !== "undefined" ? sessionStorage.getItem("adminPass") || "" : "";
}

export function authHeaders(extra = {}) {
  return {
    "x-admin-password": getPassword(),
    ...extra,
  };
}

export function showToast(msg) {
  const el = document.getElementById("toastBanner");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 2600);
}

export async function runAdminAction(fn) {
  try {
    await fn();
  } catch (err) {
    showToast("❌ " + (err?.message || "فشل تنفيذ العملية"));
  }
}

export async function saveContentArray(state, type, items, msg) {
  await fetchJson(`/content/${type}`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(items),
  });
  state[type] = items;
  showToast(msg || "✅ تم التحديث بنجاح");
}

export function uploadAdminFile(endpoint, fieldName, file, fallbackError, onProgress) {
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
        reject(new Error(data?.error || data?.message || fallbackError));
      }
    });

    xhr.addEventListener("error", () => {
      reject(new Error("تعذر الاتصال بالخادم أثناء رفع الملف"));
    });

    xhr.send(formData);
  });
}

export function bindMediaUploader({
  fileInputId,
  uploadBtnId,
  statusId,
  progressWrapId,
  progressBarId,
  progressTextId,
  endpoint,
  fieldName,
  fallbackError,
  selectPrompt,
  uploadingMessage,
  saveHintSuffix,
  sizeFormatter,
  onUploaded,
}) {
  const setStatus = (text, tone = "neutral") => {
    const el = document.getElementById(statusId);
    if (!el) return;
    if (!text) {
      el.textContent = "";
      el.className = "hidden text-xs font-medium";
      return;
    }
    const toneClass =
      tone === "success"
        ? "text-green-700"
        : tone === "error"
          ? "text-red-600"
          : "text-zinc-600";
    el.textContent = text;
    el.className = `text-xs font-medium ${toneClass}`;
  };

  const resetUI = () => {
    const fileEl = document.getElementById(fileInputId);
    const wrapEl = progressWrapId ? document.getElementById(progressWrapId) : null;
    const barEl = progressBarId ? document.getElementById(progressBarId) : null;
    const txtEl = progressTextId ? document.getElementById(progressTextId) : null;
    const btnEl = document.getElementById(uploadBtnId);
    if (fileEl) fileEl.value = "";
    if (wrapEl) wrapEl.classList.add("hidden");
    if (barEl) barEl.style.width = "0%";
    if (txtEl) txtEl.textContent = "جاري الرفع 0%";
    if (btnEl) btnEl.disabled = false;
    setStatus("");
  };

  const performUpload = async (file) => {
    const btn = document.getElementById(uploadBtnId);
    const fileInput = document.getElementById(fileInputId);
    const wrap = progressWrapId ? document.getElementById(progressWrapId) : null;
    const bar = progressBarId ? document.getElementById(progressBarId) : null;
    const txt = progressTextId ? document.getElementById(progressTextId) : null;

    if (btn) btn.disabled = true;
    if (wrap) wrap.classList.remove("hidden");
    if (bar) bar.style.width = "0%";
    if (txt) txt.textContent = "جاري الرفع 0%";
    setStatus(uploadingMessage);

    try {
      const result = await uploadAdminFile(endpoint, fieldName, file, fallbackError, (pct) => {
        if (bar) bar.style.width = `${pct}%`;
        if (txt) txt.textContent = `جاري الرفع ${pct}%`;
      });

      onUploaded(result);
      if (fileInput) fileInput.value = "";
      if (bar) bar.style.width = "100%";
      if (txt) txt.textContent = "تم الرفع 100%";
      setStatus(`✅ تم الرفع (${result.url})`, "success");
      return result;
    } catch (err) {
      setStatus("❌ " + (err?.message || fallbackError), "error");
      throw err;
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  const bindEvents = () => {
    document.getElementById(fileInputId)?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) {
        setStatus("");
        return;
      }
      setStatus(sizeFormatter(file));
    });

    document.getElementById(uploadBtnId)?.addEventListener("click", () =>
      runAdminAction(async () => {
        const file = document.getElementById(fileInputId)?.files?.[0];
        if (!file) return showToast(selectPrompt);
        await performUpload(file);
        showToast(saveHintSuffix);
      }),
    );
  };

  return {
    resetUI,
    bindEvents,
    uploadPendingIfAny: async () => {
      const pending = document.getElementById(fileInputId)?.files?.[0];
      if (pending) {
        await performUpload(pending);
      }
    },
  };
}

export function createContentCrudManager({
  state,
  type,
  listElId,
  formId,
  editIndexId,
  formTitleId,
  cancelBtnId,
  activeCheckboxId,
  addTitle,
  editTitlePrefix,
  emptyMessage,
  confirmDeleteMessage,
  messages,
  renderCard,
  fillForm,
  readForm,
  onResetExtra,
  onBeforeEdit,
  beforeSubmit,
  insertAtStart = true,
  allowReorder = false,
}) {
  const resetForm = () => {
    document.getElementById(editIndexId).value = "-1";
    document.getElementById(formTitleId).textContent = addTitle;
    document.getElementById(cancelBtnId).classList.add("hidden");
    document.getElementById(formId).reset();
    document.getElementById(activeCheckboxId).checked = true;
    onResetExtra?.();
  };

  const moveItem = (idx, dir) =>
    runAdminAction(async () => {
      const target = idx + dir;
      const current = state[type] || [];
      if (target < 0 || target >= current.length) return;
      const next = [...current];
      [next[idx], next[target]] = [next[target], next[idx]];
      await saveContentArray(state, type, next, messages.reordered || "✅ تم تحديث الترتيب");
      resetForm();
      renderList();
    });

  const renderList = () => {
    const listEl = document.getElementById(listElId);
    if (!listEl) return;
    const items = Array.isArray(state[type]) ? state[type] : [];
    if (items.length === 0) {
      listEl.innerHTML = `<p class="col-span-full text-center py-8 text-zinc-500">${emptyMessage}</p>`;
      return;
    }

    listEl.innerHTML = items.map((item, idx) => renderCard(item, idx, items.length)).join("");

    listEl.querySelectorAll("[data-crud-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-crud-edit"));
        const item = state[type]?.[idx];
        if (!item) return;
        onBeforeEdit?.();
        document.getElementById(editIndexId).value = String(idx);
        document.getElementById(formTitleId).textContent = `${editTitlePrefix}: ${item.title || item.name || item.label || ""}`;
        document.getElementById(cancelBtnId).classList.remove("hidden");
        fillForm(item);
        document.getElementById(formId)?.scrollIntoView?.({ behavior: "smooth" });
      });
    });

    listEl.querySelectorAll("[data-crud-toggle]").forEach((btn) => {
      btn.addEventListener("click", () =>
        runAdminAction(async () => {
          const idx = Number(btn.getAttribute("data-crud-toggle"));
          const next = (state[type] || []).map((entry, i) =>
            i === idx ? { ...entry, active: entry.active === false } : entry,
          );
          await saveContentArray(state, type, next, messages.toggled);
          renderList();
        }),
      );
    });

    if (allowReorder) {
      listEl.querySelectorAll("[data-crud-up]").forEach((btn) => {
        btn.addEventListener("click", () => moveItem(Number(btn.getAttribute("data-crud-up")), -1));
      });
      listEl.querySelectorAll("[data-crud-down]").forEach((btn) => {
        btn.addEventListener("click", () => moveItem(Number(btn.getAttribute("data-crud-down")), 1));
      });
    }

    listEl.querySelectorAll("[data-crud-del]").forEach((btn) => {
      btn.addEventListener("click", () =>
        runAdminAction(async () => {
          if (!confirm(confirmDeleteMessage)) return;
          const idx = Number(btn.getAttribute("data-crud-del"));
          const next = (state[type] || []).filter((_, i) => i !== idx);
          await saveContentArray(state, type, next, messages.deleted);
          resetForm();
          renderList();
        }),
      );
    });
  };

  const bindForm = () => {
    document.getElementById(cancelBtnId)?.addEventListener("click", resetForm);
    document.getElementById(formId)?.addEventListener("submit", (e) => {
      e.preventDefault();
      runAdminAction(async () => {
        if (beforeSubmit) await beforeSubmit();
        const idx = Number(document.getElementById(editIndexId).value);
        const current = state[type] || [];
        const existing = idx >= 0 ? current[idx] : null;
        const item = readForm(existing);
        if (!item) return;

        const next =
          idx >= 0
            ? current.map((entry, i) => (i === idx ? item : entry))
            : insertAtStart
              ? [item, ...current]
              : [...current, item];
        await saveContentArray(state, type, next, messages.saved);
        resetForm();
        renderList();
      });
    });
  };

  return { renderList, resetForm, bindForm };
}
