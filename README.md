# Bee chamber constructor

Open [index.html](index.html) locally in a modern browser. The entire editor runs offline. No build or server is required.

1. Select **All** and edit dimensions in millimetres. Sliders and numeric inputs update the same model.
2. Select **1–4** to override dimensions on a single chamber. **Relink** restores the shared value. The frame footprint, PCB and hole pattern are common to all four.
3. Use the **Full board** menu to isolate a station, **Joint** for the asymmetric seam, **Section** for a cut across the feed holes, **Rear** to check the electronics cavities, and **Plate** for the print layout. **Explode** separates the parts for inspection. Drag in 3D to orbit. Shift-drag pans. Use **Fit** after zooming.
4. **Save design** downloads the dimensions and overrides as JSON. **Load** restores a saved design. Camera, visibility and lid travel are temporary.

## Generate the two-piece print

Use Python 3.13 and Node.js. The exporter reads the profiles from the local constructor. With a virtual environment active, run

```sh
python -m pip install numpy manifold3d==4.0.0 trimesh==5.2.5
python export_stl.py
```

For a saved design use `python export_stl.py bee-chambers.json --out custom-print`. Use a new directory for each design. The default `print` directory receives `bee-left.stl` and `bee-right.stl`. When both parts fit together it also receives `bee-plate.stl` with both halves arranged for a single build. Print the plate once **or** print each individual part once. Import in millimetres at 100% scale with the broad flat bases down. Left and right refer to the view from the finger recesses with X9 at the back. Mount the halves side by side with the cable opening at the centre.

The default plate sliced successfully in Bambu Studio 02.09.01.70 with an X1 Carbon, 0.4 mm nozzle, 0.20 mm Standard preset, Bambu PLA Basic, two walls, 15% infill, no brim and supports disabled. Estimates were 5 h 7 min and 204 g. Check the first layer, lid travel, screw fit and actual connector clearance before use. This design has not been physically test-printed.

## Assembly and fasteners

1. First print `bee-joint-test.stl` with the same material and settings. This 4 mm high sample of the actual seam takes about 16 minutes and 4.6 g. Check for first-layer flare before adjusting **Frame halves → Joint gap**. The default clearance between opposing faces is 0.30 mm. Older saved designs with 4 mm rail bases need narrower centre guides. The current default is 2.6 mm.
2. With the X9 opening at the back and the numbers upright, lower chambers 3–4 vertically onto chambers 1–2. The two flared keys engage in opposite directions and prevent in-plane separation. The screws retain the halves vertically. Do not push the joint together sideways.
3. Place the joined pair on the board without forcing the connector or components. Each half has seven through-bores. The rear centre hole belongs to the left half, the front centre hole to the right half. The ten holes in the main rows follow the 90 mm pitch and 70 mm row span. The four extra positions are 1.9001 mm from each end and 2 mm from the rear edge, and 5 mm from each end and 10 mm from the rear edge.
4. The two positions with square exposed copper pads may have an electrical function. Keep these positions accessible and use insulated hardware there unless the intended circuit connection is confirmed. The 3 mm PCB corner holes are close to the edges. Check shank fit before tightening and avoid excessive force. All eight feed ports remain unobstructed.

The default printed bores are 3.4 mm with 6.2 mm diameter, 2.2 mm deep head recesses. Check actual head diameter and height, board thickness and the mounting stack before selecting hardware. The constructor draws the recesses as shaded rings. The STL has the full cuts.

## Geometry

The frame, guides, rear stops and electronics canopy form two printed parts. The four acrylic panels are separate. Print with the PCB contact surfaces on the bed. The default 189 × 106.817 mm halves occupy 189 × 221.634 mm together with an 8 mm space between them. The plate view uses 256 × 256 mm, the X1 Carbon nominal bed size.

The rail lips rise inward at 45 degrees. The projected roof of each electronics cavity also rises at 45 degrees, leaving no horizontal ceiling to bridge. Each half of the cable opening rises independently from a rib. The rear cutaway hides the back skirt and the chamber walls so the spaces are visible. The skirt closes the back except for the cable opening. The canopy is hollow underneath, with narrow feet located outside the nominal component groups.

The layout uses the nominal LongTermBoard2 component locations. It allows 1.1 mm for each IC. The height of the plugged-in right-angle X9 header is unknown. The assumed plug envelope is 22 mm wide and 10 mm tall above the PCB, with a 28 mm rear opening and a minimum 2 mm design allowance above the envelope. Measure the actual plug and cable strain relief. Set **Plug width** and **Plug height** under **Electronics cover** if needed. The roof rises with plug height. Increase the cable opening if a width warning appears. Designs saved with explicit cover values keep those values.

## What the preview assumes

- The PCB forms the floor. Clear height runs from the PCB surface to the underside of the closed lid. Lids slide towards the front, away from the electronics.
- Stations are on nominal 90 mm centres. The board and feed holes use a regularised layout. Components are illustrative. Dimensions of finished hardware and acrylic need verification before manufacture.
- Frame halves meet between stations 2 and 3. Each printed half spans two pitches, one end margin and a 4 mm projection across the seam at the default gap. Front extent and rear wall reach are measured from the feed hole centreline. The cover continues to the PCB edge plus the rear skirt thickness. The grip is a through-cut scallop.
- Each lid has its own integral rail pair and rear stop. Verify actual fasteners, board flatness, cable fit and ventilation. There is no separate floor or ventilation pattern.
- Fit warnings cover selected dimensional constraints. They do not simulate slicing, brim, printer exclusion zones, tolerances or every collision. Invalid combinations can produce overlapping geometry. The standalone exporter rejects flagged designs and checks lid travel, component envelopes, holes, mesh integrity and downward-facing slopes. Slice again after changing any dimensions.

## Verification

With Node.js, Playwright and Google Chrome installed, run `node verify.cjs` to exercise the editor, rendering, saved settings and viewport widths.
