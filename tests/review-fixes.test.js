const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");

const { createApp } = require("../server");

function postJson(server, urlPath, bodyObj) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(bodyObj);
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: server.address().port,
        path: urlPath,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload),
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          const raw = Buffer.concat(chunks).toString("utf8");
          let json = null;
          try {
            json = JSON.parse(raw);
          } catch {}
          resolve({ status: res.statusCode, json, raw });
        });
      },
    );
    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

test("Finding 3: POST /api/partner-join rejects non-string fields with 400 instead of 500", async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "talabatuk-fix3-"));
  const app = createApp({
    dataDir: path.join(tmpDir, "data"),
    publicDir: path.join(tmpDir, "public"),
    botToken: "",
    adminPassword: "pass",
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  t.after(() => {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const res = await postJson(server, "/api/partner-join", {
    restaurantName: 12345,
    ownerName: null,
    phone: { bad: true },
    area: ["a"],
    businessType: false,
    notes: 99,
  });
  assert.equal(res.status, 400);
  assert.equal(res.json.ok, false);
});

test("Finding 4: renderVideoGrid renders fallback message when all filtered videos are invalid", async () => {
  const { renderVideoGrid } = await import("../public/js/video-player.js");
  const fakeContainer = {
    innerHTML: "",
    children: [],
    appendChild(node) {
      this.children.push(node);
    },
  };

  renderVideoGrid(
    fakeContainer,
    [
      {
        id: "bad-1",
        title: "Unsafe",
        sourceType: "mp4",
        orientation: "portrait",
        src: "javascript:alert(1)",
      },
      {
        id: "bad-2",
        title: "Invalid YT",
        sourceType: "youtube",
        orientation: "portrait",
        src: "https://example.com/no-yt",
      },
    ],
    "portrait",
  );

  assert.equal(fakeContainer.children.length, 0);
  assert.match(fakeContainer.innerHTML, /لا توجد فيديوهات/);
});

test("Finding 1: theme.css uses overflow-x: clip and layout.js applies sticky classes to #site-navbar", async () => {
  const css = fs.readFileSync(
    path.resolve(__dirname, "../public/css/theme.css"),
    "utf8",
  );
  assert.doesNotMatch(css, /body\s*\{[^}]*overflow-x:\s*hidden/);
  assert.match(css, /overflow-x:\s*clip/);

  const navMount = {
    innerHTML: "",
    classList: {
      classes: new Set(),
      add(...items) {
        items.forEach((i) => this.classes.add(i));
      },
    },
    querySelectorAll() {
      return [];
    },
  };
  const footerMount = { innerHTML: "" };
  const floatMount = { innerHTML: "" };
  const prevDocument = globalThis.document;
  const prevFetch = globalThis.fetch;

  globalThis.document = {
    getElementById(id) {
      if (id === "site-navbar") return navMount;
      if (id === "site-footer") return footerMount;
      if (id === "floating-whatsapp") return floatMount;
      return null;
    },
    querySelectorAll() {
      return [];
    },
  };
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({}),
  });

  try {
    const { initLayout } = await import("../public/js/layout.js");
    await initLayout({ activeSection: "home", showFloatingWhatsapp: true });
    assert.ok(navMount.classList.classes.has("sticky"), "#site-navbar must have sticky class");
    assert.ok(navMount.classList.classes.has("top-0"), "#site-navbar must have top-0 class");
    assert.ok(navMount.classList.classes.has("z-50"), "#site-navbar must have z-50 class");
  } finally {
    globalThis.document = prevDocument;
    globalThis.fetch = prevFetch;
  }
});

test("Finding 2: admin CRUD manager resets edit form on delete and runAdminAction catches errors cleanly", async () => {
  const { createContentCrudManager, runAdminAction } = await import("../public/js/admin-shared.js");

  const toastEl = { textContent: "", classList: { add() {}, remove() {} } };
  const editIndexEl = { value: "0" };
  const formTitleEl = { textContent: "تعديل" };
  const cancelBtnEl = { classList: { hidden: false, add() { this.hidden = true; }, remove() { this.hidden = false; } } };
  let formResetCount = 0;
  const formEl = { reset() { formResetCount += 1; }, addEventListener() {} };
  const activeCheckboxEl = { checked: false };
  let delBtnHandler = null;
  const delBtn = {
    getAttribute() { return "0"; },
    addEventListener(ev, fn) { if (ev === "click") delBtnHandler = fn; },
  };
  const listEl = {
    innerHTML: "",
    querySelectorAll(sel) {
      return sel === "[data-crud-del]" ? [delBtn] : [];
    },
  };

  const elements = {
    toastBanner: toastEl,
    testEditIndex: editIndexEl,
    testFormTitle: formTitleEl,
    testCancelBtn: cancelBtnEl,
    testForm: formEl,
    testActive: activeCheckboxEl,
    testList: listEl,
  };

  const prevDoc = globalThis.document;
  const prevFetch = globalThis.fetch;
  const prevConfirm = globalThis.confirm;
  const prevSession = globalThis.sessionStorage;

  globalThis.document = { getElementById: (id) => elements[id] || null };
  globalThis.confirm = () => true;
  globalThis.sessionStorage = { getItem: () => "pass" };
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: true }) });

  try {
    await runAdminAction(async () => {
      throw new Error("boom");
    });
    assert.match(toastEl.textContent, /boom/);

    const state = { offers: [{ id: "o1", title: "A" }] };
    const crud = createContentCrudManager({
      state,
      type: "offers",
      listElId: "testList",
      formId: "testForm",
      editIndexId: "testEditIndex",
      formTitleId: "testFormTitle",
      cancelBtnId: "testCancelBtn",
      activeCheckboxId: "testActive",
      addTitle: "إضافة",
      editTitlePrefix: "تعديل",
      emptyMessage: "فارغ",
      confirmDeleteMessage: "حذف؟",
      messages: { saved: "ok", toggled: "ok", deleted: "deleted" },
      renderCard: (item) => `<div>${item.title}</div>`,
      fillForm: () => {},
      readForm: () => ({}),
    });

    crud.renderList();
    assert.ok(delBtnHandler, "Delete listener must be attached");
    await delBtnHandler();
    assert.equal(state.offers.length, 0);
    assert.equal(editIndexEl.value, "-1");
    assert.equal(formResetCount, 1);
    assert.equal(cancelBtnEl.classList.hidden, true);
    assert.equal(activeCheckboxEl.checked, true);
  } finally {
    globalThis.document = prevDoc;
    globalThis.fetch = prevFetch;
    globalThis.confirm = prevConfirm;
    globalThis.sessionStorage = prevSession;
  }
});
