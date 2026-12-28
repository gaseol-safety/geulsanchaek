'use strict';
// Offline generator. Run "node sky.cjs" beside places.json. For a dry run:
// node sky.cjs places.json -
const fs = require('node:fs');
const path = require('node:path');
const A = require('astronomy-engine');

const START = A.MakeTime(new Date('2026-12-27T00:00:00+09:00'));
const END = A.MakeTime(new Date('2028-07-01T00:00:00+09:00')); // exclusive
const J2000 = Date.UTC(2000, 0, 1, 12) / 1000;
const DAY = 86400;
const R = 6371008.8;
const F = 1 / 298.257223563;
const E2 = F * (2 - F);
const DEG = Math.PI / 180;
const round = n => Math.round(n * 10000) / 10000;
const diff = (a,b) => ((a - b + 540) % 360) - 180;

// City-scale WGS84 Earth-fixed coordinates. Input heights are metres above
// the same sea-level datum. The small differential geoid offset is neglected.
function ecef(p, h = p.h) {
  const lat = p.lat * DEG, lon = p.lon * DEG;
  const n = 6378137 / Math.sqrt(1 - E2 * Math.sin(lat)**2);
  const r = (n+h) * Math.cos(lat);
  return [r*Math.cos(lon), r*Math.sin(lon), (n*(1-E2)+h)*Math.sin(lat)];
}
const subtract = (a,b) => a.map((v,i) => v - b[i]);

function geometry(spot, tower) {
  const chord = Math.hypot(...subtract(ecef(tower,0), ecef(spot,0)));
  if (chord < 0.01) throw Error('Coincident coordinates: ' + spot.id + ', ' + tower.id);
  // Convert the ellipsoid chord to surface distance, using a local arc
  // correction approximated with the mean radius at Seoul city scale.
  const km = (2*R/1000) * Math.asin(chord/(2*R));
  const lat = spot.lat*DEG, lon = spot.lon*DEG;
  const [x,y,z] = subtract(ecef(tower), ecef(spot));
  const radial = Math.cos(lon)*x + Math.sin(lon)*y;
  const east = -Math.sin(lon)*x + Math.cos(lon)*y;
  const north = Math.cos(lat)*z - Math.sin(lat)*radial;
  const up = Math.cos(lat)*radial + Math.sin(lat)*z;
  const horizontal = Math.hypot(east,north);
  const bearing = (Math.atan2(east,north)/DEG + 360) % 360;
  // Short terrestrial line of sight. Approximate ray curvature as k/R;
  // use the near-ground k model in Astronomy Engine's HorizonDipAngle
  // (Sweer 1938) evaluated at the mean height of the optical path.
  const meanHeight = (spot.h + tower.h)/2;
  const k = 0.175 * (1 - (0.0065/283.15)*meanHeight)**3.256;
  const alt = (Math.atan2(up,horizontal) + k*horizontal/(2*R))/DEG;
  return {bearing,km,alt};
}

function position(body, time, observer, refract) {
  const eq = A.Equator(body,time,observer,true,true);
  const p = A.Horizon(time,observer,eq.ra,eq.dec,refract ? 'normal' : null);
  return { az:p.azimuth, alt:p.altitude, km:eq.dist * A.KM_PER_AU };
}
const moon = (t,o) => position(A.Body.Moon,t,o,true);

function events(spot,{bearing,alt}) {
  const observer = new A.Observer(spot.lat,spot.lon,spot.h);
  const apparent = alt + 0.30;
  if (apparent >= 90) return [];
  // SearchAltitude uses the geometric centre and includes lunar parallax.
  const geometric = apparent + A.InverseRefraction('normal',apparent);
  const out = [];
  for (const direction of [1,-1]) {
    let start = START;
    while (start.ut < END.ut) {
      let t = A.SearchAltitude(A.Body.Moon,observer,direction,start,END.ut-start.ut,geometric);
      if (!t || t.ut >= END.ut) break;
      start = t.AddDays(1/DAY);
      let p = moon(t,observer);
      if (Math.abs(diff(p.az,bearing)) > 1.75) continue;
      // Refine the library's 0.1 s search tolerance at a candidate crossing.
      const slope = moon(t.AddDays(1/DAY),observer).alt - p.alt;
      if (Math.abs(slope)>1e-8) {
        t = t.AddDays((apparent-p.alt)/slope/DAY);
        p = moon(t,observer);
      }
      const delta = diff(p.az,bearing);
      if (t.ut < START.ut || t.ut >= END.ut || Math.abs(delta)>1.7) continue;
      // Solar depression for twilight is defined by the unrefracted centre.
      if (position(A.Body.Sun,t,observer,false).alt > -5) continue;
      const lit = A.Illumination(A.Body.Moon,t).phase_fraction;
      if (lit < 0.08) continue;
      const phase = A.MoonPhase(t); // 0 new, 90 first quarter, 180 full
      const radius = Math.asin(1737.4/p.km)/DEG;
      const next = moon(t.AddDays(60/DAY),observer);
      out.push([J2000+t.ut*DAY,delta,lit,phase,radius,
        diff(next.az,p.az),next.alt-p.alt].map(round));
    }
  }
  return out.sort((a,b) => a[0]-b[0]);
}

function generate({targets,spots}) {
  for (const group of [targets,spots]) {
    if (!Array.isArray(group)) throw Error('Both targets and spots must be arrays.');
    const ids = new Set();
    for (const p of group) {
      if (!p.id || ids.has(p.id) || ![p.lat,p.lon,p.h].every(Number.isFinite)
          || Math.abs(p.lat)>90 || Math.abs(p.lon)>180)
        throw Error('Invalid or duplicate point: '+JSON.stringify(p));
      ids.add(p.id);
    }
  }
  return targets.flatMap(tower => spots.map(spot => {
    const g = geometry(spot,tower);
    return { t:tower.id, s:spot.id, bearing:round(g.bearing)%360,
      km:round(g.km), alt:round(g.alt), events:events(spot,g) };
  }));
}

module.exports = {generate,geometry,events};
if (require.main === module) {
  const input = process.argv[2] || path.join(__dirname,'places.json');
  const output = process.argv[3] || path.join(__dirname,'sky.json');
  const result = generate(JSON.parse(fs.readFileSync(input,'utf8').replace(/^\uFEFF/,'')));
  const json = JSON.stringify(result)+'\n';
  if (output === '-') process.stdout.write(json);
  else fs.writeFileSync(output,json);
  console.error(result.length+' pairs, '+result.reduce((n,p) => n+p.events.length,0)+' events');
}
