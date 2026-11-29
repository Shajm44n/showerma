// Renders FitEat's app icons (web + Android) from one SVG design with Chromium.
// Usage: node scripts/make-icons.cjs [androidResDir] [fiteat|admin]
// "admin" draws the same art on a dark tile, for the FitEat Admin app (web icons go to apps/admin/public).
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const art = (scale) => `
  <g transform="translate(32 32) scale(${scale}) translate(-32 -32)">
    <path d="M14 34h36a18 18 0 0 1-36 0z" fill="#fff"/>
    <path d="M33 30c0-9 6-15 15-16-1 9-6 15-15 16z" fill="#bbf7d0"/>
    <path d="M30 30c-1-7-6-11-12-12 0 7 5 11 12 12z" fill="#fde68a"/>
  </g>`;
const ADMIN = process.argv[3] === "admin";
const [c1, c2] = ADMIN ? ["#1d2939", "#344054"] : ["#039855", "#14b8a6"];
const grad = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>`;
// "any": rounded tile; "maskable": full-bleed, art inside the 80% safe zone; "foreground": art only (adaptive icon layer).
const svg = {
  any: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${grad}<rect width="64" height="64" rx="14" fill="url(#g)"/>${art(1)}</svg>`,
  maskable: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${grad}<rect width="64" height="64" fill="url(#g)"/>${art(0.72)}</svg>`,
  foreground: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${art(0.62)}</svg>`,
  round: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${grad}<circle cx="32" cy="32" r="32" fill="url(#g)"/>${art(0.72)}</svg>`,
  splash: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${grad}<rect width="64" height="64" rx="14" fill="url(#g)"/>${art(1)}</svg>`,
};

async function render(page, kind, size, out, transparent = false) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg[kind].replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.screenshot({ path: out, omitBackground: transparent, clip: { x: 0, y: 0, width: size, height: size } });
}

(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ deviceScaleFactor: 1 });
  const web = ADMIN ? path.join(__dirname, "..", "..", "admin", "public", "icons") : path.join(__dirname, "..", "public", "icons");
  await render(page, "any", 192, `${web}/icon-192.png`, true);
  await render(page, "any", 512, `${web}/icon-512.png`, true);
  await render(page, "maskable", 512, `${web}/maskable-512.png`);
  await render(page, "maskable", 180, `${web}/apple-touch-icon.png`);
  const res = process.argv[2];
  if (res) {
    const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
    for (const [d, f] of Object.entries(dens)) {
      await render(page, "any", Math.round(48 * f), `${res}/mipmap-${d}/ic_launcher.png`, true);
      await render(page, "round", Math.round(48 * f), `${res}/mipmap-${d}/ic_launcher_round.png`, true);
      await render(page, "foreground", Math.round(108 * f), `${res}/mipmap-${d}/ic_launcher_foreground.png`, true);
      await render(page, "splash", Math.round(160 * f), `${res}/drawable-${d}/splash.png`, true);
    }
  }
  await b.close();
  console.log("icons written");
})();
