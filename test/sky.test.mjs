import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as A from 'astronomy-engine';

// Read the published tables, never import or run the generator.
const read = name => JSON.parse(readFileSync(new URL('../' + name, import.meta.url), 'utf8'));
const { targets, spots } = read('places.json');
const rows = read('sky.json');
const start = Date.parse('2026-12-27T00:00:00+09:00') / 1000;
const end = Date.parse('2028-07-01T00:00:00+09:00') / 1000;
const timeAt = unix => new A.AstroTime((unix - 946728000) / 86400);
const observer = (p, h = p.h) => new A.Observer(p.lat, p.lon, h);
const difference = (a, b) => ((a - b + 540) % 360) - 180;
const key = (t, s) => t + '/' + s;
const pairs = new Map();

// Obtain tower angles by rotating the difference of two Astronomy Engine
// observer vectors into the local horizon. The generator uses WGS84 ECEF.
function lineOfSight(from, to) {
  const epoch = new A.AstroTime(0);
  const a = A.ObserverVector(epoch, from, true);
  const b = A.ObserverVector(epoch, to, true);
  const ray = new A.Vector(b.x - a.x, b.y - a.y, b.z - a.z, epoch);
  return A.HorizonFromVector(A.RotateVector(A.Rotation_EQD_HOR(epoch, from), ray), null);
}

function geometry(tower, spot) {
  const camera = observer(spot);
  const ray = lineOfSight(camera, observer(tower));
  const chord = lineOfSight(observer(spot, 0), observer(tower, 0)).dist * A.KM_PER_AU;
  const diameter = 2 * 6371.0088;
  const horizontal = ray.dist * A.KM_PER_AU * Math.cos(A.DEG2RAD * ray.lat);
  const k = 0.175 * (1 - 0.0065 * (tower.h + spot.h) / (2 * 283.15)) ** 3.256;
  return {
    camera,
    km: diameter * Math.asin(chord / diameter),
    bearing: ray.lon,
    alt: ray.lat + A.RAD2DEG * k * horizontal / diameter,
  };
}

for (const tower of targets) {
  for (const spot of spots) pairs.set(key(tower.id, spot.id), geometry(tower, spot));
}

function horizon(pair, unix, body = A.Body.Moon) {
  const t = timeAt(unix);
  const equatorial = A.Equator(body, t, pair.camera, true, true);
  const local = A.RotateVector(A.Rotation_EQD_HOR(t, pair.camera), equatorial.vec);
  return A.HorizonFromVector(local, body === A.Body.Moon ? 'normal' : null);
}

// Tables have four decimal places. Allow an additional 2e-6 for the
// slightly different ellipsoids and the rounding of Unix time.
function near(value, expected, label, tolerance = 0.000052) {
  assert.ok(Number.isFinite(value) && Math.abs(value - expected) <= tolerance,
    label + ': ' + value + ' vs ' + expected + ' (±' + tolerance + ')');
}

test('all tower and camera pairs, including zero-event rows', () => {
  assert.equal(pairs.size, targets.length * spots.length);
  assert.deepEqual(rows.map(r => key(r.t, r.s)).sort(), [...pairs.keys()].sort());
  for (const row of rows) {
    const id = key(row.t, row.s);
    const pair = pairs.get(id);
    assert.ok(Array.isArray(row.events), id);
    for (const field of ['bearing', 'km', 'alt']) near(row[field], pair[field], id + ' ' + field);
  }
});

