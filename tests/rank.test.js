const test = require("node:test");
const assert = require("node:assert");
const { fromTotal, toTotal, applyLoss, nextShield } = require("../rank.js");

test("fromTotal/toTotal roundtrip", () => {
  for (const t of [0, 99, 100, 399, 400, 1234, 2799, 2800, 3000]) assert.strictEqual(toTotal(fromTotal(t).tier, fromTotal(t).div, fromTotal(t).lp), t);
  assert.deepStrictEqual(fromTotal(805), { tier: 2, div: 0, lp: 5 });
});
test("loss within tier carries LP to lower division", () => {
  assert.strictEqual(applyLoss(1005, 20), 985); // Gold III 5 LP -> Gold IV 85 LP
});
test("tier demotion without shield lands on division I of lower tier", () => {
  assert.strictEqual(applyLoss(1205, 20, 0, 50), 1150);
});
test("shield keeps you at 0 LP of IV", () => {
  assert.strictEqual(applyLoss(1205, 20, 3, 50), 1200);
});
test("Iron IV floors at 0", () => assert.strictEqual(applyLoss(5, 20), 0));
test("shield starts on tier promotion and counts down", () => {
  assert.strictEqual(nextShield(395, 410, 0), 10);
  assert.strictEqual(nextShield(410, 430, 10), 9);
  assert.strictEqual(nextShield(2790, 2810, 0), 3);
});

test("apex labels: Master+ without cutoffs, GM/Challenger with cutoffs", () => {
  const { APEX_CUT, label } = require("../rank.js");
  assert.strictEqual(label(2800 + 150), "Master+ 150 LP");
  APEX_CUT.gm = 200; APEX_CUT.ch = 500;
  assert.strictEqual(label(2800 + 150), "Master 150 LP");
  assert.strictEqual(label(2800 + 250), "Grandmaster 250 LP");
  assert.strictEqual(label(2800 + 650), "Challenger 650 LP");
  APEX_CUT.gm = APEX_CUT.ch = null;
});
