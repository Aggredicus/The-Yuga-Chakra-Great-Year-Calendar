import assert from "node:assert/strict";
import {
  model,
  skyName,
  offsets,
  observe,
  separation,
  A,
  AU,
  mag,
  system,
  dot,
} from "./sky.mjs";
const near = (a, b, t) => assert.ok(Math.abs(a - b) < t, a + " vs " + b);
for (let y = -25000; y <= 29000; y += 63.45) {
  let s = model(y);
  near(dot(s.p, s.q), 0, 1e-10);
  near(dot(s.e, s.q), 0, 1e-10);
  assert.ok(skyName(s.q) !== "?");
}
assert.equal(skyName(model(2597).q), "Psc");
assert.equal(skyName(model(2598).q), "Aqr");
const y = 2026.96920137,
  s = model(y),
  o = offsets(y, s);
near(s.ph, 0.37675183, 0.000001);
near(o[3], 24.233844, 0.00001);
near(o[4], 25.117052, 0.00001);
const t = new Date("2026-12-22T00:00Z");
const rows = observe(t, 42.97693, -85.66812, 240);
for (let [i, az, alt] of [
  [1, 94.794, 43.02],
  [2, 94.823, 29.799],
  [3, 59.019, 38.624],
  [4, 0.574, 43.451],
]) {
  near(rows[i].az, az, 0.02);
  near(rows[i].alt, alt, 0.02);
}
near(separation(rows[2], rows[3]), 30.678, 0.01);
let events = A.Seasons(2026);
for (let [k, d] of Object.entries({
  mar_equinox: "03-20T14:46",
  jun_solstice: "06-21T08:24",
  sep_equinox: "09-23T00:05",
  dec_solstice: "12-21T20:50",
}))
  near(+events[k].date, Date.parse("2026-" + d + "Z"), 120000);
let sys = system(t);
near(mag(sys.moon) * AU, 384400, 35000);
near(mag(sys.earth), 0.984, 0.002);
near(dot(sys.pole, sys.zero), 0, 1e-8);
console.log(
  "Mean sky, zodiac, 2026 seasons, pointing, separation and orbital checks passed",
);
import { torque } from "./sky.mjs";
const v = { pole: [0, 0, 1], earth: [1, 0, 0], moon: [0, 0, 1] };
assert.deepEqual(torque(v), [0, 0, 0]);
const tilted = { ...v, earth: [1, 0, 1] };
near(torque(tilted)[0] / torque({ ...v, earth: [2, 0, 2] })[0], 8, 1e-9);
const [solar, lunar, net] = torque(sys);
assert.ok(net <= solar + lunar && net >= Math.abs(solar - lunar));
