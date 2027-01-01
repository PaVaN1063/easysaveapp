import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fakeApify } from "./fake-apify.mjs";
import { AudioJoiner, RATE, clock, frameSize } from "../lib/join-audio.ts";
import { KB, cropOf, fitBytes, fitSize, minZoom, moveView, padJpeg } from "../lib/photo.ts";
import { amount, fetchFile, percent } from "../lib/fetch-file.ts";
import { instagramUsername, isMediaUrl, linkedinHandle, reelUrl } from "../lib/links.ts";

const PORT = 3457, BASE = `http://localhost:${PORT}`;
const apify = fakeApify();
let app, cookie = "";
const post = (path, body, headers = { cookie }) =>
  fetch(BASE + path, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });

before(async () => {
  await apify.listen(3458);
  app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
    env: { ...process.env, SITE_PASSWORD: "test-password", PASSWORD_HINT: "sample", SESSION_SECRET: "x".repeat(40), APIFY_TOKEN: "test-token", APIFY_BASE_URL: "http://localhost:3458" }, stdio: "ignore",
  });
  for (let i = 0; i < 60; i++) {
    if (await fetch(`${BASE}/login`).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("The app didn't start. Run npm run build first.");
});
after(() => { app.kill(); apify.close(); });

test("reads links and usernames", () => {
  assert.equal(reelUrl("https://www.instagram.com/reel/Cabc_12-3/?igsh=x"), "https://www.instagram.com/reel/Cabc_12-3/");
  assert.equal(reelUrl("instagram.com/someone/reel/Cabc123/"), "https://www.instagram.com/reel/Cabc123/");
  assert.equal(reelUrl("https://evil.com/reel/Cabc123/"), null);
  assert.equal(reelUrl("https://instagram.com.evil.com/reel/Cabc123/"), null);
  assert.equal(instagramUsername("@Some.Name"), "some.name");
  assert.equal(instagramUsername("https://www.instagram.com/some_name/?hl=en"), "some_name");
  assert.equal(instagramUsername("https://www.instagram.com/reel/abc123/"), null);
  assert.equal(instagramUsername("not a name"), null);
  assert.equal(linkedinHandle("https://in.linkedin.com/in/some-name-123/details/"), "some-name-123");
  assert.equal(linkedinHandle("in/some-name"), "some-name");
  assert.equal(linkedinHandle("https://www.linkedin.com/company/acme"), null);
});

test("only allows known media servers", () => {
  assert.ok(isMediaUrl("https://media.licdn.com/a.jpg"));
  assert.ok(isMediaUrl("https://s3.b2b-enrichment.com/people/images/a.jpg?Expires=1&Signature=x%3D"));
  for (const bad of ["http://media.licdn.com/a.jpg", "https://licdn.com.evil.com/a", "https://localhost/a", "https://media.licdn.com:8443/a", "https://evil.com/?licdn.com", "https://other.b2b-enrichment.com/a.jpg", "https://s3.b2b-enrichment.com.evil.com/a.jpg", "file:///etc/passwd"])
    assert.equal(isMediaUrl(bad), false, bad);
});

test("joins sound recorded at different rates, with silence for silent clips", async () => {
  const out = [];
  const joiner = new AudioJoiner(async (left, _right, frame) => { assert.equal(frame, out.length); out.push(...left); });
  const tone = async (rate, seconds) => {
    // Sent in small uneven pieces, the way a browser decodes it.
    for (let from = 0, n = 1024; from < rate * seconds; from += n) {
      const data = Float32Array.from({ length: Math.min(n, rate * seconds - from) }, (_, i) => Math.sin((2 * Math.PI * 100 * (from + i)) / rate));
      await joiner.add({ left: data, right: data, rate, time: from / rate });
    }
  };
  await joiner.startClip(0, 1); await tone(44100, 1); await joiner.endClip();
  await joiner.startClip(1, 1.5); await joiner.endClip(); // no sound
  await joiner.startClip(1.5, 2.5); await tone(22050, 2); await joiner.endClip(); // sound longer than the picture
  await joiner.finish();
  assert.equal(out.length, 2.5 * RATE);
  const wave = (frame) => Math.sin((2 * Math.PI * 100 * frame) / RATE);
  for (let i = 0; i < RATE - 5; i += 1) assert.ok(Math.abs(out[i] - wave(i)) < 0.001, `click at ${i}`);
  assert.ok(out.slice(RATE, 1.5 * RATE).every((v) => v === 0));
  for (let i = 0; i < RATE - 5; i += 1) assert.ok(Math.abs(out[1.5 * RATE + i] - wave(i)) < 0.001, `click at ${i} in clip 3`);
});

