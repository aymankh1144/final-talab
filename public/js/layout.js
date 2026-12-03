import { fetchJson, sanitizeUrl } from "./config.js";

const DEFAULT_SOCIAL = {
  facebookUrl: "https://www.facebook.com/profile.php?id=61585790864059&locale=ar_AR",
  instagramUrl: "https://www.instagram.com/talabatuk.plus/",
  whatsappNumber: "963985377283",
  whatsappGroupUrl: "https://whatsapp.com/channel/0029Vb71vRFId7nJArfNvQ1A",
  appStoreUrl: "https://apps.apple.com/us/app/talabatuk-plus/id6759189465",
  googlePlayUrl: "https://play.google.com/store/apps/details?id=com.talabatukplus.user",
  apkUrl: "https://talabatukplus.com/downloads/talapatuk-plus-user.apk",
};

function renderNavbarHtml(activeSection) {
  const isCaptain = activeSection === "captain";
  const navLinkClass = (active) =>
    active
      ? "text-[#ff661c] font-bold"
      : "text-zinc-700 hover:text-[#ff661c] transition-colors font-medium";

  return `
  <nav class="bg-white/95 backdrop-blur-md shadow-sm border-b border-zinc-100">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
      <a href="/" class="flex items-center gap-3 group" aria-label="طلباتك بلس - الرئيسية">
        <div class="w-12 h-12 bg-[#ff661c] rounded-2xl flex-shrink-0 flex items-center justify-center overflow-hidden shadow-md group-hover:scale-105 transition-transform">
          <img src="/assets/brand/talabatk.webp" alt="طلباتك بلس" class="w-full h-full object-cover">
        </div>
      </a>

      <div class="hidden lg:flex items-center gap-7 text-base">
        <a href="/" class="${navLinkClass(!isCaptain)}">الرئيسية</a>
        <a href="/#offers" class="${navLinkClass(false)}">العروض</a>
        <a href="/#tutorials" class="${navLinkClass(false)}">شروحات التطبيق</a>
        <a href="/#restaurants" class="${navLinkClass(false)}">المطاعم</a>
        <a href="/captain" class="${navLinkClass(isCaptain)}">بوابة الكباتن</a>
      </div>

      <div class="hidden sm:flex items-center gap-2">
        <a href="/partner/join"
           class="px-3.5 py-2.5 rounded-2xl border-2 border-zinc-200 text-zinc-700 hover:border-[#ff661c] hover:text-[#ff661c] font-bold text-sm transition-all">
          انضم كشريك
        </a>
        <a href="/captain/join"
           class="px-3.5 py-2.5 rounded-2xl border-2 border-[#4458a8] text-[#4458a8] hover:bg-[#4458a8] hover:text-white font-bold text-sm transition-all">
          انضم ككابتن
        </a>
        <a href="/#download"
           class="px-4 py-2.5 rounded-2xl bg-[#ff661c] hover:bg-[#e6520c] text-white font-bold text-sm shadow-md shadow-orange-500/20 transition-all">
          حمّل التطبيق
        </a>
      </div>

      <button id="mobileMenuToggle" type="button" aria-label="فتح القائمة"
              class="lg:hidden p-2.5 rounded-xl border border-zinc-200 text-zinc-700 hover:text-[#ff661c] hover:border-[#ff661c] transition-colors">
        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"/>
        </svg>
      </button>
    </div>

    <div id="mobileMenuDrawer" class="hidden lg:hidden border-t border-zinc-100 bg-white px-4 py-4 space-y-3">
      <div class="flex flex-col gap-2 text-base">
        <a href="/" class="px-3 py-2 rounded-xl hover:bg-zinc-50 ${navLinkClass(!isCaptain)}">الرئيسية</a>
        <a href="/#offers" class="px-3 py-2 rounded-xl hover:bg-zinc-50 text-zinc-700 font-medium">العروض والمزايا</a>
        <a href="/#tutorials" class="px-3 py-2 rounded-xl hover:bg-zinc-50 text-zinc-700 font-medium">فيديوهات الشرح</a>
        <a href="/#restaurants" class="px-3 py-2 rounded-xl hover:bg-zinc-50 text-zinc-700 font-medium">أشهر المطاعم</a>
        <a href="/captain" class="px-3 py-2 rounded-xl hover:bg-zinc-50 ${navLinkClass(isCaptain)}">بوابة الكباتن</a>
        <a href="/partner/join" target="_blank" rel="noopener noreferrer" class="px-3 py-2 rounded-xl hover:bg-zinc-50 text-[#4458a8] font-bold">انضم كمطعم ↗</a>
      </div>
      <div class="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-100">
        <a href="/partner/join" class="text-center py-2.5 rounded-xl border-2 border-zinc-200 text-zinc-700 font-bold text-xs">انضم كشريك</a>
        <a href="/captain/join" class="text-center py-2.5 rounded-xl border-2 border-[#4458a8] text-[#4458a8] font-bold text-xs">انضم ككابتن</a>
        <a href="/#download" class="text-center py-2.5 rounded-xl bg-[#ff661c] text-white font-bold text-xs">حمّل التطبيق</a>
      </div>
    </div>
  </nav>`;
}

