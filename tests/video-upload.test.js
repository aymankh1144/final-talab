const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");

const { createApp } = require("../server");

function buildMultipartVideo({ fieldName = "video", filename, contentType, contentBuffer }) {
  const boundary = "----TalabatukVideoBoundary7d9f2a1c";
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

test("POST /api/upload/video requires admin auth, validates video file type & size, saves and serves video", async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "talabatuk-video-upload-"));
  const dataDir = path.join(tmpDir, "data");
  const publicDir = path.join(tmpDir, "public");
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });

  const app = createApp({
    dataDir,
    publicDir,
    botToken: "",
    adminPassword: "upload-secret-pass",
    maxVideoSizeBytes: 1024, // 1 KB cap for fast size-limit testing
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  t.after(() => {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const videosDir = path.join(publicDir, "assets", "videos");
  const sampleMp4 = Buffer.from("00000018667479706d70343200000000", "hex");

  // 1. Unauthorized upload returns 401 and does not touch disk
  {
    const { boundary, body } = buildMultipartVideo({
      filename: "demo.mp4",
      contentType: "video/mp4",
      contentBuffer: sampleMp4,
    });
    const res = await sendRequest(server, {
      method: "POST",
      urlPath: "/api/upload/video",
      headers: {
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": body.length,
      },
      body,
    });
    assert.equal(res.status, 401);
    assert.equal(fs.existsSync(videosDir), false);
  }

  // 2. Authorized request without a file returns 400 JSON
  {
    const res = await sendRequest(server, {
      method: "POST",
      urlPath: "/api/upload/video",
      headers: {
        "x-admin-password": "upload-secret-pass",
        "Content-Type": "application/json",
      },
      body: Buffer.from("{}"),
    });
    assert.equal(res.status, 400);
    assert.ok(res.json?.error);
  }

  // 3. Disallowed non-video file (.txt / text/plain) returns 400 JSON and writes nothing
  {
    const { boundary, body } = buildMultipartVideo({
      filename: "shell.txt",
      contentType: "text/plain",
      contentBuffer: Buffer.from("not a video"),
    });
    const res = await sendRequest(server, {
      method: "POST",
      urlPath: "/api/upload/video",
      headers: {
        "x-admin-password": "upload-secret-pass",
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": body.length,
      },
      body,
    });
    assert.equal(res.status, 400);
    assert.ok(res.json?.error);
    const saved = fs.existsSync(videosDir) ? fs.readdirSync(videosDir) : [];
    assert.equal(saved.length, 0);
  }

  // 4. Oversized video returns 413 JSON
  {
    const { boundary, body } = buildMultipartVideo({
      filename: "too-big.mp4",
      contentType: "video/mp4",
      contentBuffer: Buffer.alloc(2048, 0x41),
    });
    const res = await sendRequest(server, {
      method: "POST",
      urlPath: "/api/upload/video",
      headers: {
        "x-admin-password": "upload-secret-pass",
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": body.length,
      },
      body,
    });
    assert.equal(res.status, 413);
    assert.ok(res.json?.error);
  }

  // 5. Valid authorized .mp4 upload succeeds, saves to publicDir/assets/videos, and serves via GET
  {
    const { boundary, body } = buildMultipartVideo({
      filename: "../../evil name!.mp4",
      contentType: "video/mp4",
      contentBuffer: sampleMp4,
    });
    const res = await sendRequest(server, {
      method: "POST",
      urlPath: "/api/upload/video",
      headers: {
        "x-admin-password": "upload-secret-pass",
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": body.length,
      },
      body,
    });
    assert.equal(res.status, 200);
    assert.equal(res.json?.success, true);
    assert.match(res.json?.url, /^\/assets\/videos\/tutorial-[a-z0-9-]+\.mp4$/);

    const diskPath = path.join(publicDir, res.json.url);
    assert.equal(fs.existsSync(diskPath), true);
    assert.deepEqual(fs.readFileSync(diskPath), sampleMp4);

    const served = await sendRequest(server, { urlPath: res.json.url });
    assert.equal(served.status, 200);
    assert.deepEqual(served.buf, sampleMp4);
  }
});

test("Admin UI exposes video file upload controls and logo containers use compact swipeable squares", () => {
  const adminHtml = fs.readFileSync(
    path.resolve(__dirname, "../public/admin/index.html"),
    "utf8",
  );
  const adminSharedJs = fs.readFileSync(
    path.resolve(__dirname, "../public/js/admin-shared.js"),
    "utf8",
  );
  const adminSectionsJs = fs.readFileSync(
    path.resolve(__dirname, "../public/js/admin-sections.js"),
    "utf8",
  );
  const indexHtml = fs.readFileSync(
    path.resolve(__dirname, "../public/index.html"),
    "utf8",
  );
  const homeJs = fs.readFileSync(
    path.resolve(__dirname, "../public/js/home.js"),
    "utf8",
  );
  const captainHtml = fs.readFileSync(
    path.resolve(__dirname, "../public/captain/index.html"),
    "utf8",
  );

  assert.match(adminHtml, /id="videoFileInput"/);
  assert.match(adminHtml, /id="uploadVideoBtn"/);
  assert.match(adminHtml, /id="videoUploadProgressBar"/);
  assert.match(adminSectionsJs, /\/api\/upload\/video/);
  assert.match(adminSharedJs, /x-admin-password/);

  assert.match(indexHtml, /id="restaurantsViewport"/);
  assert.match(indexHtml, /overflow-x-auto/);
  assert.match(homeJs, /w-\[72px\] h-\[72px\] sm:w-20 sm:h-20/);
  assert.match(homeJs, /setupRestaurantsCarousel/);
  assert.doesNotMatch(homeJs, /max-h-24/);

  assert.match(captainHtml, /h-16 w-16 sm:h-\[72px\] sm:w-\[72px\]/);
  assert.doesNotMatch(captainHtml, /h-24 w-28/);
});