test("picks the size of the merged video", () => {
  assert.deepEqual(frameSize(1080, 1920), { width: 1080, height: 1920 });
  assert.deepEqual(frameSize(3840, 2160), { width: 1920, height: 1080 });
  assert.deepEqual(frameSize(2160, 3840), { width: 1080, height: 1920 });
  assert.deepEqual(frameSize(481, 853), { width: 482, height: 854 }); // H.264 needs even numbers
  assert.equal(clock(72.4), "1:12");
});

test("makes a photo file exactly the size asked for", async () => {
  const jpeg = (n) => { const d = new Uint8Array(n).fill(7); d.set([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0]); d.set([0xff, 0xd9], n - 2); return d; };
  for (const gap of [0, 4, 5, 64_999, 65_000, 65_001, 65_003, 65_004, 200_001]) {
    const out = padJpeg(jpeg(500), 500 + gap);
    assert.equal(out.length, 500 + gap);
    let at = 20, comments = 0; // every added part must be a complete comment, and the photo must follow
    while (out[at] === 0xff && out[at + 1] === 0xfe) { at += 2 + out[at + 2] * 256 + out[at + 3]; comments++; }
    assert.equal(comments > 0, gap > 0);
    assert.deepEqual(out.slice(at), jpeg(500).slice(20));
  }
  const encode = async (q) => jpeg(Math.round(3000 + 90_000 * q ** 2));
  for (const kb of [4, 20, 50, 56, 100, 250]) assert.equal((await fitBytes(encode, kb * KB)).data.length, kb * 1000);
  assert.ok((await fitBytes(encode, 50 * KB)).quality > 0.68);
  assert.deepEqual(await fitBytes(encode, 2 * KB), { smallest: 3036 });
});

test("crops a photo inside its frame", () => {
  const photo = { width: 4000, height: 3000 }, passport = { width: 413, height: 531 };
  const middle = cropOf(photo, passport, { zoom: 1, x: 0.5, y: 0.5 });
  assert.equal(Math.round(middle.height), 3000);
  assert.equal(Math.round(middle.left + middle.width / 2), 2000);
  const edge = moveView(photo, passport, { zoom: 1, x: 0.5, y: 0.5 }, 99_999, 99_999);
  const last = cropOf(photo, passport, edge);
  assert.equal(Math.round(last.left + last.width), 4000);
  const whole = cropOf(photo, passport, { zoom: minZoom(photo, passport), x: 0, y: 0 });
  assert.equal(Math.round(whole.width), 4000);
  assert.ok(whole.top < 0); // white above and below
  const big = fitSize({ width: 9000, height: 6000 });
  assert.ok(big.width * big.height <= 16_000_000);
});

test("reports download progress and notices a broken download", async (t) => {
  const reply = (chunks, headers, status = 200) => new Response(new ReadableStream({ start(c) { chunks.forEach((n) => c.enqueue(new Uint8Array(n))); c.close(); } }), { status, headers });
  const real = globalThis.fetch;
  t.after(() => { globalThis.fetch = real; });
  const get = (response, seen = []) => { globalThis.fetch = async () => response; return fetchFile("/x", "reel", (p) => seen.push(percent(p)), new AbortController().signal); };
  const seen = [];
  const file = await get(reply([250, 250, 500], { "content-type": "video/mp4", "content-length": "1000" }), seen);
  assert.deepEqual(seen, [0, 25, 50, 100]);
  assert.equal(file.name, "reel.mp4");
  assert.equal(file.size, 1000);
  await assert.rejects(get(reply([400], { "content-type": "video/mp4", "content-length": "1000" })), /halfway/);
  await assert.rejects(get(reply([5], {}, 502)), /expired/);
  assert.equal(percent({ got: 10, total: 0 }), null);
  assert.equal(amount({ got: 4_400_000, total: 9_700_000 }), "4.4 of 9.7 MB");
});

