#!/usr/bin/env python3
"""
Translucent PETG test tiles for Creality Print (K2, 0.4 nozzle).

Writes one 3MF per plate (PLATE_FILES), each bed-centred, every tile carrying its
own per-object setting overrides (shown in Creality Print's object list), and
test_matrix.md — the reference/score sheet.

Pure stdlib; edit TILES below and re-run:  python3 generate_tiles.py
"""
import os, uuid, zipfile, datetime
from xml.sax.saxutils import escape

HERE = os.path.dirname(os.path.abspath(__file__))
BED = 260.0                        # Creality K2 printable area (260 x 260)
PLATE_FILES = ["petg_plate1_clarity.3mf", "petg_plate2_thickness_diffusion.3mf",
               "petg_plate3_layers_walls.3mf"]

# ---------------------------------------------------------------- geometry ---
TILE = 30.0                        # flat tile edge (mm)
TAB_W, TAB_D = 14.0, 8.0           # label tab on the front edge
PIX, LABEL_H = 1.0, 0.6            # label pixel size / raised height
FOOT_W, FOOT_D, FOOT_H = 32.0, 14.0, 1.2   # foot under vertical coupons
WALL_H = 30.0                      # vertical coupon height above the foot

FONT = {  # 3x5 glyphs, no diagonal-only pixel contacts (keeps meshes manifold)
    "0": ["111", "101", "101", "101", "111"], "1": ["010", "110", "010", "010", "111"],
    "2": ["111", "001", "111", "100", "111"], "3": ["111", "001", "111", "001", "111"],
    "4": ["101", "101", "111", "001", "001"], "5": ["111", "100", "111", "001", "111"],
    "6": ["111", "100", "111", "101", "111"], "7": ["111", "001", "001", "001", "001"],
    "8": ["111", "101", "111", "101", "111"], "9": ["111", "101", "111", "001", "111"],
    "P": ["111", "101", "111", "100", "100"], "F": ["111", "100", "110", "100", "100"],
    "I": ["111", "010", "010", "010", "111"], "S": ["111", "100", "111", "001", "111"],
    "T": ["111", "010", "010", "010", "010"], "G": ["111", "100", "101", "101", "111"],
    "L": ["100", "100", "100", "100", "111"], "W": ["101", "101", "101", "111", "101"],
}


def grid_solid(xs, ys, filled, z0, z1):
    """Extrude the filled cells of a rectilinear grid into one closed, manifold shell."""
    V, T, idx = [], [], {}
    nx, ny = len(xs) - 1, len(ys) - 1

    def v(i, j, top):
        k = (i, j, top)
        if k not in idx:
            idx[k] = len(V)
            V.append((xs[i], ys[j], z1 if top else z0))
        return idx[k]

    def on(i, j):
        return 0 <= i < nx and 0 <= j < ny and filled[j][i]

    for j in range(ny):
        for i in range(nx):
            if not on(i, j):
                continue
            a, b, c, d = (i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)
            T += [(v(*a, 1), v(*b, 1), v(*c, 1)), (v(*a, 1), v(*c, 1), v(*d, 1))]
            T += [(v(*a, 0), v(*c, 0), v(*b, 0)), (v(*a, 0), v(*d, 0), v(*c, 0))]
            for p, q, nb in ((a, b, (i, j - 1)), (b, c, (i + 1, j)),
                             (c, d, (i, j + 1)), (d, a, (i - 1, j))):
                if not on(*nb):
                    T += [(v(*p, 0), v(*q, 0), v(*q, 1)), (v(*p, 0), v(*q, 1), v(*p, 1))]
    return V, T


def box(x0, y0, x1, y1, z0, z1):
    return grid_solid([x0, x1], [y0, y1], [[1]], z0, z1)


def label(text, cx, cy, z0):
    """Raised pixel-font text centred on (cx, cy), readable from the front (-Y)."""
    cols = []
    for n, ch in enumerate(text):
        if n:
            cols.append([0] * 5)
        g = FONT[ch]
        for c in range(3):
            cols.append([int(g[r][c]) for r in range(5)])
    w, h = len(cols) * PIX, 5 * PIX
    xs = [cx - w / 2 + k * PIX for k in range(len(cols) + 1)]
    ys = [cy - h / 2 + k * PIX for k in range(6)]
    filled = [[cols[i][4 - j] for i in range(len(cols))] for j in range(5)]  # row 0 = bottom
    return grid_solid(xs, ys, filled, z0, z0 + LABEL_H)


