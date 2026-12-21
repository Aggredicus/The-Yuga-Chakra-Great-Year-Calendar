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

import { day, moonView, orbitGuide, ringPoint, D, mod } from "./sky.mjs";
// USNO primary phases, UT, December 2026. The phase event is a difference
// in apparent longitudes. The illuminated fraction is a separate observable.
for (const [when, degrees, fraction] of [
  ["09T00:52", 0, 0],
  ["17T05:42", 90, 0.5],
  ["24T01:28", 180, 1],
  ["30T18:59", 270, 0.5],
]) {
  const date = new Date("2026-12-" + when + "Z");
  near(mod(A.MoonPhase(date) - degrees + 180), 180, 0.025);
  const view = moonView(system(date), date);
  near(view.fraction, fraction, 0.003);
  near(view.fraction, A.Illumination("Moon", date).phase_fraction, 1e-10);
}
// Skyfield DE421 apparent Moon from WGS84, no refraction. Replay the
// reported instants in both directions, independently of intervening frames.
const site = new A.Observer(42.97693, -85.66812, 240);
const reference = [
  ["2026-12-17T05:42:00Z", 0.493529, -1.3019],
  ["2026-12-22T00:00:00Z", 0.937567, 43.0023],
  ["2031-05-04T18:41:25Z", 0.929886, -37.4111],
  ["2031-08-08T01:13:06Z", 0.696881, -20.4147],
  ["2031-11-11T15:42:52Z", 0.120658, 38.0944],
];
for (const [iso, fraction, altitude] of [
  ...reference,
  ...[...reference].reverse(),
]) {
  const date = new Date(iso);
  const view = moonView(system(date), date, site);
  near(view.fraction, fraction, 0.0001);
  near(view.altitude, altitude, 0.01);
  const { az, el } = view;
  const front = [
    Math.cos(el) * Math.cos(az),
    Math.cos(el) * Math.sin(az),
    Math.sin(el),
  ];
  near(dot(front, view.front), 1, 1e-12);
  near((1 + dot(front, view.light)) / 2, fraction, 0.0001);
}
for (const solar of [true, false]) {
  const span = day * (solar ? 20 : 2);
  const boundary =
    Math.round(Date.parse(solar ? "2029-02-19" : "2028-08-11") / span) * span;
  const before = orbitGuide(new Date(boundary - 1), solar);
  const after = orbitGuide(new Date(boundary + 1), solar);
  assert.equal(before.marks.length, 12);
  for (const [i, mark] of before.marks.entries()) {
    assert.deepEqual(mark.point, after.marks[i].point);
    near(mark.opacity, after.marks[i].opacity, 0.000001);
  }
  orbitGuide(new Date("1937-05-11"), solar);
  orbitGuide(new Date("2099-01-01"), solar);
  assert.deepEqual(orbitGuide(new Date(boundary - 1), solar), before);
}
for (let year = -25000; year <= 29000; year += 100) {
  const { e } = model(year);
  for (let i = 0; i < 360; i += 30) {
    const p = ringPoint(e, i * D);
    near(dot(e, p), 0, 1e-12);
    near(mod(Math.atan2(p[1], p[0]) / D - i + 180), 180, 1e-10);
  }
}
console.log(
  "USNO phases, DE421 observer view, reversible orbit guides and Great Year ticks passed",
);
