import { escapeHtml, extractYouTubeId, sanitizeUrl } from "./config.js";
import { initLayout } from "./layout.js";

function renderVideos(videoUrls) {
  const container = document.getElementById("videosContainer");
  if (!container) return;
  container.innerHTML = "";

  if (!Array.isArray(videoUrls) || videoUrls.length === 0) {
    container.innerHTML =
      '<p class="col-span-full text-zinc-500">لا توجد فيديوهات متاحة حالياً</p>';
    return;
  }

  videoUrls.forEach((rawUrl) => {
    const safeUrl = sanitizeUrl(rawUrl, "");
    const videoId = extractYouTubeId(safeUrl);
    if (!videoId) return;

    const card = document.createElement("div");
    card.className = "bg-zinc-50 p-4 rounded-2xl shadow-sm border border-zinc-200";
    card.innerHTML = `
      <div class="relative aspect-video rounded-xl overflow-hidden bg-black">
        <iframe class="w-full h-full"
          src="https://www.youtube.com/embed/${escapeHtml(videoId)}"
          frameborder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen></iframe>
      </div>
      <a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer"
         class="mt-3 inline-block text-sm font-bold text-[#ff661c] hover:underline">
        مشاهدة على يوتيوب ↗
      </a>
    `;
    container.appendChild(card);
  });

  if (container.children.length === 0) {
    container.innerHTML =
      '<p class="col-span-full text-zinc-500">لا توجد فيديوهات صالحة للعرض حالياً</p>';
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  const settings = await initLayout({ activeSection: "captain", showFloatingWhatsapp: true });
  renderVideos(settings?.videos || []);
});
