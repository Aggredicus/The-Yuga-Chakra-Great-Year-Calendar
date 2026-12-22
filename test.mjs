import assert from "node:assert/strict";
import {
  model,
  skyName,
  offsets,
  observe,
  separation,
  A,
  AU,
  ecl,
  mag,
  system,
  dot,
} from "./sky.mjs";
const near = (a, b, t) => assert.ok(Math.abs(a - b) < t, a + " vs " + b);
for (let y = -198000; y <= 202000; y += 63.45) {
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
const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
for (const solar of [true, false]) {
  const span = day * (solar ? 20 : 2);
  const boundary =
    Math.round(Date.parse(solar ? "2029-02-19" : "2028-08-11") / span) * span;
  const before = orbitGuide(new Date(boundary - 1), solar);
  const after = orbitGuide(new Date(boundary + 1), solar);
  assert.equal(before.marks.length, 12);
  for (const [i, mark] of before.marks.entries()) {
    if (solar) assert.deepEqual(mark.point, after.marks[i].point);
    else near(distance(mark.point, after.marks[i].point), 0, 0.01);
    near(mark.opacity, after.marks[i].opacity, 0.000001);
  }
  orbitGuide(new Date("1937-05-11"), solar);
  orbitGuide(new Date("2099-01-01"), solar);
  assert.deepEqual(orbitGuide(new Date(boundary - 1), solar), before);
}
// Check the instantaneous guide against the ephemeris in J2000 ecliptic km.
const moonAt = (ms) => ecl(A.GeoMoon(new Date(ms))).map((x) => x * AU);
function checkEllipse(ms) {
  const { path, marks, ascending, descending, longitude, inclination } =
    orbitGuide(new Date(ms), false);
  assert.deepEqual(path[0], path.at(-1));
  const moon = moonAt(ms);
  assert.ok(path.some((p) => distance(p, moon) < 1e-5));
  for (let i = 1; i < path.length; i++)
    assert.ok(distance(path[i - 1], path[i]) < 12000);
  for (const node of [ascending, descending]) {
    assert.ok(path.includes(node));
    near(node[2], 0, 1e-8);
  }
  near(
    dot(ascending, descending) / (mag(ascending) * mag(descending)),
    -1,
    1e-10,
  );
  near(
    mod(Math.atan2(ascending[1], ascending[0]) / D - longitude + 180),
    180,
    1e-9,
  );
  assert.ok(inclination > 4 && inclination < 6);
  for (const [
    i,
    {
      point: [x, y],
    },
  ] of marks.entries())
    near(mod(Math.atan2(y, x) / D - i * 30 + 180), 180, 1e-9);
}
checkEllipse(Date.UTC(1900, 0, 1));
checkEllipse(Date.UTC(2100, 0, 1));
let crossings = [0, 0];
for (let ms = Date.UTC(2026, 0, 1); ms < Date.UTC(2027, 0, 1); ms += day) {
  checkEllipse(ms);
  // Find crossings without using the ellipse or its node longitudes.
  let lo = ms - day,
    hi = ms;
  const up = moonAt(hi)[2] > 0;
  if (moonAt(lo)[2] > 0 === up) continue;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (moonAt(mid)[2] > 0 === up) hi = mid;
    else lo = mid;
  }
  const guide = orbitGuide(new Date(hi), false);
  near(distance(moonAt(hi), up ? guide.ascending : guide.descending), 0, 0.01);
  crossings[up ? 0 : 1]++;
}
assert.ok(crossings.every((n) => n >= 13));
console.log(
  "Closed lunar guides and 2026 ascending/descending crossings passed",
  crossings,
);
for (let year = -198000; year <= 202000; year += 100) {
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

import {
  lunarRoll,
  lunarCoordinates,
  lunarPoint,
  sunlight,
  cross,
  mix,
} from "./sky.mjs";
// Mean Earth/mean rotation frame from JPL DE421, evaluated geometrically
// with Skyfield. The last angle is lunar north clockwise from local up.
const landmarks = [
  [
    "2026-12-22T00:00:00Z",
    -4.62231,
    -6.55523,
    -4.13146,
    -6.00296,
    24.47975,
    -1.24107,
    -41.17081,
  ],
  [
    "2026-12-24T01:28:00Z",
    -0.45314,
    -5.07248,
    0.2289,
    -4.60361,
    -0.50979,
    -1.19096,
    -55.13285,
  ],
  [
    "2026-12-17T05:42:00Z",
    -7.64136,
    -3.57826,
    -8.51743,
    -3.24611,
    82.30112,
    -1.33597,
    68.98581,
  ],
  [
    "2026-03-03T11:33:00Z",
    4.74313,
    0.49341,
    4.3188,
    1.33915,
    4.79985,
    0.13848,
    26.45165,
  ],
  [
    "2031-05-04T18:41:25Z",
    -6.08978,
    4.87836,
    -5.38532,
    5.19069,
    24.99902,
    0.43404,
    -65.82136,
  ],
  [
    "2031-08-08T01:13:06Z",
    7.76791,
    -3.48214,
    7.96953,
    -2.61146,
    -58.88327,
    -1.52275,
    -12.85283,
  ],
  [
    "2031-11-11T15:42:52Z",
    -5.44851,
    4.46354,
    -5.30504,
    5.18999,
    -144.92692,
    -0.01473,
    -11.21613,
  ],
];
for (const [iso, ...expected] of landmarks) {
  const date = new Date(iso),
    c = moonView(system(date), date, site);
  const { frame, front, toEarth, light } = c;
  for (const [i, v] of [toEarth, front, light].entries()) {
    const { lat, lon } = lunarCoordinates(frame, v);
    near(lon, expected[2 * i], 0.01);
    near(lat, expected[2 * i + 1], 0.01);
    near(dot(v, lunarPoint(frame, lat, lon)), 1, 1e-10);
  }
  const r = [-Math.sin(c.az), Math.cos(c.az), 0],
    u = cross(front, r);
  const right = mix(r, u, -lunarRoll(c)),
    up = mix(u, r, lunarRoll(c));
  near(dot(right, c.zenith), 0, 1e-10);
  assert.ok(dot(up, c.zenith) > 0);
  near(
    Math.atan2(dot(right, frame.pole), dot(up, frame.pole)) / D,
    expected[6],
    0.01,
  );
  const lunarRight = mix(r, u, -lunarRoll({ ...c, zenith: frame.pole }));
  assert.ok(dot(lunarRight, lunarPoint(frame, 16.18, 59.1)) > 0); // Crisium east
  assert.ok(dot(lunarRight, lunarPoint(frame, 9.62, -20.08)) < 0); // Copernicus west
  assert.ok(dot(front, lunarPoint(frame, -20.38, 128.97)) < 0); // far side
}
for (const [time, kind] of [
  ["07:00", null],
  ["09:20", "Penumbral"],
  ["10:20", "Partial"],
  ["11:33", "Total"],
  ["16:00", null],
]) {
  const date = new Date("2026-03-03T" + time + "Z");
  const { shadow } = moonView(system(date), date, site);
  assert.equal(shadow?.kind ?? null, kind);
  if (shadow) {
    near(sunlight(shadow, shadow.umbra), 0, 1e-12);
    near(sunlight(shadow, shadow.penumbra), 1, 1e-12);
    const f = sunlight(shadow, shadow.earth);
    assert.ok(f > 0.5 && f < 0.6);
  }
}
console.log(
  "DE421 lunar axes, local zenith, landmarks and March 2026 eclipse passed",
);
import { agreement, solstice } from "./sky.mjs";
assert.equal(agreement(solstice).sigma, null);
for (const epoch of [-198000, 1000, 3000, 202000]) {
  const a = agreement(epoch);
  assert.ok(a.sigma > 0 && a.sigma <= a.peak && a.peak >= Math.abs(a.delta));
  assert.ok(Number.isFinite(model(epoch + 0.5).ph + model(epoch - 0.5).ph));
}
near(agreement(-198000).delta, 974.0839, 0.001);
near(agreement(202000).delta, -468.10628, 0.001);
