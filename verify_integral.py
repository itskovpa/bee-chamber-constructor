"""Check the supplied default four-piece clip kit, in print and assembly coordinates."""
import argparse
import io
from pathlib import Path
from zipfile import ZipFile

import numpy as np
import trimesh
from manifold3d import Manifold, Mesh64

from export_stl import component_count, check_joint


def read_print(kit, name, count=1):
    mesh = trimesh.load_mesh(io.BytesIO(kit.read('bee-' + name + '.stl')), file_type='stl')
    if not mesh.is_volume or component_count(mesh) != count or max(mesh.extents) > 256:
        raise ValueError(f'Invalid mesh or bed fit for {name}')
    if not np.allclose(mesh.bounds[0], 0, atol=1e-4):
        raise ValueError('Print origin mismatch')
    print(name, count, 'closed bodies', mesh.extents.round(3))
    return Manifold(Mesh64(np.array(mesh.vertices), np.array(mesh.faces, dtype=np.uint64)))


def clear(a, b, label):
    # Allow for STL float32 rounding on mating faces.
    volume = (a ^ b).volume()
    if volume > .005:
        raise ValueError(f'{label} overlap {volume:.6f} mm³')


def check(kit):
    bases, tops = [], []
    for side, x in [('left', -185), ('right', -4)]:
        base = read_print(kit, 'base-' + side).mirror((0, 1, 0))
        bases.append(base.translate((x, 40.5, 0)))
        top = read_print(kit, 'top-' + side).mirror((0, 0, 1))
        tops.append(top.translate((x - (2.8 if x == -185 else 0), -66.317, 27.8)))
    for kind in ('top', 'base'):
        read_print(kit, kind + '-plate', 2)
    read_print(kit, 'clip-test', 3)
    check_joint(*bases)
    check_joint(*tops)
    base, top = bases[0]+bases[1], tops[0]+tops[1]
    clear(base, top, 'top on base')
    board = Manifold.cube((364, 101.317, 1.6)).translate((-182, -64.317, -1.6))
    holes = [(x, y, 3.2) for x in [-180, -90, 0, 90, 180] for y in [-35, 35]]
    for sign in (-1, 1):
        holes.extend([(sign*177, -54.317, 3.2), (sign*180.0999, -62.317, 3)])
    for x, y, d in holes:
        board -= Manifold.cylinder(4, d/2, -1, 96).translate((x, y, -3))
    clear(top, board, 'seated hooks against PCB')
    clear(top, Manifold.cube((20, 40, 12)).translate((-9.96, -89, 0)), 'X9')
    clear(base, Manifold.cube((20, 40, 12)).translate((-9.96, -89, 0)), 'X9')
    for x in (-135, -45, 45, 135):
        clear(base, Manifold.cube((16, 12, 3.1)).translate((x-9, -51.25, 0)), 'passives')
        clear(top, Manifold.cube((75.598, 69.998, 3.398)).translate((x-37.799, -34.999, 22.001)), 'lid')
    # The entire head must pass through the base without deflecting.
    # Measure axial play and positive shoulder engagement at every hole.
    for x, y, d in holes:
        guide = Manifold.cylinder(26, 2.16, -1, 64).translate((x, y, 0))
        clear(base, guide, 'guide passage')
        neighbourhood = Manifold.cube((5, 5, 6)).translate((x-2.5, y-2.5, -5))
        tip = top ^ neighbourhood
        clear(tip.translate((0, 0, .19)), board, 'axial play')
        if (tip.translate((0, 0, .3)) ^ board).volume() < .04:
            raise ValueError(f'Missing engagement at {x},{y}')
        # Geometric envelope only. Flexure and layer strength need a real test.
        diagonal = np.hypot(2.04+.28, 1.24)
        if d-diagonal < .3:
            raise ValueError('Compressed head clearance')
    for x in (-186.6, 186.6):
        for y in (-45.2, 23.5):
            foot = Manifold.cube((2, 9, .1)).translate((x-1, y-4.5, -6.2))
            if (foot ^ top).volume() < 1.79:
                raise ValueError('Missing foot contact')
    print('14 seated hooks, 4 feet, centre joint, X9, passives and closed lids checked.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('kit', nargs='?', type=Path, default=Path('print/Bee-integrated-kit.zip'))
    with ZipFile(parser.parse_args().kit) as kit:
        check(kit)
