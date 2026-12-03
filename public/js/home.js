import { escapeHtml, fetchJson, sanitizeUrl } from "./config.js";
import { initLayout } from "./layout.js";
import { renderVideoGrid } from "./video-player.js";

const MOCKUP_SCREENS = [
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

const FOOD_TICKER_ITEMS = [
  { src: "/assets/food/food-12.webp", alt: "برغر طازج" },
  { src: "/assets/food/food-11.webp", alt: "بيتزا ساخنة" },
  { src: "/assets/food/food-1.webp", alt: "شاورما" },
  { src: "/assets/food/food-2.webp", alt: "دجاج مقلي" },
  { src: "/assets/food/food-3.webp", alt: "حلويات وكيك" },
  { src: "/assets/food/food-4.webp", alt: "فلافل" },
  { src: "/assets/food/food-5.webp", alt: "معجنات ومناقيش" },
  { src: "/assets/food/food-7.webp", alt: "وجبات شرقية" },
  { src: "/assets/restaurants/chicken-house.webp", alt: "تشكن هاوس" },
  { src: "/assets/restaurants/zakour.webp", alt: "مجمع زكور" },
  { src: "/assets/restaurants/abo-koko.webp", alt: "فطائر أبو كوكو" },
  { src: "/assets/restaurants/barakat.webp", alt: "بروستد بركات" },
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

function initPhoneMockups() {
  const imgEl = document.getElementById("primaryMockupImg");
  const captionEl = document.getElementById("primaryMockupCaption");
  const tabsEl = document.getElementById("mockupTabs");
  if (!imgEl || !tabsEl) return;

  let activeIdx = 0;
  let timer = null;

  const setScreen = (index) => {
    activeIdx = index;
    const screen = MOCKUP_SCREENS[index];
    imgEl.style.opacity = "0.25";
    setTimeout(() => {
      imgEl.src = screen.src;
      imgEl.alt = screen.label;
      imgEl.style.opacity = "1";
    }, 120);
    if (captionEl) captionEl.textContent = screen.caption;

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

  tabsEl.innerHTML = MOCKUP_SCREENS.map(
    (s, idx) => `<button type="button" data-screen-idx="${idx}">${escapeHtml(s.label)}</button>`,
  ).join("");

  tabsEl.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      clearInterval(timer);
      setScreen(Number(btn.getAttribute("data-screen-idx")));
    });
  });

  setScreen(0);
  timer = setInterval(() => {
    setScreen((activeIdx + 1) % MOCKUP_SCREENS.length);
  }, 4200);
}

