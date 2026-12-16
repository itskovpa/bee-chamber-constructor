# Bee chamber constructor

Open [index.html](index.html) locally in a modern browser. The entire editor runs offline. No build or server is required.

1. Select **All** and edit dimensions in millimetres. Sliders and numeric inputs update the same model.
2. Select **1–4** to override dimensions on a single chamber. **Relink** restores the shared value. The frame footprint, PCB and hole pattern are common to all four.
3. Use the **Full board** menu to isolate a station, **Section** for a cut across the feed holes, **Rear** to check the electronics cavities, and **Plate** for the print layout. **Explode** separates the two printed halves, acrylic and PCB. Drag in 3D to orbit. Shift-drag pans. Use **Fit** after zooming.
4. **Save design** downloads the dimensions and overrides as JSON. **Load** restores a saved design. Camera, visibility and lid travel are temporary.

## Two-piece print concept

The frame, guides, rear stops and electronics canopy form two printed parts. The four acrylic panels are separate. Print with the PCB contact surfaces on the bed. The default 185 × 106.817 mm halves occupy 185 × 221.634 mm together with an 8 mm space between them. The plate view uses 256 × 256 mm, the X1 Carbon nominal bed size.

The rail lips rise inward at 45 degrees. The projected roof of each electronics cavity also rises at 45 degrees, leaving no horizontal ceiling to bridge. Each half of the cable opening rises independently from a rib. The rear cutaway hides the back skirt and the chamber walls so the spaces are visible. The skirt closes the back except for the cable opening. The canopy is hollow underneath, with narrow feet located outside the nominal component groups.

The layout uses the nominal LongTermBoard2 component locations. It allows 1.1 mm for each IC. The height of the plugged-in right-angle X9 header is unknown. The default plug envelope is 18 mm wide and 10 mm tall above the PCB, with a 24 mm rear opening and a minimum 2 mm design allowance above the envelope. Measure the actual plug and cable strain relief. Set **Plug width** and **Plug height** under **Electronics cover** before approving the geometry. The roof rises with plug height. Increase the cable opening if a width warning appears. Older saved designs receive these new defaults on load.

## What the preview assumes

- The PCB forms the floor. Clear height runs from the PCB surface to the underside of the closed lid. Lids slide towards the front, away from the electronics.
- Stations are on nominal 90 mm centres. The board and feed holes use a regularised layout. Components are illustrative. Dimensions of finished hardware and acrylic need verification before manufacture.
- Frame halves meet between stations 2 and 3. Each half is two pitches plus one end margin. Front extent and rear wall reach are measured from the feed hole centreline. The cover continues to the PCB edge plus the rear skirt thickness. The grip is a through-cut scallop.
- Each lid has its own integral rail pair and rear stop. Screw head clearance, board flatness, cable fit and ventilation still require review. There is no separate floor or ventilation pattern.
- Fit warnings cover selected dimensional constraints. They do not simulate slicing, brim, printer exclusion zones, tolerances or every collision. Invalid combinations can produce overlapping geometry. This is a concept viewer with no mesh export. Slicer verification and a physical test remain necessary for support-free printing.

## Verification

With Node.js, Playwright and Google Chrome installed, run `node verify.cjs` to exercise the editor, rendering, saved settings and viewport widths.
