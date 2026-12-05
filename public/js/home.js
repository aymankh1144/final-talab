import { escapeHtml, fetchJson, sanitizeUrl } from "./config.js";
import { initLayout } from "./layout.js";
import { renderVideoGrid } from "./video-player.js";

const DEFAULT_MOCKUP_SCREENS = [
  {
    id: "home",
    label: "الرئيسية",
    src: "/assets/screenshots/home.jpg",
    caption: "تصفح المتاجر الموصى بها والأكثر طلباً في حلب",
  },
  {
    id: "restaurant",
    label: "المطعم",
    src: "/assets/screenshots/restaurant-mr-doner.jpg",
    caption: "قوائم طعام مرتبة بالأسعار ووقت التحضير",
  },
  {
    id: "dish",
    label: "الوجبة",
    src: "/assets/screenshots/dish.jpg",
    caption: "اختر وجبتك وأضف ملاحظاتك بسهولة",
  },
  {
    id: "cart",
    label: "السلة",
    src: "/assets/screenshots/cart.jpg",
    caption: "راجع طلبك وعدّل الكميات بنقرة واحدة",
  },
  {
    id: "checkout",
    label: "الفاتورة",
    src: "/assets/screenshots/checkout.jpg",
    caption: "اختر نوع المركبة وأدخل كود الخصم وأكّد الطلب",
  },
];

let toastTimer = null;
function showToast(message) {
  const el = document.getElementById("toastBanner");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

let mockupTimer = null;

function initPhoneMockups(screensInput = DEFAULT_MOCKUP_SCREENS) {
  const imgEl = document.getElementById("primaryMockupImg");
  const captionEl = document.getElementById("primaryMockupCaption");
  const tabsEl = document.getElementById("mockupTabs");
  if (!imgEl || !tabsEl) return;

  const screens = (Array.isArray(screensInput) && screensInput.length > 0
    ? screensInput
    : DEFAULT_MOCKUP_SCREENS
  )
    .map((s) => ({
      ...s,
      safeSrc: sanitizeUrl(s?.src, ""),
    }))
    .filter((s) => s.safeSrc);

  if (screens.length === 0) return;

  if (mockupTimer) {
    clearInterval(mockupTimer);
    mockupTimer = null;
  }

  let activeIdx = 0;

  const setScreen = (index) => {
    activeIdx = index;
    const screen = screens[index];
    if (!screen) return;
    imgEl.style.opacity = "0.25";
    setTimeout(() => {
      imgEl.src = screen.safeSrc;
      imgEl.alt = screen.label || "واجهة تطبيق طلباتك بلس";
      imgEl.style.opacity = "1";
    }, 120);
    if (captionEl) captionEl.textContent = screen.caption || screen.label || "";

    tabsEl.querySelectorAll("button").forEach((btn, idx) => {
      if (idx === index) {
        btn.className =
          "px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold bg-[#ff661c] text-white shadow-md transition-all";
      } else {
        btn.className =
          "px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium bg-white/15 hover:bg-white/25 text-white/90 transition-all";
      }
    });
  };

  tabsEl.innerHTML = screens
    .map((s, idx) => `<button type="button" data-screen-idx="${idx}">${escapeHtml(s.label || `شاشة ${idx + 1}`)}</button>`)
    .join("");

  tabsEl.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (mockupTimer) {
        clearInterval(mockupTimer);
        mockupTimer = null;
      }
      setScreen(Number(btn.getAttribute("data-screen-idx")));
    });
  });

  setScreen(0);
  if (screens.length > 1) {
    mockupTimer = setInterval(() => {
      setScreen((activeIdx + 1) % screens.length);
    }, 4200);
  }
}

function applyMockupScreenshots(screenshots) {
  if (!Array.isArray(screenshots) || screenshots.length === 0) return;

  const valid = screenshots.filter((item) => sanitizeUrl(item?.src, ""));
  if (valid.length === 0) return;

  const secondary = valid.find((item) => item.role === "secondary");
  const secImgEl = document.getElementById("secondaryMockupImg");
  if (secondary && secImgEl) {
    const safeSecUrl = sanitizeUrl(secondary.src, "");
    if (safeSecUrl) {
      secImgEl.src = safeSecUrl;
      secImgEl.alt = secondary.caption || secondary.label || "شاشة بداية طلباتك بلس";
    }
  }

  const primaryScreens = valid.filter((item) => item.role !== "secondary");
  if (primaryScreens.length > 0) {
    initPhoneMockups(primaryScreens);
  }
}

