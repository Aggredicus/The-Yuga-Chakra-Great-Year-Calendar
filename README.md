# The Yuga Chakra · Great Year Calendar

[Open the calendar](https://aggredicus.github.io/The-Yuga-Chakra-Great-Year-Calendar/) · [Deployment and tests](https://github.com/Aggredicus/The-Yuga-Chakra-Great-Year-Calendar/actions/workflows/pages.yml)

Explore Earth's rotation, the changing direction of its axis and the Sun and Moon in a 3D coordinate system. Compare your own instrument readings with predictions. All calculations run on your device. The built HTML works offline.

## Try it

- **Great Year** opens first. The large gold marker follows the mean March equinox. The twelve small dots mark fixed J2000 longitudes projected onto the moving ecliptic. They are angular references, independent of the selected age convention.
- **Moon** tracks the surface location set under **Observe**, with ecliptic north up. Drag or choose Top view for a free camera. **View from Earth** restores tracking and resets zoom while keeping the simulation time and playback speed. To check a particular instant, open Moon, set UTC under Observe, then press **Show this instant in 3D**. A below-horizon indication means the simulation is showing the geometry through Earth.
- The lit percentage in Moon uses the angle between Moon-to-Sun and Moon-to-observer directions at the displayed time. It stays tied to the observer in free view. Other views give the geocentric value. The renderer uses parallel rays, approximate lunar orientation and illustrative terrain. It omits eclipses, refraction in the Moon camera, and light-time corrections to the geometric phase.

- Drag Earth to rotate the camera. Switch between the WGS84 shape and 35× exaggeration of the polar flattening. The exaggeration only affects the drawing.
- Inspect Lunar orbit and Solar orbit with the same scale for radii and distances. Orbit dots mark equal time intervals anchored at J2000 and fade at the edges of the sampled path. Turn off the marker rings to see how small the bodies are. The 3D view projects orthographically onto your screen.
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

Lunar checks use the [December 2026 USNO phases](https://aa.usno.navy.mil/calculated/moon/phases?year=2026) and five Skyfield / JPL DE421 reference points from the Lookout example. To reproduce the latter, use the WGS84 observer plus Earth, observe the Moon at the stated UTC, apply apparent corrections, then use `fraction_illuminated(sun)` and `altaz()` without refraction. Tests allow 0.01 percentage point and 0.01° respectively. The rolling orbit paths and guide dots are tested across former refresh boundaries and after long jumps in time.

Open `dist/index.html`. GitHub Actions builds on pushes to main and pull requests. Only main publishes to Pages. The generated tables and bundle are build outputs. Tests include all four [2026 USNO seasons](https://aa.usno.navy.mil/calculated/seasons?dst=false&submit=Get+Data&tz=0&tz_label=true&tz_sign=1&year=2026) within two minutes, selected Lookout predictions within 0.02°, the mean Pisces–Aquarius crossing around 2597, pole orthogonality, and torque symmetry and distance dependence. These tolerances are regression checks for those cases, not general uncertainty guarantees.

## Methods and credits

- [Astronomy Engine](https://github.com/cosinekitty/astronomy) provides modern coordinates, sidereal time, phases, seasonal events and standard refraction. App range 1900–2100. UTC approximates UT1. No real-time Earth orientation corrections or local weather data.
- [ERFA](https://github.com/liberfa/erfa/blob/master/src/ltpequ.c) computes Vondrák et al. (2011, corrected 2012) equator and orbit poles. Fixed J2000 ecliptic, 10-year samples with cubic interpolation. The long-term range is Julian epoch −25000 to +29000. Ages use mean equinox crossings of [Roman's B1875 regions](https://cdsarc.cds.unistra.fr/viz-bin/Cat?VI/42) via Astropy, or selected zodiac conventions. Bright-star vectors use approximate J2000 positions and linear proper motion. Stellar anchors become less reliable in deep time.
- [Forced precession](https://farside.ph.utexas.edu/teaching/celestial/Celestial/node148.html), [JPL satellite constants](https://ssd.jpl.nasa.gov/sats/phys_par/sep.html), [IAU nominal radii](https://www.iau.org/common/Uploaded%20files/IAUGA2015-Resolution-B3-recommended-nominal-conversion.pdf) and [sidereal conventions](https://www.astro.com/swisseph/swisseph3.htm).
- Natural Earth via world-atlas and topojson-client. Clouds, stars and lunar texture are decorative. Approximate tidal locking, no physical librations or eclipse shadows. Background stars are not a finder chart.
- Project license in [LICENSE](LICENSE). The browser bundle includes dependency notices.
