import colorMap from "./moon.jpg";
import heightMap from "./moon-height.jpg";
import { clamp, cross, dot, lunarPoint, sunlight, T } from "./sky.mjs";

// IAU/USGS Gazetteer centers, planetocentric latitude, east longitude.
export const features = [
  ["Tycho", -43.3, -11.22],
  ["Copernicus", 9.62, -20.08],
  ["Mare Crisium", 16.18, 59.1],
  ["Mare Imbrium", 34.72, -14.91],
  ["Mare Tranquillitatis", 8.35, 30.83],
  ["Plato", 51.62, -9.38],
  ["Kepler", 8.12, -38.01],
  ["Mare Orientale", -19.87, -94.67],
  ["Tsiolkovskiy", -20.38, 128.97],
];

const W = 2560,
  H = W / 2;
let color, elevation;
async function decode(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  if (image.naturalWidth !== W || image.naturalHeight !== H)
    throw Error("Lunar map dimensions");
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, W, H).data;
  canvas.width = 0;
  return data;
}
export async function prepareMaps() {
  color = await decode(colorMap);
  const heights = await decode(heightMap);
  elevation = new Uint8Array(W * H);
  for (let i = 0; i < elevation.length; i++) elevation[i] = heights[4 * i];
}

// Relief perturbs the local normal. One height code spans 20/255 km.
// Surface points and the silhouette remain on the 1737.4 km reference sphere.
const slope = 20 / 255 / ((2 * 1737.4 * T) / W);
export function shadeLunarPixel(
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
  shadow,
  step,
) {
  const i = Math.floor((lon / T + 0.5) * W) % W;
  const j = clamp(
    Math.floor((0.5 - Math.asin(clamp(u, -1, 1)) / Math.PI) * H),
    0,
    H - 1,
  );
  const index = j * W + i;
  let incidence = light;
  if (elevation && j >= step && j < H - step && light > -0.12) {
    const cosLat = Math.sqrt(Math.max(0.0004, 1 - u * u));
    // Widen the baseline for foreshortened terrain and small screens.
    const stepX = Math.min(32, Math.round(step / cosLat));
    const eastIndex = index + (i >= W - stepX ? stepX - W : stepX);
    const westIndex = index + (i < stepX ? W - stepX : -stepX);
    const dx =
      (slope * (elevation[eastIndex] - elevation[westIndex])) /
      (stepX * cosLat);
    const dy =
      (slope * (elevation[index - W * step] - elevation[index + W * step])) /
      step;
    const east = (x * E[0] + y * E[1] + z * E[2]) / cosLat;
    const north = (dot(P, L) - u * light) / cosLat;
    incidence =
      (light - dx * east - dy * north) / Math.sqrt(1 + dx * dx + dy * dy);
  }
  let beam = 1;
  if (shadow) {
    const a = shadow.axis,
      b = shadow.lateral;
    const d = x * a[0] + y * a[1] + z * a[2];
    const dx = b[0] + 1737.4 * (x - d * a[0]),
      dy = b[1] + 1737.4 * (y - d * a[1]),
      dz = b[2] + 1737.4 * (z - d * a[2]);
    beam = sunlight(shadow, Math.sqrt(dx * dx + dy * dy + dz * dz));
  }
  // A bounded mix of diffuse and Lommel-Seeliger shading. Fade the
  // topography beyond the terminator to limit false light on the night side.
  const mu = Math.max(0, incidence);
  const brightness =
    1.15 *
    Math.sqrt(0.35 * mu + 0.65 * Math.min(1.35, (2 * mu) / (mu + z + 0.001))) *
    clamp(1 + light / 0.028, 0, 1);
  const shade = 0.085 + brightness * Math.sqrt(beam);
  const copper = (1 - beam) ** 3 * brightness;
  const n = 4 * index;
  data[t] = (color ? color[n] : 155) * (shade + copper * 0.45);
  data[t + 1] = (color ? color[n + 1] : 153) * (shade + copper * 0.115);
  data[t + 2] = (color ? color[n + 2] : 150) * (shade + copper * 0.04);
}

export function landmarks(g, camera, proj, R, w, h) {
  const { frame, feature } = camera;
  if (feature === "none") return;
  const boxes = [];
  const limit = w / 2 - 6;
  const top = -h / 2 + 8,
    bottom = h / 2 - 46;
  g.save();
  g.font = "500 11px system-ui";
  g.textBaseline = "middle";
  for (const [name, lat, lon] of features) {
    if (feature !== "all" && name !== feature) continue;
    const [a, b, c] = proj(lunarPoint(frame, lat, lon));
    const x = a * R,
      y = -b * R;
    if (c <= 0 || Math.abs(x) > limit || y < top || y > bottom) continue;
    const width = g.measureText(name).width + 12;
    const side = x > 0 ? 1 : -1;
    const left = clamp(
      x + (side > 0 ? 19 : -19 - width),
      -limit,
      limit - width,
    );
    const candidates = [-18, 18, -40, 40, -62, 62, -84, 84];
    const cy = candidates
      .map((dy) => y + dy)
      .find(
        (v) =>
          v >= top + 10 &&
          v <= bottom - 10 &&
          boxes.every(
            (box) =>
              Math.abs(v - box.y) > 21 ||
              left > box.right + 2 ||
              left + width < box.left - 2,
          ),
      );
    if (cy === undefined) continue;
    boxes.push({ left, right: left + width, y: cy });
    const tx = clamp(x, left + 5, left + width - 5);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(tx, cy);
    g.lineWidth = 2;
    g.strokeStyle = "#081421ad";
    g.stroke();
    g.lineWidth = 1;
    g.strokeStyle = "#ffdb9c";
    g.stroke();
    g.beginPath();
    g.arc(x, y, 2.7, 0, T);
    g.fillStyle = "#ffdb9c";
    g.fill();
    g.strokeStyle = "#132137";
    g.stroke();
    g.fillStyle = "#071321e6";
    g.beginPath();
    g.roundRect(left, cy - 9, width, 18, 5);
    g.fill();
    g.fillStyle = "#fff0cf";
    g.textAlign = "left";
    g.fillText(name, left + 6, cy);
  }
  g.restore();
}
