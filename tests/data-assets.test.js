const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

test(".env.example includes clear production ADMIN_PASSWORD security warning", () => {
  const envExamplePath = path.join(ROOT, ".env.example");
  assert.ok(fs.existsSync(envExamplePath), ".env.example must exist");
  const content = fs.readFileSync(envExamplePath, "utf8");
  assert.match(content, /ADMIN_PASSWORD=/);
  assert.match(content, /BOT_TOKEN=/);
  assert.match(content, /(تحذير|تنبيه|قوية|الإنتاج)/);
});

test("JSON data files exist and match expected schemas", () => {
  const settings = JSON.parse(fs.readFileSync(path.join(ROOT, "data/settings.json"), "utf8"));
  assert.equal(typeof settings.whatsappNumber, "string");
  assert.ok(Array.isArray(settings.telegramChatIds));

  const offers = JSON.parse(fs.readFileSync(path.join(ROOT, "data/offers.json"), "utf8"));
  assert.ok(Array.isArray(offers) && offers.length >= 3);
  for (const offer of offers) {
    assert.ok(offer.id && offer.title && offer.badge && typeof offer.active === "boolean");
  }

  const videos = JSON.parse(fs.readFileSync(path.join(ROOT, "data/videos.json"), "utf8"));
  assert.ok(Array.isArray(videos) && videos.length >= 2);
  assert.ok(videos.some((v) => v.sourceType === "mp4" && v.orientation === "portrait"));
  assert.ok(videos.some((v) => v.sourceType === "youtube"));

  const restaurants = JSON.parse(fs.readFileSync(path.join(ROOT, "data/restaurants.json"), "utf8"));
  assert.ok(Array.isArray(restaurants) && restaurants.length >= 6);
  const mrDoner = restaurants.find((r) => r.name.includes("مستر دونر"));
  assert.ok(mrDoner, "Mr Doner should be in restaurants.json");
  assert.equal(mrDoner.logo, "", "Mr Doner must use fallback icon (empty logo), never a mismatched logo");
});

test("All referenced local assets and core media files exist in public/assets", () => {
  const requiredAssets = [
    "public/assets/brand/logo_main.webp",
    "public/assets/brand/talabatk.webp",
    "public/assets/fonts/ibm-plex-400.ttf",
    "public/assets/fonts/ibm-plex-700.ttf",
    "public/assets/screenshots/splash.jpg",
    "public/assets/screenshots/home.jpg",
    "public/assets/screenshots/restaurant-mr-doner.jpg",
    "public/assets/screenshots/restaurant-fararejo.jpg",
    "public/assets/screenshots/dish.jpg",
    "public/assets/screenshots/cart.jpg",
    "public/assets/screenshots/checkout.jpg",
    "public/assets/driver/driver.webp",
    "public/assets/driver/img1.webp",
    "public/assets/driver/img2.webp",
    "public/assets/restaurants/chicken-house.webp",
    "public/assets/restaurants/zakour.webp",
    "public/assets/restaurants/abo-koko.webp",
    "public/assets/restaurants/barakat.webp",
    "public/assets/videos/tutorial-reel.mp4",
  ];
  for (const rel of requiredAssets) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing required asset: ${rel}`);
  }

  const videos = JSON.parse(fs.readFileSync(path.join(ROOT, "data/videos.json"), "utf8"));
  for (const v of videos) {
    for (const field of [v.src, v.poster]) {
      if (field && field.startsWith("/assets/")) {
        assert.ok(fs.existsSync(path.join(ROOT, "public", field)), `Missing video asset: ${field}`);
      }
    }
  }

  const restaurants = JSON.parse(fs.readFileSync(path.join(ROOT, "data/restaurants.json"), "utf8"));
  for (const r of restaurants) {
    if (r.logo && r.logo.startsWith("/assets/")) {
      assert.ok(fs.existsSync(path.join(ROOT, "public", r.logo)), `Missing restaurant logo: ${r.logo}`);
    }
  }
});
