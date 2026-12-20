import { FORMS, Renderer, describe, normalize, renderImage } from "./engine.js";

const HOME = (location.host + location.pathname).replace(/(index.html)?$/, "").replace(/\/$/, ""); // printed on the Post image
const $ = (id) => document.getElementById(id);
const view = $("view"), old = $("old"), input = $("name"), about = $("about"), ghost = $("ghost"), sizes = $("sizes");
const touch = matchMedia("(hover: none)").matches;
const still = matchMedia("(prefers-reduced-motion: reduce)");

// Shuffle makes a real name, so a random find can be shared like any other.
const FIRST = "quiet paper velvet distant copper slow hidden amber salt lunar wild soft northern golden hollow electric drowsy tidal lucky feral silver early lost gentle".split(" ");
const SECOND = "otter lantern harbor meadow comet orchard heron violin canyon ember tiger garden signal fern river moth thunder pebble kite falcon island mango cedar whale".split(" ");
const any = (list) => list[Math.floor(Math.random() * list.length)];
const randomName = () => `${any(FIRST)} ${any(SECOND)}`;

let renderer;
let name = "";         // what is drawn. Empty means plain silk
let fresh = true;      // the name shown is not one you typed: typing replaces it
let arrived = false;   // opened from someone's link

/* ── Links: the name lives after the #, so it never reaches a server ── */
const toHash = () => "#" + encodeURIComponent(name.trim()).replace(/%20/g, "+");

function fromHash() {
  try {
    return decodeURIComponent(location.hash.slice(1).replace(/\+/g, " ")).trim().slice(0, 40);
  } catch { return ""; /* mangled link */ }
}

/* ── Drawing ────────────────────────────────────────────────── */
// Share of full resolution used while moving. Starts sharp, and only drops on
// a device that can't keep up. The settled picture is always full resolution.
let quality = 1;

function paint(q = 1) {
  const dpr = devicePixelRatio || 1;
  const scale = q * Math.min(dpr, Math.sqrt(9e6 / (innerWidth * innerHeight)));
  renderer.draw(now, {
    w: Math.round(innerWidth * scale), h: Math.round(innerHeight * scale),
    aa: q === 1 && scale < 2 ? 2 : 1,
    grain: q === 1 ? 1 : 0.25, // stretched grain looks like noise
  });
}

/** Light or dark text? Measured from the picture behind it. */
function inkFor(source, x, y, w, h) {
  const c = Object.assign(document.createElement("canvas"), { width: 24, height: 8 });
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, x, y, w, h, 0, 0, 24, 8);
  const d = ctx.getImageData(0, 0, 24, 8).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  return sum / 192 > 140 ? { ink: "#0b0b0c", ground: "#ffffff" } : { ink: "#ffffff", ground: "#0b0b0c" };
}

function setInk() {
  const part = Math.min(1, 220 / innerHeight);
  const { ink, ground } = inkFor(view, 0, view.height * (1 - part), view.width, view.height * part);
  document.documentElement.style.setProperty("--ink", ink);
  document.documentElement.style.setProperty("--ground", ground);
}

/* ── Morphing ───────────────────────────────────────────────────
 * Pictures with the same key share a shape, so their numbers blend and the
 * shape itself moves. A different shape dissolves in over the old one. */
let now, from, to, began = 0, length = 0;
let building = [], nextAt = 0; // pictures still to come while a link plays out
let frame = 0, last = 0, frames = 0, slow = 0;
let veil = 0; // how much of the old shape still shows, 1 → 0

const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const blend = (a, b, k) => ({
  ...b,
  count: a.count + (b.count - a.count) * k,
  props: lerp(a.props, b.props, k),
  drift: lerp(a.drift, b.drift, k),
  colors: lerp(a.colors, b.colors, k),
});

/** Keep what is on screen now as a still, to fade out over the next shape. */
function cover() {
  const still = document.createElement("canvas");
  still.width = view.width; still.height = view.height;
  const ctx = still.getContext("2d");
  ctx.drawImage(view, 0, 0);
  if (veil > 0) { ctx.globalAlpha = veil; ctx.drawImage(old, 0, 0, still.width, still.height); }
  old.width = still.width; old.height = still.height;
  old.getContext("2d").drawImage(still, 0, 0);
  old.style.opacity = veil = 1;
}