def merge(*shells):
    V, T = [], []
    for sv, st in shells:
        o = len(V)
        V += sv
        T += [(a + o, b + o, c + o) for a, b, c in st]
    return V, T


def flat_tile(tid, thick):
    xs = [0, (TILE - TAB_W) / 2, (TILE + TAB_W) / 2, TILE]
    ys = [-TAB_D, 0, TILE]
    body = grid_solid(xs, ys, [[0, 1, 0], [1, 1, 1]], 0, thick)
    return merge(body, label(tid, TILE / 2, -TAB_D / 2, thick))


def wall_coupon(tid, thick):
    foot = box(0, 0, FOOT_W, FOOT_D, 0, FOOT_H)
    wy = FOOT_D * 0.68
    wall = box(1, wy - thick / 2, FOOT_W - 1, wy + thick / 2, FOOT_H, FOOT_H + WALL_H)
    return merge(foot, wall, label(tid, FOOT_W / 2, (wy - thick / 2) / 2, FOOT_H))


# ------------------------------------------------------------- the tests ---
# Settings are per-object overrides on top of whatever printer / filament /
# process preset is active in Creality Print (intended: K2 0.4 + 0.20mm Standard).
NO_BRIM = {"brim_type": "no_brim"}
SOLID = {**NO_BRIM, "top_shell_layers": "60", "bottom_shell_layers": "60"}   # 100 % solid tile


def pat(p):
    return {"top_surface_pattern": p, "bottom_surface_pattern": p, "internal_solid_infill_pattern": p}


# Every layer laid in the same direction (the 'clear PETG' trick). Uses the
# Aligned Rectilinear pattern rather than the Creality-only rotate toggle.
CLEAR = {**SOLID, **pat("alignedrectilinear")}


def speed(v):
    v = str(v)
    return {k: v for k in ("outer_wall_speed", "inner_wall_speed", "internal_solid_infill_speed",
                           "top_surface_speed", "gap_infill_speed", "sparse_infill_speed")}


def iron(flow, spacing, spd):
    return {"ironing_type": "top", "ironing_flow": f"{flow}%", "ironing_spacing": str(spacing),
            "ironing_speed": str(spd)}


def diffuser(pattern, density):
    return {**CLEAR, "top_shell_layers": "3", "bottom_shell_layers": "3",
            "top_shell_thickness": "0", "bottom_shell_thickness": "0",
            "sparse_infill_pattern": pattern, "sparse_infill_density": f"{density}%"}


WALLS = {**NO_BRIM, "wall_generator": "arachne", "wall_loops": "8"}  # coupon = all perimeters

