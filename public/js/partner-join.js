import { fetchJson, SITE_DEFAULTS } from "./config.js";
import { initLayout } from "./layout.js";

function buildWhatsappPartnerHref(whatsappNumber, payload) {
  const num = String(whatsappNumber || SITE_DEFAULTS.whatsappNumber).replace(/[^0-9]/g, "");
  const text = payload
    ? `مرحباً فريق طلباتك بلس، أرغب بانضمام مطعم/متجر: ${payload.restaurantName} (${payload.area}) - ${payload.phone}`
    : "مرحباً فريق طلباتك بلس، أرغب بالانضمام كمطعم/متجر شريك.";
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}

async function initPartnerJoin() {
  const settings = await initLayout({ activeSection: "home", showFloatingWhatsapp: true });
  const directWa = document.getElementById("partnerWhatsappDirect");
  const successWa = document.getElementById("partnerSuccessWhatsapp");
  const phoneInput = document.getElementById("partnerPhone");

  if (directWa) directWa.href = buildWhatsappPartnerHref(settings.whatsappNumber);
  if (successWa) successWa.href = buildWhatsappPartnerHref(settings.whatsappNumber);

  if (phoneInput) {
    phoneInput.addEventListener("input", () => {
      phoneInput.value = phoneInput.value.replace(/[^0-9+]/g, "");
    });
  }

  const form = document.getElementById("partnerForm");
  const submitBtn = document.getElementById("partnerSubmitBtn");
  const errorBox = document.getElementById("partnerError");
  const successBox = document.getElementById("partnerSuccess");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (errorBox) {
      errorBox.classList.add("hidden");
      errorBox.textContent = "";
    }

    const fd = new FormData(form);
    const payload = {
      restaurantName: String(fd.get("restaurantName") || "").trim(),
      ownerName: String(fd.get("ownerName") || "").trim(),
      phone: String(fd.get("phone") || "").trim(),
      area: String(fd.get("area") || "").trim(),
      businessType: String(fd.get("businessType") || "").trim(),
      notes: String(fd.get("notes") || "").trim(),
    };

    const normalizedPhone = payload.phone.replace(/[\s-]+/g, "");
    if (!/^\+?\d{8,15}$/.test(normalizedPhone)) {
      if (errorBox) {
        errorBox.textContent = "يرجى إدخال رقم هاتف أو واتساب صحيح (8 إلى 15 رقماً).";
        errorBox.classList.remove("hidden");
      }
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "جاري إرسال الطلب...";
    }

    try {
      await fetchJson("/partner-join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      form.classList.add("hidden");
      if (successWa) {
        successWa.href = buildWhatsappPartnerHref(settings.whatsappNumber, payload);
      }
      if (successBox) successBox.classList.remove("hidden");
    } catch (err) {
      if (directWa) {
        directWa.href = buildWhatsappPartnerHref(settings.whatsappNumber, payload);
      }
      if (errorBox) {
        errorBox.textContent =
          err.message || "تعذر إرسال الطلب حالياً. يمكنك استخدام زر التواصل عبر واتساب.";
        errorBox.classList.remove("hidden");
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "إرسال طلب الشراكة";
      }
    }
  });
}

document.addEventListener("DOMContentLoaded", initPartnerJoin);
