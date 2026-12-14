// UI tests: ανοίγουν το site σε headless Chromium και ελέγχουν τις βασικές ροές από άκρη σε άκρη.
// Τρέχουν με `npm run test:ui` (πρώτη φορά: `npx playwright install chromium`).
// Αν ο Chromium είναι αλλού: CHROMIUM_PATH=/path/to/chrome npm run test:ui
import { test, before, after } from "node:test";
import assert from "node:assert";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PROFILE = fs.readFileSync(path.join(ROOT, "tests/profile.html"), "utf8");
const CHAMPS = fs.readFileSync(path.join(ROOT, "tests/champions.html"), "utf8");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png" };

let server, browser, base;
before(async () => {
  server = http.createServer((req, res) => {
    const p = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" });
    fs.createReadStream(p).pipe(res);
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  base = `http://localhost:${server.address().port}/index.html`;
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
});
after(async () => { await browser?.close(); server?.close(); });

// Νέα σελίδα με άδειο storage. Τα εξωτερικά requests (Data Dragon) κόβονται για να μην εξαρτάται από το δίκτυο
async function page() {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, serviceWorkers: "block" });
  const pg = await ctx.newPage();
  const errors = [];
  pg.on("pageerror", e => errors.push(String(e)));
  await pg.route(u => !u.hostname.endsWith("localhost") && u.hostname !== "127.0.0.1", r => r.abort());
  await pg.goto(base);
  return { pg, errors, ctx };
}
const paste = (pg, html) => pg.evaluate(h => {
  const e = new Event("paste", { bubbles: true });
  e.clipboardData = { getData: () => h };
  document.body.dispatchEvent(e);
}, html);

test("import προφίλ: hero, LP από το import, ιστορικό games χωρίς διπλά", async () => {
  const { pg, errors, ctx } = await page();
  await paste(pg, PROFILE);
  assert.match(await pg.textContent("#curLabel"), /Emerald II 87 LP/);
  assert.deepStrictEqual(await pg.evaluate(() => [$("heroGain").value, $("heroLoss").value]), ["19", "21"]);
  assert.match(await pg.innerText("#avgInfo"), /import/);
  assert.strictEqual(await pg.evaluate(() => acc().games.length), 10);
  await paste(pg, PROFILE);
  assert.strictEqual(await pg.evaluate(() => acc().games.length), 10, "το ίδιο paste δεν προσθέτει διπλά games");
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test("LP με το χέρι: Flex χωρίς data κρατά τις τιμές μετά από νέο import", async () => {
  const { pg, errors, ctx } = await page();
  await paste(pg, PROFILE);
  await pg.click('[data-q="flex"]');
  assert.match(await pg.innerText("#avgInfo"), /δεν βρέθηκαν LP/);
  await pg.fill("#heroGain", "22"); await pg.press("#heroGain", "Enter");
  await pg.fill("#heroLoss", "17"); await pg.press("#heroLoss", "Enter");
  await paste(pg, PROFILE);
  await pg.click('[data-q="flex"]');
  assert.deepStrictEqual(await pg.evaluate(() => [$("heroGain").value, $("heroLoss").value]), ["22", "17"]);
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test("champion pool: Lissandra πρώτη στο score, KDA θετικά", async () => {
  const { pg, errors, ctx } = await page();
  await paste(pg, PROFILE);
  await paste(pg, CHAMPS);
  await pg.selectOption("#poolMin", "10");
  await pg.click('[data-ps="score"]');
  const first = await pg.innerText(".pool-t tbody tr:first-child td:first-child");
  assert.strictEqual(first.trim(), "Lissandra");
  assert.match(await pg.innerText(".insights"), /Καλύτερος για climb: Lissandra/);
  assert.match(await pg.innerText(".insights"), /πολλά kills/);
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test("summoners και σύγκριση με δεύτερο account", async () => {
  const { pg, errors, ctx } = await page();
  await paste(pg, PROFILE);
  await paste(pg, PROFILE.replaceAll("BronziesHD", "FriendGuy").replaceAll("MiDiF", "GR1"));
  await pg.keyboard.press("a");
  assert.strictEqual(await pg.locator(".sum-t tbody tr").count(), 2);
  await pg.keyboard.press("Escape");
  await pg.keyboard.press("c");
  assert.strictEqual(await pg.locator("#cmpOut > .cmp-wrap thead th").count(), 3);
  assert.ok(await pg.locator("#cmpOut > .cmp-wrap tbody tr").count() > 40);
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test("συνήθειες, duo, πρόοδος και πίνακας με πιθανότητες", async () => {
  const { pg, errors, ctx } = await page();
  await paste(pg, PROFILE);
  assert.match(await pg.innerText("#habits"), /Games στο ιστορικό/);
  assert.match(await pg.innerText(".duo-t"), /Lfs13#EUNE/);
  assert.match(await pg.innerText("#progress"), /Στιγμιότυπα/);
  await pg.click("#dTable summary");
  await pg.waitForFunction(() => [...document.querySelectorAll("#tbl td.tp")].every(td => td.textContent.endsWith("%")));
  assert.strictEqual(await pg.locator("#tbl tr").count(), 7);
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});

test("backup όλων → επαναφορά", async () => {
  const { pg, errors, ctx } = await page();
  await paste(pg, PROFILE);
  const backup = await pg.evaluate(() => JSON.stringify(buildBackup()));
  await pg.evaluate(() => { localStorage.clear(); });
  await pg.reload();
  assert.strictEqual(await pg.evaluate(() => realAccounts().length), 0);
  await pg.evaluate(b => { restoreBackup(JSON.parse(b)); }, backup);
  await pg.reload();
  assert.strictEqual(await pg.evaluate(() => realAccounts().length), 1);
  assert.match(await pg.textContent("#curLabel"), /Emerald II 87 LP/);
  assert.deepStrictEqual(errors, []);
  await ctx.close();
});