function renderOffers(offers) {
  const track = document.getElementById("offersTrack");
  const viewport = document.getElementById("offersViewport");
  const carousel = document.getElementById("offersCarousel");
  if (!track || !viewport) return;

  if (!Array.isArray(offers) || offers.length === 0) {
    track.innerHTML = `
      <div class="w-full text-center py-10 px-6 text-zinc-500" dir="rtl">
        ترقّب عروض طلباتك بلس الجديدة قريباً!
      </div>`;
    return;
  }

  const cardMarkup = (offer) => {
    const isBlue = offer.highlightColor === "blue";
    const borderTone = isBlue ? "border-[#4458a8]/35" : "border-[#ff661c]/45";
    const badgeBg = isBlue
      ? "from-[#4458a8] to-[#2e3c78]"
      : "from-[#ff661c] to-[#e04f09]";
    const tagClass = isBlue
      ? "bg-blue-50 text-[#4458a8]"
      : "bg-orange-50 text-[#ff661c]";
    const promoHtml = offer.promoCode
      ? `<button type="button" data-copy-code="${escapeHtml(offer.promoCode)}"
                 class="w-full mt-2 py-2.5 px-3 rounded-xl border border-dashed border-zinc-300 hover:border-[#ff661c] bg-zinc-50 hover:bg-orange-50/60 flex items-center justify-between text-xs font-bold text-zinc-700 transition-colors">
           <span>انسخ الكود: <strong class="text-[#ff661c] tracking-wider" dir="ltr">${escapeHtml(offer.promoCode)}</strong></span>
           <span class="text-zinc-500">نسخ</span>
         </button>`
      : "";

    return `
      <article dir="rtl" class="w-[300px] sm:w-[340px] flex-shrink-0 bg-white rounded-3xl border-2 ${borderTone} shadow-sm hover:shadow-md transition-shadow p-5 flex flex-col justify-between gap-4">
        <div class="space-y-3 text-right">
          <div class="flex items-center justify-between gap-2">
            <span class="inline-block px-3.5 py-1.5 rounded-2xl bg-gradient-to-l ${badgeBg} text-white font-bold text-sm shadow-sm">
              ${escapeHtml(offer.badge)}
            </span>
            ${
              offer.tag
                ? `<span class="px-2.5 py-1 rounded-full text-[11px] font-semibold ${tagClass}">${escapeHtml(offer.tag)}</span>`
                : ""
            }
          </div>
          <h3 class="text-lg font-bold text-zinc-900 leading-snug">${escapeHtml(offer.title)}</h3>
          <p class="text-sm text-zinc-600 leading-relaxed line-clamp-2">${escapeHtml(offer.subtitle || "")}</p>
        </div>
        ${promoHtml}
      </article>`;
  };

  // Duplicate list (at least 2x) for seamless continuous marquee
  const repeated = offers.length < 3 ? [...offers, ...offers, ...offers, ...offers] : [...offers, ...offers];
  track.innerHTML = repeated.map(cardMarkup).join("");

  track.querySelectorAll("[data-copy-code]").forEach((btn) => {
    btn.addEventListener("pointerdown", (e) => e.stopPropagation());
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const code = btn.getAttribute("data-copy-code");
      try {
        await navigator.clipboard.writeText(code);
        showToast(`تم نسخ كود الخصم: ${code}`);
      } catch {
        showToast(`كود الخصم: ${code}`);
      }
    });
  });

  let offset = 0;
  let lastTs = null;
  let isPaused = false;
  let isDragging = false;
  let startX = 0;
  let startOffset = 0;
  const speedPxPerSec = 48;

  const getLoopWidth = () => {
    const half = track.scrollWidth / 2;
    return half > 0 ? half : 1;
  };

  const wrapOffset = (val) => {
    const base = getLoopWidth();
    let wrapped = val % base;
    if (wrapped > 0) wrapped -= base;
    return wrapped;
  };

  const renderPosition = () => {
    track.style.transform = `translate3d(${offset}px, 0, 0)`;
  };

  const step = (ts) => {
    if (lastTs !== null && !isPaused && !isDragging) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      offset = wrapOffset(offset - speedPxPerSec * dt);
      renderPosition();
    }
    lastTs = ts;
    requestAnimationFrame(step);
  };

  viewport.addEventListener("pointerdown", (e) => {
    isDragging = true;
    startX = e.clientX;
    startOffset = offset;
    viewport.setPointerCapture?.(e.pointerId);
  });

  viewport.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const delta = e.clientX - startX;
    offset = wrapOffset(startOffset + delta);
    renderPosition();
  });

  const stopDrag = () => {
    isDragging = false;
  };

  viewport.addEventListener("pointerup", stopDrag);
  viewport.addEventListener("pointercancel", stopDrag);
  carousel?.addEventListener("mouseenter", () => {
    isPaused = true;
  });
  carousel?.addEventListener("mouseleave", () => {
    isPaused = false;
  });

  requestAnimationFrame(step);
}