function renderFooterHtml() {
  return `
  <footer class="bg-zinc-900 text-white pt-14 pb-8 mt-16 border-t border-zinc-800">
    <div class="max-w-7xl mx-auto px-4 sm:px-6">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-10 pb-10 border-b border-zinc-800">
        <div class="space-y-4">
          <div class="flex items-center gap-3">
            <div class="w-14 h-14 bg-[#ff661c] rounded-2xl overflow-hidden flex-shrink-0 shadow-md">
              <img src="/assets/brand/talabatk.webp" alt="طلباتك بلس" class="w-full h-full object-cover">
            </div>
            <span class="text-xl font-bold text-white">طلباتك بلس</span>
          </div>
          <p class="text-zinc-400 text-sm leading-relaxed max-w-sm">
            منصة توصيل الطعام والمشتريات اليومية الأسرع داخل مدينة حلب. نربط الزبائن بأشهر المطاعم مع شبكة كباتن موثوقة.
          </p>
        </div>

        <div class="space-y-3">
          <h3 class="text-lg font-bold text-white">روابط سريعة</h3>
          <ul class="space-y-2.5 text-sm text-zinc-300">
            <li><a href="/" class="hover:text-[#ff661c] transition-colors">الرئيسية (الزبائن)</a></li>
            <li><a href="/#offers" class="hover:text-[#ff661c] transition-colors">العروض والخصومات</a></li>
            <li><a href="/#tutorials" class="hover:text-[#ff661c] transition-colors">فيديوهات شرح التطبيق</a></li>
            <li><a href="/captain" class="hover:text-[#ff661c] transition-colors">انضم ككابتن</a></li>
            <li><a href="/partner/join" target="_blank" rel="noopener noreferrer" class="hover:text-[#ff661c] transition-colors">انضم كمطعم ↗</a></li>
          </ul>
        </div>

        <div class="space-y-4">
          <div class="inline-block bg-[#ff661c]/15 text-[#ff661c] px-4 py-1.5 rounded-full font-semibold text-xs">تواصل معنا</div>
          <h3 class="text-lg font-bold text-white">تابعونا وحملوا التطبيق</h3>
          <div class="flex items-center gap-4">
            <a id="footerInstagram" href="${DEFAULT_SOCIAL.instagramUrl}" target="_blank" rel="noopener noreferrer" aria-label="إنستقرام طلباتك بلس"
               class="w-11 h-11 rounded-2xl bg-zinc-800 hover:bg-[#ff661c] flex items-center justify-center text-white transition-colors">
              <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
            </a>
            <a id="footerFacebook" href="${DEFAULT_SOCIAL.facebookUrl}" target="_blank" rel="noopener noreferrer" aria-label="فيسبوك طلباتك بلس"
               class="w-11 h-11 rounded-2xl bg-zinc-800 hover:bg-[#4458a8] flex items-center justify-center text-white transition-colors">
              <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" clip-rule="evenodd"/></svg>
            </a>
            <a id="footerWhatsapp" href="https://wa.me/${DEFAULT_SOCIAL.whatsappNumber}" target="_blank" rel="noopener noreferrer" aria-label="واتساب طلباتك بلس"
               class="w-11 h-11 rounded-2xl bg-zinc-800 hover:bg-[#25D366] flex items-center justify-center text-white transition-colors">
              <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.96.57 3.88 1.64 5.55L2 22l4.7-1.45c1.64.97 3.5 1.5 5.34 1.5 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm.05 18.23c-1.46 0-2.89-.4-4.13-1.15l-.3-.18-3.1.96.96-3.02-.2-.33a8.28 8.28 0 01-1.33-4.5c0-4.59 3.74-8.33 8.33-8.33s8.33 3.74 8.33 8.33-3.74 8.33-8.33 8.33zm4.48-6.24c-.24-.12-1.42-.7-1.64-.78-.22-.08-.38-.12-.54.12-.16.24-.63.78-.77.94-.14.16-.29.18-.53.06-.24-.12-1.01-.37-1.92-1.18-.71-.63-1.19-1.4-1.33-1.64-.14-.24-.02-.37.1-.49.1-.1.24-.27.36-.4.12-.13.16-.22.24-.37.08-.15.04-.28-.02-.4-.06-.12-.54-1.3-.74-1.78-.19-.48-.39-.41-.54-.42h-.46c-.16 0-.41.06-.63.3-.22.24-.84.82-.84 2 .01 1.18.86 2.32.98 2.48.12.16 1.66 2.54 4.02 3.56.56.24 1 .38 1.34.49.56.18 1.07.15 1.48.09.45-.06 1.42-.58 1.62-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28z"/></svg>
            </a>
          </div>
          <div class="flex flex-wrap gap-2 pt-1">
            <a data-store="googlePlay" href="${DEFAULT_SOCIAL.googlePlayUrl}" target="_blank" rel="noopener noreferrer"
               class="text-xs px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 transition-colors">Google Play</a>
            <a data-store="appStore" href="${DEFAULT_SOCIAL.appStoreUrl}" target="_blank" rel="noopener noreferrer"
               class="text-xs px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 transition-colors">App Store</a>
          </div>
        </div>
      </div>

      <div class="pt-6 text-center text-xs sm:text-sm text-zinc-400 space-y-1.5">
        <p>© 2026 طلباتك بلس (Talabatuk Plus). جميع الحقوق محفوظة.</p>
        <p class="text-xs text-zinc-400">
          تصميم وتطوير:
          <a href="https://t.me/Mohammad_Ayman_Kh" target="_blank" rel="noopener noreferrer"
             dir="ltr"
             class="inline-flex items-center gap-1 text-[#ff661c] hover:text-orange-300 font-semibold transition-colors underline-offset-4 hover:underline">
            @Mohammad_Ayman_Kh
          </a>
        </p>
      </div>
    </div>
  </footer>`;
}

