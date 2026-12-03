import { initLayout } from "./layout.js";

function animateCounter(id, target, duration = 1600, suffix = "") {
  const el = document.getElementById(id);
  if (!el) return;
  let start = 0;
  const increment = target / (duration / 16);
  const timer = setInterval(() => {
    start += increment;
    if (start >= target) {
      clearInterval(timer);
      el.textContent = Math.floor(target) + suffix;
    } else {
      el.textContent = Math.floor(start) + suffix;
    }
  }, 16);
}

function setupScrollAnimations() {
  const statsSection = document.getElementById("stats");
  let statsAnimated = false;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          if (entry.target.id === "stats" && !statsAnimated) {
            statsAnimated = true;
            animateCounter("stat1", 35, 1400);
            animateCounter("stat2", 2800, 1600);
            animateCounter("stat3", 136, 1400);
            animateCounter("stat4", 93, 1200, "%");
          }
        }
      });
    },
    { threshold: 0.2 },
  );

  document.querySelectorAll("section").forEach((section) => {
    section.classList.add("fade-in");
    observer.observe(section);
  });

  if (statsSection) observer.observe(statsSection);
}

document.addEventListener("DOMContentLoaded", async () => {
  await initLayout({ activeSection: "captain", showFloatingWhatsapp: true });
  setupScrollAnimations();
});