function initVideoLightbox() {
  const modal = document.getElementById("videoLightbox");
  const stage = document.getElementById("videoLightboxStage");
  const titleEl = document.getElementById("videoLightboxTitle");
  const closeBtn = document.getElementById("videoLightboxClose");
  if (!modal || !stage || !closeBtn) return { open: () => {} };

  const close = () => {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
    stage.innerHTML = "";
  };

  closeBtn.addEventListener("click", close);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) close();
  });

  return {
    open(video, spec) {
      if (!spec || spec.kind === "invalid") return;
      titleEl.textContent = video.title || "فيديو توضيحي";
      const isPortrait = spec.orientation === "portrait";
      const frameClass = isPortrait
        ? "aspect-[9/16] max-h-[80vh] mx-auto w-auto max-w-[380px]"
        : "aspect-video w-full max-w-4xl mx-auto";

      if (spec.kind === "mp4") {
        stage.innerHTML = `
          <div class="${frameClass} rounded-2xl overflow-hidden bg-black shadow-2xl">
            <video src="${escapeHtml(spec.src)}" poster="${escapeHtml(spec.poster)}" controls autoplay playsinline class="w-full h-full object-contain"></video>
          </div>`;
      } else {
        stage.innerHTML = `
          <div class="${frameClass} rounded-2xl overflow-hidden bg-black shadow-2xl">
            <iframe src="${escapeHtml(spec.embedUrl)}&autoplay=1" class="w-full h-full" frameborder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
          </div>`;
      }

      modal.classList.remove("hidden");
      modal.classList.add("flex");
    },
  };
}

function initTutorials(videos) {
  const grid = document.getElementById("tutorialsGrid");
  const tabsEl = document.getElementById("videoFilterTabs");
  if (!grid || !tabsEl) return;

  const lightbox = initVideoLightbox();
  let activeFilter = "all";

  const applyFilter = (filter) => {
    activeFilter = filter;
    tabsEl.querySelectorAll("button").forEach((btn) => {
      const f = btn.getAttribute("data-filter");
      btn.className =
        f === activeFilter
          ? "px-4 py-2 rounded-2xl text-sm font-bold bg-[#4458a8] text-white shadow-sm transition-all"
          : "px-4 py-2 rounded-2xl text-sm font-medium bg-white border border-zinc-200 text-zinc-700 hover:border-[#ff661c] transition-all";
    });
    renderVideoGrid(grid, videos, activeFilter, (item, spec) => lightbox.open(item, spec));
  };

  tabsEl.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => applyFilter(btn.getAttribute("data-filter")));
  });

  applyFilter("all");
}

let cleanupRestaurantsControls = null;