# (id, kind, thickness_mm, overrides, what changes)
PLATES = [
    ("1 Clarity & surface (flat, 2 mm solid)", [
        [("P1", "flat", 2.0, {**SOLID}, "Solid, default monotonic (direction turns 90° every layer)"),
         ("P2", "flat", 2.0, {**CLEAR}, "Solid, aligned rectilinear (every layer same direction) — reference"),
         ("P3", "flat", 2.0, {**SOLID, **pat("concentric")}, "Solid, concentric pattern"),
         ("P4", "flat", 2.0, {**SOLID, **pat("hilbertcurve")}, "Solid, Hilbert curve pattern"),
         ("P5", "flat", 2.0, {**SOLID, **pat("archimedeanchords")}, "Solid, Archimedean chords pattern")],
        [("F1", "flat", 2.0, {**CLEAR, "print_flow_ratio": "1.03"}, "P2 + flow ×1.03"),
         ("F2", "flat", 2.0, {**CLEAR, "print_flow_ratio": "1.06"}, "P2 + flow ×1.06"),
         ("F3", "flat", 2.0, {**CLEAR, "print_flow_ratio": "1.10"}, "P2 + flow ×1.10"),
         ("S1", "flat", 2.0, {**CLEAR, **speed(40)}, "P2 at 40 mm/s"),
         ("S2", "flat", 2.0, {**CLEAR, **speed(80)}, "P2 at 80 mm/s")],
        [("I1", "flat", 2.0, {**CLEAR, **iron(10, 0.15, 30)}, "P2 + ironing 10 % flow, 0.15 spacing"),
         ("I2", "flat", 2.0, {**CLEAR, **iron(15, 0.10, 30)}, "P2 + ironing 15 % flow, 0.10 spacing"),
         ("I3", "flat", 2.0, {**CLEAR, **iron(22, 0.10, 20)}, "P2 + ironing 22 % flow, 0.10 spacing, 20 mm/s")],
    ]),
    ("2 Thickness & diffusion (flat)", [
        [("T1", "flat", 0.6, {**CLEAR}, "P2 at 0.6 mm"),
         ("T2", "flat", 1.0, {**CLEAR}, "P2 at 1.0 mm"),
         ("T3", "flat", 1.6, {**CLEAR}, "P2 at 1.6 mm"),
         ("T4", "flat", 2.4, {**CLEAR}, "P2 at 2.4 mm"),
         ("T5", "flat", 3.2, {**CLEAR}, "P2 at 3.2 mm")],
        [("G1", "flat", 3.2, diffuser("gyroid", 15), "3.2 mm, 3+3 skins, gyroid 15 %"),
         ("G2", "flat", 3.2, diffuser("gyroid", 35), "3.2 mm, 3+3 skins, gyroid 35 %"),
         ("G3", "flat", 3.2, diffuser("honeycomb", 25), "3.2 mm, 3+3 skins, honeycomb 25 %"),
         ("G4", "flat", 3.2, diffuser("grid", 25), "3.2 mm, 3+3 skins, grid 25 %"),
         ("G5", "flat", 3.2, diffuser("cubic", 20), "3.2 mm, 3+3 skins, cubic 20 %")],
    ]),
    ("3 Layer height & walls", [
        [("L1", "flat", 2.0, {**CLEAR, "layer_height": "0.08"}, "P2 at 0.08 mm layers"),
         ("L2", "flat", 2.0, {**CLEAR, "layer_height": "0.12"}, "P2 at 0.12 mm layers"),
         ("L3", "flat", 2.0, {**CLEAR, "layer_height": "0.16"}, "P2 at 0.16 mm layers"),
         ("L4", "flat", 2.0, {**CLEAR, "layer_height": "0.24"}, "P2 at 0.24 mm layers"),
         ("L5", "flat", 2.0, {**CLEAR, "layer_height": "0.28"}, "P2 at 0.28 mm layers")],
        [("W1", "wall", 0.45, {**WALLS}, "Vertical wall, 1 line (~vase mode), 0.20 layers"),
         ("W2", "wall", 0.8, {**WALLS}, "Vertical wall, 2 lines (0.8 mm), 0.20 layers"),
         ("W3", "wall", 1.2, {**WALLS}, "Vertical wall, 3 lines (1.2 mm), 0.20 layers"),
         ("W4", "wall", 1.6, {**WALLS}, "Vertical wall, 4 lines (1.6 mm), 0.20 layers"),
         ("W5", "wall", 2.0, {**WALLS}, "Vertical wall, 5 lines (2.0 mm), 0.20 layers")],
        [("W6", "wall", 0.8, {**WALLS, "layer_height": "0.12"}, "W2 at 0.12 mm layers"),
         ("W7", "wall", 0.8, {**WALLS, "layer_height": "0.16"}, "W2 at 0.16 mm layers"),
         ("W8", "wall", 0.8, {**WALLS, "layer_height": "0.24"}, "W2 at 0.24 mm layers"),
         ("W9", "wall", 0.8, {**WALLS, "layer_height": "0.28"}, "W2 at 0.28 mm layers")],
    ]),
]

# ------------------------------------------------------------ 3MF writer ---
NS = ('xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" '
      'xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" '
      'xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p"')
HDR = '<?xml version="1.0" encoding="UTF-8"?>\n'
f6 = lambda x: f"{x:.6f}".rstrip("0").rstrip(".") or "0"


