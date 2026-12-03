import { API_BASE } from "./config.js";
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
    "350 ألف ليرة";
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
    btn.disabled = true;
    btn.innerText = "جاري إرسال طلبك...";

    const formData = new FormData(form);

    const message =
      `🚀 *طلب انضمام جديد (طلباتك بلس)* \n\n` +
      `👤 *الاسم:* ${formData.get("name")}\n` +
      `📱 *الجوال:* ${formData.get("phone")}\n` +
      `🎂 *العمر:* ${formData.get("age")}\n` +
      `🆔 *الرقم الوطني:* ${formData.get("nationalId")}\n` +
      `🏙️ *المحافظة:* ${formData.get("governorate")}\n` +
      `📍 *العنوان:* ${formData.get("address")}\n` +
      `🎓 *مستوى الدراسة:* ${formData.get("educationLevel")}\n` +
      `👀 *ملاحظات:* ${formData.get("note") || "لا يوجد"}\n` +
      `🛵 *نوع المركبة:* ${formData.get("vehicleType")}\n` +
      `🔢 *هل منمرة:* ${formData.get("isNumbered")}\n` +
      `📄 *رقم اللوحة:* ${formData.get("plateNumber") || "لا يوجد"}\n` +
      `💡 *عمل سابقاً في التوصيل:* ${formData.get("previousExperience")}\n` +
      `🗺️ *خبرة بمناطق حلب:* ${formData.get("aleppKnowledge")}\n\n` +
      `✅ *موافق على الشروط وتأمين مبلغ ${depositAmount}*`;

    try {
      const response = await fetch(`${API_BASE}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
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