test('all seven values, thresholds, chronological order and preview accuracy', t => {
  let rising = 0, setting = 0, maxResidual = 0, maxAz = 0, maxAlt = 0;
  for (const row of rows) {
    const id = key(row.t, row.s);
    const pair = pairs.get(id);
    let last = -Infinity;
    for (const event of row.events) {
      assert.equal(event.length, 7);
      assert.ok(event.every(Number.isFinite));
      const [unix, delta, lit, phase, radius, daz, dalt] = event;
      const label = id + ' @ ' + unix;
      assert.ok(unix >= start && unix < end && unix > last, label);
      last = unix;
      const moon = horizon(pair, unix);
      const illum = A.Illumination(A.Body.Moon, timeAt(unix)).phase_fraction;
      const offset = difference(moon.lon, pair.bearing);
      assert.ok(horizon(pair, unix, A.Body.Sun).lat <= -5, label + ' solar altitude');
      assert.ok(illum >= 0.08 && Math.abs(offset) <= 1.7, label + ' selection');
      near(moon.lat, pair.alt + 0.30, label + ' elevation', 0.000002);
      maxResidual = Math.max(maxResidual, Math.abs(moon.lat - pair.alt - 0.30));
      near(delta, offset, label + ' azimuth offset');
      near(lit, illum, label + ' illuminated fraction');
      near(phase, A.MoonPhase(timeAt(unix)), label + ' elongation');
      near(radius, Math.asin(1737.4 / (moon.dist * A.KM_PER_AU)) * A.RAD2DEG, label + ' radius');
      const next = horizon(pair, unix + 60);
      near(daz, difference(next.lon, moon.lon), label + ' azimuth change');
      near(dalt, next.lat - moon.lat, label + ' altitude change');
      if (dalt > 0) rising++;
      else setting++;
      for (const m of [-3, -2, -1, 0, 1, 2, 3]) {
        const actual = horizon(pair, unix + 60 * m);
        maxAz = Math.max(maxAz, Math.abs(difference(actual.lon, row.bearing + delta + daz * m)));
        maxAlt = Math.max(maxAlt, Math.abs(actual.lat - (row.alt + 0.30 + dalt * m)));
      }
    }
  }
  assert.ok(rising && setting);
  t.diagnostic(JSON.stringify({ pairs: rows.length, empty: rows.filter(r => !r.events.length).length,
    events: rising + setting, rising, setting, maxResidual, maxAz, maxAlt }));
  assert.ok(maxAz < 0.01 && maxAlt < 0.02, 'preview angular error in degrees');
});

// An independent scan brackets crossings by the sign of the apparent
// elevation difference. No SearchAltitude or inverse refraction is used.
function hourlyScan(pair) {
  const gap = unix => horizon(pair, unix).lat - pair.alt - 0.30;
  const times = [];
  let leftGap = gap(start);
  for (let left = start; left < end; left += 3600) {
    const right = Math.min(left + 3600, end);
    const rightGap = gap(right);
    if (leftGap === 0 || leftGap * rightGap < 0) {
      let a = left, b = right;
      for (let i = 0; i < 26; ++i) {
        const mid = (a + b) / 2;
        if (gap(mid) * leftGap > 0) a = mid;
        else b = mid;
      }
      const unix = (a + b) / 2;
      if (Math.abs(difference(horizon(pair, unix).lon, pair.bearing)) <= 1.7 &&
          horizon(pair, unix, A.Body.Sun).lat <= -5 &&
          A.Illumination(A.Body.Moon, timeAt(unix)).phase_fraction >= 0.08) times.push(unix);
    }
    leftGap = rightGap;
  }
  return times;
}

// Reuse the independent hourly searches for the two evening comparisons.
const scans = new Map();
function crossings(id) {
  if (!scans.has(id)) scans.set(id, hourlyScan(pairs.get(id)));
  return scans.get(id);
}

for (const id of ['n/d', 'n/b', 'l/y', 'l/d', 'n/y', 'n/f']) {
  test('hourly crossings and bisection over the full period for ' + id, t => {
    const actual = rows.find(row => key(row.t, row.s) === id).events;
    const expected = crossings(id);
    assert.equal(actual.length, expected.length);
    let maxSeconds = 0;
    expected.forEach((unix, i) => {
      near(actual[i][0], unix, id + ' event ' + i, 0.001);
      maxSeconds = Math.max(maxSeconds, Math.abs(actual[i][0] - unix));
    });
    t.diagnostic(JSON.stringify({ id, events: expected.length, maxSeconds }));
  });
}

test('first evening over the N Seoul Tower from Yeouido and Seoul Forest, KST civil dates', () => {
  const from = Date.parse('2026-12-29T00:00:00+09:00') / 1000;
  const until = from + 365 * 86400;
  function first(id) {
    const pair = pairs.get(id);
    for (const unix of crossings(id)) {
      if (unix < from || unix >= until) continue;
      const kst = new Date((Math.round(unix / 60) * 60 + 9 * 3600) * 1000);
      if (kst.getUTCHours() < 18 || kst.getUTCHours() >= 23) continue;
      // Apply the horizontal-disc test at the precise crossing, before
      // rounding the observation time to the minute for display.
      const moon = horizon(pair, unix);
      const radius = Math.asin(1737.4 / (moon.dist * A.KM_PER_AU)) * A.RAD2DEG;
      if (Math.abs(difference(moon.lon, pair.bearing)) <= radius) return kst;
    }
    assert.fail('no qualifying evening for ' + id);
  }
  const yeouido = first('n/y');
  const forest = first('n/f');
  assert.equal(yeouido.toISOString().slice(0, 16), '2027-09-21T21:45');
  assert.equal(forest.toISOString().slice(0, 16), '2027-02-11T22:08');
  const day = date => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  assert.equal((day(yeouido) - day(forest)) / 86400000, 222);
});
