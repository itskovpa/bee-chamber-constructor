# Bee chamber constructor

Open the portable `Bee-chamber-constructor.html` in a recent Chrome or Edge browser. It contains the CAD engine and works offline. [Sliding lid animation](sliding-lid.html) shows the default tab in plan and side section. The animation exaggerates vertical dimensions for clarity.

## Bottom cover and feeder review

Open `print/Bee-feeders.html` after building. This separate offline study opens from below. Drag to rotate and use **Explode** to check how the parts stack. Choose a feeder, open **One feeder**, then use **Turn 90°** and **Lower** to see how its two lugs pass through the slots. **Cutaway** toggles the front of the socket. **Section** cuts through the row of food holes.

- Two interlocking panels cover the PCB underside. Each has a nominal footprint of 189.05 × 106.817 mm within the 256 mm X1 Carbon bed. Ten shallow locators and four longer pins register all 14 PCB holes. Four additional Ø6.3 mm flat standoffs support the centre of the PCB without holes. Their height follows the PCB clearance setting, 4 mm by default. Eleven broad edge clamps engage shallow recesses in the panels. The four corner clamps double as legs. Flex the lower jaws clear of the recesses for removal.
- Eight Ø34 mm inserts follow the drill positions on LongTermBoard2. Two stops limit the locking turn. Each insert holds a 1.5 mL tube mouth up beneath a Ø3 mm port. The attached cap folds through a 14 mm pocket. The starting dimensions assume a Ø10.8 × 39 mm tube, Ø12.6 × 1.2 mm rim, Ø11.4 mm bore, Ø12.6 × 2.4 mm cap and 0.5 mm gap to the board.
- The 48 mm stand leaves 8.5 mm beneath the seated tips. Lift the assembly to withdraw a holder. The stand height, cover, clamps, inserts and tube dimensions are shared settings. Chamber dimensions can still be overridden individually.
- **Save revision** downloads the dimensions and chamber overrides as JSON. Rename each file to keep versions and use **Load** in the feeder study to reopen it. The view and insertion states reset independently of the dimensions. Run `npm run test:feeders` after building for the offline viewer checks.

### Low-support print orientations

In the feeder study, select **Print layout**, choose a set in **Parts on bed**, then use **Bed face** to inspect the first layer. Four default groups fit the nominal 256 × 256 mm bed. These layouts cover the same 25 printed pieces. The PCB, tubes and acrylic lids stay out of the layouts.

| Parts | Orientation | Footprint in mm |
| --- | --- | --- |
| Two bottom panels | Outside faces down, locators up. Bridge the 1.2 mm deep catches across their 2.6 mm width. | 189.05 × 221.634 |
| Eight inserts and eleven clamps | Flat scalloped flanges down and full clamp profiles on their sides, including the legs. | 160.82 × 161.65 |
| Two chamber bases | PCB side down, pins up. Bridge the shallow sockets across their 3.15 mm width. | 189.05 × 221.634 |
| Two rail tops | Engravings down, with the lips and latch arms against the bed. Check the 0.2 mm digit recesses for bridging. | 189.05 × 232.634 |

The curved lug undersides widen by at most 0.17 mm per 0.2 mm layer in radius. Matching flared sockets leave room for the quarter turn. The viewer checks fit against nominal bed dimensions. The footprint tests cover default geometry and exclude the specified bridges. They do not predict adhesion, sag or spring strength. Verify the bridge direction and overhangs in Bambu Studio after changing dimensions.

### Aligned feeder STLs

The feeder defaults use a 0.2 mm total gap across the centre joints, a 6 mm rail overlap, 55 mm latch beams and 0.15 mm clearance above and on each side of the 75 × 70 × 3 mm acrylic. Use the separate fit test first. It includes a shallow section of chamber 1, both frame pins and the matching rail section. Check the lid slide, latch release and pin fit with the actual materials. Clean bridge strands out of the sockets before assembly.

