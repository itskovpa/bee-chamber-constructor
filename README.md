# Bee chamber constructor

Open [index.html](index.html) locally in a modern browser. The entire editor runs offline. No build or server is required.

1. Select **All** and edit dimensions in millimetres. Sliders and numeric inputs update the same model.
2. Select **1–4** to override dimensions on a single chamber. **Relink** restores the shared value. The frame footprint, PCB and hole pattern are common to all four.
3. Use **Full board** to isolate a station, **Section** for a cut across the feed holes, and **Explode** for a separated view. Drag in 3D to orbit. Shift-drag pans. Use **Fit** after zooming.
4. **Save design** downloads the dimensions and overrides as JSON. **Load** restores a saved design. Camera, visibility and lid travel are temporary.

## What the preview assumes

- The PCB forms the floor. Clear height runs from the PCB surface to the underside of the closed lid. Lids slide towards the front, away from the electronics.
- Stations are on nominal 90 mm centres. The board and feed holes use a regularised layout. Components are illustrative. Dimensions of finished hardware and acrylic need verification before manufacture.
- Frame halves meet between stations 2 and 3. Each half is two pitches plus one end margin. Front and rear extents are measured from the feed hole centreline. The grip is a through-cut scallop.
- Each lid has its own rail pair and rear stop. Rail attachment, screw head clearance and ventilation remain open design decisions. There is no separate floor or ventilation pattern.
- Fit warnings cover selected dimensional constraints, including the nominal 256 × 256 mm bed. They do not simulate slicing, brim, printer exclusion zones, tolerances or every collision. Invalid combinations can produce overlapping geometry. This is a concept viewer with no mesh export.

## Verification

With Node.js, Playwright and Google Chrome installed, run `node verify.cjs` to exercise the editor, rendering, saved settings and viewport widths.
