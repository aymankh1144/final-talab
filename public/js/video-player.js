import { escapeHtml, sanitizeUrl, extractYouTubeId } from "./config.js";

export function buildVideoEmbedSpec(video) {
  const item = video || {};
  const orientation = item.orientation === "portrait" ? "portrait" : "landscape";
  const rawSrc = String(item.src ?? "").trim();
  const safeSrc = sanitizeUrl(rawSrc, "");

  if (!safeSrc) {
    return {
      kind: "invalid",
      orientation,
      embedUrl: "",
      src: "",
      poster: sanitizeUrl(item.poster, ""),
    };
  }

  if (item.sourceType === "youtube") {
    const ytId = extractYouTubeId(safeSrc);
    if (!ytId) {
      return {
        kind: "invalid",
        orientation,
        embedUrl: "",
        src: "",
        poster: sanitizeUrl(item.poster, ""),
      };
    }
    const posterFallback = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
    return {
      kind: "youtube",
      orientation,
      embedUrl: `https://www.youtube.com/embed/${ytId}?rel=0`,
      src: safeSrc,
      poster: sanitizeUrl(item.poster, posterFallback),
    };
  }

  return {
    kind: "mp4",
    orientation,
    embedUrl: "",
    src: safeSrc,
    poster: sanitizeUrl(item.poster, ""),
  };
}

export function filterVideosByOrientation(videos, filter = "all") {
  const list = Array.isArray(videos) ? videos : [];
  if (filter === "portrait" || filter === "landscape") {
    return list.filter(
      (v) => (v?.orientation === "portrait" ? "portrait" : "landscape") === filter,
    );
  }
  return list;
}

export function renderVideoGrid(container, videos, filter = "all", onPlay) {
  if (!container) return;
  const filtered = filterVideosByOrientation(videos, filter);
  container.innerHTML = "";

  if (filtered.length === 0) {
    container.innerHTML =
      '<div class="col-span-full text-center py-12 bg-white rounded-3xl border border-zinc-200 text-zinc-500">لا توجد فيديوهات متاحة ضمن هذا التصنيف حالياً.</div>';
    return;
  }

  filtered.forEach((video) => {
    const spec = buildVideoEmbedSpec(video);
    if (spec.kind === "invalid") return;

    const isPortrait = spec.orientation === "portrait";
    const card = document.createElement("article");
    card.className = isPortrait
      ? "bg-white rounded-3xl border border-zinc-200/80 shadow-sm hover:shadow-xl transition-all p-4 flex flex-col justify-between"
      : "md:col-span-2 bg-white rounded-3xl border border-zinc-200/80 shadow-sm hover:shadow-xl transition-all p-4 sm:p-5 flex flex-col justify-between";

    const frameClasses = isPortrait
      ? "relative w-full max-w-[260px] mx-auto aspect-[9/16] rounded-[1.75rem] overflow-hidden bg-zinc-950 border-4 border-zinc-900 shadow-lg group cursor-pointer"
      : "relative w-full aspect-video rounded-2xl overflow-hidden bg-zinc-950 shadow-md group cursor-pointer";

    const badgeText = isPortrait ? "Reel عمودي 9:16" : "شرح أفقي 16:9";
    const sourceLabel = spec.kind === "youtube" ? "YouTube" : "فيديو مباشر";

    card.innerHTML = `
      <div>
        <div class="${frameClasses}" data-play-trigger="1" role="button" tabindex="0" aria-label="تشغيل ${escapeHtml(video.title)}">
          ${
            spec.poster
              ? `<img src="${escapeHtml(spec.poster)}" alt="${escapeHtml(video.title)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90">`
              : `<div class="w-full h-full bg-gradient-to-br from-[#4458a8] to-zinc-900"></div>`
          }
          <div class="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent"></div>
          <div class="absolute top-3 right-3 flex items-center gap-1.5">
            <span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-black/65 text-white backdrop-blur-sm">${badgeText}</span>
          </div>
          ${
            video.duration
              ? `<span class="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#ff661c] text-white">${escapeHtml(video.duration)}</span>`
              : ""
          }
          <div class="absolute inset-0 flex items-center justify-center">
            <span class="w-16 h-16 rounded-full bg-[#ff661c] text-white flex items-center justify-center shadow-2xl group-hover:scale-110 transition-transform">
              <svg class="w-7 h-7 mr-[-2px]" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
            </span>
          </div>
          <div class="absolute bottom-3 right-3 left-3 text-white text-xs opacity-90 flex items-center justify-between">
            <span>${sourceLabel}</span>
            <span>اضغط للمشاهدة</span>
          </div>
        </div>

        <div class="mt-4 space-y-1.5 text-right">
          <h3 class="text-lg font-bold text-zinc-900 leading-snug">${escapeHtml(video.title)}</h3>
          ${
            video.description
              ? `<p class="text-sm text-zinc-600 leading-relaxed">${escapeHtml(video.description)}</p>`
              : ""
          }
        </div>
      </div>
    `;

    const trigger = card.querySelector("[data-play-trigger]");
    const handleOpen = () => {
      if (typeof onPlay === "function") onPlay(video, spec);
    };
    trigger.addEventListener("click", handleOpen);
    trigger.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleOpen();
      }
    });

    container.appendChild(card);
  });

  if (container.children.length === 0) {
    container.innerHTML =
      '<div class="col-span-full text-center py-12 bg-white rounded-3xl border border-zinc-200 text-zinc-500">لا توجد فيديوهات صالحة للعرض ضمن هذا التصنيف حالياً.</div>';
  }
}

export function openVideoModal(video, spec) {
  const modal = document.getElementById("videoLightbox");
  const stage = document.getElementById("videoLightboxStage");
  const titleEl = document.getElementById("videoLightboxTitle");
  if (!modal || !stage || !titleEl) return;

  titleEl.textContent = video.title || "مشاهدة الفيديو";
  const isPortrait = spec.orientation === "portrait";
  stage.className = isPortrait
    ? "w-full max-w-[360px] mx-auto aspect-[9/16] bg-black rounded-3xl overflow-hidden shadow-2xl"
    : "w-full aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl";

  if (spec.kind === "mp4") {
    stage.innerHTML = `
      <video controls autoplay playsinline poster="${escapeHtml(spec.poster)}" class="w-full h-full object-contain bg-black">
        <source src="${escapeHtml(spec.src)}" type="video/mp4">
        متصفحك لا يدعم تشغيل الفيديو.
      </video>`;
  } else if (spec.kind === "youtube") {
    stage.innerHTML = `
      <iframe class="w-full h-full" src="${escapeHtml(spec.embedUrl)}&autoplay=1"
        title="${escapeHtml(video.title || "فيديو يوتيوب")}"
        frameborder="0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowfullscreen></iframe>`;
  }

  modal.classList.remove("hidden");
  modal.classList.add("flex");
}

export function closeVideoModal() {
  const modal = document.getElementById("videoLightbox");
  const stage = document.getElementById("videoLightboxStage");
  if (!modal || !stage) return;
  stage.innerHTML = "";
  modal.classList.add("hidden");
  modal.classList.remove("flex");
}
