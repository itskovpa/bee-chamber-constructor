# Bee chamber constructor

## Platform
Offline web page for reviewing a four-station feeding arena before modelling printable parts.

## Workflow
Edit dimensions in millimetres and inspect the resulting shapes. The four chambers share values by default. Per-chamber overrides remain independent until explicitly relinked. The board and the two frame footprints are assembly-wide references.

## References and limits
Each finger recess opens through the upper half of the chamber wall. The 2.5 mm grip radius shapes the mouth, inside corners and bottom edges. A shared 3 mm fillet runs through the four outer corners of the assembly. Keep the fillets vertical or facing up in print orientation.

LongTermBoard2 has a 364 × 101.317 mm outline, nominal 90 mm stations and two 3 mm feed holes per station. Start with 71.7 × 61.7 mm openings with 4 mm full-height internal corner radii, 22 mm clear height and 75 × 70 × 3 mm transparent sliding lids. Use two base halves, two inverted rail tops and two face-up number strips on a 256 mm square bed. The rear screws secure the strips above the connector cover. With the lids sliding towards the viewer, the raised numbers read 4, 3, 2, 1 from left to right. The rail profiles are square cut, with a lifting tab and tooth for each sliding lid. The electronics sit under flat covers. Retain the asymmetric centre bore assignments and use square T keys. Plug size, fit allowances, PCB thickness, the PCB floor and opening direction are design assumptions. Physical fit and spring behaviour need testing.