function morph(picture, time) {
  const moving = now && !still.matches;
  if (moving && now.key !== picture.key) { cover(); now = picture; }
  began = performance.now();
  length = moving ? time : 0;
  from = now || picture;
  to = picture;
  if (!frame) { frames = 0; last = began; frame = requestAnimationFrame(step); }
}

function step(time) {
  if (building.length && time >= nextAt) {
    morph(building.shift(), 1000);
    nextAt = time + 260;
  }
  const k = length ? Math.min(1, Math.max(0, time - began) / length) : 1;
  now = k < 1 ? blend(from, to, 1 - (1 - k) ** 4) : to;
  const dt = time - last;
  last = time;
  veil = still.matches ? 0 : Math.max(0, veil - Math.min(dt, 50) / 600);
  old.style.opacity = veil * veil * (3 - 2 * veil);
  const moving = k < 1 || building.length > 0 || veil > 0;
  // The first frames include shader compiling, so they don't count.
  if (++frames > 4 && dt > 30 && ++slow === 3) {
    quality = Math.max(0.35, quality * 0.7);
    slow = 0;
  }
  paint(moving ? quality : 1);
  if (!moving || frames % 10 === 1) setInk();
  frame = moving ? requestAnimationFrame(step) : 0;
}

function show() {
  building = [];
  morph(describe(name), 1000);
  describeInWords();
}

const ruler = document.createElement("canvas").getContext("2d");
function describeInWords() {
  const typed = input.value.trim();
  about.textContent = !typed ? "Every letter reshapes it."
    : arrived ? "Every letter reshapes it. Type your name."
    : "Same name, same wallpaper, for everyone.";
  document.title = typed ? `${name} · Namesake` : "Namesake: every name has a wallpaper";
  // Long names shrink to fit instead of scrolling out of view.
  ruler.font = "550 100px Geist, system-ui, sans-serif";
  ruler.letterSpacing = "-4.5px";
  const wide = ruler.measureText(input.value || input.placeholder).width / 100;
  const size = Math.max(16, Math.min(92, (input.clientWidth - 8) / (wide + 0.1)));
  input.parentElement.style.setProperty("--size", `${size}px`);
  placeCursor();
}

/* ── The cursor never leaves ────────────────────────────────────
 * Browsers hide the caret when a field loses focus or its text is selected.
 * In those moments #ghost draws one after the name, so it always looks typable. */
function placeCursor() {
  const all = input.selectionStart === 0 && input.selectionEnd === input.value.length;
  ghost.firstElementChild.textContent = input.value;
  ghost.hidden = document.activeElement === input && !(fresh && all && input.value);
  input.classList.toggle("fresh", fresh);
}

function ready() {
  // On touch, focusing would throw the keyboard over the picture.
  if (!touch) input.focus({ preventScroll: true });
  if (document.activeElement === input && fresh) input.select();
  placeCursor();
}

let noteTimer;
function note(text) {
  about.textContent = text;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(describeInWords, 2600);
}

/* ── Actions ────────────────────────────────────────────────── */
function shuffle() {
  name = randomName();
  input.value = name;
  arrived = false;
  fresh = true;
  history.pushState(null, "", toHash()); // Back returns to the last one
  show();
  ready();
}

const toFile = (canvas, label) => new Promise((resolve, reject) =>
  canvas.toBlob((b) => b
    ? resolve(new File([b], `${normalize(name).replace(/[^\p{L}\p{N}]+/gu, "-") || "namesake"}-${label}.jpg`, { type: "image/jpeg" }))
    : reject(new Error("export failed")), "image/jpeg", 0.95));

/** A 4:5 picture with the name on it, sized for social feeds. */
async function makePost() {
  const w = 1080, h = 1350, m = 72;
  const image = await renderImage(describe(name), w, h);
  await document.fonts.load("550 100px Geist");
  const ctx = image.getContext("2d");
  const { ink, ground } = inkFor(image, 0, h - 340, w, 340);
  const shade = ctx.createLinearGradient(0, h, 0, h - 460);
  shade.addColorStop(0, ground + "a0");
  shade.addColorStop(1, ground + "00");
  ctx.fillStyle = shade;
  ctx.fillRect(0, h - 460, w, 460);
  ctx.fillStyle = ink;
  let size = 170;
  do { ctx.font = `550 ${size}px Geist, sans-serif`; ctx.letterSpacing = `${-0.045 * size}px`; size -= 4; }
  while (ctx.measureText(name).width > w - 2 * m && size > 30);
  ctx.fillText(name, m - size * 0.04, h - m - 62);
  ctx.font = "450 30px Geist, sans-serif";
  ctx.letterSpacing = "0px";
  ctx.fillText("Every letter reshapes it.", m, h - m);
  ctx.textAlign = "right";
  ctx.fillText(HOME, w - m, h - m);
  return image;
}

