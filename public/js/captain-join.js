import { API_BASE } from "./config.js";
import { initLayout } from "./layout.js";

function compressImage(file, maxWidth = 1280, quality = 0.7) {
  return new Promise((resolve) => {
    if (!file || file.size <= 1024 * 1024) {
      return resolve(file);
    }

    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      let width = img.width;
      let height = img.height;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(file);
          resolve(
            new File([blob], file.name, {
              type: "image/jpeg",
              lastModified: Date.now(),
            }),
          );
        },
        "image/jpeg",
        quality,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };

    img.src = url;
  });
}

function bindImagePreview(inputId, containerId, imgId, fileNameId) {
  const input = document.getElementById(inputId);
  const container = document.getElementById(containerId);
  const previewImg = document.getElementById(imgId);
  const fileNameEl = document.getElementById(fileNameId);
  if (!input || !container || !previewImg || !fileNameEl) return;

  input.addEventListener("change", () => {
    const file = input.files[0];
    if (file) {
      fileNameEl.textContent = file.name;
      const reader = new FileReader();
      reader.onload = (e) => {
        previewImg.src = e.target.result;
        container.classList.remove("hidden");
      };
      reader.readAsDataURL(file);
    } else {
      fileNameEl.textContent = "";
      container.classList.add("hidden");
    }
  });
}

function enforceDigitsOnly(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("input", () => {
    el.value = el.value.replace(/[^0-9]/g, "");
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  await initLayout({ activeSection: "captain", showFloatingWhatsapp: true });

  enforceDigitsOnly("driverPhone");
  enforceDigitsOnly("driverNationalId");
  enforceDigitsOnly("driverAge");

  bindImagePreview("photoInput", "imagePreviewContainer", "imagePreview", "fileNamePreview");
  bindImagePreview("idFrontInput", "idFrontPreviewContainer", "idFrontPreview", "idFrontFileName");
  bindImagePreview("idBackInput", "idBackPreviewContainer", "idBackPreview", "idBackFileName");

  const form = document.getElementById("driverForm");
  const btn = document.getElementById("submitBtn");
  const photoInput = document.getElementById("photoInput");
  if (!form || !btn || !photoInput) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    btn.disabled = true;
    btn.innerText = "جاري إرسال طلبك...";

    const formData = new FormData(form);
    const photoFile = photoInput.files[0];
    const idFrontFile = document.getElementById("idFrontInput").files[0];
    const idBackFile = document.getElementById("idBackInput").files[0];

    const message =
      `🚀 *طلب انضمام جديد (طلباتك بلس)* \n\n` +
      `👤 *الاسم:* ${formData.get("name")}\n` +
      `📱 *الجوال:* ${formData.get("phone")}\n` +
      `🎂 *العمر:* ${formData.get("age")}\n` +
      `🆔 *الرقم الوطني:* ${formData.get("nationalId")}\n` +
      `📍 *العنوان:* ${formData.get("address")}\n` +
      `🎓 *مستوى الدراسة:* ${formData.get("educationLevel")}\n` +
      `👀 *ملاحظات:* ${formData.get("note")}\n` +
      `🛵 *نوع المركبة:* ${formData.get("vehicleType")}\n` +
      `🔢 *هل منمرة:* ${formData.get("isNumbered")}\n` +
      `📄 *رقم اللوحة:* ${formData.get("plateNumber") || "لا يوجد"}\n` +
      `💡 *عمل سابقاً في التوصيل:* ${formData.get("previousExperience")}\n` +
      `🗺️ *خبرة بمناطق حلب:* ${formData.get("aleppKnowledge")}\n\n` +
      `✅ *موافق على الشروط والتأمين*`;

    try {
      const [compressedPhoto, compressedFront, compressedBack] =
        await Promise.all([
          compressImage(photoFile),
          compressImage(idFrontFile),
          compressImage(idBackFile),
        ]);

      const backendFormData = new FormData();
      backendFormData.append("photo", compressedPhoto);
      backendFormData.append("idFront", compressedFront);
      backendFormData.append("idBack", compressedBack);
      backendFormData.append("message", message);

      const response = await fetch(`${API_BASE}/join`, {
        method: "POST",
        body: backendFormData,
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
