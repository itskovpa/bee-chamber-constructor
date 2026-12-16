# Screw-free assembly

Keep the two engraved rail tops, both bases, PCB and sliding lids. At each of the 14 mounting holes, a flat T-pin passes up from below. A slotted washer spreads the load on the underside of the PCB. A flexible fork slides over the narrow neck above the rail and snaps in behind the shoulders. All three pieces print flat in plain insulating PETG. No purchased fasteners, glue, heat staking or board modifications are needed.

**Print one set first.** The design has been checked in CAD and a slicer. Spring return, retention force, creep and fit on a real board still need a physical test. The pins limit separation with 0.15 mm nominal end play. They do not provide adjustable screw preload. Check for gaps around the chamber floor before use.

## Print

| File | Contents | Footprint | Estimated PETG | Total time |
| --- | --- | --- | --- | --- |
| `bee-fastener-test.stl` | One pin, fork and washer | 7 × 68.25 mm | 0.69 g | 9 min 31 s |
| `bee-fasteners.stl` | All 14 sets | 163 × 68.25 mm | 5.30 g | 25 min 9 s |

Keep the supplied orientation and 100% scale. The broad pin face lies on the bed so the narrow neck carries tension along the printed layers. Use dry, nonconductive PETG without carbon or metal fillers. Bambu Studio 02.09.01.70 sliced both files without warnings for the X1 Carbon, textured PEI, PETG HF, 0.4 mm nozzle, 0.20 mm Standard, two walls, 15% infill, no brim and supports off. Both plates are 2 mm tall. Allow the parts to cool before lifting them.

## Fit and assemble

1. Disconnect power. With the connector at the back and the lids opening towards you, lower the right base onto the left vertically. Join the rail tops the same way, teeth down. Place the bases on the PCB, then the tops on the bases. The rear centre hole belongs to the left parts and the front centre hole to the right parts.
2. Try the test pin through a 3 mm rear corner hole first. Remove any first-layer flare from the printed parts. The shaft should slide freely without scraping or enlarging the PCB hole. Check that the washer sits flat and clears actual solder joints. Keep the board supported while working from underneath.
3. Slide the washer onto the pin down to the T-head. Push the pin up through the PCB, base and top until the washer sits against the PCB. Orient the **long edge of the T-head perpendicular to the fork's travel**. Hold the head in place from below.
4. Lay the fork flat on the top, point the two open ends at the neck and push the closed bridge in the direction shown below. Both jaws must spring back into the recesses. Stop as soon as the neck seats between the two pairs of bumps. Verify that both pin shoulders overlap the fork and that a light upward pull on the top cannot release it.

   | Holes | T-head direction | Push the fork |
   | --- | --- | --- |
   | Five along the front | Left to right | Towards you |
   | Five along the back of the lid tracks | Left to right | Away from you |
   | Two beside the left rear corner | Front to back | To the left |
   | Two beside the right rear corner | Front to back | To the right |

5. Once the trial fits, install all 14 sets, starting at the centre and alternating sides. Keep the ten long fork bodies parallel to the tracks, clear of the latch arms. Check the four other forks point inward along the rear cover. Check the board is flat, the connector tails clear the bench and all four lids slide and latch independently. Inspect again after use. Replace any fork that turns into a tab's path, cracks or loses spring tension.
6. To remove a pin, support its head, press the stack together gently and pull the fork by its bridge opposite the insertion direction. Withdraw the pin and washer from below. Keep loose pieces away from open chambers.

## Dimensions and fit adjustment

The default stack has 27.8 mm of frame above a 1.6 mm board. A 2.24 × 1.40 mm shaft has a 2.64 mm diagonal. The smallest nominal hole gives 0.18 mm radial clearance at the corners. The pin head and washer extend 3.6 mm below the board. The neck is 1.20 mm across. Each fork jaw must move outward 0.18 mm past the detent and then return. The two shoulders each overlap the seated fork by 0.38 mm when centred.

If the fork binds vertically, check the board thickness, printed stack height and first-layer expansion. In the screw-free constructor, increase **Snap fasteners → Pin end play** in 0.05 mm steps if necessary. Reduce it if there is appreciable vertical movement. Never force the clip or bow the board. End play only changes the shoulder position. For a tight shaft or fused fork, correct print calibration before trying again.

## Generate and verify

Use the repository's Node.js and Python setup. From the project root run

```sh
python -m pip install numpy manifold3d==4.0.0 trimesh==5.2.5
python screw-free/fasteners.py
python screw-free/test_fasteners.py
```

By default both STLs go to `print/screw-free/`. Pass a saved constructor design to calculate pin length from its tallest rail and PCB thickness. The generator uses saved end play when present. The optional `--play` argument overrides that setting. To check a matching set of four individual STL exports, use their directory as follows.

```sh
python screw-free/fasteners.py my-design.json --frames my-four-parts --play 0.20 --out print/screw-free/custom
```

Without `--frames` the program builds the four reference solids from the constructor. The checks cover mounting seats, the full shaft insertion path, fork approach with the jaws spread, geometric engagement of the head, shoulders and detents, lid and latch clearance, feed ports, the plug and solder tails. The STL checks reload both plates, count closed bodies and reject downward faces above the bed. The swept volumes model nominal geometry, with no simulation of material response, board warping or manufacturing tolerances.
