import {
  orbitGuide,
  torque,
  agreement,
  solstice,
  moonView,
  lunarCoordinates,
  lunarPoint,
  lunarRoll,
  A,
  AU,
  day,
  epoch,
  dateOf,
  system,
  model,
  skyName,
  lookup,
  names,
  yuga,
  y0,
  offsets,
  observe,
  separation,
  D,
  mod,
  clamp,
  dot,
  cross,
  mag,
} from "./sky.mjs";
import { prepareMaps, features } from "./lunar.js";
import { draw } from "./render.js";
const $ = (id) => document.getElementById(id),
  on = (id, f) => ($(id).onclick = f),
  txt = (id, v) => ($(id).textContent = v),
  angle = (v) => v.toFixed(3) + "°",
  int = (x) => Math.round(x).toLocaleString("en-US"),
  iso = (d) => d.toISOString().slice(0, 19),
  number = (id) => ($(id).value === "" ? NaN : +$(id).value);
const min = Date.UTC(1900, 0),
  max = Date.UTC(2101, 0) - 1;
let ms = Date.now(),
  y = epoch(ms),
  view = 3,
  tracking = false,
  roll = 0,
  run = 0,
  az,
  el,
  zoom,
  big = false,
  grid = true,
  frame = 0,
  drag,
  prev = 0,
  notice = "";
const deep = () => view === 3;
function stats(id, list) {
  $(id).innerHTML = list
    .map(
      ([a, b]) =>
        '<div class="row"><span>' + a + "</span><b>" + b + "</b></div>",
    )
    .join("");
}
function age(t, s = model(t)) {
  if (frame === 0) return lookup[skyName(s.q)] || skyName(s.q);
  return names[Math.floor(mod(-offsets(t, s)[frame]) / 30) % 12];
}
function jumpAge(dir) {
  if (frame === 5) return;
  let base = age(y),
    a = y,
    b = y;
  do {
    a = b;
    b = clamp(a + dir * 10, -198000, 202000);
    if (a === b) {
      txt("legend", "No crossing within the displayed range.");
      return;
    }
  } while (age(b) === base);
  for (let j = 0; j < 30; j++) {
    let c = 0.5 * (a + b);
    if (age(c) === base) a = c;
    else b = c;
  }
  y = clamp(b + dir * 0.002, -198000, 202000);
  select(3);
}
let chartStart = NaN,
  chartEnd = 0;
