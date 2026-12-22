import data from "./poles.json" with { type: "json" };
import * as A from "astronomy-engine";
const [samples, b1875, bounds] = data;
const $ = (id) => document.getElementById(id),
  D = Math.PI / 180,
  T = 2 * Math.PI,
  { sin, cos, atan2, acos, floor, round, abs, sqrt } = Math,
  mod = (x, m = 360) => ((x % m) + m) % m,
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = ([x, y, z], [a, b, c]) => [
    y * c - z * b,
    z * a - x * c,
    x * b - y * a,
  ],
  mul = (a, s) => a.map((x) => x * s),
  sum = (a, b) => a.map((x, i) => x + b[i]),
  unit = (a) => mul(a, 1 / Math.hypot(...a)),
  mix = (a, b, t) => sum(mul(a, cos(t)), mul(b, sin(t))),
  clamp = (n, a, b) => Math.max(a, Math.min(n, b));
const offs = [0, 23.8570923254552, 24.740299966181283, 0],
  names =
    "Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces".split(
      " ",
    ),
  abbr = "Ari Tau Gem Cnc Leo Vir Lib Sco Sgr Cap Aqr Psc".split(" "),
  lookup = Object.fromEntries(abbr.map((s, i) => [s, names[i]]));
Object.assign(lookup, {
  Cap: "Capricornus",
  Sco: "Scorpius",
  Oph: "Ophiuchus",
  Cet: "Cetus",
  Ori: "Orion",
  Aur: "Auriga",
  Sex: "Sextans",
  Crv: "Corvus",
  Crt: "Crater",
  Hya: "Hydra",
});
function model(t) {
  let v = (t + 198020) / 10,
    i = floor(v),
    u = v - i,
    a = samples[i - 1],
    b = samples[i],
    c = samples[i + 1],
    d = samples[i + 2],
    r = b.map(
      (x, j) =>
        x +
        0.5 *
          u *
          (c[j] -
            a[j] +
            u *
              (2 * a[j] -
                5 * x +
                4 * c[j] -
                d[j] +
                u * (3 * (x - c[j]) + d[j] - a[j]))),
    );
  let p = unit(r.slice(0, 3)),
    e = unit(r.slice(3)),
    q = unit(cross(p, e)),
    ph = mod(-atan2(q[1], q[0]) / D);
  return { p, e, q, ph };
}
function skyName(q) {
  let [x, y, z] = b1875.map((b) => dot(q, b)),
    ra = mod(atan2(y, x) / D) / 15,
    dec = Math.asin(z) / D;
  for (let [a, b, c, n] of bounds) if (dec >= c && ra >= a && ra < b) return n;
  return "?";
}
function sign(s, k) {
  return k === 0
    ? skyName(s.q)
    : k === 3
      ? "Ari"
      : abbr[floor(mod(-s.ph - offs[k]) / 30) % 12];
}
const y0 = model(500).ph,
  labels = [
    "↑ Kali",
    "↑ Dvāpara",
    "↑ Tretā",
    "↑ Satya",
    "↓ Satya",
    "↓ Tretā",
    "↓ Dvāpara",
    "↓ Kali",
  ];
const yuga = (a) =>
  labels[[18, 54, 108, 180, 252, 306, 342, 360].findIndex((x) => x > a)];
const AU = 149597870.7,
  day = 86400000,
  J = Date.UTC(2000, 0, 1, 12),
  epoch = (ms) => 2000 + (ms - J) / day / 365.25,
  dateOf = (y) => new Date(J + (y - 2000) * 365.25 * day);
const mag = (a) => Math.hypot(...a),
  v3 = (v) => [v.x, v.y, v.z],
  ecl = (v) => v3(A.RotateVector(A.Rotation_EQJ_ECL(), v));
