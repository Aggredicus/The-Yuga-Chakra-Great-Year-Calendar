import { shadeLunarPixel, landmarks } from "./lunar.js";
import {
  orbitGuide,
  ringPoint,
  D,
  T,
  AU,
  mod,
  dot,
  cross,
  unit,
  sum,
  mul,
  mix,
  mag,
  clamp,
  model,
} from "./sky.mjs";
import { feature } from "topojson-client";
import atlas from "world-atlas/land-50m.json";
const { sin, cos, sqrt, floor, abs, atan2, asin } = Math;
const canvas = () => document.createElement("canvas");
let seed = 7289;
function rng() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
function surface() {
  const map = canvas(),
    w = (map.width = 1440),
    h = (map.height = 720),
    g = map.getContext("2d");
  g.fillStyle = "#fff";
  for (const group of feature(atlas, atlas.objects.land).features) {
    for (const poly of group.geometry.coordinates) {
      g.beginPath();
      for (const ring of poly) {
        g.moveTo((180 + ring[0][0]) * 4, (90 - ring[0][1]) * 4);
        for (let [x, y] of ring) g.lineTo((180 + x) * 4, (90 - y) * 4);
        g.closePath();
      }
      g.fill("evenodd");
    }
  }
  let img = g.getImageData(0, 0, w, h).data;
  let field = new Float32Array(w * h);
  for (let size of [8, 16, 32, 64, 128, 256, 512]) {
    let dots = Float32Array.from(
      { length: size * (size + 1) },
      () => rng() - 0.5,
    );
    let gain = Math.pow(8 / size, 0.35);
    for (let j = 0; j < h; j++) {
      let y = (j * size) / h,
        b = floor(y) * size,
        v = y % 1;
      for (let i = 0; i < w; i++) {
        let x = (i * size) / w,
          a = floor(x),
          c = (a + 1) % size,
          u = x % 1;
        field[j * w + i] +=
          gain *
          ((1 - v) * ((1 - u) * dots[b + a] + u * dots[b + c]) +
            v * ((1 - u) * dots[b + size + a] + u * dots[b + size + c]));
      }
    }
  }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let n = j * w + i,
        z = 4 * n,
        lat = abs(j - 360) / 4,
        r = field[n],
        l = img[z + 3] > 80;
      let dry = clamp(1 - abs(lat - 26) / 12 + r * 0.8, 0, 1),
        ice = clamp((lat - 68 + r * 9) / 9, 0, 1);
      let t = clamp(
        (field[j * w + ((i + 500 + floor(35 * sin(j / 27) + r * 14) + w) % w)] -
          0.18) *
          1.6,
        0,
        0.94,
      );
      let f = l ? 0.95 + 0.48 * r : 1 + r * 0.4;
      img[z] =
        (l ? 65 + 129 * dry : 10) * f * (1 - t) * (1 - ice) +
        220 * (ice + t - ice * t);
      img[z + 1] =
        (l ? 135 + 37 * dry : 78) * f * (1 - t) * (1 - ice) +
        237 * (ice + t - ice * t);
      img[z + 2] =
        (l ? 107 + 5 * dry : 146) * f * (1 - t) * (1 - ice) +
        250 * (ice + t - ice * t);
    }
  return img;
}
const pixels = surface(),
  stars = Array.from({ length: 1400 }, () => [
    rng(),
    rng(),
    rng() ** 4 * 1.25 + 0.14,
    rng(),
  ]);
const globe = canvas(),
  gc = globe.getContext("2d");