async function save(button) {
  const { w, h, post } = button.dataset;
  sizes.hidePopover();
  $("save").disabled = true;
  about.textContent = "Drawing…";
  try {
    const image = post === undefined ? await renderImage(describe(name), +w, +h) : await makePost();
    const file = await toFile(image, button.textContent.toLowerCase());
    const url = URL.createObjectURL(file);
    Object.assign(document.createElement("a"), { href: url, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    note("Saved.");
  } catch {
    note("That didn’t save. Try a smaller size.");
  } finally {
    $("save").disabled = false;
  }
}

async function share() {
  const url = location.href;
  const text = name ? `This is the wallpaper for “${name}”. What’s yours?` : "Every name has a wallpaper. What’s yours?";
  try {
    if (matchMedia("(pointer: coarse)").matches && navigator.share) {
      const files = [await toFile(await makePost(), "post")];
      const data = { text: `${text} ${url}`, files };
      await navigator.share(navigator.canShare?.(data) ? data : { text, url });
    } else {
      await navigator.clipboard.writeText(url);
      note("Link copied. It opens this exact wallpaper.");
    }
  } catch (e) {
    if (e.name !== "AbortError") note("Copy the link from the address bar to share this one.");
  }
}

/* ── Wiring ─────────────────────────────────────────────────── */
function load() {
  name = fromHash();
  input.value = name;
  fresh = true;
  if (arrived && !now) { // opened from a link: build the name letter by letter
    const chars = [...name];
    now = describe("");
    building = still.matches ? [] : chars.map((_, i) => describe(chars.slice(0, i + 1).join("")));
    morph(building.shift() || describe(name), 1000);
    nextAt = performance.now() + 600; // a moment to see the first shape
    describeInWords();
  } else {
    show();
  }
  ready();
}

input.addEventListener("input", () => {
  arrived = false;
  fresh = false;
  name = input.value.trim();
  history.replaceState(null, "", name ? toHash() : location.pathname + location.search);
  show();
});
input.addEventListener("focus", () => { if (fresh) input.select(); placeCursor(); });
input.addEventListener("click", () => { if (fresh) input.select(); });
input.addEventListener("blur", placeCursor);
document.addEventListener("selectionchange", placeCursor);
input.addEventListener("keydown", (e) => { if (e.key === "Enter" && touch) input.blur(); });

// Tap the picture for another, unless the tap was only closing something.
let closing = false;
view.addEventListener("pointerdown", () => {
  closing = (touch && document.activeElement === input) || sizes.matches(":popover-open");
});
view.addEventListener("click", () => { if (closing) input.blur(); else shuffle(); });

$("shuffle").addEventListener("click", shuffle);
$("share").addEventListener("click", share);
sizes.addEventListener("click", (e) => { if (e.target.dataset.w) save(e.target); });

addEventListener("popstate", load);

let resizeTimer;
addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(redraw, 120); });
view.addEventListener("webglcontextrestored", redraw);
function redraw() { if (!frame) { paint(); setInk(); } describeInWords(); }

/** Get the other shapes ready one at a time, so typing never waits for one. */
function warmUp(forms = [...FORMS]) {
  if (!forms.length) return;
  setTimeout(() => {
    if (!frame) renderer.program(forms.pop());
    warmUp(forms);
  }, 60);
}

try {
  renderer = new Renderer(view);
  renderer.program("Silk"); // now, so a failure is caught here
  arrived = !!fromHash();
  load();
  document.fonts.ready.then(describeInWords); // widths change once Geist arrives
  warmUp();
} catch (e) {
  console.error(e);
  about.textContent = "This browser can’t draw wallpapers. It needs WebGL 2.";
}