1. Engage the bottom panels vertically at their T keys. Seat the PCB on the 14 locators with X9 at the rear.
2. Lower the frames over the four Ø2.7 mm panel pins. They project 1.6 mm above the board. The two centre pins belong to opposite halves.
3. Seat the rail halves over four Ø4 × 2 mm pins on the frames. Both interfaces have 0.45 mm diametral and 0.4 mm depth clearance. One socket per pair is 0.7 mm longer along the board to accommodate shrinkage. The pins locate the layers and the clamps retain them.
4. Fit the four leg clamps at the corners and seven shorter clamps at the remaining recesses. Check that the jaws have engaged before loading the tubes. Slide the lids in with the tabs lifted. Confirm tube, hinge and cap fit, component clearance, clamp force and quarter-turn retention physically.

Run `python export_feeders.py` from the project directory for the defaults, or `python export_feeders.py revision.json` for a saved revision. This STL-only command uses Node.js, NumPy, trimesh and manifold3d. The browser saves editable JSON. The CLI writes to `print/aligned` by default. Choose a separate folder with `--out` to preserve an earlier export.

Print the four files in `bee-plates.zip` once each, keeping their supplied orientations. The alternative `bee-individual.zip` contains the same parts as nine distinct files. Print one of each left and right item, eight inserts, seven short clamps and four leg clamps. The optional `bee-joint-test.stl` reproduces the two centre keys. Lower one sample onto the other to check fit before printing the full plates. The separate `bee-fit-test.stl` checks the lid and rail pins. The default layouts were sliced in Bambu Studio for the X1 Carbon with a 0.4 mm nozzle, textured PEI plate, Bambu PETG HF, 0.2 mm layers, three walls, 15% infill and no supports or brim.

## Four-piece integral clip edition

Open `print/Bee-integrated.html` for the version with 14 integral hooks and four feet on the rail tops. This version uses its own matching bases. Read the [assembly and print guide](INTEGRAL.md) and try the **Clip fit test** in PETG first. This prototype allows supports at the hook shoulders. The **Clip** view shows a section. **Flip** reveals the installed hooks below the PCB.

## Screw-free edition with replaceable pins

Open `print/Bee-screw-free.html` for the separate prototype. The four chamber parts stay identical. Instead of screws, each of the 14 mounting holes takes a printed T-pin, an insulating washer below the board and a snap fork above the top. That adds **42 small PETG pieces** on a third plate. Pin length follows the current roof elevation and PCB thickness.

- Open **Mount** and step through the cutaway. Orbit or flip the model to check the underside. The colours distinguish parts.
- Print **Export → STL → One fastener set** first. Check the real board thickness, pin fit, snap engagement and removal before printing all 14 sets. The default 29.4 mm stack allows 0.15 mm of axial play. Adjust **Snap fasteners → Pin end play** in 0.05 mm steps if needed.
- Choose **Both → Complete kit** for the main parts, test pieces, fasteners, full STEP assembly and settings. The default **Four files per format** option still exports just the four main pieces. Use **All 14 fastener sets** for a separate download.
- For the default build, print the base plate and top plate once each, then the PETG fastener plate once. The individual STLs duplicate the parts on those plates. See [fastener assembly and checks](screw-free/README.md).

## Export from the constructor

Choose **Export → Both → Four files per format → Download ZIP** for the default set. Each of the four physical parts is a single solid, supplied in both formats. The numbers are cut directly into the tops.

| File stem | STL print layout | STEP solids |
| --- | --- | --- |
| `bee-base-left` | Left base, PCB face down | Left base |
| `bee-base-right` | Right base, PCB face down | Right base |
| `bee-top-left` | Rail top, 4 and 3 face down | Left top in assembly position |
| `bee-top-right` | Rail top, 2 and 1 face down | Right top in assembly position |

Select one item and one format for a direct download. **Save design** still saves editable JSON. Exports use the current dimensions and individual chamber overrides. They ignore camera position, hidden layers, exploded views and lid motion. The PCB and acrylic sheets are references and are excluded.

- **STL** uses millimetres and print orientation. Choose a print plate, a fit test or individual parts. Keep the supplied orientation in the slicer.
- **STEP (.stp)** retains solid geometry, including circular bores and curved surfaces. Parts share the same assembly coordinates. Choose **Assembly** to open the entire model in one CAD file. Open individual STEP files at their original coordinates to align them.
- **Complete kit** includes both formats, the STEP assembly, design JSON and print layouts that fit the bed. Correct dimension warnings before exporting. All processing happens locally.