function system(date) {
  const earth = ecl(A.HelioVector("Earth", date)),
    moon = ecl(A.GeoMoon(date));
  const rot = A.Rotation_EQD_EQJ(date),
    axis = (v) =>
      ecl(A.RotateVector(rot, new A.Vector(...v, A.MakeTime(date))));
  const pole = axis([0, 0, 1]),
    g = A.SiderealTime(date) * 15 * D;
  return {
    earth,
    moon,
    pole,
    zero: axis([cos(g), sin(g), 0]),
    sun: A.SunPosition(date).elon,
  };
}
// Uniform space motion approximation. Rates in mas / Julian year, mu-alpha includes cos(delta).
const stars = [
  ["Aldebaran", 68.98016, 16.5093, 63, -189, 66],
  ["Capella", 79.17233, 45.99799, 75, -427, 43],
  ["Polaris", 37.95456, 89.26411, 44, -12, 433],
  ["Spica", 201.29825, -11.16132, -42, -31, 250],
];
function star(i, y) {
  let [, a, b, u, v] = stars[i],
    t = (y - 2000) / 3600000;
  a *= D;
  b *= D;
  return unit(
    sum(
      [cos(a) * cos(b), sin(a) * cos(b), sin(b)],
      mul(
        [
          -u * sin(a) - v * cos(a) * sin(b),
          u * cos(a) - v * sin(a) * sin(b),
          v * cos(b),
        ],
        t * D,
      ),
    ),
  );
}
function offsets(y, s) {
  function anchor(i, deg) {
    let [x, j, k] = star(i, y),
      a = (84381.406 * D) / 3600,
      r = [x, j * cos(a) + k * sin(a), k * cos(a) - j * sin(a)];
    return mod(atan2(dot(r, cross(s.e, s.q)), dot(r, s.q)) / D - deg);
  }
  return [
    0,
    anchor(3, 180),
    anchor(0, 45),
    mod(s.ph + offs[1]),
    mod(s.ph + offs[2]),
    0,
  ];
}
function observe(date, lat, lon, height) {
  const observer = new A.Observer(lat, lon, height),
    y = epoch(+date);
  let list = ["Sun", "Moon"];
  stars.forEach(([name, , , , , distance], i) => {
    const [x, b, z] = star(i, y);
    A.DefineStar(
      "Star" + (i + 1),
      mod(atan2(b, x) / D) / 15,
      Math.asin(z) / D,
      distance,
    );
    list.push(name);
  });
  return list.map((name, i) => {
    const eq = A.Equator(
      i < 2 ? name : "Star" + (i - 1),
      date,
      observer,
      true,
      true,
    );
    let { azimuth: az, altitude: alt } = A.Horizon(
      date,
      observer,
      eq.ra,
      eq.dec,
      "normal",
    );
    return { name, az, alt };
  });
}
function separation(a, b) {
  return (
    acos(
      clamp(
        sin(a.alt * D) * sin(b.alt * D) +
          cos(a.alt * D) * cos(b.alt * D) * cos((a.az - b.az) * D),
        -1,
        1,
      ),
    ) / D
  );
}
export {
  A,
  AU,
  epoch,
  dateOf,
  day,
  model,
  skyName,
  names,
  lookup,
  yuga,
  y0,
  system,
  observe,
  separation,
  offsets,
  ecl,
  mag,
  D,
  T,
  mod,
  dot,
  cross,
  mul,
  sum,
  unit,
  mix,
  clamp,
};

// Rigid, axisymmetric top. The vectors are instantaneous changes in spin direction,
// in arcseconds per day, not a secular rate of ecliptic longitude.
export function torque({ pole, earth, moon }) {
  function term(r, gm) {
    const n = unit(r);
    const rate = (3 * gm * 0.0032738) / ((mag(r) * AU) ** 3 * 7.292115e-5);
    return mul(cross(n, pole), (dot(n, pole) * rate * 86400 * 3600) / D);
  }
  const sun = term(mul(earth, -1), 132712440000),
    luna = term(moon, 4902.8);
  return [mag(sun), mag(luna), mag(sum(sun, luna))];
}