function forces(sys) {
  $("physics").hidden = !sys;
  if (!sys) return;
  let v = torque(sys),
    colors = ["#ffd082", "#beacff", "#73eed5"];
  $("forces").innerHTML = ["Sun", "Moon", "Combined"]
    .map(
      (name, i) =>
        '<span style="color:' +
        colors[i] +
        '">' +
        name +
        " " +
        v[i].toFixed(4) +
        "″/day</span>",
    )
    .join("");
  const start = clamp(
    Math.floor(ms / day) * day - 30 * day,
    min,
    max - 60 * day,
  );
  if (
    start !== chartStart &&
    (!run ||
      !Number.isFinite(chartStart) ||
      ms < chartStart + day ||
      ms > chartEnd - day)
  ) {
    chartStart = start;
    chartEnd = start + 60 * day;
    let rows = Array.from({ length: 241 }, (_, i) =>
      torque(system(new Date(start + (i * day) / 4))),
    );
    let h = 122 / Math.max(...rows.flat());
    $("wave").innerHTML =
      colors
        .map(
          (c, i) =>
            '<polyline fill="none" vector-effect="non-scaling-stroke" stroke="' +
            c +
            '" stroke-width="1.6" points="' +
            rows.map((r, j) => j * 3.75 + "," + (126 - r[i] * h)).join(" ") +
            '"/>',
        )
        .join("") +
      '<line id="cursor" stroke="white" stroke-dasharray="4 4" y1="0" y2="128" />';
  }
  let x = ((ms - chartStart) / day) * 15;
  for (let id of ["x1", "x2"]) $("cursor").setAttribute(id, x);
  $("ticks").innerHTML = [chartStart, ms, chartEnd]
    .map((t) => "<span>" + iso(new Date(t)).slice(0, 10) + "</span>")
    .join("");
}
$("wave").onclick = (e) => {
  const r = $("wave").getBoundingClientRect();
  ms = chartStart + clamp((e.clientX - r.left) / r.width, 0, 1) * 60 * day;
  y = epoch(ms);
  run = 0;
  redraw();
};
function advance(step) {
  const initial = model(y).ph;
  let a = y,
    b = y,
    total = 0,
    prior = initial;
  while (b < 202000 && total < step) {
    a = b;
    b = Math.min(b + 100, 202000);
    let here = model(b).ph;
    total += mod(here - prior);
    prior = here;
  }
  if (total < step) {
    txt("legend", "That step goes beyond the displayed range.");
    return;
  }
  for (let i = 0; i < 35; i++) {
    let mid = (a + b) / 2;
    if (mod(model(mid).ph - initial - step + 180) < 180) a = mid;
    else b = mid;
  }
  y = b;
  select(3);
}
on("thirty", () => advance(30));
on("turn", () => advance(360));
function sunPosition(sys, s, off) {
  if (frame === 5) return [];
  const r = sys.earth.map((x) => -x / mag(sys.earth));
  if (frame === 0) return [["Sun · IAU", lookup[skyName(r)] || skyName(r)]];
  const v = mod(Math.atan2(dot(r, cross(s.e, s.q)), dot(r, s.q)) / D - off);
  return [["Sun · sidereal", angle(v % 30) + " " + names[Math.floor(v / 30)]]];
}
function site() {
  const lat = number("lat"),
    lon = number("lon"),
    height = number("height");
  return Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180 &&
    height >= -500 &&
    height < 10000
    ? new A.Observer(lat, lon, height)
    : null;
}
for (const [name] of features) $("feature").add(new Option(name, name));
$("feature").onchange = () => {
  zoom = 1;
  redraw();
};
$("orientation").onchange = () => {
  tracking = true;
  redraw();
};
on("eclipse", () => {
  ms = Date.parse("2026-03-03T11:33:00Z");
  y = epoch(ms);
  select(4);
  $("rate").value = "600";
  window.scrollTo(0, 0);
});
function lunarReadings(camera) {
  const { frame, front, toEarth, light, shadow, zenith } = camera;
  const format = ({ lon, lat }) =>
    Math.abs(lon).toFixed(2) +
    "°" +
    (lon < 0 ? "W" : "E") +
    "  " +
    Math.abs(lat).toFixed(2) +
    "°" +
    (lat < 0 ? "S" : "N");
  const location = (v) => format(lunarCoordinates(frame, v));
  stats("lunarStats", [
    ["Earth center", location(toEarth)],
    ...(zenith ? [["Observer", location(front)]] : []),
    ["Sun", location(light)],
    ["Earth’s shadow", shadow ? shadow.kind + " eclipse" : "None"],
  ]);
  const target = features.find(([name]) => name === camera.feature);
  let text = "";
  if (target) {
    const [name, lat, lon] = target;
    const direction = lunarPoint(frame, lat, lon);
    const sight = dot(direction, front);
    const status =
      sight <= 0
        ? "Beyond the limb from Earth"
        : dot(direction, light) <= 0
          ? "Lunar night"
          : shadow
            ? "Check eclipse shadow"
            : "Sunlit";
    text = name + " · " + format({ lat, lon }) + " · " + status;
  }
  txt("landmarkInfo", text);
}
on("solstice", () => {
  y = solstice;
  select(3);
});
function precision() {
  $("confidence").hidden = !deep();
  if (!deep()) return;
  const { near, grid, count, delta, peak, sigma } = agreement(y);
  const fmt = (v) =>
    v === 0
      ? "0″"
      : v < 0.001
        ? Number((v * 1000).toPrecision(3)) + " mas"
        : v < 60
          ? Number(v.toPrecision(3)) + "″"
          : Number((v / 3600).toPrecision(3)) + "°";
  const elapsed = y - solstice;
  stats("precision", [
    [
      "From Dec 2026",
      Math.abs(elapsed) < 0.00001
        ? "Reference"
        : (elapsed > 0 ? "+" : "−") +
          Math.abs(elapsed).toLocaleString("en-US", {
            maximumFractionDigits: 3,
          }) +
          " yr",
    ],
    ["Tilt gap · J" + grid, fmt(Math.abs(delta))],
    ["Peak model gap", "±" + fmt(peak)],
    ["Spread · σ", sigma === null ? "One sample" : fmt(sigma)],
  ]);
  txt(
    "series",
    "Vondrák vs " +
      (near
        ? "IAU 2006 · 10-year grid from J2030. Shared inputs can make gaps tiny."
        : "La2004 · 1,000-year grid from J2000.") +
      " " +
      count +
      (count === 1 ? " sample" : " samples") +
      " through the nearest grid point. Units are degrees, arcseconds (″) or milliarcseconds (mas).",
  );
}
function redraw() {
  precision();
  let s = model(y),
    date = new Date(ms),
    sys = deep() ? null : system(date),
    off = offsets(y, s)[frame],
    a = age(y, s);
  forces(sys);
  const camera = view === 4 ? moonView(sys, date, site()) : null;
  if (camera) {
    if (tracking) {
      az = camera.az;
      el = camera.el;
      const mode = $("orientation").value;
      roll =
        mode === "sky"
          ? lunarRoll(camera)
          : mode === "lunar"
            ? lunarRoll({ ...camera, zenith: camera.frame.pole })
            : 0;
    }
    camera.roll = roll;
    camera.feature = $("feature").value;
    lunarReadings(camera);
  }
  if (view === 1) sys.orbit = orbitGuide(date, false, sys.moon);
  draw(
    $("cv"),
    view,
    sys,
    s,
    date,
    az,
    el,
    zoom,
    big,
    !!run || !!drag,
    grid,
    camera,
  );
  let phase = s.ph,
    rate = mod(model(y + 0.5).ph - model(y - 0.5).ph) * 3600;
  txt(
    "stamp",
    deep()
      ? "J" +
          (Math.floor(y * 100) / 100).toFixed(2) +
          " · " +
          (y < 1 ? 1 - Math.floor(y) + " BCE" : Math.floor(y) + " CE")
      : iso(date).replace("T", " ") + " UTC",
  );
  txt("region", a);
  stats("angles", [
    [
      "March equinox",
      frame === 0
        ? "IAU region"
        : (mod(-off, 30) >= 29.9995
            ? ">29.999°"
            : mod(-off, 30) > 0 && mod(-off, 30) < 0.0005
              ? "<0.001°"
              : angle(mod(-off, 30))) +
          " " +
          a,
    ],
    ["West from J2000", angle(phase)],
    ["Mean obliquity", angle(Math.acos(dot(s.p, s.e)) / D)],
    ["Annual drift", rate.toFixed(2) + "″"],
    ...(frame > 0 && frame < 5 ? [["Mean offset", angle(off)]] : []),
  ]);
  txt(
    "legend",
    [
      "Unequal sky regions. The arrows jump across the next mean equinox boundary.",
      "Equal signs with Spica at 180°.",
      "Equal signs with Aldebaran at 45°.",
      "Equal signs using the Lahiri approximation.",
      "Equal signs using the Fagan–Bradley approximation.",
      "The equinox defines 0° Aries.",
    ][frame],
  );
  $("previous").disabled = $("next").disabled = frame === 5;
  if (sys) {
    let sun = mag(sys.earth),
      moon = mag(sys.moon);
    stats("values", [
      ...(sys.orbit
        ? [
            ["North node · J2000", angle(sys.orbit.longitude)],
            ["South node · J2000", angle(mod(sys.orbit.longitude + 180))],
            ["Orbit inclination", angle(sys.orbit.inclination)],
          ]
        : []),
      ["Sun distance", sun.toFixed(5) + " AU"],
      ["Moon distance", int(moon * AU) + " km"],
      ["Sun · tropical", angle(sys.sun)],
      ...sunPosition(sys, s, off),
      [
        camera?.altitude != null
          ? "Moon phase · site"
          : "Moon lit · geocentric",
        (
          100 *
          (camera?.fraction ?? A.Illumination("Moon", date).phase_fraction)
        ).toFixed(1) + "%",
      ],
      [
        "Tides · Moon / Sun",
        (0.00000003694 * (sun / moon) ** 3).toFixed(2) + "×",
      ],
    ]);
    txt(
      "mass",
      "Relative tidal forcing varies with distance. Earth’s equatorial radius exceeds its polar radius by 21.385 km.",
    );
  } else {
    stats("values", [
      ["Ecliptic pole tilt", angle(Math.acos(s.e[2]) / D)],
      ["30° at current rate", int(108000 / rate) + " yr"],
    ]);
    txt(
      "mass",
      "Violet traces the mean north pole. The gold ray follows the March equinox. Lighting and daily spin phase are held fixed.",
    );
  }
  stats("yugas", [
    ["Traditional", y >= -3101 ? "Kali" : "Dvāpara"],
    ["24,000 years", yuga(mod((y - 500) * 0.015))],
    ["Angular · study", yuga(mod(phase - y0))],
  ]);
  if (document.activeElement !== $("year")) $("year").value = +y.toFixed(3);
  let t = $("scrub");
  if (deep()) {
    t.min = -198000;
    t.max = 202000;
    t.step = 0.01;
    t.value = y;
  } else {
    let yr = date.getUTCFullYear();
    t.min = Date.UTC(yr, 0);
    t.max = Date.UTC(yr + 1, 0) - 1;
    t.step = 1;
    t.value = ms;
  }
  txt(
    "badge",
    zoom.toFixed(1) +
      "×  ·  " +
      (big
        ? "FLATTENING ×35"
        : deep()
          ? "MEAN POLE"
          : view === 4
            ? tracking
              ? "EARTH VIEW"
              : "FREE VIEW"
            : "TRUE SCALE"),
  );
  txt(
    "motion",
    (notice ? notice + " " : "") +
      [
        "Drag to orbit Earth. The mint axis marks north and the gold line marks the equator. The slider spans one calendar year.",
        "The ellipse fits the Moon’s current motion. ▲ North crosses above the J2000 ecliptic, ▼ South crosses below. Dots mark 30° of longitude.",
        "One heliocentric year. Earth and Moon share a marker at this scale. Switch to Lunar orbit to separate them.",
        "The gold ray tracks the March equinox past 30° marks. Drag to inspect the pole over 400,000 years.",
        !tracking
          ? "Free camera. The percentage is Earth’s view. Select View from Earth to resume tracking."
          : camera?.altitude == null
            ? "Earth center · Check the coordinates under Observe to restore the surface view."
            : (100 * camera.fraction).toFixed(1) +
              (camera.shadow
                ? "% phase · " + camera.shadow.kind + " lunar eclipse · "
                : "% lit · ") +
              (camera.altitude < 0
                ? "Below horizon"
                : "Altitude " + camera.altitude.toFixed(1) + "°") +
              " · " +
              ($("orientation").value === "sky"
                ? "Zenith up"
                : $("orientation").selectedOptions[0].text) +
              ". Change location in Observe.",
      ][view],
  );
  txt("play", run === 1 ? "Pause" : "Play");
  txt("back", run === -1 ? "Pause" : "Reverse");
  $("guide").hidden = view === 4;
  txt("guide", grid ? "Guides on" : "Guides off");
  txt("bulge", big ? "True shape" : "Show bulge ×35");
}
function fit() {
  tracking = view === 4;
  az = view === 3 ? -0.96 : -1.2;
  if (view === 0) {
    const [x, y] = system(new Date(ms)).earth;
    az = Math.atan2(-y, -x) + 0.83;
  }
  el = [0.25, 0.96, 0.94, 0.52, 0.02][view];
  zoom = 1;
}
function select(i) {
  run = 0;
  notice = "";
  big = false;
  if (i !== 3) {
    let t = +dateOf(y);
    if (deep() && t >= min && t <= max) ms = t;
    else if (deep())
      notice =
        "Returned to the last modern date. Orbits are limited to 1900–2100.";
    y = epoch(ms);
  }
  view = i;
  fit();
  for (const b of $("tabs").children) {
    const selected = i === +b.dataset.view;
    b.classList.toggle("sel", selected);
    b.setAttribute("aria-pressed", selected);
  }
  $("fromEarth").hidden = i !== 4;
  $("lunarPanel").hidden = $("lunarReadout").hidden = i !== 4;
  $("bulge").hidden = i !== 0 && i !== 3;
  $("guide").hidden = i === 4;
  const rates = deep()
    ? [
        [1, "1 yr/s"],
        [50, "50 yr/s"],
        [250, "250 yr/s"],
        [1000, "1,000 yr/s"],
        [2500, "2,500 yr/s"],
        [10000, "10,000 yr/s"],
      ]
    : [
        [1, "Real time"],
        [600, "10 min/s"],
        [7200, "2 hours/s"],
        [86400, "1 day/s"],
        [259200, "3 days/s"],
        [1728000, "20 days/s"],
      ];
  $("rate").innerHTML = rates
    .map(([r, n]) => '<option value="' + r + '">' + n + "</option>")
    .join("");
  $("rate").selectedIndex = [2, 3, 5, 3, 3][view];
  redraw();
}
for (const b of $("tabs").children) b.onclick = () => select(+b.dataset.view);
on("play", () => {
  run = run === 1 ? 0 : 1;
  prev = performance.now();
  redraw();
});
on("back", () => {
  run = run === -1 ? 0 : -1;
  prev = performance.now();
  redraw();
});
on("now", () => {
  ms = Date.now();
  y = epoch(ms);
  select(view);
});
on("home", () => {
  fit();
  redraw();
});
on("fromEarth", () => {
  notice = "";
  fit();
  redraw();
});
on("top", () => {
  tracking = false;
  roll = 0;
  el = 1.57;
  redraw();
});
for (let [id, n] of [
  ["more", 1.22],
  ["less", 1 / 1.22],
])
  on(id, () => {
    zoom = clamp(zoom * n, 0.55, 2.7);
    redraw();
  });