## Build from source

Use Node.js 22 or later. Run the following in the project directory.

```sh
npm ci
npm run build
npm test
```

The build produces `export-engine.js` for [index.html](index.html) and a portable single file at `print/Bee-chamber-constructor.html`. Keep the script beside the source page or copy the portable file on its own. Rebuild after changing source files. Tests use Google Chrome and exercise downloads with network access disabled.

For an offline file with the actual board artwork, run `npm run build -- "/path/to/LongTermFeedingArena.zip"`. This embeds the LongTermBoard2 copper, solder mask openings, top silkscreen, drill positions and component placements in the portable file. Keep that build local. The source preview, builds without the archive and layouts with modified hole patterns use a schematic drawing. Component bodies and colours are approximate. The importer targets this project's metric 4:4 files.

The dedicated worker uses Manifold for STL, Replicad and OpenCascade for STEP, and fflate for ZIP files. Dependency versions are pinned in the lockfile. The portable HTML includes third-party notices and licences. The OpenCascade bindings are distributed under LGPL 2.1. To replace the library, install the desired build of [replicad-opencascadejs](https://github.com/sgenoud/replicad/tree/main/packages/replicad-opencascadejs) and rebuild.

## Print and check the fit

With the cable connector at the back and the lids sliding towards you, the chambers read **4, 3, 2, 1** from left to right. Each finger recess opens through the upper 11 mm of the front wall. The lower 11 mm stays solid. Match the bases and tops so the 3 mm fillets line up around the four outside corners.

Import the STLs in millimetres at 100% and keep the supplied orientation.

1. Print `bee-latch-test.stl` first. Flip the rail piece over and fasten it to the test frame through the four aligned holes. Use a real 75 × 70 × 3 mm sheet to check finger access, sliding fit and tab spring-back. The sample reproduces the leftmost channel (4) and the upper 13 mm of its base, including 2 mm of material beneath the full recess.
2. Print `bee-joint-test.stl` to check the two square T keys. Lower the right piece onto the left vertically. Check first-layer flare before changing **Joint gap** from 0.30 mm.
3. Print each of the four default STLs once. For a two-plate layout, choose **STL → Both print plates** and print `bee-base-plate.stl` and `bee-top-plate.stl` once each instead. Keep supports off. The engraving leaves small openings on the bed that the following layer bridges. The preview darkens the recesses for visibility. The STLs have no colour information.
4. Lower the right base onto the left. Flip each top front-to-back, leaving left and right unchanged. The teeth should point down and project towards the front. Join the tops vertically and seat them on the bases.
5. The left pair of parts carries the rear centre screw and the right pair carries the front centre screw. Start all 14 fasteners loosely and check alignment, clearance and board flatness before tightening. The base and top have Ø3.4 mm through-bores. Allow **27.8 mm** of printed material at every screw. Add PCB, washers and thread engagement when selecting screw length. Use insulated hardware at the two exposed square copper pads unless their electrical function is confirmed. Check fit at the 3 mm PCB corner holes and avoid overtightening.

## Sliding lids

The acrylic slides horizontally with its 75 mm edge facing forward. Lift the free end of the tab just enough to clear the sheet, hold it up and slide the lid all the way to its rear stop. Release the tab. Its square tooth drops in front of the sheet, leaving 0.5 mm of end play. To open, lift the tab again and pull the lid out using the central finger recess. Avoid forcing the acrylic against the tooth. Each lid operates independently. No hole, magnet or notch in the acrylic is needed.

The tab is part of the top. Orange identifies it in the preview only. The default arm is 5.4 mm wide and 1.8 mm thick with a 40 mm span to the tooth. The tooth overlaps the closed edge by 2 mm. The release motion and durability depend on material, layer adhesion, and sheet and print tolerances. The animation illustrates motion and does not predict strain or lifetime. Check for cracking, permanent bending and reliable return before using the chambers.

## Print verification

Bambu Studio 02.09.01.70 sliced the default plates without warnings for the X1 Carbon with a 0.4 mm nozzle, 0.20 mm Standard preset, Bambu PLA Basic, two walls, 15% infill, no brim and supports off. These are slicer estimates. No physical print has been tested.

| Plate | Footprint (mm) | Time | PLA |
| --- | --- | --- | --- |
| Left base | 189 × 106.817 | 1 h 45 min | 72 g |
| Right base | 189 × 106.817 | 1 h 45 min | 73 g |
| Left rail top | 189 × 112.317 | 51 min | 27 g |
| Right rail top | 189 × 112.317 | 51 min | 27 g |
| Latch and grip test | 99 × 169.5 | 54 min | 30 g |
| Joint test | 34 × 78 | 17 min | 5 g |
| Bases | 189 × 221.634 | 3 h 21 min | 145 g |
| Tops | 189 × 232.634 | 1 h 34 min | 54 g |

## Edit and export

The grip height always follows half the chamber's clear height, including per-chamber overrides. **Chamber → Grip radius** rounds the entrance, the back corners and the transition from the side walls to the floor. With a 24 mm grip width, 8 mm depth and 2.5 mm radius, the mouth is 29 mm wide and the back is 19 mm wide at the lid. The acrylic overhangs the recess by 2.5 mm. The wall between the recess and chamber is 1.65 mm thick.

**Frame halves → Outer radius** adjusts the four outside corners together. The bottom fillets face upward when printed, and the outer fillets run vertically. The slide channels, tooth contact faces and joint geometry are unchanged.

**Top engraving → Indentation** defaults to **−0.2 mm**. The 14 mm digits leave 1.8 mm of roof below the recess. Use zero for plain tops. Leave at least 0.8 mm of roof and choose a depth that matches the slicer's layer heights. Older designs convert raised heights to negative depths and discard the strip thickness. Chamber overrides retain their physical positions.

**3D** and **PCB** let you drag continuously around either axis. **Flip** turns the model over. Focus the canvas and press **Q** or **E** to roll, or Alt-drag horizontally. Shift-drag to pan and double-click to reset the camera. **PCB** isolates the board. Toggle individual layers there to inspect the two faces, vias and components. Layer choices also apply to the assembly preview.

**Chamber → Inner radius** rounds the four vertical corners inside each chamber. The default radius is 4 mm. Set any radius to zero for square corners. Saved bevel dimensions load as radii in millimetres. Check the preview before reprinting an older design.

Use **All** for linked values or **1–4** to override dimensions per station. **Relink** restores shared values. Use **Joint** for the base seam, **Rear** for electronics clearance, **Section** for the slide channel and **Plate** for each print layout. **Explode** separates parts for inspection. Select **Lift tabs** or move the slider to see release. **Save design** and **Load** use local JSON.

### Optional command-line STL verification

For additional mechanical clearance checks, use Python 3.13, Node.js and a virtual environment.

```sh
python -m pip install numpy manifold3d==4.0.0 trimesh==5.2.5
python export_stl.py
```

The default directory is `print/stl`. For a saved design run `python export_stl.py bee-chambers.json --out custom-print`. Use a new directory for each design. Add `--extras` for fit tests and alternative plate layouts. The tests check closed solids, print orientation, grip openings and floors, mounting seats, a free vertical assembly path, in-plane interlock, lid travel with the tooth lifted, and engagement with the tooth down. Re-slice after edits.

## Assumptions

The LongTermBoard2 PCB forms the chamber floor. Nominal station pitch is 90 mm, with 22 mm clear height, 71.7 × 61.7 mm openings with 4 mm full-height internal corner radii and two exposed 3 mm feed holes per station. The 75.6 × 3.4 mm slide channels allow for nominal 75 × 3 mm acrylic cross sections. Rails, latches and joints keep their square profiles.

The electronics occupy an open-bottom rectangular cavity under each flat top. The cable opening is 28 mm wide. The X9 connector is 20 mm wide. Its height above the PCB is assumed to be 10 mm. The default roof underside is 25.8 mm above the PCB. Verify the actual components, cable and strain relief before use. The geometry omits a separate floor and dedicated ventilation holes.