// The projection's front vector points from the Moon towards the camera.
export function moonView(sys, date, site) {
  const observer = site ? ecl(A.ObserverVector(date, site, false)) : [0, 0, 0];
  const front = unit(sum(observer, mul(sys.moon, -1)));
  const light = unit(mul(sum(sys.earth, sys.moon), -1));
  const zenith =
    site &&
    ecl(
      A.RotateVector(
        A.Rotation_HOR_EQJ(date, site),
        new A.Vector(0, 0, 1, A.MakeTime(date)),
      ),
    );
  return {
    front,
    zenith,
    frame: lunarFrame(date),
    shadow: earthShadow(sys),
    toEarth: unit(mul(sys.moon, -1)),
    light,
    az: atan2(front[1], front[0]),
    el: Math.asin(front[2]),
    fraction: clamp((1 + dot(front, light)) / 2, 0, 1),
    altitude: zenith && Math.asin(clamp(-dot(front, zenith), -1, 1)) / D,
  };
}

// Instantaneous two-body ellipse in the fixed J2000 ecliptic frame.
// Work in AU and days until converting the guide points to km.
function lunarGuide(date, r) {
  const state = A.GeoMoonState(date);
  const v = ecl(new A.Vector(state.vx, state.vy, state.vz, state.t));
  const mu = A.MassProduct("Earth") + A.MassProduct("Moon");
  const h = cross(r, v),
    normal = unit(h);
  const p = dot(h, h) / mu;
  const ecc = sum(mul(cross(v, h), 1 / mu), mul(unit(r), -1));
  const point = (u) => mul(u, (AU * p) / (1 + dot(ecc, u)));

  // k × h points at the south-to-north crossing. The opposite direction
  // generally has a different radius because Earth lies at a focus.
  const north = unit(cross([0, 0, 1], normal));
  const tangent = cross(normal, north);
  const ascending = point(north),
    descending = point(mul(north, -1));
  const path = [];
  const count = 240;
  const index = floor(
    (mod(atan2(dot(r, tangent), dot(r, north)), T) / T) * count,
  );
  for (let i = 0; i < count; i++) {
    path.push(
      i === 0
        ? ascending
        : i === count / 2
          ? descending
          : point(mix(north, tangent, (i * T) / count)),
    );
    if (i === index) path.push(mul(r, AU));
  }
  path.push(ascending);
  // Fixed longitude ticks avoid jumps as the ellipse and its apsides move.
  const marks = Array.from({ length: 12 }, (_, i) => ({
    point: point(ringPoint(normal, (i * T) / 12)),
    opacity: 1,
  }));
  return {
    path,
    marks,
    ascending,
    descending,
    longitude: mod(atan2(north[1], north[0]) / D),
    inclination: acos(clamp(normal[2], -1, 1)) / D,
  };
}

const cache = new Map();
export function orbitGuide(date, solar, moon) {
  if (!solar) return lunarGuide(date, moon ?? ecl(A.GeoMoon(date)));
  // Solar view retains its rolling trajectory on the fixed J2000 time grid.
  const n = 240,
    step = (day * 365.256) / n;
  const at = (i) => {
    if (!cache.has(i)) {
      if (cache.size >= 3 * n) cache.delete(cache.keys().next().value);
      const t = new Date(J + i * step);
      cache.set(i, mul(ecl(A.HelioVector("Earth", t)), AU));
    }
    return cache.get(i);
  };
  const blend = (a, b, t) => sum(mul(a, 1 - t), mul(b, t));
  const start = (date - J) / step - n / 2,
    base = floor(start),
    f = start - base;
  const path = Array.from({ length: n + 2 }, (_, j) => at(base + j));
  path[0] = blend(path[0], path[1], f);
  path[n + 1] = blend(path[n], path[n + 1], f);
  // Fade the outgoing and incoming samples at the open ends of the path.
  const marks = [];
  for (let j = 1; j <= n; j++) {
    if ((base + j) % 20 === 0) {
      marks.push({
        point: path[j],
        opacity: Math.min(1, (j - f) / 4, (n - j + f) / 4),
      });
    }
  }
  return { path, marks };
}

// Place the reference ticks at fixed J2000 longitudes on the moving plane.
export function ringPoint(e, angle) {
  const x = cos(angle),
    y = sin(angle);
  return unit([x, y, -(e[0] * x + e[1] * y) / e[2]]);
}

