# Lampform

Parametric lamp shades for vase-mode 3D printing, designed in the browser.

**Live:** https://selcuko.github.io/lampform/

![Lampform](assets/screenshot.png)

- Shade and base from presets, or shuffle for a new shape
- Overhang check: up to 45° prints clean, 45–60° needs good cooling, over 60° likely sags
- Bulb fit, filament estimate, printer bed check (180–350 mm)
- STL export for shade and base; designs save and open as JSON

No build step. To run locally, serve the folder: `python3 -m http.server`

## PETG test plates

`petg-tests/` has three Creality Print plates for choosing translucent PETG settings (clarity, thickness and diffusion, layers and walls) and `test_matrix.md` for scoring them. `generate_tiles.py` regenerates both; stdlib only.

## License

MIT
