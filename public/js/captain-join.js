import { API_BASE, SITE_DEFAULTS } from "./config.js";
import { initLayout } from "./layout.js";

function enforceDigitsOnly(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("input", () => {
    el.value = el.value.replace(/[^0-9]/g, "");
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  const settings = await initLayout({ activeSection: "captain", showFloatingWhatsapp: true });

  const depositAmount =
    (settings && typeof settings.captainDepositAmount === "string" && settings.captainDepositAmount.trim()) ||
    SITE_DEFAULTS.captainDepositAmount;
  const depositEl = document.getElementById("depositAmountText");
  if (depositEl) {
    depositEl.textContent = depositAmount;
  }

  enforceDigitsOnly("driverPhone");
  enforceDigitsOnly("driverNationalId");
  enforceDigitsOnly("driverAge");

  const form = document.getElementById("driverForm");
  const btn = document.getElementById("submitBtn");
  if (!form || !btn) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const formData = new FormData(form);
    const payload = {
      name: String(formData.get("name") || "").trim(),
      phone: String(formData.get("phone") || "").trim(),
      nationalId: String(formData.get("nationalId") || "").trim(),
      age: Number(formData.get("age")),
      governorate: String(formData.get("governorate") || "").trim(),
      address: String(formData.get("address") || "").trim(),
      educationLevel: String(formData.get("educationLevel") || "").trim(),
      note: String(formData.get("note") || "").trim(),
      vehicleType: String(formData.get("vehicleType") || "").trim(),
      isNumbered: String(formData.get("isNumbered") || "").trim(),
      plateNumber: String(formData.get("plateNumber") || "").trim(),
      previousExperience: String(formData.get("previousExperience") || "").trim(),
      aleppKnowledge: String(formData.get("aleppKnowledge") || "").trim(),
      fundConfirm: formData.get("fundConfirm") === "on",
    };

    if (!/^09\d{8}$/.test(payload.phone)) {
      alert("يرجى إدخال رقم جوال صحيح مكون من 10 أرقام يبدأ بـ 09");
      return;
    }
    if (!/^\d{11}$/.test(payload.nationalId)) {
      alert("يرجى إدخال الرقم الوطني الصحيح المكون من 11 رقماً");
      return;
    }
    if (!Number.isInteger(payload.age) || payload.age < 18 || payload.age > 60) {
      alert("العمر يجب أن يكون بين 18 و 60 عاماً");
      return;
    }

    btn.disabled = true;
    btn.innerText = "جاري إرسال طلبك...";

    try {
      const response = await fetch(`${API_BASE}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      if (result.ok) {
        window.location.href = "/captain/success";
      } else {
        alert("حدث خطأ في الإرسال: " + (result.description || "فشل إرسال الطلب."));
      }
    } catch {
      alert("فشل الاتصال بالخادم.");
    } finally {
      btn.disabled = false;
      btn.innerText = "إرسال طلب الانضمام";
    }
  });
});