test("everything needs a login", async () => {
  assert.equal((await fetch(BASE, { redirect: "manual" })).headers.get("location"), "/login");
  for (const path of ["/api/instagram/reel", "/api/instagram/profile", "/api/instagram/stories", "/api/linkedin"]) assert.equal((await post(path, { q: "someone" }, {})).status, 401);
  assert.equal((await fetch(`${BASE}/api/file?u=https://media.licdn.com/a.jpg`)).status, 401);
  assert.equal((await fetch(`${BASE}/api/usage`)).status, 401);
  assert.equal((await post("/api/linkedin", { q: "someone" }, { cookie: "session=9999999999999.bad" })).status, 401);
  assert.equal(apify.calls.length, 0);
});

test("policy pages open without a login", async () => {
  for (const path of ["/privacy", "/cookies", "/terms"]) assert.match(await (await fetch(BASE + path)).text(), /Designed and developed by/);
});

test("has a splash screen and can be added to the home screen", async () => {
  const page = await (await fetch(`${BASE}/login`)).text();
  assert.equal(page.match(/class="splash-letter"/g).length, 7); // every letter except the arrow
  const manifest = await (await fetch(`${BASE}/manifest.webmanifest`)).json();
  assert.equal(manifest.display, "standalone");
  for (const icon of manifest.icons) assert.equal((await fetch(BASE + icon.src)).headers.get("content-type"), "image/png");
});

test("login", async () => {
  assert.match(await (await fetch(`${BASE}/login`)).text(), /<details class="hint">.*Hint<\/summary><p>sample<\/p>/);
  assert.equal((await post("/api/login", { password: "wrong" }, {})).status, 401);
  const res = await post("/api/login", { password: "test-password" }, {});
  assert.equal(res.status, 200);
  assert.match(res.headers.get("set-cookie"), /HttpOnly/i);
  assert.match(res.headers.get("set-cookie"), /SameSite=lax/i); // stays signed in when opened from another app
  cookie = res.headers.get("set-cookie").split(";")[0];
  assert.equal((await fetch(BASE, { headers: { cookie } })).status, 200);
});

test("finds a reel, a picture and a LinkedIn profile", async () => {
  const reel = await (await post("/api/instagram/reel", { q: "instagram.com/reel/Cabc123" })).json();
  assert.match(reel.video, /reel\.mp4$/);
  const insta = await (await post("/api/instagram/profile", { q: "@someone" })).json();
  assert.match(insta.picture, /hd\.jpg$/);
  assert.equal(insta.recent.length, 6);
  assert.equal(insta.recent[0].items.length, 3); // a carousel keeps all its pictures together
  assert.match(insta.recent[1].items[0].video, /p1\.mp4$/);
  const extra = await (await post("/api/instagram/stories", { q: "@someone" })).json();
  assert.equal(extra.stories.length, 3);
  assert.deepEqual(extra.highlights.map((h) => [h.title, h.items.length, !!h.cover]), [["Travel", 2, true], ["Food", 1, true]]);
  const person = await (await post("/api/linkedin", { q: "linkedin.com/in/some-one" })).json();
  assert.match(person.picture, /^https:\/\/s3\.b2b-enrichment\.com\/.*p\.jpg/);
  assert.match(person.banner, /b\.jpg$/);
  assert.equal(person.experience[0].when, "2024-02 to Present");
  assert.deepEqual(person.skills, ["Angular", "TypeScript"]);
  assert.ok(apify.calls.every((c) => c.auth === "Bearer test-token" && c.url.includes("maxTotalChargeUsd=0.05")));
  assert.deepEqual(await (await fetch(`${BASE}/api/usage`, { headers: { cookie } })).json(), { used: 0.42, limit: 5 });
});

test("explains problems", async () => {
  assert.equal((await post("/api/instagram/reel", { q: "hello" })).status, 400);
  assert.equal((await post("/api/linkedin", { q: "missing" })).status, 404);
  assert.equal((await post("/api/instagram/stories", { q: "private_one" })).status, 404);
  const none = await post("/api/linkedin", { q: "nocredit" });
  assert.equal(none.status, 402);
  assert.match((await none.json()).error, /free Apify credit/);
  assert.equal((await fetch(`${BASE}/api/file?u=http://169.254.169.254/`, { headers: { cookie } })).status, 400);
});