on("guide", () => {
  grid = !grid;
  redraw();
});
on("bulge", () => {
  big = !big;
  redraw();
});
on("previous", () => jumpAge(-1));
on("next", () => jumpAge(1));
$("frame").onchange = (e) => {
  frame = e.target.selectedIndex;
  redraw();
};
$("scrub").oninput = (e) => {
  run = 0;
  if (deep()) y = +e.target.value;
  else {
    ms = +e.target.value;
    y = epoch(ms);
  }
  redraw();
};
$("year").onchange = (e) => {
  if (e.target.value) {
    y = clamp(+e.target.value, -198000, 202000);
    select(3);
    e.target.value = y;
  }
};
$("year").onkeydown = (e) => {
  if (e.key === "Enter") e.target.blur();
};
let cv = $("cv");
cv.onpointerdown = (e) => {
  drag = [e.clientX, e.clientY, az, el, roll];
  cv.setPointerCapture(e.pointerId);
};
cv.onpointermove = (e) => {
  if (drag) {
    if (tracking && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 4)
      return;
    tracking = false;
    const dx = e.clientX - drag[0],
      dy = e.clientY - drag[1],
      c = Math.cos(drag[4]),
      s = Math.sin(drag[4]);
    az = drag[2] - (c * dx - s * dy) * 0.009;
    el = clamp(drag[3] + (c * dy + s * dx) * 0.009, -1.57, 1.57);
    redraw();
  }
};
cv.onlostpointercapture = () => {
  drag = null;
  redraw();
};
function tick(now) {
  if (run && now - prev > 28) {
    let dt = Math.min((now - prev) / 1000, 0.15) * run * number("rate");
    prev = now;
    if (deep()) {
      y = clamp(y + dt, -198000, 202000);
      if (y === -198000 || y === 202000) run = 0;
    } else {
      ms = clamp(ms + dt * 1000, min, max);
      y = epoch(ms);
      if (ms === max || ms === min) run = 0;
    }
    redraw();
  }
  requestAnimationFrame(tick);
}
window.onresize = redraw;
document.onvisibilitychange = () => {
  if (document.hidden) {
    run = 0;
    redraw();
  }
};
select(3);
prepareMaps().then(
  () => {
    $("textureStatus").hidden = true;
    if (view === 4) redraw();
  },
  () =>
    txt(
      "textureStatus",
      "Lunar map unavailable. Displaying simplified shading.",
    ),
);
requestAnimationFrame(tick);
let record;
function compare() {
  if (!record) return;
  let r = record.rows[$("target").selectedIndex],
    az = number("az"),
    alt = number("alt"),
    sep = number("sep");
  const m = (x) => (x * 60).toFixed(1) + "′";
  record.measured = { target: r.name, az, alt, sep };
  let result = [];
  if (az >= 0 && az <= 360) result.push("Az " + m(mod(az - r.az + 180) - 180));
  if (alt >= -90 && alt <= 90) result.push("Alt " + m(alt - r.alt));
  if (sep >= 0 && sep <= 180) result.push("Pair " + m(sep - record.pair));
  record.residuals = result;
  txt(
    "checks",
    result.length
      ? "Observed − predicted · " + result.join(" · ")
      : "Enter a reading in decimal degrees to see its error in arcminutes.",
  );
}
function update() {
  if (view === 4) redraw();
  let t = new Date($("date").value + "Z"),
    lat = number("lat"),
    lon = number("lon"),
    height = number("height");
  record = null;
  $("save").disabled = $("show").disabled = true;
  for (let id of ["targets", "rise", "checks", "pair", "local"]) txt(id, "");
  if (!(t >= min && t <= max && site())) {
    txt(
      "local",
      "Check date and location. Use 1900–2100 and height −500 to 9999 m.",
    );
    return;
  }
  txt(
    "local",
    "Device time · " +
      t.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "long" }),
  );
  let rows = observe(t, lat, lon, height),
    pair = separation(rows[2], rows[3]);
  record = {
    utc: t.toISOString(),
    lat,
    lon,
    height,
    rows,
    pair,
    model: "Astronomy Engine 2.1.19 • normal refraction • Aldebaran to Capella",
  };
  $("targets").innerHTML = rows
    .map(
      (r) =>
        '<tr class="' +
        (r.alt < 0 ? "dim" : "") +
        '"><td>' +
        r.name +
        "</td>" +
        [r.az, r.alt, 90 - r.alt]
          .map((x) => "<td>" + angle(x) + "</td>")
          .join("") +
        "</tr>",
    )
    .join("");
  if (!$("target").options.length) {
    $("target").innerHTML = rows
      .map((r) => "<option>" + r.name + "</option>")
      .join("");
    $("target").selectedIndex = 2;
  }
  txt(
    "pair",
    "Aldebaran ↔ Capella · " +
      angle(pair) +
      (Math.min(rows[2].alt, rows[3].alt) < 0
        ? " · pair below or crossing the horizon"
        : ""),
  );
  let sun = rows[0];
  let message =
    sun.alt > 2
      ? "1 m stick · shadow " +
        (1 / Math.tan(sun.alt * D)).toFixed(2) +
        " m toward " +
        angle(mod(sun.az + 180))
      : "Sun too low for a reliable shadow check.";
  let obs = new A.Observer(lat, lon, height);
  for (let dir of [1, -1]) {
    let event = A.SearchRiseSet("Sun", obs, dir, t, 1.1);
    if (event)
      message +=
        " · Next " +
        (dir === 1 ? "sunrise " : "sunset ") +
        iso(event.date).slice(5, 16).replace("T", " ") +
        " UTC";
  }
  txt("rise", message);
  $("save").disabled = $("show").disabled = false;
  compare();
}
function seasons() {
  let year = number("sy");
  txt("events", "");
  if (!Number.isInteger(year) || year < 1900 || year > 2100) {
    txt("events", "Enter a year from 1900 to 2100.");
    return;
  }
  let events = A.Seasons(year);
  for (let [key, name] of [
    ["mar_equinox", "March equinox"],
    ["jun_solstice", "June solstice"],
    ["sep_equinox", "Sept. equinox"],
    ["dec_solstice", "Dec. solstice"],
  ]) {
    let t = events[key].date,
      b = document.createElement("button");
    b.innerHTML =
      name + "<b>" + iso(t).slice(5, 16).replace("T", " ") + " UTC</b>";
    b.onclick = () => setDate(t);
    $("events").append(b);
  }
}
function setDate(t) {
  $("date").value = iso(t);
  $("sy").value = t.getUTCFullYear();
  seasons();
  update();
}
$("sy").onchange = seasons;
for (let id of ["date", "lat", "lon", "height"]) $(id).oninput = update;
for (let id of ["az", "alt", "sep", "target"]) $(id).oninput = compare;
on("today", () => setDate(new Date()));
on("match", () => {
  let t = deep() ? dateOf(y) : new Date(ms);
  if (t >= min && t <= max) setDate(t);
  else txt("place", "For field predictions choose an epoch within 1900–2100.");
});
on("sample", () => {
  for (let id of ["lat", "lon", "height"]) $(id).value = $(id).defaultValue;
  setDate(new Date("2026-12-22T00:00:00Z"));
  txt("place", "Lookout Park area · December 21, 2026 at 7 PM EST");
});
on("gps", () => {
  const fail = () =>
    txt("place", "Location unavailable. Enter coordinates manually.");
  if (!navigator.geolocation) return fail();
  navigator.geolocation.getCurrentPosition(
    ({ coords: c }) => {
      $("lat").value = c.latitude.toFixed(6);
      $("lon").value = c.longitude.toFixed(6);
      $("height").value = Math.round(c.altitude ?? 0);
      txt(
        "place",
        "Device coordinates used locally. Check height before observing.",
      );
      update();
    },
    fail,
    { timeout: 12000 },
  );
});
on("show", () => {
  ms = Date.parse(record.utc);
  y = epoch(ms);
  select(view === 4 ? 4 : 0);
  window.scrollTo(0, 0);
});
on("save", () => {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(record, null, 2)], { type: "application/json" }),
  );
  a.download = "Yuga-sight-" + record.utc.slice(0, 10) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
});
setDate(new Date());
