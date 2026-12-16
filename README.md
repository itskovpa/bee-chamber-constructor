# Bee chamber constructor

Open [index.html](index.html) locally to edit the assembly in millimetres. [Sliding lid animation](sliding-lid.html) shows the default tab in plan and side section. Both pages work offline. The animation exaggerates vertical dimensions for clarity.

## Print and check the fit

With the cable connector at the back and the lids sliding towards you, the chambers read **4, 3, 2, 1** from left to right. The bases have smooth front edges apart from the finger recesses. The two number strips fit the existing square-cut tops. If you have those tops already, reuse them. Print the new bases to remove the old tally marks.

The assembly uses six printed pieces. Separate strips let the raised digits print face up while the rail tops lie flat upside down. Import the STLs in millimetres at 100% and keep the supplied orientation.

1. Print `bee-latch-test.stl` first. Flip the rail piece over and fasten it to the shallow test frame through the four aligned holes. Use a real 75 × 70 × 3 mm sheet to check sliding fit and tab spring-back. The sample reproduces the leftmost channel (4) and a 4 mm slice of its base.
2. Print `bee-joint-test.stl` to check the two square T keys. Lower the right piece onto the left vertically. Check first-layer flare before changing **Joint gap** from 0.30 mm.
3. Print `bee-base-plate.stl`, `bee-top-plate.stl` and `bee-numbers-plate.stl` once each. The bases print PCB face down. The tops print outer face down with the guide steps and teeth pointing upwards. The numbers print face up. For contrasting digits like the preview, switch filament after the first 1.2 mm of the number plate (six layers at 0.20 mm). The STLs have no colour information. Separate left and right files are alternatives to the plates.
4. Lower the right base onto the left. Flip each top front-to-back, leaving left and right unchanged. The teeth should point down and project towards the front. Join the tops vertically and seat them on the bases.
5. Lay **4 and 3** on the left connector cover and **2 and 1** on the right, with the short screw tabs towards the lids. The left strip includes the rear centre screw. The right pair of base and rail parts carries the front centre screw. The nine rear fasteners clamp the strips through Ø3.5 mm holes. No glue or extra screws are needed.
6. Start all 14 fasteners loosely and check alignment, clearance and board flatness before tightening. The base and top have Ø3.4 mm through-bores. Allow **29 mm** of printed material at the nine rear screws, including the 1.2 mm strips, and **27.8 mm** at the five front screws. Add PCB, washers and thread engagement when selecting screw length. Use insulated hardware at the two exposed square copper pads unless their electrical function is confirmed. Check fit at the 3 mm PCB corner holes and avoid overtightening.

## Sliding lids

The acrylic slides horizontally with its 75 mm edge facing forward. Lift the free end of the tab just enough to clear the sheet, hold it up and slide the lid all the way to its rear stop. Release the tab. Its square tooth drops in front of the sheet, leaving 0.5 mm of end play. To open, lift the tab again and pull the lid out using the central finger recess. Avoid forcing the acrylic against the tooth. Each lid operates independently. No hole, magnet or notch in the acrylic is needed.

The tab is part of the top. Orange identifies it in the preview only. The default arm is 5.4 mm wide and 1.8 mm thick with a 40 mm span to the tooth. The tooth overlaps the closed edge by 2 mm. The release motion and durability depend on material, layer adhesion, and sheet and print tolerances. The animation illustrates motion and does not predict strain or lifetime. Check for cracking, permanent bending and reliable return before using the chambers.

## Print verification

Bambu Studio 02.09.01.70 sliced the default plates without warnings for the X1 Carbon with a 0.4 mm nozzle, 0.20 mm Standard preset, Bambu PLA Basic, two walls, 15% infill, no brim and supports off. These are slicer estimates. No physical print has been tested.

| Plate | Footprint (mm) | Time | PLA |
| --- | --- | --- | --- |
| Latch test | 99 × 169.5 | 39 min | 19 g |
| Joint test | 34 × 78 | 17 min | 5 g |
| Bases | 189 × 221.634 | 3 h 20 min | 143 g |
| Tops | 189 × 232.634 | 1 h 33 min | 54 g |
| Number strips | 189 × 78.634 | 30 min | 17 g |

## Edit and export

**Number strips** sets the shared strip thickness, digit height and relief. The default digits are 14 mm tall and stand 0.8 mm above the strips. Saved overrides keep their physical positions, so an older override for the leftmost chamber now appears under 4.

**Chamber → Inner bevel** sets the distance along each wall from the original corner. Each of the four diagonal faces spans the full chamber height and prints vertically. New designs use 4 mm per side. Zero restores square corners. Saved designs from before this control was added load with zero setback.

Use **All** for linked values or **1–4** to override dimensions per station. **Relink** restores shared values. Use **Joint** for the base seam, **Rear** for electronics clearance, **Section** for the slide channel and **Plate** for each print layout. **Explode** separates parts for inspection. Select **Lift tabs** or move the slider to see release. **Save design** and **Load** use local JSON. Old settings for rounded openings, rail bevels and sloped covers are superseded.

With Python 3.13, Node.js and a virtual environment, run

```sh
python -m pip install numpy manifold3d==4.0.0 trimesh==5.2.5
python export_stl.py
```

The default directory is `print/numbered`. For a saved design run `python export_stl.py bee-chambers.json --out custom-print`. Use a new directory for each design. The exporter omits paired plates when they would exceed the bed. The tests check closed solids, print orientation, mounting seats, a free vertical assembly path, in-plane interlock, lid travel with the tooth lifted, and engagement with the tooth down. Re-slice after edits. With Node.js, Playwright and Google Chrome installed, run `node verify.cjs` for browser checks.

## Assumptions

The LongTermBoard2 PCB forms the chamber floor. Nominal station pitch is 90 mm, with 22 mm clear height, 71.7 × 61.7 mm openings with 4 mm full-height internal corner bevels and two exposed 3 mm feed holes per station. The 75.6 × 3.4 mm slide channels allow for nominal 75 × 3 mm acrylic cross sections. Rails, latches and joints keep their square profiles.

The electronics occupy an open-bottom rectangular cavity under each flat top. The cable opening is 28 mm wide. The plugged-in X9 envelope is assumed to be 22 mm wide and 10 mm tall above the PCB. The default roof underside is 25.8 mm above the PCB. Verify the actual components, cable and strain relief before use. The geometry omits a separate floor and dedicated ventilation holes.
