import { fetchJson } from "./config.js";
import { initLayout } from "./layout.js";
import { authHeaders } from "./admin-shared.js";
import { bindSettingsHandlers, populateSettingsForm, renderCaptainVideos } from "./admin-settings.js";
import { createSectionManagers } from "./admin-sections.js";

const state = {
  settings: {},
  offers: [],
  videos: [],
  restaurants: [],
  screenshots: [],
};

function switchTab(tabName) {
  document.querySelectorAll(".admin-tab-panel").forEach((panel) => {
    panel.classList.toggle("hidden", panel.id !== `tab-${tabName}`);
  });
  document.querySelectorAll("#adminTabs button[data-tab]").forEach((btn) => {
    const active = btn.getAttribute("data-tab") === tabName;
    btn.className = active
      ? "px-5 py-2.5 rounded-2xl text-sm font-bold whitespace-nowrap bg-[#ff661c] text-white shadow"
      : "px-5 py-2.5 rounded-2xl text-sm font-bold whitespace-nowrap bg-white text-zinc-700 border border-zinc-200 hover:border-[#ff661c]";
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  await initLayout({ activeSection: "home", showFloatingWhatsapp: false });

  const sections = createSectionManagers(state);

  document.querySelectorAll("#adminTabs button[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.getAttribute("data-tab")));
  });
  bindSettingsHandlers(state);
  sections.bindAllSectionForms();

  const loginSection = document.getElementById("loginSection");
  const adminContent = document.getElementById("adminContent");
  const loginForm = document.getElementById("loginForm");
  const loginError = document.getElementById("loginError");
  const logoutBtn = document.getElementById("logoutBtn");

  async function loadAllAdminData() {
    const [settings, offers, videos, restaurants, screenshots] = await Promise.all([
      fetchJson("/settings", { headers: authHeaders() }),
      fetchJson("/content/offers?all=1", { headers: authHeaders() }),
      fetchJson("/content/videos?all=1", { headers: authHeaders() }),
      fetchJson("/content/restaurants?all=1", { headers: authHeaders() }),
      fetchJson("/content/screenshots?all=1", { headers: authHeaders() }),
    ]);

    state.settings = settings;
    state.offers = offers;
    state.videos = videos;
    state.restaurants = restaurants;
    state.screenshots = screenshots;

    populateSettingsForm(state);
    renderCaptainVideos(state);
    sections.renderAllLists();
  }

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.classList.add("hidden");
    const password = document.getElementById("adminPassword").value;
    try {
      await fetchJson("/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      sessionStorage.setItem("adminPass", password);
      loginSection.classList.add("hidden");
      adminContent.classList.remove("hidden");
      await loadAllAdminData();
    } catch (err) {
      loginError.textContent = err.message || "كلمة المرور غير صحيحة";
      loginError.classList.remove("hidden");
    }
  });

  logoutBtn?.addEventListener("click", () => {
    sessionStorage.removeItem("adminPass");
    adminContent.classList.add("hidden");
    loginSection.classList.remove("hidden");
    document.getElementById("adminPassword").value = "";
  });
});
