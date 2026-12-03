const test = require("node:test");
const assert = require("node:assert/strict");

test("config.js helpers escape HTML, sanitize URLs, and extract YouTube IDs", async () => {
  const { API_BASE, escapeHtml, sanitizeUrl, extractYouTubeId } = await import(
    "../public/js/config.js"
  );

  assert.equal(API_BASE, "/api");
  assert.equal(
    escapeHtml('<script>alert("xss")</script> & "test"'),
    "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &quot;test&quot;",
  );

  assert.equal(sanitizeUrl("javascript:alert(1)", "#"), "#");
  assert.equal(sanitizeUrl("data:text/html,<script>", "#"), "#");
  assert.equal(sanitizeUrl("https://talabatukplus.com/app", "#"), "https://talabatukplus.com/app");
  assert.equal(sanitizeUrl("/assets/videos/tutorial-reel.mp4", "#"), "/assets/videos/tutorial-reel.mp4");
  assert.equal(sanitizeUrl("   ", "#fallback"), "#fallback");

  assert.equal(extractYouTubeId("https://www.youtube.com/watch?v=1Cz05haBQh0&t=5s"), "1Cz05haBQh0");
  assert.equal(extractYouTubeId("https://youtu.be/4oFoUvMRsRU?si=ytma"), "4oFoUvMRsRU");
  assert.equal(extractYouTubeId("https://www.youtube.com/shorts/AbCdEf12345?feature=share"), "AbCdEf12345");
  assert.equal(extractYouTubeId("https://www.youtube.com/embed/xyz987"), "xyz987");
  assert.equal(extractYouTubeId("https://example.com/not-youtube"), null);
  assert.equal(extractYouTubeId(""), null);
});
