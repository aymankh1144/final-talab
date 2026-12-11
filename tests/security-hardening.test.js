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

function sendJsonRequest(server, { method = "GET", urlPath = "/", headers = {}, body = null }) {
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
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {}
          resolve({ status: res.statusCode, headers: res.headers, text, json });
        });
      },
    );
    req.on("error", reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

test("Finding 3 & 4 & 7: No admin123 fallback, login rate limit, private chat IDs, and clean malformed JSON handling", async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "talabatuk-sec-"));
  const dataDir = path.join(tmpDir, "data");
  const publicDir = path.join(tmpDir, "public");
  copyDirSync(path.resolve(__dirname, "../data"), dataDir);
  fs.mkdirSync(publicDir, { recursive: true });

  // 1. Explicitly empty adminPassword disables admin login (no admin123 fallback!)
  const unconfiguredApp = createApp({
    dataDir,
    publicDir,
    botToken: "",
    adminPassword: "",
  });
  const unconfiguredServer = await new Promise((resolve) => {
    const s = unconfiguredApp.listen(0, "127.0.0.1", () => resolve(s));
  });
  t.after(() => unconfiguredServer.close());

  const defaultPassAttempt = await sendJsonRequest(unconfiguredServer, {
    method: "POST",
    urlPath: "/api/login",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "admin123" }),
  });
  assert.ok(defaultPassAttempt.status === 503 || defaultPassAttempt.status === 401);
  assert.notEqual(defaultPassAttempt.status, 200);

  // 2. Configured app with rate limit, private settings filtering, & error handler
  const app = createApp({
    dataDir,
    publicDir,
    botToken: "",
    adminPassword: "strong-test-password",
    loginRateLimit: { windowMs: 60_000, maxAttempts: 3 },
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  t.after(() => {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // Public settings must NOT expose telegramChatIds or partnerTelegramChatIds
  const publicSettings = await sendJsonRequest(server, { urlPath: "/api/settings" });
  assert.equal(publicSettings.status, 200);
  assert.equal(publicSettings.json.telegramChatIds, undefined);
  assert.equal(publicSettings.json.partnerTelegramChatIds, undefined);
  assert.equal(typeof publicSettings.json.captainDepositAmount, "string");

  // Authorized admin GET /api/settings includes telegramChatIds
  const adminSettings = await sendJsonRequest(server, {
    urlPath: "/api/settings",
    headers: { "x-admin-password": "strong-test-password" },
  });
  assert.equal(adminSettings.status, 200);
  assert.ok(Array.isArray(adminSettings.json.telegramChatIds));

  // Malformed JSON returns 400 JSON without filesystem paths or SyntaxError stack trace
  const malformedRes = await sendJsonRequest(server, {
    method: "POST",
    urlPath: "/api/login",
    headers: { "Content-Type": "application/json" },
    body: "{not valid json",
  });
  assert.equal(malformedRes.status, 400);
  assert.ok(malformedRes.json?.error);
  assert.doesNotMatch(malformedRes.text, /SyntaxError|node_modules|talabatuk-plus-web/);

  // Login rate limit triggers 429 after maxAttempts AND cannot be bypassed via spoofed X-Forwarded-For by default
  for (let i = 0; i < 3; i++) {
    const attempt = await sendJsonRequest(server, {
      method: "POST",
      urlPath: "/api/login",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": `203.0.113.${i + 10}`,
      },
      body: JSON.stringify({ password: "wrong-password" }),
    });
    assert.equal(attempt.status, 401);
  }
  const blockedAttempt = await sendJsonRequest(server, {
    method: "POST",
    urlPath: "/api/login",
    headers: {
      "Content-Type": "application/json",
      "X-Forwarded-For": "203.0.113.99",
    },
    body: JSON.stringify({ password: "strong-test-password" }),
  });
  assert.equal(blockedAttempt.status, 429);
});

test("Finding 5 & 6: Corrupt settings.json is never overwritten and invalid content arrays are rejected", async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "talabatuk-integrity-"));
  const dataDir = path.join(tmpDir, "data");
  const publicDir = path.join(tmpDir, "public");
  copyDirSync(path.resolve(__dirname, "../data"), dataDir);
  fs.mkdirSync(publicDir, { recursive: true });

  const app = createApp({
    dataDir,
    publicDir,
    botToken: "",
    adminPassword: "strong-test-password",
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  t.after(() => {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // Invalid content items rejected with 400
  const invalidOffers = await sendJsonRequest(server, {
    method: "POST",
    urlPath: "/api/content/offers",
    headers: {
      "Content-Type": "application/json",
      "x-admin-password": "strong-test-password",
    },
    body: JSON.stringify([1, "x", null]),
  });
  assert.equal(invalidOffers.status, 400);

  // Corrupt settings.json must cause 500 without overwriting original file contents
  const settingsPath = path.join(dataDir, "settings.json");
  const corruptPayload = "{broken-json-backup-preserved";
  fs.writeFileSync(settingsPath, corruptPayload, "utf8");

  const getCorrupt = await sendJsonRequest(server, { urlPath: "/api/settings" });
  assert.equal(getCorrupt.status, 500);

  const postCorrupt = await sendJsonRequest(server, {
    method: "POST",
    urlPath: "/api/settings",
    headers: {
      "Content-Type": "application/json",
      "x-admin-password": "strong-test-password",
    },
    body: JSON.stringify({ whatsappNumber: "963900000000" }),
  });
  assert.equal(postCorrupt.status, 500);
  assert.equal(fs.readFileSync(settingsPath, "utf8"), corruptPayload);
});

test("Finding 1, 2, 6: /api/join enforces structured driver validation, rate limit, and safe HTML Telegram formatting", async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "talabatuk-join-sec-"));
  const dataDir = path.join(tmpDir, "data");
  const publicDir = path.join(tmpDir, "public");
  copyDirSync(path.resolve(__dirname, "../data"), dataDir);
  fs.mkdirSync(publicDir, { recursive: true });

  const sentTelegramPayloads = [];
  const app = createApp({
    dataDir,
    publicDir,
    botToken: "fake-bot-token",
    adminPassword: "strong-test-password",
    joinRateLimit: { windowMs: 60_000, maxAttempts: 3 },
    fetchFn: async (_url, init) => {
      sentTelegramPayloads.push(JSON.parse(init.body));
      return {
        json: async () => ({ ok: true }),
      };
    },
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  t.after(() => {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // 1. Free-text message spoofing rejected with 400
  const rawMessageAttempt = await sendJsonRequest(server, {
    method: "POST",
    urlPath: "/api/join",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Arbitrary spam text to Telegram group!" }),
  });
  assert.equal(rawMessageAttempt.status, 400);

  // 2. Weak phone ("12") or nationalId ("1") rejected with 400
  const invalidFieldsAttempt = await sendJsonRequest(server, {
    method: "POST",
    urlPath: "/api/join",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "أحمد",
      phone: "12",
      nationalId: "1",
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
  assert.equal(invalidFieldsAttempt.status, 400);

  // 3. Valid structured driver payload with _, *, <, > characters safely escapes for Telegram HTML
  const validPayload = {
    name: "محمد _الأحمد* <اختبار>",
    phone: "0987654321",
    nationalId: "02010203045",
    age: "26",
    governorate: "حلب",
    address: "الموكامبو * جانب الحديقة_",
    educationLevel: "بكالوريا",
    note: "ملاحظة فيها _شرطة_ و <وسم>",
    vehicleType: "دراجة نارية",
    isNumbered: "نعم",
    plateNumber: "123456",
    previousExperience: "نعم",
    aleppKnowledge: "نعم",
    fundConfirm: true,
  };

  const validRes = await sendJsonRequest(server, {
    method: "POST",
    urlPath: "/api/join",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(validPayload),
  });
  assert.equal(validRes.status, 200);
  assert.equal(validRes.json.ok, true);
  assert.ok(sentTelegramPayloads.length >= 1);
  assert.equal(sentTelegramPayloads[0].parse_mode, "HTML");
  assert.match(sentTelegramPayloads[0].text, /&lt;اختبار&gt;/);
  assert.match(sentTelegramPayloads[0].text, /&lt;وسم&gt;/);
  assert.doesNotMatch(sentTelegramPayloads[0].text, /<اختبار>/);

  // 4. Exceeding joinRateLimit returns 429
  const rateLimitedRes = await sendJsonRequest(server, {
    method: "POST",
    urlPath: "/api/join",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(validPayload),
  });
  assert.equal(rateLimitedRes.status, 429);
});

test("VPS UPLOADS_DIR stores and serves uploaded screenshots outside publicDir", async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "talabatuk-uploads-dir-"));
  const dataDir = path.join(tmpDir, "data");
  const publicDir = path.join(tmpDir, "public");
  const uploadsDir = path.join(tmpDir, "external-uploads");
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });

  const app = createApp({
    dataDir,
    publicDir,
    uploadsDir,
    botToken: "",
    adminPassword: "vps-secret-password",
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  t.after(() => {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const boundary = "----TalabatukVpsUpload";
  const pngBuf = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="screenshot"; filename="vps.png"\r\nContent-Type: image/png\r\n\r\n`,
      "utf8",
    ),
    pngBuf,
    Buffer.from(`\r\n--${boundary}--\r\n`, "utf8"),
  ]);

  const uploadRes = await sendJsonRequest(server, {
    method: "POST",
    urlPath: "/api/upload/screenshot",
    headers: {
      "x-admin-password": "vps-secret-password",
      "Content-Type": `multipart/form-data; boundary=${boundary}`,
      "Content-Length": body.length,
    },
    body,
  });
  assert.equal(uploadRes.status, 200);
  assert.match(uploadRes.json?.url, /^\/uploads\/screenshots\/screen-[a-z0-9-]+\.png$/);
  assert.equal(fs.existsSync(path.join(uploadsDir, "screenshots", uploadRes.json.filename)), true);

  const served = await sendJsonRequest(server, { urlPath: uploadRes.json.url });
  assert.equal(served.status, 200);
});
