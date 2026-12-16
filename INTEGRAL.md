# Four-piece chamber with integral clips

Use the **Bee-integrated.html** constructor. The two tops each carry seven flexible hooks, seven guide collars and two feet. The retaining lips sit under the PCB. The four feet extend 4.6 mm below its underside, leaving 1.75 mm between the hook tips and a flat work surface. All 14 original mounting holes stay unmodified. Use both matching bases from this kit. Earlier bases have smaller bores.

**Prototype only.** The model and toolpaths have been checked. Holding force, layer adhesion, flex life and the real PCB fit need a print test. A broken hook means replacing that rail top. Use the separate-pin edition if frequent disassembly is important.

## Test one clip first

1. Measure the PCB thickness. The default is 1.6 mm. Set **Board & holes → PCB thickness** before exporting if your measurement differs. The supplied kit uses the defaults.
2. Print `bee-clip-test.stl` in dry, nonconductive PETG at 100% in the supplied orientation. It contains a hook on a round cap, a tall guide sleeve and a thin disk with a 3 mm trial hole. Remove support gently from the retaining ledge. Avoid bending the thin shaft while cleaning it.
3. Slide the cap's hook through the sleeve, then push the thin disk onto the tip. Watch for the hook to bend sideways and return to position. Check that the ledge catches and the cap can only lift slightly. Press the protruding tip away from the lip to release. Stop if the hook whitens, cracks or stays bent. A printed hole may differ from the drilled PCB.
4. Check the sample on an accessible corner of the unpowered, supported board with the sleeve above the board. Leave room underneath for the hook. Do not force it through or enlarge the board hole.

## Print the main parts

Print **one base plate and one top plate** or the four individual STL files. They contain the same four pieces. Keep the bases PCB-side down and the tops engraving-side down with the hooks pointing up. Leave the support material accessible. Inspect the preview under every hook shoulder. If the slicer skips these small ledges, paint supports there and check again. Keep supports clear of the engraved digits.

Bambu Studio sliced both plates and the sample without warnings for the X1 Carbon, textured PEI, Bambu PETG HF, 0.4 mm nozzle, 0.20 mm Standard, three walls, 15% infill, no brim, normal automatic supports, build-plate-only off and remove-small-overhangs off. The base plate generated no supports.

| File | Size in mm | Estimated time | PETG |
| --- | --- | --- | --- |
| bee-clip-test.stl | 46 × 12 × 32.25 | 27 min | 2.9 g |
| bee-base-plate.stl | 189 × 221.634 × 25.8 | 3 h 56 min | 165.6 g |
| bee-top-plate.stl | 191.8 × 232.634 × 34 | 2 h 14 min | 64.4 g |

## Assemble

1. Disconnect power. Support the PCB on a clear nonconductive surface raised above the bench. Leave every mounting hole and all solder tails clear underneath.
2. With X9 at the back, join the two bases vertically at the centre keys and align them with the board. The enlarged 4.5 mm guide holes are in the printed bases only. The rear centre hole belongs to the left half, the front centre hole to the right.
3. Join the two rail tops vertically with **4, 3, 2, 1** reading left to right. Lower them together. Guide the tips into the bases, check alignment with the board holes and press locally above each mount with the PCB supported nearby. Stop if anything binds or the PCB bows.
4. Check all 14 lips have sprung back below the PCB. Confirm that the feet rest evenly and the X9 solder tails clear the bench. Check the chamber floor for gaps, then check all four lids slide and latch.
5. For removal, support the PCB and work from below. Press a tip sideways away from its projecting lip while lifting that location just enough to clear the edge. Work along the row, keeping released hooks clear. Avoid levering against copper, traces or components. Several hooks may have to be held released together.

## Adjust and inspect

In the constructor, **Clip** shows a section through the sample. **Flip** shows the hooks under the board. **Integral clips** controls the axial gap, lateral reach and foot drop. At the defaults, the gap is 0.20 mm and the 2.04 mm reach gives 0.44 mm of nominal overlap at the centreline of a 3.2 mm hole. This provides retention with play. It does not apply screw preload.

The nominal hook head is 2.32 × 1.24 mm when centred for passage. Its 2.63 mm diagonal leaves little tolerance inside the smallest 3 mm holes. Print variation, angular deflection and the actual hole finish can affect fit. The CAD checks are geometric and do not simulate elastic deformation.

Choose **Export → Both → Complete kit** for the test, full plates, individual parts, matching STEP assembly and settings. The default **Four files per format** exports the individual parts alone. The PCB and acrylic are reference geometry. Use the browser for this edition. The optional CLI check `python verify_integral.py path/to/kit.zip` checks a complete kit exported at the defaults.
