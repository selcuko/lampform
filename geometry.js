/*
 * Lampform geometry: pure functions, no DOM.
 * Units are millimetres, Z is up, the object stands on Z = 0.
 * Loaded as a classic <script> in the browser (window.LampGeo) and as a CommonJS module in Node for tests.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LampGeo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // ---------------------------------------------------------------- noise
  // Seeded 3D gradient noise (improved Perlin). Sampled on a cylinder so it wraps seamlessly.
  function makeNoise3(seed) {
    const perm = new Uint8Array(256);
    for (let i = 0; i < 256; i++) perm[i] = i;
    let s = (seed >>> 0) || 1;
    const rand = () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = perm[i]; perm[i] = perm[j]; perm[j] = t;
    }
    const p = new Uint8Array(512);
    for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
    const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a, b, t) => a + t * (b - a);
    const grad = (h, x, y, z) => {
      const u = h < 8 ? x : y;
      const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
      return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
    };
    return function (x, y, z) {
      let X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
      x -= X; y -= Y; z -= Z;
      X &= 255; Y &= 255; Z &= 255;
      const u = fade(x), v = fade(y), w = fade(z);
      const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z;
      const B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
      return lerp(
        lerp(lerp(grad(p[AA] & 15, x, y, z), grad(p[BA] & 15, x - 1, y, z), u),
             lerp(grad(p[AB] & 15, x, y - 1, z), grad(p[BB] & 15, x - 1, y - 1, z), u), v),
        lerp(lerp(grad(p[AA + 1] & 15, x, y, z - 1), grad(p[BA + 1] & 15, x - 1, y, z - 1), u),
             lerp(grad(p[AB + 1] & 15, x, y - 1, z - 1), grad(p[BB + 1] & 15, x - 1, y - 1, z - 1), u), v),
        w);
    };
  }

  // ------------------------------------------------------- periodic shapes
  // f(a) in [0, 1] with `count` peaks around the circle, peak at a = 0.
  // shape 0 = sine wave, 0.5 = scallop (round crests, sharp valleys), 1 = fat petals.
  function makePeriodic(count, shape) {
    const EPS = 0.05;
    const norm = Math.sqrt(1 + EPS * EPS) - EPS;
    const s1 = clamp(shape * 2, 0, 1);
    const s2 = clamp(shape * 2 - 1, 0, 1);
    const expo = 1 - 0.6 * s2;
    return function (a) {
      const sine = 0.5 + 0.5 * Math.cos(count * a);
      if (s1 === 0) return sine;
      const c = Math.cos(count * a * 0.5);
      let sc = (Math.sqrt(c * c + EPS * EPS) - EPS) / norm;
      if (s2 > 0) sc = Math.pow(sc, expo);
      return sine + (sc - sine) * s1;
    };
  }

  function twistCurve(kind) {
    switch (kind) {
      case 'ease': return (u) => u * u * (3 - 2 * u);
      case 'in': return (u) => u * u;
      case 'out': return (u) => 1 - (1 - u) * (1 - u);
      case 'swing': return (u) => Math.sin(Math.PI * u);
      default: return (u) => u;
    }
  }

  // ------------------------------------------------------------ the shape
  // Radius as a function of local angle a (before twist) and height z.
  function makeShape(P) {
    const H = Math.max(10, +P.height);
    const rN = P.bottomD / 2, rB = P.bellyD / 2, rT = P.topD / 2;
    const b = clamp(+P.bellyPos, 0.02, 0.98);
    const pw = 1 + 3 * clamp(+P.fullness, 0, 1);
    const soft = clamp(+P.endSoft || 0, 0, 1);
    const ease = (t) => {
      const s = t * t * (3 - 2 * t);
      t += (s - t) * soft;
      return 1 - Math.pow(1 - t, pw);
    };
    const profile = (u) =>
      u <= b ? rN + (rB - rN) * ease(u / b) : rT + (rB - rT) * ease((1 - u) / (1 - b));

    const tw = (+P.twist || 0) * DEG;
    const tcurve = twistCurve(P.twistCurve);
    const twistAt = (z) => tw * tcurve(clamp(z / H, 0, 1));

    const L = Math.max(0, Math.round(P.lobes || 0));
    const lobeOn = L > 0 && P.lobeDepth > 0;
    const lobeF = lobeOn ? makePeriodic(L, +P.lobeShape || 0) : null;

    const K = Math.max(0, Math.round(P.ribs || 0));
    const ribOn = K > 0 && P.ribDepth > 0;
    const ribF = ribOn ? makePeriodic(K, +P.ribShape || 0) : null;
    const ribTw = (+P.ribTwist || 0) * DEG;

    const waveOn = P.waveAmp > 0 && P.waveCount > 0;
    const stagger = Math.round(P.waveStagger || 0);
    const phase = (+P.wavePhase || 0) * DEG;

    const ringN = Math.max(0, Math.round(P.ripples || 0));
    const ringOn = ringN > 0 && P.rippleDepth > 0;

    const noiseOn = P.noiseAmp > 0;
    const noise = noiseOn ? makeNoise3((P.seed | 0) + 1) : null;
    const ns = +P.noiseScale || 2;
    const meanR = Math.max(5, (rN + rB + rT) / 3);
    const collar = Math.max(0, +P.collar || 0);

    let cacheSeg = 0, cosA, sinA, lobeCol, ribCol;
    function columns(seg) {
      if (seg === cacheSeg) return;
      cacheSeg = seg;
      cosA = new Float64Array(seg); sinA = new Float64Array(seg);
      lobeCol = new Float64Array(seg); ribCol = new Float64Array(seg);
      for (let i = 0; i < seg; i++) {
        const a = (TAU * i) / seg;
        cosA[i] = Math.cos(a); sinA[i] = Math.sin(a);
        lobeCol[i] = lobeOn ? lobeF(a) : 1;
        ribCol[i] = ribOn ? ribF(a) : 1;
      }
    }

    // Fill r[0..seg) with radii of the ring at height z. Returns the twist angle of that ring.
    function row(z, seg, r) {
      columns(seg);
      const u = clamp(z / H, 0, 1);
      const base = profile(u);
      const w = collar > 0 ? smoothstep(collar, collar + 12, z) : 1;
      const ribShift = ribTw * u;
      const ringV = ringOn ? P.rippleDepth * (0.5 - 0.5 * Math.cos(TAU * ringN * u)) : 0;
      const wPhase = TAU * P.waveCount * u + phase;
      const zn = (z / meanR) * ns;
      for (let i = 0; i < seg; i++) {
        let rr = base;
        if (w > 0) {
          let m = 1;
          if (lobeOn) m *= 1 - P.lobeDepth * (1 - lobeCol[i]) * w;
          if (waveOn) m *= 1 + P.waveAmp * w * Math.sin(wPhase + stagger * ((TAU * i) / seg));
          if (noiseOn) m *= 1 + P.noiseAmp * 1.8 * w * noise(cosA[i] * ns + 11.7, sinA[i] * ns + 5.3, zn);
          rr *= m;
          if (ribOn) {
            const f = ribTw === 0 ? ribCol[i] : ribF((TAU * i) / seg + ribShift);
            rr -= P.ribDepth * w * (1 - f);
          }
          rr -= ringV * w;
        }
        r[i] = rr > 1 ? rr : 1;
      }
      return twistAt(z);
    }

    return { H, row, twistAt, profile };
  }

  // Same shape, upside down. Used to build a socket ring at the top: build it at the bottom, then mirror.
  function flipped(shape) {
    const H = shape.H;
    return { H, row: (z, seg, r) => shape.row(H - z, seg, r), twistAt: (z) => shape.twistAt(H - z) };
  }

  // ------------------------------------------------------------ resolution
  function resolution(P, detail) {
    const d = detail || 1;
    let seg = 192;
    if (P.lobes > 0 && P.lobeDepth > 0) seg = Math.max(seg, P.lobes * (P.lobeShape > 0.5 ? 64 : 40));
    if (P.ribs > 0 && P.ribDepth > 0) seg = Math.max(seg, P.ribs * (P.ribShape > 0.4 ? 12 : 8));
    if (P.waveAmp > 0) seg = Math.max(seg, Math.abs(Math.round(P.waveStagger || 0)) * 32);
    if (P.noiseAmp > 0) seg = Math.max(seg, 110 * (P.noiseScale || 2));
    seg = Math.round(clamp(seg * d, 48, 2400) / 2) * 2;

    let rows = P.height * 0.75;
    if (P.waveAmp > 0) rows = Math.max(rows, P.waveCount * 28);
    if (P.ripples > 0 && P.rippleDepth > 0) rows = Math.max(rows, P.ripples * 12);
    if (P.noiseAmp > 0) rows = Math.max(rows, P.height / 1.2);
    if (P.ribs > 0 && P.ribDepth > 0 && P.ribTwist) {
      rows = Math.max(rows, (4 * P.ribs * Math.abs(P.ribTwist * DEG)) / TAU);
    }
    rows = Math.round(clamp(rows * d, 16, 1400));
    return { seg, rows };
  }

  function estimateTriangles(P, detail) {
    const { seg, rows } = resolution(P, detail);
    return P.wall === 'solid' ? 4 * seg * rows + 6 * seg : 2 * seg * rows + 2 * seg;
  }

  // ------------------------------------------------------------ offsetting
  // Offset a counter-clockwise loop inward by t (in the XY plane) and fold away swallowtails.
  function offsetLoop(px, py, seg, t, qx, qy) {
    for (let i = 0; i < seg; i++) {
      const a = i === 0 ? seg - 1 : i - 1;
      const b = i === seg - 1 ? 0 : i + 1;
      const tx = px[b] - px[a], ty = py[b] - py[a];
      const l = Math.hypot(tx, ty) || 1;
      qx[i] = px[i] - (ty / l) * t;
      qy[i] = py[i] + (tx / l) * t;
    }
    for (let pass = 0; pass < 200; pass++) {
      let changed = false;
      for (let i = 0; i < seg; i++) {
        const j = i === seg - 1 ? 0 : i + 1;
        const ex = qx[j] - qx[i], ey = qy[j] - qy[i];
        if (ex * (px[j] - px[i]) + ey * (py[j] - py[i]) < 0) {
          const mx = (qx[i] + qx[j]) / 2, my = (qy[i] + qy[j]) / 2;
          qx[i] = qx[j] = mx; qy[i] = qy[j] = my;
          changed = true;
        }
      }
      if (!changed) break;
    }
  }

  // ------------------------------------------------------------ topology
  // Wall between two rings (lower starts at A, upper at B). outward = normals away from the axis.
  function strip(out, A, B, seg, outward) {
    for (let i = 0; i < seg; i++) {
      const i1 = i === seg - 1 ? 0 : i + 1;
      const a = A + i, b = A + i1, c = B + i1, d = B + i;
      if (outward) out.push(a, b, c, a, c, d);
      else out.push(a, c, b, a, d, c);
    }
  }
  // Flat ring between an outer loop O and an inner loop I lying in the same plane.
  function annulus(out, O, I, seg, up) {
    for (let i = 0; i < seg; i++) {
      const i1 = i === seg - 1 ? 0 : i + 1;
      if (up) out.push(O + i, O + i1, I + i1, O + i, I + i1, I + i);
      else out.push(O + i, I + i1, O + i1, O + i, I + i, I + i1);
    }
  }
  function fan(out, C, L, seg, up) {
    for (let i = 0; i < seg; i++) {
      const i1 = i === seg - 1 ? 0 : i + 1;
      if (up) out.push(C, L + i, L + i1);
      else out.push(C, L + i1, L + i);
    }
  }

  // ------------------------------------------------------------ build
  /**
   * Build a watertight mesh.
   * Vase mode: the solid body enclosed by the outer surface (slice with spiral vase).
   * Solid mode: a wall of real thickness, open at the top, optionally with a socket ring.
   */
  function build(P, opts) {
    opts = opts || {};
    const { seg, rows } = resolution(P, opts.detail || 1);
    let shape = makeShape(P);
    const H = shape.H;
    const solid = P.wall === 'solid';
    const ringPos = solid ? P.ring || 'none' : 'none';
    const hasRing = ringPos === 'bottom' || ringPos === 'top';
    const flip = ringPos === 'top';
    if (flip) shape = flipped(shape);
    const warnings = [];
    const t = clamp(+P.thickness || 1.2, 0.2, 20);
    const ringT = clamp(+P.ringThick || 3, 0.6, H / 3);

    const nOuter = (rows + 1) * seg;
    const nInner = solid ? (rows + 1) * seg : 0;
    const nHole = hasRing ? 2 * seg : 0;
    const nCenters = solid ? 0 : 2;
    const pos = new Float32Array((nOuter + nInner + nHole + nCenters) * 3);
    const O = 0, I = nOuter, C = nOuter + nInner, CEN = C + nHole;

    const cosA = new Float64Array(seg), sinA = new Float64Array(seg);
    for (let i = 0; i < seg; i++) { cosA[i] = Math.cos((TAU * i) / seg); sinA[i] = Math.sin((TAU * i) / seg); }
    const rr = new Float64Array(seg);
    const px = new Float64Array(seg), py = new Float64Array(seg);
    const qx = new Float64Array(seg), qy = new Float64Array(seg);

    const ringXY = (z) => {
      const tw = shape.row(z, seg, rr);
      const ct = Math.cos(tw), st = Math.sin(tw);
      for (let i = 0; i < seg; i++) {
        const c = cosA[i] * ct - sinA[i] * st, s = sinA[i] * ct + cosA[i] * st;
        px[i] = rr[i] * c; py[i] = rr[i] * s;
      }
    };
    const put = (v, x, y, z) => { pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; };

    for (let j = 0; j <= rows; j++) {
      const z = (H * j) / rows;
      ringXY(z);
      for (let i = 0; i < seg; i++) put(O + j * seg + i, px[i], py[i], z);
    }

    let innerMinR = Infinity;
    if (solid) {
      const z0 = hasRing ? ringT : 0;
      for (let j = 0; j <= rows; j++) {
        const z = z0 + ((H - z0) * j) / rows;
        ringXY(z);
        offsetLoop(px, py, seg, t, qx, qy);
        for (let i = 0; i < seg; i++) {
          put(I + j * seg + i, qx[i], qy[i], z);
          if (j === 0) innerMinR = Math.min(innerMinR, Math.hypot(qx[i], qy[i]));
        }
      }
    }

    if (hasRing) {
      let rh = (+P.holeD || 40) / 2;
      const maxRh = innerMinR - 1.5;
      if (rh > maxRh) {
        rh = Math.max(1, maxRh);
        warnings.push(`Socket hole limited to Ø${(rh * 2).toFixed(1)} mm so the ring keeps a ledge.`);
      }
      const t0 = shape.twistAt(0), t1 = shape.twistAt(ringT);
      for (let i = 0; i < seg; i++) {
        const a = (TAU * i) / seg;
        put(C + i, rh * Math.cos(a + t0), rh * Math.sin(a + t0), 0);
        put(C + seg + i, rh * Math.cos(a + t1), rh * Math.sin(a + t1), ringT);
      }
    }
    if (!solid) { put(CEN, 0, 0, 0); put(CEN + 1, 0, 0, H); }

    const surfaces = [];
    const add = (name, role, preview, list) =>
      surfaces.push({ name, role, preview, indices: Uint32Array.from(list) });

    { const L = []; for (let j = 0; j < rows; j++) strip(L, O + j * seg, O + (j + 1) * seg, seg, true); add('outer', 'outer', true, L); }
    if (!solid) {
      const L = [];
      fan(L, CEN, O, seg, false);
      fan(L, CEN + 1, O + rows * seg, seg, true);
      add('caps', 'cap', false, L);
    } else {
      { const L = []; for (let j = 0; j < rows; j++) strip(L, I + j * seg, I + (j + 1) * seg, seg, false); add('inner', 'inner', true, L); }
      // Each flat face is its own surface so the preview keeps crisp edges between them.
      const part = (name, fn) => { const L = []; fn(L); add(name, 'flat', true, L); };
      part('top rim', (L) => annulus(L, O + rows * seg, I + rows * seg, seg, true));
      if (hasRing) {
        part('ring underside', (L) => annulus(L, O, C, seg, false));
        part('socket hole', (L) => strip(L, C, C + seg, seg, false));
        part('ring top', (L) => annulus(L, I, C + seg, seg, true));
      } else {
        part('bottom rim', (L) => annulus(L, O, I, seg, false));
      }
    }

    if (flip) {
      for (let v = 2; v < pos.length; v += 3) pos[v] = H - pos[v];
      for (const s of surfaces) {
        const ix = s.indices;
        for (let k = 0; k < ix.length; k += 3) { const tmp = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = tmp; }
      }
    }

    return { positions: pos, surfaces, seg, rows, H, solid, thickness: t, warnings };
  }

  // Compact copy of one surface (only the vertices it uses).
  function extract(mesh, surface) {
    const src = mesh.positions, ix = surface.indices;
    const map = new Int32Array(src.length / 3).fill(-1);
    let n = 0;
    for (let k = 0; k < ix.length; k++) if (map[ix[k]] < 0) map[ix[k]] = n++;
    const positions = new Float32Array(n * 3);
    const indices = new Uint32Array(ix.length);
    for (let v = 0; v < map.length; v++) {
      const m = map[v];
      if (m >= 0) { positions[m * 3] = src[v * 3]; positions[m * 3 + 1] = src[v * 3 + 1]; positions[m * 3 + 2] = src[v * 3 + 2]; }
    }
    for (let k = 0; k < ix.length; k++) indices[k] = map[ix[k]];
    return { positions, indices };
  }

  // ------------------------------------------------------------ stats
  function stats(mesh) {
    const p = mesh.positions;
    let maxR2 = 0, minZ = Infinity, maxZ = -Infinity;
    for (let v = 0; v < p.length; v += 3) {
      const r2 = p[v] * p[v] + p[v + 1] * p[v + 1];
      if (r2 > maxR2) maxR2 = r2;
      if (p[v + 2] < minZ) minZ = p[v + 2];
      if (p[v + 2] > maxZ) maxZ = p[v + 2];
    }
    let area = 0, worst = 0, steepArea = 0, volume = 0, triangles = 0;
    for (const s of mesh.surfaces) {
      const ix = s.indices;
      triangles += ix.length / 3;
      for (let k = 0; k < ix.length; k += 3) {
        const a = ix[k] * 3, b = ix[k + 1] * 3, c = ix[k + 2] * 3;
        const ax = p[a], ay = p[a + 1], az = p[a + 2];
        const ux = p[b] - ax, uy = p[b + 1] - ay, uz = p[b + 2] - az;
        const vx = p[c] - ax, vy = p[c + 1] - ay, vz = p[c + 2] - az;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        volume += (ax * nx + ay * ny + az * nz) / 6;
        if (s.role === 'outer') {
          const l = Math.hypot(nx, ny, nz);
          if (l > 1e-9) {
            const A = l / 2;
            area += A;
            const ang = Math.asin(Math.min(1, Math.abs(nz) / l)) / DEG;
            if (ang > worst && A > 0.02) worst = ang;
            if (ang > 45) steepArea += A;
          }
        }
      }
    }
    const t = mesh.thickness;
    const wallVolume = mesh.solid ? volume : area * t; // mm³ of filament
    return {
      diameter: 2 * Math.sqrt(maxR2), height: maxZ - minZ, area, volume, wallVolume,
      grams: wallVolume * 1.24e-3, // PLA ≈ 1.24 g/cm³
      maxOverhang: worst, steepShare: area > 0 ? steepArea / area : 0, triangles,
    };
  }

  // Smallest and largest distance from the axis for each ring of the outer surface, sorted by height.
  function ringRadii(mesh) {
    const p = mesh.positions, seg = mesh.seg;
    const out = [];
    for (let j = 0; j <= mesh.rows; j++) {
      const base = j * seg * 3;
      let mn = Infinity, mx = 0;
      for (let i = 0; i < seg; i++) {
        const k = base + i * 3;
        const r = Math.hypot(p[k], p[k + 1]);
        if (r < mn) mn = r;
        if (r > mx) mx = r;
      }
      out.push({ z: p[base + 2], min: mn, max: mx });
    }
    return out.sort((a, b) => a.z - b.z);
  }

  // ------------------------------------------------------------ STL
  function toSTL(mesh, label) {
    const p = mesh.positions;
    let n = 0;
    for (const s of mesh.surfaces) n += s.indices.length / 3;
    const buf = new ArrayBuffer(84 + 50 * n);
    const dv = new DataView(buf);
    const head = ('Lampform ' + (label || '') + ' (mm)').slice(0, 80);
    for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 127);
    dv.setUint32(80, n, true);
    let o = 84;
    for (const s of mesh.surfaces) {
      const ix = s.indices;
      for (let k = 0; k < ix.length; k += 3) {
        const a = ix[k] * 3, b = ix[k + 1] * 3, c = ix[k + 2] * 3;
        const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
        const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
        dv.setFloat32(o, nx, true); dv.setFloat32(o + 4, ny, true); dv.setFloat32(o + 8, nz, true);
        o += 12;
        for (const q of [a, b, c]) {
          dv.setFloat32(o, p[q], true); dv.setFloat32(o + 4, p[q + 1], true); dv.setFloat32(o + 8, p[q + 2], true);
          o += 12;
        }
        dv.setUint16(o, 0, true);
        o += 2;
      }
    }
    return buf;
  }

  return { build, extract, stats, ringRadii, toSTL, resolution, estimateTriangles, makeShape };
});
