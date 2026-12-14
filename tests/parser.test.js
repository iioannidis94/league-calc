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
  assert.deepStrictEqual(p.matches[0], { champion: "Teemo", result: "loss", queue: "Soloqueue", lp: -21, kda: { k: 8, d: 8, a: 7 }, kdaRatio: 1.88, cs: 307, csMin: 8.6, kp: 0.56, seconds: 2135, id: "4038732353", ts: 1796935024494 });
  assert.strictEqual(p.matches.filter(m => m.result === "remake").length, 1);
  assert.ok(Math.abs(p.csMin - 6.622) < 0.001);
});

test("LP per win/loss from recent matches", () => {
  // fixture: Soloqueue wins με +19, +19 και losses με −21, −21
  assert.deepStrictEqual(p.lp.solo, { nw: 2, nl: 2, gain: 19, loss: 21 });
  assert.strictEqual(p.lp.flex, undefined);
});
test("lpFromMatches: averages per queue, newest first, max n", () => {
  const { lpFromMatches } = require("../parser.js");
  const m = (result, queue, lp) => ({ result, queue, lp });
  const r = lpFromMatches([
    m("win", "Soloqueue", 20), m("win", "Soloqueue", 25), m("win", "Soloqueue", 10),
    m("loss", "Soloqueue", -15), m("remake", "Soloqueue", 0), m("loss", "Soloqueue", null),
    m("loss", "Flex 5v5", -18), m("win", "Normal", 30),
  ], 2);
  assert.deepStrictEqual(r.solo, { nw: 2, nl: 1, gain: 23, loss: 15 });
  assert.deepStrictEqual(r.flex, { nw: 0, nl: 1, loss: 18 });
});

test("champions page: identity, queues and per-champion stats", () => {
  const { parseChampions, isChampionsPage } = require("../parser.js");
  const ch = fs.readFileSync(path.join(__dirname, "champions.html"), "utf8");
  assert.ok(isChampionsPage(ch));
  assert.ok(!isChampionsPage(html));
  const c = parseChampions(ch, DP);
  assert.deepStrictEqual([c.name, c.tag, c.region], ["BronziesHD", "MiDiF", "eune"]);
  assert.strictEqual(c.queues.soloqueue.length, 81);
  assert.strictEqual(c.queues.soloqueue.reduce((s, x) => s + x.games, 0), 797);
  const l = c.queues.soloqueue.find(x => x.name === "Lissandra");
  assert.deepStrictEqual([l.key, l.games, l.wins, l.csMin, l.goldMin, l.regionalRank, l.mastery], [127, 384, 217, 6.6, 425.6, 213, 59]);
  assert.deepStrictEqual(l.kda, { k: 8.4, d: 7, a: 9.7 });
  assert.strictEqual(c.queues.arena[0].csMin, null); // το arena δεν έχει στήλη CS
});

test("matches: unique id and start time", () => {
  assert.strictEqual(p.matches[0].id, "4038732353");
  assert.strictEqual(p.matches[0].ts, 1796935024494);
  assert.strictEqual(new Set(p.matches.map(m => m.id)).size, p.matches.length);
  assert.ok(p.matches.every(m => m.ts > 1.7e12));
});
test("played with: per queue, games and winrate together", () => {
  const l = p.playedWith.soloqueue[0];
  assert.deepStrictEqual(l, { name: "Lfs13#EUNE", games: 325, wr: 0.510769, rank: "Master" });
  assert.ok(p.playedWith.flex.length >= 1);
});