function renderOffers(offers) {
  const grid = document.getElementById("offersGrid");
  if (!grid) return;

  if (!Array.isArray(offers) || offers.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full text-center py-10 bg-white rounded-3xl border border-zinc-200 text-zinc-500">
        ترقّب عروض طلباتك بلس الجديدة قريباً!
      </div>`;
    return;
  }

  grid.innerHTML = offers
    .map((offer) => {
      const isBlue = offer.highlightColor === "blue";
      const accentBg = isBlue
        ? "from-[#4458a8] to-[#2e3c78]"
        : "from-[#ff661c] to-[#e04f09]";
      const tagClass = isBlue
        ? "bg-blue-50 text-[#4458a8]"
        : "bg-orange-50 text-[#ff661c]";
      const promoHtml = offer.promoCode
        ? `<button type="button" data-copy-code="${escapeHtml(offer.promoCode)}"
                   class="w-full mt-2 py-2.5 px-3 rounded-xl border border-dashed border-zinc-300 hover:border-[#ff661c] bg-zinc-50 hover:bg-orange-50/50 flex items-center justify-between text-xs font-bold text-zinc-700 transition-colors">
             <span>انسخ الكود: <strong class="text-[#ff661c] tracking-wider">${escapeHtml(offer.promoCode)}</strong></span>
             <span class="text-zinc-400">نسخ</span>
           </button>`
        : "";

      return `
        <article class="bg-white rounded-3xl border border-zinc-200/80 shadow-sm hover:shadow-xl transition-all p-5 flex flex-col justify-between gap-4">
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="inline-block px-3.5 py-1.5 rounded-2xl bg-gradient-to-l ${accentBg} text-white font-bold text-sm shadow-sm">
                ${escapeHtml(offer.badge)}
              </span>
              ${
                offer.tag
                  ? `<span class="px-2.5 py-1 rounded-full text-[11px] font-semibold ${tagClass}">${escapeHtml(offer.tag)}</span>`
                  : ""
              }
            </div>
            <h3 class="text-lg font-bold text-zinc-900 leading-snug">${escapeHtml(offer.title)}</h3>
            <p class="text-sm text-zinc-600 leading-relaxed">${escapeHtml(offer.subtitle || "")}</p>
          </div>
          ${promoHtml}
        </article>`;
    })
    .join("");

  grid.querySelectorAll("[data-copy-code]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const code = btn.getAttribute("data-copy-code");
      try {
        await navigator.clipboard.writeText(code);
        showToast(`تم نسخ كود الخصم: ${code}`);
      } catch {
        showToast(`كود الخصم: ${code}`);
      }
    });
  });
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

function renderRestaurants(restaurants) {
  const ticker = document.getElementById("restaurantsTicker");
  if (ticker) {
    const items = [...FOOD_TICKER_ITEMS, ...FOOD_TICKER_ITEMS];
    ticker.innerHTML = items
      .map(
        (item) =>
          `<img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.alt)}" loading="lazy" class="h-24 w-24 sm:h-28 sm:w-28 object-cover rounded-2xl border-2 border-[#ff661c]/40 bg-white p-1 flex-shrink-0 shadow-sm">`,
      )
      .join("");
  }

  const grid = document.getElementById("restaurantsGrid");
  if (!grid) return;

  if (!Array.isArray(restaurants) || restaurants.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full text-center py-10 bg-white rounded-3xl border border-zinc-200 text-zinc-500">
        سيتم إضافة قائمة المطاعم الشريكة قريباً.
      </div>`;
    return;
  }

  grid.innerHTML = restaurants
    .map((rest) => {
      const safeLogo = sanitizeUrl(rest.logo, "");
      const logoMarkup = safeLogo
        ? `<img src="${escapeHtml(safeLogo)}" alt="${escapeHtml(rest.name)}" loading="lazy" class="w-16 h-16 rounded-2xl object-contain bg-zinc-50 border border-zinc-200 p-1.5 flex-shrink-0">`
        : `<div class="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#4458a8] to-[#ff661c] text-white flex items-center justify-center flex-shrink-0 shadow-inner" aria-hidden="true">
             <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M3 3h18M5 7h14l-1 13H6L5 7zm4 4v5m6-5v5"/>
             </svg>
           </div>`;

      return `
        <article class="bg-white rounded-3xl p-5 border border-zinc-200/80 shadow-sm hover:shadow-lg transition-all flex items-center gap-4">
          ${logoMarkup}
          <div class="min-w-0 flex-1 space-y-1 text-right">
            <div class="flex items-center justify-between gap-2">
              <h3 class="font-bold text-zinc-900 text-base truncate">${escapeHtml(rest.name)}</h3>
              ${
                rest.featured
                  ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-[#ff661c] flex-shrink-0">موصى به</span>`
                  : ""
              }
            </div>
            <p class="text-xs text-zinc-500 truncate">${escapeHtml(rest.category || "")}</p>
            <div class="flex items-center gap-3 text-[11px] text-zinc-500 pt-1">
              <span>📍 ${escapeHtml(rest.area || "حلب")}</span>
              ${rest.prepTime ? `<span>⏱ ${escapeHtml(rest.prepTime)}</span>` : ""}
            </div>
          </div>
        </article>`;
    })
    .join("");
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

  const [offers, videos, restaurants] = await Promise.all([
    fetchJson("/content/offers").catch(() => []),
    fetchJson("/content/videos").catch(() => []),
    fetchJson("/content/restaurants").catch(() => []),
  ]);

  renderOffers(offers);
  initTutorials(videos);
  renderRestaurants(restaurants);
});
