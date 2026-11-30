# Translucent PETG test matrix

Each tile's overrides sit on top of the active preset (K2 0.4 nozzle + 0.20mm Standard +
your PETG filament). **P2** is the reference: solid, every layer laid in the same
direction. Most tiles change one thing from P2. Click a tile in Creality Print's object
list to see its exact overrides.

## Before printing
- Select your own PETG filament profile after opening; the per-tile settings stay.
- The bottom face copies the plate texture. On the Textured PEI plate every tile's
  underside comes out frosted, so judge clarity relative to the other tiles. For truly
  clear parts later you'll need a smooth plate, with glue stick as a release agent
  (PETG can fuse to smooth PEI).
- Print one plate at a time. Temperature and fan are filament settings and can't vary
  per tile. After choosing a winner, reprint it at +10 °C and −10 °C.

## How to score (1–5)
- **Clarity**: lay the tile flat on printed text. Can you read it? Then lift it 10 mm.
- **Diffusion**: phone torch or LED strip 20 mm behind the tile in a dark room. Does it
  hide the bright point and glow evenly?
- **Surface**: top face gloss and smoothness, visible lines, blobs.
- **Strength**: flat tiles, flex until they crack. W coupons, bend the wall sideways
  until it snaps between layers (this is how a lampshade fails).

## Plate 1 Clarity & surface (flat, 2 mm solid)

File: `petg_plate1_clarity.3mf`

| ID | What changes | Clarity | Diffusion | Surface | Strength | Notes |
|---|---|---|---|---|---|---|
| **P1** | Solid, default monotonic (direction turns 90° every layer) |  |  |  |  |  |
| **P2** | Solid, aligned rectilinear (every layer same direction) — reference |  |  |  |  |  |
| **P3** | Solid, concentric pattern |  |  |  |  |  |
| **P4** | Solid, Hilbert curve pattern |  |  |  |  |  |
| **P5** | Solid, Archimedean chords pattern |  |  |  |  |  |
| **F1** | P2 + flow ×1.03 |  |  |  |  |  |
| **F2** | P2 + flow ×1.06 |  |  |  |  |  |
| **F3** | P2 + flow ×1.10 |  |  |  |  |  |
| **S1** | P2 at 40 mm/s |  |  |  |  |  |
| **S2** | P2 at 80 mm/s |  |  |  |  |  |
| **I1** | P2 + ironing 10 % flow, 0.15 spacing |  |  |  |  |  |
| **I2** | P2 + ironing 15 % flow, 0.10 spacing |  |  |  |  |  |
| **I3** | P2 + ironing 22 % flow, 0.10 spacing, 20 mm/s |  |  |  |  |  |

## Plate 2 Thickness & diffusion (flat)

File: `petg_plate2_thickness_diffusion.3mf`

| ID | What changes | Clarity | Diffusion | Surface | Strength | Notes |
|---|---|---|---|---|---|---|
| **T1** | P2 at 0.6 mm |  |  |  |  |  |
| **T2** | P2 at 1.0 mm |  |  |  |  |  |
| **T3** | P2 at 1.6 mm |  |  |  |  |  |
| **T4** | P2 at 2.4 mm |  |  |  |  |  |
| **T5** | P2 at 3.2 mm |  |  |  |  |  |
| **G1** | 3.2 mm, 3+3 skins, gyroid 15 % |  |  |  |  |  |
| **G2** | 3.2 mm, 3+3 skins, gyroid 35 % |  |  |  |  |  |
| **G3** | 3.2 mm, 3+3 skins, honeycomb 25 % |  |  |  |  |  |
| **G4** | 3.2 mm, 3+3 skins, grid 25 % |  |  |  |  |  |
| **G5** | 3.2 mm, 3+3 skins, cubic 20 % |  |  |  |  |  |

## Plate 3 Layer height & walls

File: `petg_plate3_layers_walls.3mf`

| ID | What changes | Clarity | Diffusion | Surface | Strength | Notes |
|---|---|---|---|---|---|---|
| **L1** | P2 at 0.08 mm layers |  |  |  |  |  |
| **L2** | P2 at 0.12 mm layers |  |  |  |  |  |
| **L3** | P2 at 0.16 mm layers |  |  |  |  |  |
| **L4** | P2 at 0.24 mm layers |  |  |  |  |  |
| **L5** | P2 at 0.28 mm layers |  |  |  |  |  |
| **W1** | Vertical wall, 1 line (~vase mode), 0.20 layers |  |  |  |  |  |
| **W2** | Vertical wall, 2 lines (0.8 mm), 0.20 layers |  |  |  |  |  |
| **W3** | Vertical wall, 3 lines (1.2 mm), 0.20 layers |  |  |  |  |  |
| **W4** | Vertical wall, 4 lines (1.6 mm), 0.20 layers |  |  |  |  |  |
| **W5** | Vertical wall, 5 lines (2.0 mm), 0.20 layers |  |  |  |  |  |
| **W6** | W2 at 0.12 mm layers |  |  |  |  |  |
| **W7** | W2 at 0.16 mm layers |  |  |  |  |  |
| **W8** | W2 at 0.24 mm layers |  |  |  |  |  |
| **W9** | W2 at 0.28 mm layers |  |  |  |  |  |