// IAU rotational elements. W rotates from the ascending node on the
// J2000 equator to the lunar prime meridian, around the north pole.
export function lunarFrame(date) {
  const axis = A.RotationAxis("Moon", date);
  const pole = unit(ecl(axis.north));
  const node = unit(cross(ecl(new A.Vector(0, 0, 1, axis.north.t)), pole));
  const zero = mix(node, cross(pole, node), mod(axis.spin) * D);
  return { pole, zero, east: cross(pole, zero) };
}
export function lunarCoordinates(frame, direction) {
  return {
    lon: atan2(dot(direction, frame.east), dot(direction, frame.zero)) / D,
    lat: Math.asin(clamp(dot(direction, frame.pole), -1, 1)) / D,
  };
}
export function lunarPoint(frame, lat, lon) {
  return mix(mix(frame.zero, frame.east, lon * D), frame.pole, lat * D);
}

// Rotate the sky about the line of sight so the site's zenith points up.
export function lunarRoll(camera) {
  if (!camera.zenith) return 0;
  const right = [-sin(camera.az), cos(camera.az), 0];
  const up = cross(camera.front, right);
  const x = dot(camera.zenith, right),
    y = dot(camera.zenith, up);
  return Math.hypot(x, y) < 1e-8 ? 0 : atan2(x, y);
}

// Approximate circular shadow cones across the Moon. Distances in km.
// The cone axis points from the Sun through Earth's center.
export function earthShadow(sys) {
  const axis = unit(sys.earth);
  const d = dot(axis, sys.moon) * AU;
  if (d <= 0) return null;
  const lateral = sum(mul(sys.moon, AU), mul(axis, -d));
  const f = d / (mag(sys.earth) * AU);
  const earth = 6371 * (1 + f),
    sun = 695700 * f,
    radius = 1737.4;
  const offset = mag(lateral),
    umbra = earth - sun,
    penumbra = earth + sun;
  if (offset > penumbra + radius) return null;
  const kind =
    offset + radius <= umbra
      ? "Total"
      : offset - radius < umbra
        ? "Partial"
        : "Penumbral";
  return { axis, lateral, earth, sun, umbra, penumbra, kind };
}

// Visible area fraction of the solar disk from a surface point in the shadow.
export function sunlight(shadow, distance) {
  const { earth: r, sun: s, umbra, penumbra } = shadow;
  if (distance <= umbra) return 0;
  if (distance >= penumbra) return 1;
  const x = (distance * distance + s * s - r * r) / (2 * distance);
  const overlap =
    s * s * acos(clamp(x / s, -1, 1)) +
    r * r * acos(clamp((distance - x) / r, -1, 1)) -
    distance * sqrt(Math.max(0, s * s - x * x));
  return clamp(1 - overlap / (Math.PI * s * s), 0, 1);
}

import nearDeltas from "./near-deltas.json" with { type: "json" };
import farDeltas from "./tilt-deltas.json" with { type: "json" };
export const solstice = epoch(Date.UTC(2026, 11, 21, 20, 50));
// Compare actual grid epochs only. Independent series are never pooled.
export function agreement(year) {
  const near = year >= 1000 && year <= 3000;
  const values = near ? nearDeltas : farDeltas,
    step = near ? 10 : 1000;
  const first = Math.round((solstice - 2000) / step);
  const last = Math.round((year - 2000) / step);
  const mid = (values.length - 1) / 2;
  const window = values.slice(
    mid + Math.min(first, last),
    mid + Math.max(first, last) + 1,
  );
  const mean = window.reduce((a, b) => a + b, 0) / window.length;
  return {
    near,
    grid: 2000 + last * step,
    count: window.length,
    delta: values[mid + last],
    peak: Math.max(...window.map(Math.abs)),
    sigma:
      window.length < 2
        ? null
        : Math.sqrt(
            window.reduce((a, b) => a + (b - mean) ** 2, 0) / window.length,
          ),
  };
}
