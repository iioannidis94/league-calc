const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const { parseProfile, parseSummoner } = require("../parser.js");

const html = fs.readFileSync(path.join(__dirname, "profile.html"), "utf8");
const DP = new JSDOM().window.DOMParser;
const p = parseProfile(html, DP);

test("identity", () => {
  assert.deepStrictEqual([p.name, p.tag, p.region], ["BronziesHD", "MiDiF", "eune"]);
});
test("ranked W/L and rank per queue", () => {
  assert.deepStrictEqual(p.ranked.solo, { cur: 2287, w: 409, l: 392 }); // Emerald II 87 LP
  assert.deepStrictEqual(p.ranked.flex, { cur: 2321, w: 103, l: 94 });
  assert.deepStrictEqual(parseSummoner(html, "solo", DP), p.ranked.solo);
});
test("win rate and KDA per queue", () => {
  const s = p.queues.soloqueue;
  assert.strictEqual(s.games, 797);
  assert.ok(Math.abs(s.wr - 0.512) < 1e-9);
  assert.deepStrictEqual(s.kda, { k: 6.4, d: 7, a: 10 });
  assert.strictEqual(p.queues.all.games, 1022);
});
test("champions in soloqueue", () => {
  const c = p.queues.soloqueue.champions;
  assert.strictEqual(c[0].name, "Lissandra");
  assert.deepStrictEqual([c[0].games, c[0].wins, c[0].losses], [384, 217, 167]);
  assert.deepStrictEqual(c[0].kda, { k: 8.4, d: 7, a: 9.7 });
  assert.ok(c.every(x => x.wins + x.losses === x.games));
});
test("roles in soloqueue", () => {
  const r = p.queues.soloqueue.roles;
  assert.deepStrictEqual([r[0].role, r[0].games, r[0].wins], ["Mid", 443, 243]);
});
test("recent matches and CS/min (remakes excluded)", () => {
  assert.strictEqual(p.matches.length, 10);
  assert.deepStrictEqual(p.matches[0], { champion: "Teemo", result: "loss", queue: "Soloqueue", lp: -21, kda: { k: 8, d: 8, a: 7 }, kdaRatio: 1.88, cs: 307, csMin: 8.6, kp: 0.56, seconds: 2135 });
  assert.strictEqual(p.matches.filter(m => m.result === "remake").length, 1);
  assert.ok(Math.abs(p.csMin - 6.622) < 0.001);
});