function renderFloatingWhatsappHtml() {
  return `
  <a id="whatsappGroupBtn" href="${DEFAULT_SOCIAL.whatsappGroupUrl}" target="_blank" rel="noopener noreferrer"
     style="position:fixed; bottom:20px; left:20px; z-index:9990;"
     class="bg-[#25D366] hover:bg-[#1ebe5d] text-white rounded-full px-4 py-3 font-bold text-sm shadow-xl flex items-center gap-2 transition-transform hover:scale-105">
    <svg width="20" height="20" fill="white" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
      <path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.553 4.116 1.522 5.847L.057 23.882a.75.75 0 00.921.921l6.035-1.465A11.945 11.945 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.9a9.877 9.877 0 01-5.031-1.378l-.36-.214-3.733.906.922-3.595-.235-.372A9.9 9.9 0 012.1 12C2.1 6.533 6.533 2.1 12 2.1c5.467 0 9.9 4.433 9.9 9.9 0 5.467-4.433 9.9-9.9 9.9z"/>
    </svg>
    <span>انضم لقناتنا</span>
  </a>`;
}

export function applySettingsToLinks(settings) {
  const s = { ...DEFAULT_SOCIAL, ...(settings || {}) };
  const waHref = s.whatsappNumber
    ? `https://wa.me/${String(s.whatsappNumber).replace(/[^0-9]/g, "")}`
    : "#";

  const mapById = {
    footerFacebook: sanitizeUrl(s.facebookUrl, DEFAULT_SOCIAL.facebookUrl),
    footerInstagram: sanitizeUrl(s.instagramUrl, DEFAULT_SOCIAL.instagramUrl),
    footerWhatsapp: sanitizeUrl(waHref, "#"),
    heroWhatsapp: sanitizeUrl(waHref, "#"),
    joinFacebook: sanitizeUrl(s.facebookUrl, DEFAULT_SOCIAL.facebookUrl),
    joinInstagram: sanitizeUrl(s.instagramUrl, DEFAULT_SOCIAL.instagramUrl),
    joinWhatsapp: sanitizeUrl(waHref, "#"),
    whatsappGroupBtn: sanitizeUrl(s.whatsappGroupUrl, DEFAULT_SOCIAL.whatsappGroupUrl),
    appStoreLink: sanitizeUrl(s.appStoreUrl, DEFAULT_SOCIAL.appStoreUrl),
    googlePlayLink: sanitizeUrl(s.googlePlayUrl, DEFAULT_SOCIAL.googlePlayUrl),
  };

  for (const [id, href] of Object.entries(mapById)) {
    const el = document.getElementById(id);
    if (el && href) el.href = href;
  }

  document.querySelectorAll("[data-store='appStore']").forEach((el) => {
    el.href = sanitizeUrl(s.appStoreUrl, DEFAULT_SOCIAL.appStoreUrl);
  });
  document.querySelectorAll("[data-store='googlePlay']").forEach((el) => {
    el.href = sanitizeUrl(s.googlePlayUrl, DEFAULT_SOCIAL.googlePlayUrl);
  });

  return s;
}

export async function initLayout({ activeSection = "home", showFloatingWhatsapp = true } = {}) {
  const navMount = document.getElementById("site-navbar");
  if (navMount) {
    navMount.classList.add("sticky", "top-0", "z-50");
    navMount.innerHTML = renderNavbarHtml(activeSection);
    const toggle = document.getElementById("mobileMenuToggle");
    const drawer = document.getElementById("mobileMenuDrawer");
    if (toggle && drawer) {
      toggle.addEventListener("click", () => {
        drawer.classList.toggle("hidden");
      });
      drawer.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => drawer.classList.add("hidden"));
      });
    }
  }

  const footerMount = document.getElementById("site-footer");
  if (footerMount) {
    footerMount.innerHTML = renderFooterHtml();
  }

  if (showFloatingWhatsapp) {
    const floatMount = document.getElementById("floating-whatsapp");
    if (floatMount) {
      floatMount.innerHTML = renderFloatingWhatsappHtml();
    }
  }

  try {
    const settings = await fetchJson("/settings");
    return applySettingsToLinks(settings);
  } catch {
    return applySettingsToLinks(DEFAULT_SOCIAL);
  }
}