function setupRestaurantsCarousel(viewport, track) {
  if (typeof cleanupRestaurantsControls === "function") {
    cleanupRestaurantsControls();
    cleanupRestaurantsControls = null;
  }

  const prevBtn = document.getElementById("restaurantsPrevBtn");
  const nextBtn = document.getElementById("restaurantsNextBtn");
  if (!viewport || !track) return;

  let isDragging = false;
  let startX = 0;
  let startScrollLeft = 0;
  let rubberOffset = 0;

  const updateArrowVisibility = () => {
    const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    const canScroll = maxScroll > 4;
    if (prevBtn) {
      prevBtn.classList.toggle("sm:flex", canScroll && viewport.scrollLeft < maxScroll - 2);
    }
    if (nextBtn) {
      nextBtn.classList.toggle("sm:flex", canScroll && viewport.scrollLeft > 2);
    }
  };

  // Start at the right edge in LTR-normalized scroll space so RTL's first items appear first
  requestAnimationFrame(() => {
    const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    if (maxScroll > 0) {
      viewport.scrollLeft = maxScroll;
    }
    updateArrowVisibility();
  });

  const onPointerDown = (e) => {
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    isDragging = true;
    startX = e.clientX;
    startScrollLeft = viewport.scrollLeft;
    track.style.transition = "none";
    viewport.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    if (!isDragging) return;
    const delta = e.clientX - startX;
    const maxScroll = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    if (maxScroll > 4) {
      viewport.scrollLeft = Math.max(0, Math.min(maxScroll, startScrollLeft - delta));
      updateArrowVisibility();
    } else {
      rubberOffset = Math.max(-36, Math.min(36, delta * 0.35));
      track.style.transform = `translate3d(${rubberOffset}px, 0, 0)`;
    }
  };

  const stopDrag = () => {
    if (!isDragging) return;
    isDragging = false;
    if (rubberOffset !== 0) {
      rubberOffset = 0;
      track.style.transition = "transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)";
      track.style.transform = "translate3d(0, 0, 0)";
    }
  };

  const onPrevClick = () => viewport.scrollBy({ left: 220, behavior: "smooth" });
  const onNextClick = () => viewport.scrollBy({ left: -220, behavior: "smooth" });

  viewport.addEventListener("pointerdown", onPointerDown);
  viewport.addEventListener("pointermove", onPointerMove);
  viewport.addEventListener("pointerup", stopDrag);
  viewport.addEventListener("pointercancel", stopDrag);
  viewport.addEventListener("scroll", updateArrowVisibility, { passive: true });
  window.addEventListener("resize", updateArrowVisibility);
  prevBtn?.addEventListener("click", onPrevClick);
  nextBtn?.addEventListener("click", onNextClick);

  cleanupRestaurantsControls = () => {
    viewport.removeEventListener("pointerdown", onPointerDown);
    viewport.removeEventListener("pointermove", onPointerMove);
    viewport.removeEventListener("pointerup", stopDrag);
    viewport.removeEventListener("pointercancel", stopDrag);
    viewport.removeEventListener("scroll", updateArrowVisibility);
    window.removeEventListener("resize", updateArrowVisibility);
    prevBtn?.removeEventListener("click", onPrevClick);
    nextBtn?.removeEventListener("click", onNextClick);
  };
}

function renderRestaurants(restaurants) {
  const grid = document.getElementById("restaurantsGrid");
  const viewport = document.getElementById("restaurantsViewport");
  if (!grid) return;

  const withLogos = Array.isArray(restaurants)
    ? restaurants.filter((rest) => sanitizeUrl(rest?.logo, ""))
    : [];

  if (withLogos.length === 0) {
    grid.className = "w-full";
    grid.innerHTML = `
      <div class="w-full text-center py-10 bg-white rounded-3xl border border-zinc-200 text-zinc-500">
        سيتم إضافة قائمة المطاعم الشريكة قريباً.
      </div>`;
    return;
  }

  // Use 2 horizontal rows when many logos exist (matching mobile app showcase), 1 row otherwise
  grid.setAttribute("dir", "rtl");
  grid.className =
    withLogos.length >= 7
      ? "grid grid-flow-col grid-rows-2 gap-3 w-max mx-auto"
      : "flex items-center gap-3 w-max mx-auto";

  grid.innerHTML = withLogos
    .map((rest) => {
      const safeLogo = sanitizeUrl(rest.logo, "");
      const altText = escapeHtml(rest.name || "شريك طلباتك بلس");
      return `
        <div class="flex-shrink-0 w-[72px] h-[72px] sm:w-20 sm:h-20 bg-white rounded-2xl p-2 border border-zinc-200/80 shadow-sm hover:shadow-md hover:border-[#ff661c]/40 transition-all flex items-center justify-center" title="${altText}">
          <img src="${escapeHtml(safeLogo)}" alt="${altText}" loading="lazy" draggable="false" class="w-full h-full object-contain rounded-xl pointer-events-none select-none">
        </div>`;
    })
    .join("");

  setupRestaurantsCarousel(viewport, grid);
}

function initScrollAnimations() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) entry.target.classList.add("visible");
      });
    },
    { threshold: 0.12 },
  );

  document.querySelectorAll(".reveal-section").forEach((section) => {
    section.classList.add("fade-in");
    observer.observe(section);
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  await initLayout({ activeSection: "home" });
  initPhoneMockups();
  initScrollAnimations();

  const [offers, videos, restaurants, screenshots] = await Promise.all([
    fetchJson("/content/offers").catch(() => []),
    fetchJson("/content/videos").catch(() => []),
    fetchJson("/content/restaurants").catch(() => []),
    fetchJson("/content/screenshots").catch(() => []),
  ]);

  applyMockupScreenshots(screenshots);
  renderOffers(offers);
  initTutorials(videos);
  renderRestaurants(restaurants);
});
