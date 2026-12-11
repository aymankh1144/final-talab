function escapeTelegramHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatDriverTelegramHtml(data, depositAmount) {
  return (
    `🚀 <b>طلب انضمام جديد (طلباتك بلس)</b>\n\n` +
    `👤 <b>الاسم:</b> ${escapeTelegramHtml(data.name)}\n` +
    `📱 <b>الجوال:</b> ${escapeTelegramHtml(data.phone)}\n` +
    `🎂 <b>العمر:</b> ${escapeTelegramHtml(data.age)}\n` +
    `🆔 <b>الرقم الوطني:</b> ${escapeTelegramHtml(data.nationalId)}\n` +
    `🏙️ <b>المحافظة:</b> ${escapeTelegramHtml(data.governorate)}\n` +
    `📍 <b>العنوان:</b> ${escapeTelegramHtml(data.address)}\n` +
    `🎓 <b>مستوى الدراسة:</b> ${escapeTelegramHtml(data.educationLevel)}\n` +
    `👀 <b>ملاحظات:</b> ${escapeTelegramHtml(data.note || "لا يوجد")}\n` +
    `🛵 <b>نوع المركبة:</b> ${escapeTelegramHtml(data.vehicleType)}\n` +
    `🔢 <b>هل منمرة:</b> ${escapeTelegramHtml(data.isNumbered)}\n` +
    `📄 <b>رقم اللوحة:</b> ${escapeTelegramHtml(data.plateNumber || "لا يوجد")}\n` +
    `💡 <b>عمل سابقاً في التوصيل:</b> ${escapeTelegramHtml(data.previousExperience)}\n` +
    `🗺️ <b>خبرة بمناطق حلب:</b> ${escapeTelegramHtml(data.aleppKnowledge)}\n\n` +
    `✅ <b>موافق على الشروط وتأمين مبلغ ${escapeTelegramHtml(depositAmount || "350 ألف ليرة")}</b>`
  );
}

function formatPartnerTelegramHtml(data) {
  return (
    `🍽️ <b>طلب انضمام شريك/مطعم جديد (طلباتك بلس)</b>\n\n` +
    `🏪 <b>اسم المطعم/المتجر:</b> ${escapeTelegramHtml(data.restaurantName)}\n` +
    `👤 <b>اسم المسؤول:</b> ${escapeTelegramHtml(data.ownerName)}\n` +
    `📱 <b>الجوال/واتساب:</b> ${escapeTelegramHtml(data.phone)}\n` +
    `📍 <b>المنطقة:</b> ${escapeTelegramHtml(data.area)}\n` +
    `🏷️ <b>نوع النشاط:</b> ${escapeTelegramHtml(data.businessType)}\n` +
    `📝 <b>ملاحظات:</b> ${escapeTelegramHtml(data.notes || "لا يوجد")}`
  );
}

async function sendTelegramMessages({ botToken, chatIds, text, parseMode = "HTML", fetchFn }) {
  const results = await Promise.all(
    chatIds.map(async (chatId) => {
      const response = await fetchFn(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            parse_mode: parseMode,
          }),
        },
      );
      return response.json();
    }),
  );

  return results.every((r) => Boolean(r?.ok));
}

module.exports = {
  escapeTelegramHtml,
  formatDriverTelegramHtml,
  formatPartnerTelegramHtml,
  sendTelegramMessages,
};