let buf;
// Orthographic ray intersection with an oblate spheroid in camera space.
function sphere(ctx, rad, P, X, L, k, lunar, moving) {
  let N = Math.max(16, Math.min(moving ? 340 : 680, Math.ceil(rad * 3)));
  if (globe.width !== N || !buf) {
    globe.width = globe.height = N;
    buf = gc.createImageData(N, N);
  }
  const terrainStep = Math.max(1, Math.round(2560 / (Math.PI * N)));
  let data = buf.data,
    Y = cross(P, X),
    E = cross(L, P),
    f = 1 / (k * k) - 1,
    a = 1 + f * P[2] * P[2];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      let x = (2 * i + 1) / N - 1,
        y = 1 - (2 * j + 1) / N,
        h = x * P[0] + y * P[1],
        b = f * h * P[2],
        det = b * b - a * (x * x + y * y + f * h * h - 1),
        t = 4 * (j * N + i);
      if (det <= 0) {
        data[t + 3] = 0;
        continue;
      }
      let z = (sqrt(det) - b) / a,
        u = h + z * P[2],
        nx = x + f * u * P[0],
        ny = y + f * u * P[1],
        nz = z + f * u * P[2];
      let il = 1 / sqrt(nx * nx + ny * ny + nz * nz),
        light = (nx * L[0] + ny * L[1] + nz * L[2]) * il;
      let lon = atan2(
        x * Y[0] + y * Y[1] + z * Y[2],
        x * X[0] + y * X[1] + z * X[2],
      );
      if (lunar) {
        shadeLunarPixel(
          data,
          t,
          lon,
          u,
          x,
          y,
          z,
          light,
          P,
          L,
          E,
          lunar.shadow,
          terrainStep,
        );
      } else {
        let m =
          4 *
          (clamp(
            floor(360 - (asin(clamp(u / k, -1, 1)) * 720) / Math.PI),
            0,
            719,
          ) *
            1440 +
            (floor(720 + (lon * 720) / Math.PI) % 1440));
        let lit = 0.095 + 1.08 * sqrt(Math.max(0, light)),
          rim = (1 - nz * il) ** 3 * (0.38 + 0.62 * lit);
        data[t] = pixels[m] * lit + rim * 90 + 3;
        data[t + 1] = pixels[m + 1] * lit + rim * 178 + 8;
        data[t + 2] = pixels[m + 2] * lit + rim * 245 + 18;
      }
      data[t + 3] = 255;
    }
  gc.putImageData(buf, 0, 0);
  ctx.drawImage(globe, -rad, -rad, 2 * rad, 2 * rad);
}
const polePath = Array.from(
  { length: 4001 },
  (_, i) => model(-198000 + 100 * i).p,
);
export function draw(
  cv,
  view,
  sys,
  s,
  date,
  az,
  el,
  zoom,
  big,
  moving,
  grid,
  moonCamera,
) {
  let g = cv.getContext("2d"),
    w = cv.clientWidth,
    h = cv.clientHeight,
    dpr = Math.min(2, devicePixelRatio);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  for (let [x, y, r, o] of stars) {
    g.fillStyle = "rgba(202,220,255," + (0.1 + 0.68 * o) + ")";
    g.fillRect(x * w, y * h, r, r);
  }
  const baseRight = [-sin(az), cos(az), 0],
    baseUp = [-sin(el) * cos(az), -sin(el) * sin(az), cos(el)],
    front = cross(baseRight, baseUp),
    roll = moonCamera?.roll || 0,
    right = mix(baseRight, baseUp, -roll),
    up = mix(baseUp, baseRight, roll);
  const proj = (v) => [dot(v, right), dot(v, up), dot(v, front)],
    size = Math.min(w, h) * zoom;
  const pos = (v, f) => [dot(v, right) * f, -dot(v, up) * f];
  const teal = "#73eed5",
    gold = "#ffd082",
    lilac = "#beacff";
  function line(pts, color, n = 1, dash = [], closed = false) {
    g.beginPath();
    for (let [x, y] of pts) g.lineTo(x, y);
    if (closed) g.closePath();
    g.strokeStyle = color;
    g.lineWidth = n;
    g.setLineDash(dash);
    g.stroke();
    g.setLineDash([]);
  }
  function circle([x, y], r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, T);
    g.fill();
  }
  function glow([x, y], r, c) {
    let grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, c);
    grad.addColorStop(1, "transparent");
    circle([x, y], r, grad);
  }
  function tag([x, y], str, c) {
    g.fillStyle = c;
    g.font = "12px system-ui";
    g.textAlign = x > w * 0.31 ? "right" : "left";
    g.fillText(str, x + (x > w * 0.31 ? -9 : 9), y + 4);
  }
  let deep = view === 3,
    lunar = view === 1,
    solar = view === 2;
  g.translate(w / 2, h * (deep ? 0.58 : 0.5));
  let R = size * (deep ? 0.207 : 0.325),
    p = deep ? s.p : sys.pole,
    X = deep ? s.q : sys.zero,
    L = deep ? unit([0.9, -0.5, 0.4]) : unit(mul(sys.earth, -1)),
    k = 1 - (1 - 6356.752314 / 6378.137) * (big ? 35 : 1);
  if (lunar || solar) {
    const scale = (size * 0.407) / (solar ? AU : 421000);
    const { path, marks } = lunar ? sys.orbit : orbitGuide(date, true);
    let earth = solar ? pos(sys.earth, scale * AU) : [0, 0],
      moon = pos(solar ? sum(sys.earth, sys.moon) : sys.moon, scale * AU);
    line(
      path.map((v) => pos(v, scale)),
      "#a5c6e7a0",
      1.25,
      [],
      lunar,
    );
    if (grid)
      for (const { point, opacity } of marks)
        circle(pos(point, scale), 2, "rgba(229,230,240," + opacity * 0.6 + ")");
    if (solar) {
      glow([0, 0], size * 0.21, "#ff963466");
      glow([0, 0], size * 0.06, "#ffca5f");
      circle([0, 0], 695700 * scale, "#fffce4");
      tag([0, 0], "Sun", gold);
    } else if (grid) {
      const north = pos(sys.orbit.ascending, scale);
      const south = pos(sys.orbit.descending, scale);
      const sun = pos(L, size * 0.29);
      line([south, north], "#8abed687", 1, [5, 5]);
      line([[0, 0], pos(L, size * 0.36)], "#ffc57577", 1, [3, 5]);
      tag(sun, "To Sun", gold);
      // Offset the captions from the orbit so a Moon at a node stays legible.
      function node([x, y], sign, label, color) {
        if (Math.abs(x) > w / 2 + 5 || Math.abs(y) > h / 2 + 5) return;
        g.beginPath();
        g.moveTo(x, y - 6 * sign);
        g.lineTo(x - 5, y + 4 * sign);
        g.lineTo(x + 5, y + 4 * sign);
        g.closePath();
        g.fillStyle = color;
        g.strokeStyle = "#071421";
        g.lineWidth = 2;
        g.stroke();
        g.fill();
        const tx = clamp(x, -w / 2 + 38, w / 2 - 38);
        const candidates = [
          -sign * 19,
          sign * 19,
          -sign * 38,
          sign * 38,
          -sign * 57,
        ];
        const ty = candidates
          .map((d) => y + d)
          .find(
            (t) =>
              t > -h / 2 + 10 &&
              t < h / 2 - 49 &&
              [earth, moon, sun].every(
                ([a, b]) => Math.abs(a - tx) > 80 || Math.abs(b - t) > 16,
              ),
          );
        if (ty === undefined) return;
        g.font = "600 11px system-ui";
        g.textAlign = "center";
        g.lineWidth = 3;
        g.strokeText(label, tx, ty + 4);
        g.fillText(label, tx, ty + 4);
      }
      node(north, 1, "North", "#91dccf");
      node(south, -1, "South", "#ffbd91");
    }
    for (let [pt, rad, color, name] of [
      [earth, 6378.137, teal, "Earth"],
      [moon, 1737.4, lilac, "Moon"],
    ]) {
      circle(pt, rad * scale, color);
      if (solar && name === "Moon") continue;
      if (grid) {
        glow(pt, 17, color + "77");
        g.beginPath();
        g.arc(...pt, 7, 0, T);
        g.strokeStyle = color;
        g.stroke();
        tag(pt, name, color);
      }
    }
    return;
  }
  if (view === 4) {
    const { frame, shadow } = moonCamera;
    sphere(
      g,
      R,
      proj(frame.pole),
      proj(frame.zero),
      proj(moonCamera.light),
      1,
      {
        shadow: shadow && {
          ...shadow,
          axis: proj(shadow.axis),
          lateral: proj(shadow.lateral),
        },
      },
      moving,
    );
    landmarks(g, moonCamera, proj, R, w, h);
    return;
  }
  // Draw the far half before the globe, then the near half over it.
  let ring;
  function drawRing(near) {
    const r = R * 2.1;
    let arc = [];
    for (let i = 0; i < 360; i++) {
      if (dot(ring[i], front) >= 0 !== near) {
        if (arc.length) line(arc, "#ffda9277", 1.2);
        arc = [];
        continue;
      }
      if (!arc.length) arc.push(pos(ring[i], r));
      arc.push(pos(ring[i + 1], r));
      if (grid && i % 30 === 0) circle(pos(ring[i], r), 2, gold);
    }
    if (arc.length) line(arc, "#ffda9277", 1.2);
    if (dot(s.q, front) >= 0 === near) {
      line([pos(s.q, near ? R : 0), pos(s.q, r)], gold, 1.6);
      circle(pos(s.q, r), 4, gold);
    }
  }
  if (deep) {
    line(
      polePath.map((a) => pos(a, R * 2.16)),
      lilac,
      1,
      [2, 4],
    );
    ring = Array.from({ length: 361 }, (_, i) => ringPoint(s.e, i * D));
    drawRing(false);
  }
  let end = pos(p, R * (deep ? 2.16 : 1.37));
  if (grid || deep) line([pos(p, -R * 1.31), end], teal, 1.5);
  glow([0, 0], R * 1.31, "#318ae885");
  sphere(g, R, proj(p), proj(X), proj(L), k, false, moving);
  if (deep) drawRing(true);
  if (grid || deep) {
    if (dot(p, front) > 0) line([pos(p, R * k), end], teal, 1.5);
    circle(end, 3, teal);
    if (!deep) tag(end, "N", teal);
    let equator = Array.from({ length: 181 }, (_, i) =>
      mix(X, cross(p, X), i * 2 * D),
    );
    for (let i = 1; i <= 180; i++)
      if (dot(equator[i], front) >= 0)
        line([pos(equator[i - 1], R), pos(equator[i], R)], "#ffcd7da0", 1.2);
  }
}
