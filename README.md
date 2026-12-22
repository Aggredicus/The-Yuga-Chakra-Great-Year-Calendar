# The Yuga Chakra · Great Year Calendar

[Open the calendar](https://aggredicus.github.io/The-Yuga-Chakra-Great-Year-Calendar/) · [Deployment and tests](https://github.com/Aggredicus/The-Yuga-Chakra-Great-Year-Calendar/actions/workflows/pages.yml)

Explore Earth's rotation, the changing direction of its axis and the Sun and Moon in a 3D coordinate system. Compare your own instrument readings with predictions. All calculations run on your device. The built HTML works offline.

## Try it

- **Great Year** opens first. The large gold marker follows the mean March equinox. The twelve small dots mark fixed J2000 longitudes projected onto the moving ecliptic. They are angular references, independent of the selected age convention.
- **Moon** tracks the surface location set under **Observe**, with ecliptic north up by default. Choose **Local sky** for the upright view at your location or **Lunar north up** for a map comparison. Use **Show landmarks** to identify features, or select one by name. Drag or choose Top view for a free camera. **View from Earth** restores tracking and resets zoom while keeping the simulation time and playback speed. To check a particular instant, open Moon, set UTC under Observe, then press **Show this instant in 3D**. A below-horizon indication means the simulation is showing the geometry through Earth.
- The lit percentage in Moon uses the angle between Moon-to-Sun and Moon-to-observer directions at the displayed time. It stays tied to the observer in free view. Other views give the geocentric value. The percentage describes geometric phase even during eclipses. Use **See the March 2026 lunar eclipse** to inspect the shadow, then play or reverse at ten simulated minutes per second.

- Drag Earth to rotate the camera. Switch between the WGS84 shape and 35× exaggeration of the polar flattening. The exaggeration only affects the drawing.
- Inspect Lunar orbit and Solar orbit with the same scale for radii and distances. Solar orbit dots mark equal time intervals anchored at J2000 and fade at the ends of the sampled year. Turn off the marker rings to see how small the bodies are. The 3D view projects orthographically onto your screen.
- In **Lunar orbit**, the Moon follows the ephemeris. Its closed guide is an instantaneous (osculating) ellipse computed from the Moon’s geocentric position and velocity and the combined Earth–Moon gravitational parameter. Perturbations change this ellipse over time. **Guides** shows dots every 30° of J2000 ecliptic longitude and a dashed line through Earth joining the [lunar nodes](https://eclipse.gsfc.nasa.gov/SEhelp/moonorbit.html). At ▲ North the Moon crosses the fixed J2000 ecliptic from south to north. At ▼ South it crosses from north to south.
- In Great Year, play a millennium per second or step 30° and compare your starting inclination with the tilt one full turn later. The pole follows the Vondrák model. Daily spin phase and light are fixed in this view so rapid rotation cannot masquerade as a change in pole direction.
- Choose a sky coordinate system. The default IAU regions are unequal. For equal 30° sectors use Spica at 180°, Aldebaran at 45°, Lahiri or Fagan–Bradley. The latter two propagate mean J2000 offsets, approximating those conventions. Changing the zero point changes age boundaries without changing measured star directions.
- The gravity plot shows short-term angular velocity of the spin direction due to two torques on an idealized oblate Earth. Its curves are **diagnostics**. The app does not integrate them to derive the Great Year or model core, tides and mantle coupling.
- Yuga comparisons include the classical calendar, a short clock anchored at 500 CE and a separate angle-based experiment. These interpretations are independent of the sky measurements.

## Reproduce a sight

Choose **Observe → Lookout example**. For 2026-12-22 00:00 UTC near Grand Rapids, use 42.97693° N, 85.66812° W, 240 m. A Skyfield / JPL DE421 comparison at 1°C and 990 hPa gives Aldebaran near 94.823° true azimuth and 29.799° apparent altitude. Capella is near 59.019° and 38.624°. Their refracted separation is about 30.678°. These are modeled predictions, not eyewitness measurements.

1. Choose a seasonal event, then adjust UTC to the actual time of observation. Sun and star visibility depends on location, twilight, terrain and weather. Confirm site hours.
2. Level the theodolite. Use a surveyed north reference or correct for the displayed Polaris azimuth at the exact time you orient the instrument. Zenith distance is 90° minus altitude.
3. With a sextant use the full index-corrected angle between Aldebaran and Capella when both are visible. For solar checks use a vertical stick on level ground. Never point unfiltered optics at the Sun.
4. Enter decimal degrees and save each comparison as JSON. The file contains your site coordinates. It stays local unless you share it.

## Build and verification

Use Python 3.12 and a current Node.js release. From the repository root run

```sh
python -m pip install -r requirements.txt
npm ci
python tables.py
node test.mjs
node build.mjs
```

Lunar checks use the [December 2026 USNO phases](https://aa.usno.navy.mil/calculated/moon/phases?year=2026) and five Skyfield / JPL DE421 reference points from the Lookout example. To reproduce the latter, use the WGS84 observer plus Earth, observe the Moon at the stated UTC, apply apparent corrections, then use `fraction_illuminated(sun)` and `altaz()` without refraction. Tests allow 0.01 percentage point and 0.01° respectively. Tests check both orbit guides across former refresh boundaries and after long time jumps. Daily samples in 2026 check lunar closure and alignment. Separate searches for sign changes in the ephemeris latitude check both nodes at the crossings in the same J2000 frame.

Open `dist/index.html`. GitHub Actions builds on pushes to main and pull requests. Only main publishes to Pages. The generated tables and bundle are build outputs. Tests include all four [2026 USNO seasons](https://aa.usno.navy.mil/calculated/seasons?dst=false&submit=Get+Data&tz=0&tz_label=true&tz_sign=1&year=2026) within two minutes, selected Lookout predictions within 0.02°, the mean Pisces–Aquarius crossing around 2597, pole orthogonality, and torque symmetry and distance dependence. These tolerances are regression checks for those cases, not general uncertainty guarantees.

## Methods and credits

- [Astronomy Engine](https://github.com/cosinekitty/astronomy) provides modern coordinates, sidereal time, phases, seasonal events and standard refraction. App range 1900–2100. UTC approximates UT1. No real-time Earth orientation corrections or local weather data.
- [ERFA](https://github.com/liberfa/erfa/blob/master/src/ltpequ.c) computes Vondrák et al. (2011, corrected 2012) equator and orbit poles. Fixed J2000 ecliptic, 10-year samples with cubic interpolation. The long-term range is Julian epoch −198000 to +202000. Ages use mean equinox crossings of [Roman's B1875 regions](https://cdsarc.cds.unistra.fr/viz-bin/Cat?VI/42) via Astropy, or selected zodiac conventions. Bright-star vectors use approximate J2000 positions and linear proper motion. Stellar anchors become less reliable in deep time.
- [Forced precession](https://farside.ph.utexas.edu/teaching/celestial/Celestial/node148.html), [JPL satellite constants](https://ssd.jpl.nasa.gov/sats/phys_par/sep.html), [IAU nominal radii](https://www.iau.org/common/Uploaded%20files/IAUGA2015-Resolution-B3-recommended-nominal-conversion.pdf) and [sidereal conventions](https://www.astro.com/swisseph/swisseph3.htm).
- Natural Earth via world-atlas and topojson-client. Clouds and stars are decorative. Background stars are not a finder chart.
- Project license in [LICENSE](LICENSE). The browser bundle includes dependency notices.

## Lunar surface and alignment

The Moon uses [NASA Goddard Scientific Visualization Studio’s CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/) by Ernie Wright, from LRO, LROC (Arizona State University) and LOLA. Both maps are centered on longitude zero, increasing east to the right. The offline bundle embeds the derivatives. Reproduce them with ImageMagick 6 Q16 using the 2019 source TIFFs.

```sh
convert lroc_color_poles_4k.tif -resize 2560x1280 -sampling-factor 4:2:0 -quality 90 moon.jpg
convert ldem_16_uint.tif -resize 2560x1280 -level 0,40000 -quality 96 moon-height.jpg
```

- Astronomy Engine's IAU lunar pole and rotation angle orient the map in space. Projecting the Moon-to-Earth vector onto that rotating frame gives libration. The observing site includes Earth rotation and parallax. Local sky puts your zenith at the top and becomes ill-defined at the exact zenith or nadir. The simulation continues below the horizon.
- The [IAU/USGS Gazetteer](https://planetarynames.wr.usgs.gov/) supplies feature centers. Labels are hidden beyond the camera limb. Location and day/night descriptions refer to the selected Earth observer. The DEM is scaled to ±10 km and quantized for relief shading on a 1737.4 km sphere. Limb topography, long cast shadows, refraction and light travel time are omitted.
- Earth’s shadow in Moon view uses the Sun and Earth vectors, an idealized 6371 km spherical Earth and solar disk overlap across a common lunar distance plane. Copper tones are illustrative. Use [NASA eclipse predictions](https://science.nasa.gov/svs/march-3-2026-total-lunar-eclipse-shadow-view/) for contact times. Solar eclipses are outside this rendering.
- For independent orientation checks use [JPL DE421](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/) with the [Moon frame kernel](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/fk/satellites/moon_080317.tf). In Skyfield rotate the simultaneous geometric vectors from the Moon to Earth's center, the Lookout observer and the Sun into MOON_ME_DE421. Compare their longitude and latitude and the roll of lunar north clockwise from projected zenith. Across 1,460 samples every six hours in 2026 starting January 1 at 00:00 UTC, the largest coordinate difference was 0.0042° and the largest roll difference was 0.0050° (rounded). These are sampled differences. Seven fixtures and five eclipse checks run in CI.

## Deep time and uncertainty

The calendar spans J−198000 through J202000, the ±200,000 Julian years around J2000 supported by the long-term model. Elapsed years use the December 21, 2026 solstice at 20:50 UTC rounded to the minute. Modern orbit, Moon and observing controls remain limited to 1900–2100.

The tilt comparison uses mean obliquity derived from the angle between ERFA’s equatorial and ecliptic poles. Between J1000 and J3000 it compares with IAU 2006 every 10 years. Outside that range it compares with [Laskar et al. 2004](https://www.aanda.org/articles/aa/pdf/2004/46/aa1335.pdf) every millennium. Each series starts at the grid point nearest the reference solstice and ends at the point nearest the chosen epoch. The panel switches series at the boundaries. Their statistics are separate and may change abruptly.

For signed Vondrák minus comparison differences, the gap is the absolute endpoint value, ± reports the largest sampled absolute difference in either direction from the reference along the selected path, and σ is the population standard deviation about the sample mean. Samples are correlated. Shared model inputs can suppress discrepancies. These values describe agreement only. There is no calibrated probability coverage or justified conversion to an age date interval. See [Vondrák et al., section 6.5](https://www.aanda.org/articles/aa/pdf/2011/10/aa17274-11.pdf).

To reproduce tilt-deltas.json, read the [palinsol 1.0 LA04 data](https://github.com/cran/palinsol/blob/master/data/LA04.rda), combine la04past and la04future, and use integer time k from −200 through 200, in millennia from J2000. At y = 2000 + 1000 k take acos(ltpecl(y) · ltpequ(y)) minus eps in radians. Convert to arcseconds and round to five decimal places. This tests the pole-derived angle used here, distinct from a separately fitted obliquity series.
