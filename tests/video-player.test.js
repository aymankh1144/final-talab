const test = require("node:test");
const assert = require("node:assert/strict");

test("video-player.js builds safe embed specs for MP4/YouTube and 16:9/9:16", async () => {
  const { buildVideoEmbedSpec, filterVideosByOrientation } = await import(
    "../public/js/video-player.js"
  );

  const mp4Portrait = buildVideoEmbedSpec({
    id: "v1",
    title: "Reel",
    sourceType: "mp4",
    orientation: "portrait",
    src: "/assets/videos/tutorial-reel.mp4",
    poster: "/assets/screenshots/home.jpg",
  });
  assert.equal(mp4Portrait.kind, "mp4");
  assert.equal(mp4Portrait.orientation, "portrait");
  assert.equal(mp4Portrait.src, "/assets/videos/tutorial-reel.mp4");
  assert.equal(mp4Portrait.poster, "/assets/screenshots/home.jpg");

  const ytLandscape = buildVideoEmbedSpec({
    id: "v2",
    title: "YT 16:9",
    sourceType: "youtube",
    orientation: "landscape",
    src: "https://youtu.be/4oFoUvMRsRU?si=abc",
  });
  assert.equal(ytLandscape.kind, "youtube");
  assert.equal(ytLandscape.orientation, "landscape");
  assert.equal(ytLandscape.embedUrl, "https://www.youtube.com/embed/4oFoUvMRsRU?rel=0");
  assert.equal(ytLandscape.poster, "https://img.youtube.com/vi/4oFoUvMRsRU/hqdefault.jpg");

  const ytShort = buildVideoEmbedSpec({
    id: "v3",
    title: "YT Short",
    sourceType: "youtube",
    orientation: "portrait",
    src: "https://www.youtube.com/shorts/AbCdEf12345?feature=share",
  });
  assert.equal(ytShort.kind, "youtube");
  assert.equal(ytShort.orientation, "portrait");
  assert.equal(ytShort.embedUrl, "https://www.youtube.com/embed/AbCdEf12345?rel=0");

  const unsafe = buildVideoEmbedSpec({
    id: "v4",
    title: "Bad",
    sourceType: "mp4",
    orientation: "landscape",
    src: "javascript:alert(1)",
  });
  assert.equal(unsafe.kind, "invalid");

  const badYt = buildVideoEmbedSpec({
    id: "v5",
    title: "Bad YT",
    sourceType: "youtube",
    orientation: "landscape",
    src: "https://example.com/not-yt",
  });
  assert.equal(badYt.kind, "invalid");

  const list = [
    { id: "1", orientation: "portrait" },
    { id: "2", orientation: "landscape" },
    { id: "3", orientation: "portrait" },
  ];
  assert.equal(filterVideosByOrientation(list, "all").length, 3);
  assert.equal(filterVideosByOrientation(list, "portrait").length, 2);
  assert.equal(filterVideosByOrientation(list, "landscape").length, 1);
});
