/* Lampform defaults and starting points. Browser global LampPresets, or a CommonJS module for tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LampPresets = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SHAPE_DEFAULTS = {
    height: 220, bottomD: 80, bellyD: 190, topD: 170, bellyPos: 0.45, fullness: 0.6, endSoft: 0.4,
    lobes: 0, lobeDepth: 0.15, lobeShape: 0.6,
    waveAmp: 0, waveCount: 3, waveStagger: 0, wavePhase: 0,
    twist: 0, twistCurve: 'linear',
    ribs: 0, ribDepth: 1.2, ribShape: 0.5, ribTwist: 0,
    ripples: 0, rippleDepth: 0.8, noiseAmp: 0, noiseScale: 2, seed: 7,
    wall: 'vase', thickness: 0.8, ring: 'none', holeD: 42, ringThick: 3, collar: 0,
    color: '#f27a5b', color2: '#fff3ea', filament: 'silk', seat: 25,
  };

  const PRESETS = [
    {
      id: 'ripple-cloud', name: 'Ripple Cloud',
      shade: {
        height: 230, bottomD: 84, bellyD: 196, topD: 184, bellyPos: 0.36, fullness: 0.55, endSoft: 0.55,
        lobes: 6, lobeDepth: 0.17, lobeShape: 0.8,
        waveAmp: 0.05, waveCount: 3.5, waveStagger: 3,
        color: '#f2724f', color2: '#fff1e6', filament: 'dual',
      },
      base: {
        height: 130, bottomD: 118, bellyD: 82, topD: 66, bellyPos: 0.5, fullness: 0.55, endSoft: 0.5,
        lobes: 7, lobeDepth: 0.13, lobeShape: 0.65, twist: 110, twistCurve: 'ease',
        color: '#2f9c86', filament: 'silk', seat: 28,
      },
    },
    {
      id: 'soft-serve', name: 'Soft Serve',
      shade: {
        height: 215, bottomD: 96, bellyD: 205, topD: 96, bellyPos: 0.44, fullness: 0.5, endSoft: 0.45,
        lobes: 3, lobeDepth: 0.15, lobeShape: 0.3, twist: 170, twistCurve: 'linear',
        ribs: 100, ribDepth: 1.2, ribShape: 0.55,
        color: '#f1b13a', filament: 'silk',
      },
      base: {
        height: 120, bottomD: 124, bellyD: 66, topD: 70, bellyPos: 0.72, fullness: 0.55, endSoft: 0.5,
        ribs: 64, ribDepth: 1.4, ribShape: 0.6,
        color: '#8fc3a2', filament: 'matte', seat: 24,
      },
    },
    {
      id: 'cactus-column', name: 'Cactus Column',
      shade: {
        height: 248, bottomD: 150, bellyD: 162, topD: 160, bellyPos: 0.5, fullness: 0.4, endSoft: 0.2,
        lobes: 5, lobeDepth: 0.24, lobeShape: 0.95,
        waveAmp: 0.06, waveCount: 3.5, waveStagger: 0,
        color: '#a8d5b6', filament: 'silk',
      },
      base: {
        height: 140, bottomD: 92, bellyD: 124, topD: 76, bellyPos: 0.45, fullness: 0.7, endSoft: 0.25,
        ribs: 56, ribDepth: 1.6, ribShape: 0.7,
        color: '#e3483c', filament: 'matte', seat: 30,
      },
    },
    {
      id: 'pleat-lantern', name: 'Pleat Lantern',
      shade: {
        height: 200, bottomD: 110, bellyD: 184, topD: 120, bellyPos: 0.5, fullness: 0.7, endSoft: 0.6,
        ribs: 32, ribDepth: 4, ribShape: 1, twist: 50, twistCurve: 'swing',
        color: '#c7b6ea', filament: 'tpetg',
      },
      base: {
        height: 105, bottomD: 104, bellyD: 92, topD: 74, bellyPos: 0.35, fullness: 0.5, endSoft: 0.4,
        ribs: 32, ribDepth: 2, ribShape: 0.9,
        color: '#2f3836', filament: 'matte', seat: 22,
      },
    },
    {
      id: 'knot-swirl', name: 'Knot Swirl',
      shade: {
        height: 225, bottomD: 90, bellyD: 196, topD: 120, bellyPos: 0.48, fullness: 0.55, endSoft: 0.4,
        lobes: 4, lobeDepth: 0.2, lobeShape: 0.5, twist: 200, twistCurve: 'ease',
        waveAmp: 0.035, waveCount: 2, waveStagger: 2, noiseAmp: 0.035, noiseScale: 1.6, seed: 41,
        color: '#efe7da', filament: 'silk',
      },
      base: {
        height: 115, bottomD: 112, bellyD: 74, topD: 70, bellyPos: 0.6, fullness: 0.6, endSoft: 0.5,
        lobes: 4, lobeDepth: 0.12, lobeShape: 0.5, twist: -150, twistCurve: 'ease',
        color: '#7a5bd0', filament: 'silk', seat: 26,
      },
    },
  ];

  const fill = (part) => Object.assign({}, SHAPE_DEFAULTS, part);
  for (const p of PRESETS) { p.shade = fill(p.shade); p.base = fill(p.base); }

  return { SHAPE_DEFAULTS, PRESETS };
});
