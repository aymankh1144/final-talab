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

function buildMultipartFile({ fieldName = "screenshot", filename, contentType, contentBuffer }) {
  const boundary = "----TalabatukScreenBoundary9a2b3c";
  const header = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\n` +
      `Content-Type: ${contentType}\r\n\r\n`,
    "utf8",
  );
  const footer = Buffer.from(`\r\n--${boundary}--\r\n`, "utf8");
  return {
    boundary,
    body: Buffer.concat([header, contentBuffer, footer]),
  };
}

function sendRequest(server, { method = "GET", urlPath = "/", headers = {}, body = null }) {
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
          const buf = Buffer.concat(chunks);
          const text = buf.toString("utf8");
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {}
          resolve({ status: res.statusCode, headers: res.headers, buf, text, json });
        });
      },
    );
    req.on("error", reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

test("data/screenshots.json exists with primary and secondary screenshots and /api/content/screenshots CRUD works", async (t) => {
  const screenshotsJsonPath = path.resolve(__dirname, "../data/screenshots.json");
  assert.equal(fs.existsSync(screenshotsJsonPath), true, "data/screenshots.json must exist");
  const initialData = JSON.parse(fs.readFileSync(screenshotsJsonPath, "utf8"));
  assert.ok(Array.isArray(initialData) && initialData.length >= 2);
  assert.ok(initialData.some((s) => s.role === "secondary"));
  assert.ok(initialData.some((s) => s.role === "primary"));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "talabatuk-screens-crud-"));
  const dataDir = path.join(tmpDir, "data");
  const publicDir = path.join(tmpDir, "public");
  copyDirSync(path.resolve(__dirname, "../data"), dataDir);
  fs.mkdirSync(publicDir, { recursive: true });

  const app = createApp({
    dataDir,
    publicDir,
    botToken: "",
    adminPassword: "screen-secret-password",
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  t.after(() => {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const publicRes = await sendRequest(server, { urlPath: "/api/content/screenshots" });
  assert.equal(publicRes.status, 200);
  assert.ok(Array.isArray(publicRes.json) && publicRes.json.length >= 2);

  const nextScreens = [
    {
      id: "sec-1",
      role: "secondary",
      label: "شاشة جانبية",
      caption: "شاشة البداية الجديدة",
      src: "/assets/screenshots/splash.jpg",
      active: true,
    },
    {
      id: "pri-1",
      role: "primary",
      label: "الرئيسية",
      caption: "تصفح المتاجر",
      src: "/assets/screenshots/home.jpg",
      active: true,
    },
    {
      id: "pri-hidden",
      role: "primary",
      label: "مخفية",
      caption: "غير ظاهرة",
      src: "/assets/screenshots/cart.jpg",
      active: false,
    },
  ];

  const writeRes = await sendRequest(server, {
    method: "POST",
    urlPath: "/api/content/screenshots",
    headers: {
      "Content-Type": "application/json",
      "x-admin-password": "screen-secret-password",
    },
    body: JSON.stringify(nextScreens),
  });
  assert.equal(writeRes.status, 200);
  assert.equal(writeRes.json.success, true);

  const publicFiltered = await sendRequest(server, { urlPath: "/api/content/screenshots" });
  assert.equal(publicFiltered.status, 200);
  assert.equal(publicFiltered.json.length, 2);

  const adminAll = await sendRequest(server, {
    urlPath: "/api/content/screenshots?all=1",
    headers: { "x-admin-password": "screen-secret-password" },
  });
  assert.equal(adminAll.status, 200);
  assert.equal(adminAll.json.length, 3);
});

test("POST /api/upload/screenshot requires auth, validates image type & size, saves and serves image", async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "talabatuk-screen-upload-"));
  const dataDir = path.join(tmpDir, "data");
  const publicDir = path.join(tmpDir, "public");
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });

  const app = createApp({
    dataDir,
    publicDir,
    botToken: "",
    adminPassword: "upload-screen-pass",
    maxImageSizeBytes: 512,
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  t.after(() => {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const screensDir = path.join(publicDir, "assets", "screenshots");
  const samplePng = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

  // 1. Unauthorized upload returns 401 and writes nothing
  {
    const { boundary, body } = buildMultipartFile({
      filename: "home.png",
      contentType: "image/png",
      contentBuffer: samplePng,
    });
    const res = await sendRequest(server, {
      method: "POST",
      urlPath: "/api/upload/screenshot",
      headers: {
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": body.length,
      },
      body,
    });
    assert.equal(res.status, 401);
    assert.equal(fs.existsSync(screensDir), false);
  }

  // 2. Missing file returns 400
  {
    const res = await sendRequest(server, {
      method: "POST",
      urlPath: "/api/upload/screenshot",
      headers: {
        "x-admin-password": "upload-screen-pass",
        "Content-Type": "application/json",
      },
      body: Buffer.from("{}"),
    });
    assert.equal(res.status, 400);
  }

  // 3. Disallowed non-image file returns 400 and writes nothing
  {
    const { boundary, body } = buildMultipartFile({
      filename: "payload.html",
      contentType: "text/html",
      contentBuffer: Buffer.from("<script>alert(1)</script>"),
    });
    const res = await sendRequest(server, {
      method: "POST",
      urlPath: "/api/upload/screenshot",
      headers: {
        "x-admin-password": "upload-screen-pass",
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": body.length,
      },
      body,
    });
    assert.equal(res.status, 400);
    const saved = fs.existsSync(screensDir) ? fs.readdirSync(screensDir) : [];
    assert.equal(saved.length, 0);
  }

  // 4. Oversized image returns 413
  {
    const { boundary, body } = buildMultipartFile({
      filename: "huge.jpg",
      contentType: "image/jpeg",
      contentBuffer: Buffer.alloc(1024, 0xff),
    });
    const res = await sendRequest(server, {
      method: "POST",
      urlPath: "/api/upload/screenshot",
      headers: {
        "x-admin-password": "upload-screen-pass",
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": body.length,
      },
      body,
    });
    assert.equal(res.status, 413);
  }

  // 5. Valid authorized image upload saves to publicDir/assets/screenshots and serves via GET
  {
    const { boundary, body } = buildMultipartFile({
      filename: "../custom screenshot.PNG",
      contentType: "image/png",
      contentBuffer: samplePng,
    });
    const res = await sendRequest(server, {
      method: "POST",
      urlPath: "/api/upload/screenshot",
      headers: {
        "x-admin-password": "upload-screen-pass",
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": body.length,
      },
      body,
    });
    assert.equal(res.status, 200);
    assert.equal(res.json?.success, true);
    assert.match(res.json?.url, /^\/assets\/screenshots\/screen-[a-z0-9-]+\.png$/);

    const diskPath = path.join(publicDir, res.json.url);
    assert.equal(fs.existsSync(diskPath), true);
    assert.deepEqual(fs.readFileSync(diskPath), samplePng);

    const served = await sendRequest(server, { urlPath: res.json.url });
    assert.equal(served.status, 200);
    assert.deepEqual(served.buf, samplePng);
  }
});

test("Home and Admin UI wire screenshots management cleanly", () => {
  const indexHtml = fs.readFileSync(path.resolve(__dirname, "../public/index.html"), "utf8");
  const homeJs = fs.readFileSync(path.resolve(__dirname, "../public/js/home.js"), "utf8");
  const adminHtml = fs.readFileSync(path.resolve(__dirname, "../public/admin/index.html"), "utf8");
  const adminJs = fs.readFileSync(path.resolve(__dirname, "../public/js/admin.js"), "utf8");
  const adminSectionsJs = fs.readFileSync(path.resolve(__dirname, "../public/js/admin-sections.js"), "utf8");

  assert.match(indexHtml, /id="secondaryMockupImg"/);
  assert.match(homeJs, /\/content\/screenshots/);
  assert.match(homeJs, /secondaryMockupImg/);

  assert.match(adminHtml, /data-tab="screenshots"/);
  assert.match(adminHtml, /id="tab-screenshots"/);
  assert.match(adminHtml, /id="screenForm"/);
  assert.match(adminHtml, /id="screenFileInput"/);
  assert.match(adminHtml, /id="uploadScreenBtn"/);
  assert.match(adminHtml, /id="screensAdminList"/);

  assert.match(adminJs, /\/content\/screenshots\?all=1/);
  assert.match(adminSectionsJs, /\/api\/upload\/screenshot/);
});
