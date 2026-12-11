const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");

const { createApp } = require("../server");

function copyDirSync(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function request(server, { method = "GET", urlPath = "/", headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: address.port,
        path: urlPath,
        method,
        headers,
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          const raw = Buffer.concat(chunks).toString("utf8");
          let json = null;
          try {
            json = JSON.parse(raw);
          } catch {}
          resolve({ status: res.statusCode, headers: res.headers, text: raw, json });
        });
      },
    );
    req.on("error", reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

test("server routes, host-based routing, auth guards, content CRUD, and safe Telegram handling", async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "talabatuk-test-"));
  const dataDir = path.join(tmpDir, "data");
  const publicDir = path.join(tmpDir, "public");
  copyDirSync(path.resolve(__dirname, "../data"), dataDir);
  fs.mkdirSync(path.join(publicDir, "captain"), { recursive: true });
  fs.mkdirSync(path.join(publicDir, "admin"), { recursive: true });
  fs.writeFileSync(path.join(publicDir, "index.html"), "<html>CUSTOMER_HOME</html>");
  fs.writeFileSync(path.join(publicDir, "partner-join.html"), "<html>PARTNER_JOIN</html>");
  fs.writeFileSync(path.join(publicDir, "captain/index.html"), "<html>CAPTAIN_HOME</html>");
  fs.writeFileSync(path.join(publicDir, "captain/join.html"), "<html>CAPTAIN_JOIN</html>");
  fs.writeFileSync(path.join(publicDir, "captain/info.html"), "<html>CAPTAIN_INFO</html>");
  fs.writeFileSync(path.join(publicDir, "captain/success.html"), "<html>CAPTAIN_SUCCESS</html>");
  fs.writeFileSync(path.join(publicDir, "admin/index.html"), "<html>ADMIN_HOME</html>");
  fs.writeFileSync(path.join(publicDir, "robots.txt"), "User-agent: *");
  fs.writeFileSync(path.join(publicDir, "sitemap.xml"), "<urlset></urlset>");

  const app = createApp({
    dataDir,
    publicDir,
    botToken: "",
    adminPassword: "test-secret-password",
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  t.after(() => {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // 1. Customer root vs drivers.* host routing
  const customerHome = await request(server, { urlPath: "/", headers: { Host: "talabatukplus.com" } });
  assert.equal(customerHome.status, 200);
  assert.match(customerHome.text, /CUSTOMER_HOME/);

  const driverSubdomainHome = await request(server, { urlPath: "/", headers: { Host: "drivers.talabatukplus.com" } });
  assert.equal(driverSubdomainHome.status, 302);
  assert.equal(driverSubdomainHome.headers.location, "/captain");

  // 2. Legacy 301 redirects
  for (const [legacy, target] of [
    ["/join", "/captain/join"],
    ["/info", "/captain/info"],
    ["/success", "/captain/success"],
  ]) {
    const res = await request(server, { urlPath: legacy });
    assert.equal(res.status, 301);
    assert.equal(res.headers.location, target);
  }

  // 3. Login & auth guard
  const badLogin = await request(server, {
    method: "POST",
    urlPath: "/api/login",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "wrong" }),
  });
  assert.equal(badLogin.status, 401);

  const goodLogin = await request(server, {
    method: "POST",
    urlPath: "/api/login",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "test-secret-password" }),
  });
  assert.equal(goodLogin.status, 200);
  assert.equal(goodLogin.json.success, true);

  // 4. Unauthorized content write returns 401
  const unauthWrite = await request(server, {
    method: "POST",
    urlPath: "/api/content/offers",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify([]),
  });
  assert.equal(unauthWrite.status, 401);

  // 5. Authorized content write + active filtering
  const updatedOffers = [
    { id: "o1", title: "Visible", badge: "10%", promoCode: "A", tag: "T", highlightColor: "orange", active: true },
    { id: "o2", title: "Hidden", badge: "50%", promoCode: "B", tag: "T", highlightColor: "blue", active: false },
  ];
  const authWrite = await request(server, {
    method: "POST",
    urlPath: "/api/content/offers",
    headers: {
      "Content-Type": "application/json",
      "x-admin-password": "test-secret-password",
    },
    body: JSON.stringify(updatedOffers),
  });
  assert.equal(authWrite.status, 200);
  assert.equal(authWrite.json.success, true);

  const publicOffers = await request(server, { urlPath: "/api/content/offers" });
  assert.equal(publicOffers.status, 200);
  assert.equal(publicOffers.json.length, 1);
  assert.equal(publicOffers.json[0].id, "o1");

  const adminOffers = await request(server, {
    urlPath: "/api/content/offers?all=1",
    headers: { "x-admin-password": "test-secret-password" },
  });
  assert.equal(adminOffers.status, 200);
  assert.equal(adminOffers.json.length, 2);

  // 6. Unknown content type returns 404
  const unknownType = await request(server, { urlPath: "/api/content/unknown" });
  assert.equal(unknownType.status, 404);

  // 7. Partner join validation & missing BOT_TOKEN returns clear 503
  const badPartner = await request(server, {
    method: "POST",
    urlPath: "/api/partner-join",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ restaurantName: "" }),
  });
  assert.equal(badPartner.status, 400);

  const partnerNoBot = await request(server, {
    method: "POST",
    urlPath: "/api/partner-join",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      restaurantName: "مطعم الشام",
      ownerName: "أحمد",
      phone: "0912345678",
      area: "الجميلية",
      businessType: "مطعم",
    }),
  });
  assert.equal(partnerNoBot.status, 503);
  assert.equal(partnerNoBot.json.ok, false);

  // 8. Driver join validates structured driver fields and returns 503 when BOT_TOKEN is unset
  const driverMissingFields = await request(server, {
    method: "POST",
    urlPath: "/api/join",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "أحمد", phone: "12" }),
  });
  assert.equal(driverMissingFields.status, 400);

  const driverNoBot = await request(server, {
    method: "POST",
    urlPath: "/api/join",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "أحمد محمد",
      phone: "0987654321",
      nationalId: "02010203045",
      age: "25",
      governorate: "حلب",
      address: "الجميلية",
      educationLevel: "جامعة",
      vehicleType: "دراجة نارية",
      isNumbered: "نعم",
      previousExperience: "لا",
      aleppKnowledge: "نعم",
      fundConfirm: true,
    }),
  });
  assert.equal(driverNoBot.status, 503);
  assert.equal(driverNoBot.json.ok, false);

  // 9. Settings include captainDepositAmount and allow updating it from dashboard
  const initialSettings = await request(server, { urlPath: "/api/settings" });
  assert.equal(initialSettings.status, 200);
  assert.equal(typeof initialSettings.json.captainDepositAmount, "string");
  assert.ok(initialSettings.json.captainDepositAmount.length > 0);

  const updateDeposit = await request(server, {
    method: "POST",
    urlPath: "/api/settings",
    headers: {
      "Content-Type": "application/json",
      "x-admin-password": "test-secret-password",
    },
    body: JSON.stringify({ captainDepositAmount: "500 ألف ليرة" }),
  });
  assert.equal(updateDeposit.status, 200);

  const updatedSettings = await request(server, { urlPath: "/api/settings" });
  assert.equal(updatedSettings.status, 200);
  assert.equal(updatedSettings.json.captainDepositAmount, "500 ألف ليرة");
});