def object_model(mesh_id, V, T):
    out = [HDR, f'<model unit="millimeter" xml:lang="en-US" {NS}>\n',
           ' <metadata name="BambuStudio:3mfVersion">1</metadata>\n <resources>\n',
           f'  <object id="{mesh_id}" p:UUID="{uuid.uuid4()}" type="model">\n   <mesh>\n    <vertices>\n']
    out += [f'     <vertex x="{f6(x)}" y="{f6(y)}" z="{f6(z)}"/>\n' for x, y, z in V]
    out.append('    </vertices>\n    <triangles>\n')
    out += [f'     <triangle v1="{a}" v2="{b}" v3="{c}"/>\n' for a, b, c in T]
    out.append('    </triangles>\n   </mesh>\n  </object>\n </resources>\n <build/>\n</model>\n')
    return "".join(out)


def centred(V):
    xs, ys, zs = zip(*V)
    cx, cy, z0 = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, min(zs)
    w, d = max(xs) - min(xs), max(ys) - min(ys)
    return [(x - cx, y - cy, z - z0) for x, y, z in V], w, d


def build(p_idx):
    """One 3MF per plate. Creality Print re-centres the combined footprint of a
    3MF that has no embedded presets, so each file holds one bed-centred layout."""
    today = datetime.date.today().isoformat()
    objs = []
    files = {}
    next_id = 1
    for pname, rows in [PLATES[p_idx]]:
        ox = oy = 0.0
        built_rows = []
        for row in rows:
            br = []
            for tid, kind, thick, sett, desc in row:
                V, T = flat_tile(tid, thick) if kind == "flat" else wall_coupon(tid, thick)
                V, w, d = centred(V)
                br.append((tid, kind, thick, sett, desc, V, T, w, d))
            built_rows.append(br)
        gap_x, gap_y = 10.0, 12.0
        row_d = [max(t[8] for t in r) for r in built_rows]
        total_d = sum(row_d) + gap_y * (len(row_d) - 1)
        y = BED / 2 + total_d / 2                       # first row at the back
        for r, rd in zip(built_rows, row_d):
            total_w = sum(t[7] for t in r) + gap_x * (len(r) - 1)
            x = BED / 2 - total_w / 2
            cy = y - rd / 2
            for tid, kind, thick, sett, desc, V, T, w, d in r:
                mesh_id, wrap_id = next_id, next_id + 1
                next_id += 2
                path = f"3D/Objects/{tid}_{mesh_id}.model"
                files[path] = object_model(mesh_id, V, T)
                objs.append(dict(plate=p_idx, tid=tid, wid=wrap_id, mid=mesh_id, path=path,
                                 tx=ox + x + w / 2, ty=oy + cy, sett=sett, desc=desc,
                                 thick=thick, kind=kind, pname=pname, ntri=len(T)))
                x += w + gap_x
            y -= rd + gap_y

    # main model
    m = [HDR, f'<model unit="millimeter" xml:lang="en-US" {NS}>\n']
    for k, v in (("Application", "Creality_Print V7.3.0"), ("BambuStudio:3mfVersion", "1"),
                 ("CreationDate", today), ("ModificationDate", today),
                 ("Title", "Translucent PETG test tiles")):
        m.append(f' <metadata name="{k}">{escape(v)}</metadata>\n')
    m.append(" <resources>\n")
    for o in objs:
        m.append(f'  <object id="{o["wid"]}" p:UUID="{uuid.uuid4()}" type="model">\n   <components>\n'
                 f'    <component p:path="/{o["path"]}" objectid="{o["mid"]}" p:UUID="{uuid.uuid4()}" '
                 f'transform="1 0 0 0 1 0 0 0 1 0 0 0"/>\n   </components>\n  </object>\n')
    m.append(f' </resources>\n <build p:UUID="{uuid.uuid4()}">\n')
    for o in objs:
        m.append(f'  <item objectid="{o["wid"]}" p:UUID="{uuid.uuid4()}" '
                 f'transform="1 0 0 0 1 0 0 0 1 {f6(o["tx"])} {f6(o["ty"])} 0" printable="1"/>\n')
    m.append(" </build>\n</model>\n")
    files["3D/3dmodel.model"] = "".join(m)

    rels = [HDR, '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n']
    rels += [f' <Relationship Target="/{o["path"]}" Id="rel-{n + 1}" '
             'Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n'
             for n, o in enumerate(objs)]
    rels.append("</Relationships>\n")
    files["3D/_rels/3dmodel.model.rels"] = "".join(rels)

    # per-object settings + plates
    c = [HDR, "<config>\n"]
    for o in objs:
        c.append(f'  <object id="{o["wid"]}">\n'
                 f'    <metadata key="name" value="{o["tid"]}"/>\n'
                 f'    <metadata key="extruder" value="1"/>\n')
        for k, v in o["sett"].items():
            c.append(f'    <metadata key="{k}" value="{escape(v)}"/>\n')
        c.append(f'    <part id="{o["mid"]}" subtype="normal_part">\n'
                 f'      <metadata key="name" value="{o["tid"]}"/>\n'
                 '      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>\n'
                 f'      <mesh_stat edges_fixed="0" degenerate_facets="0" facets_removed="0" '
                 f'facets_reversed="0" backwards_edges="0"/>\n    </part>\n  </object>\n')
    ident = 100
    c.append('  <plate>\n    <metadata key="plater_id" value="1"/>\n'
             f'    <metadata key="plater_name" value="{escape(PLATES[p_idx][0])}"/>\n'
             '    <metadata key="locked" value="false"/>\n')
    for o in objs:
        ident += 1
        c.append(f'    <model_instance>\n      <metadata key="object_id" value="{o["wid"]}"/>\n'
                 '      <metadata key="instance_id" value="0"/>\n'
                 f'      <metadata key="identify_id" value="{ident}"/>\n    </model_instance>\n')
    c.append("  </plate>\n")
    c.append("</config>\n")
    files["Metadata/model_settings.config"] = "".join(c)

    files["Metadata/creality.config"] = (
        HDR + "<config>\n" + "".join(f'    <metadata key="{k}" value="{v}"/>\n' for k, v in (
            ("Company", "Creality"), ("Application", "Creality_Print"), ("AppVersion", "7.3.0"),
            ("FileVersion", "1.0"), ("FileType", "Undefined"), ("CreationDate", today))) + "</config>\n")
    files["[Content_Types].xml"] = (
        HDR + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n'
        ' <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n'
        ' <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n'
        ' <Default Extension="png" ContentType="image/png"/>\n'
        ' <Default Extension="gcode" ContentType="text/x.gcode"/>\n</Types>\n')
    files["_rels/.rels"] = (
        HDR + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
        ' <Relationship Target="/3D/3dmodel.model" Id="rel-1" '
        'Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n</Relationships>\n')

    out = os.path.join(HERE, PLATE_FILES[p_idx])
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for name in ["[Content_Types].xml", "_rels/.rels"] + sorted(k for k in files if k not in
                                                                  ("[Content_Types].xml", "_rels/.rels")):
            z.writestr(name, files[name])
    return out, objs


GUIDE = """# Translucent PETG test matrix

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
"""


def write_matrix(objs):
    lines = [GUIDE]
    for p_idx, (pname, _) in enumerate(PLATES):
        lines += [f"## Plate {pname}", "", f"File: `{PLATE_FILES[p_idx]}`", "",
                  "| ID | What changes | Clarity | Diffusion | Surface | Strength | Notes |",
                  "|---|---|---|---|---|---|---|"]
        for o in objs:
            if o["plate"] == p_idx:
                lines.append(f"| **{o['tid']}** | {o['desc']} |  |  |  |  |  |")
        lines.append("")
    path = os.path.join(HERE, "test_matrix.md")
    with open(path, "w") as f:
        f.write("\n".join(lines))
    return path


if __name__ == "__main__":
    all_objs = []
    for p in range(len(PLATES)):
        out, objs = build(p)
        for o in objs:
            o["plate"] = p
        all_objs += objs
        print("wrote", out, f"({len(objs)} objects)")
    print("wrote", write_matrix(all_objs))
