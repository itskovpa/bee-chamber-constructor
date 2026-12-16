"""Print flat pins, insulating washers and snap forks for the four-piece chamber."""
import argparse
import io
import json
from pathlib import Path
import sys

import numpy as np
import trimesh
from manifold3d import Manifold, Mesh64

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import export_stl as cad


def profiles(top, pcb, play):
    """Keep the washer seat on the PCB underside and the shoulder above the fork."""
    data = json.loads((HERE / 'profiles.json').read_text(encoding='utf-8'))
    if not 0 <= play <= .3:
        raise ValueError('Choose nominal end play from 0 to 0.30 mm')
    dz = top - data['top']
    underside = data['pcb'] - pcb
    data['washer']['start'] += underside
    data['fork']['start'] = top
    for point in data['pin']['outer']:
        if point[1] < 0:
            point[1] += underside
        else:
            point[1] += dz
            if point[1] > top:
                point[1] += play - data['play']
    return data['pin'], data['fork'], data['washer']


def parts(top, pcb, play):
    pin, fork, washer = map(cad.extrude, profiles(top, pcb, play))
    return pin.rotate((90, 0, 0)), fork, washer


def plate(top, pcb, play, count):
    flat = [cad.printable(cad.extrude(p)) for p in profiles(top, pcb, play)]
    objects = []
    for column in range(count):
        y = 0
        for mesh in flat:
            x = 3.5 + 12 * column - mesh.extents[0] / 2
            objects.append(mesh.copy().apply_translation((x, y, 0)))
            y += mesh.extents[1] + 4
    data = trimesh.util.concatenate(objects).export(file_type='stl')
    mesh = trimesh.load_mesh(io.BytesIO(data), file_type='stl')
    cad.verify(mesh, objects)
    if max(mesh.extents) > 256:
        raise ValueError('Plate exceeds 256 mm')
    print(f'{len(objects)} closed bodies, {mesh.extents.round(3)} mm, flat throughout')
    return data


def frame_solids(job, folder):
    """Undo the two print orientations, locating parts by their outside edges."""
    s = job['stations'][0]
    hood = job['hood']
    for side, name in ((-1, 'left'), (1, 'right')):
        if folder is None:
            yield from cad.make_half(job, side)
            continue
        for kind in ('base', 'top'):
            mesh = trimesh.load_mesh(folder / f'bee-{kind}-{name}.stl')
            if not mesh.is_volume or cad.component_count(mesh) != 1:
                raise ValueError(f'Expected a single closed {kind} on the {name}')
            x = -hood['edge'] if side < 0 else hood['edge'] - job['half']
            body = Manifold(Mesh64(np.array(mesh.vertices), np.array(mesh.faces, dtype=np.uint64)))
            if kind == 'base':
                yield body.mirror((0, 1, 0)).translate((x, s['front'], 0))
            else:
                yield body.mirror((0, 0, 1)).translate((x, -hood['extent']-s['skirt'], hood['top']))


def mounts(job):
    for side in (-1, 1):
        for x, y, bore in cad.mounts(job, side):
            aft = y < -job['stations'][0]['rows'] / 2
            angle = side * 90 if aft else 180 if y > 0 else 0
            yield x, y, bore, angle


def assembly_check(job, play, folder=None):
    s = job['stations'][0]
    top, pcb = job['hood']['top'], s['bt']
    pin, fork, washer = parts(top, pcb, play)
    mounts_list = list(mounts(job))
    if len(set((x, y) for x, y, _, _ in mounts_list)) != 14:
        raise ValueError('Expected 14 distinct mounting sites')
    board = Manifold.cube((s['bw'], s['bd'], pcb)).translate(
        (-s['bw']/2, s['offset']-s['bd'], -pcb))
    for x, y, bore, _ in mounts_list:
        board -= Manifold.cylinder(pcb+2, bore/2, -1, 64).translate((x, y, -pcb-1))
    frame = list(frame_solids(job, folder))
    # Clearance for the plugged connector plus all ten solder tails underneath.
    obstacles = [
        Manifold.cube((s['plugW'], 40, s['plugH']+s['air'])).translate((.04-s['plugW']/2, -89, 0)),
        Manifold.cube((12, 5, 1.6)).translate((-5.96, -54.73, -pcb-1.6)),
    ]
    for i, c in enumerate(job['stations']):
        x = (i-1.5)*c['pitch']
        slot = c['lw']/2 + c['gap']
        root = c['ld']/2+c['play']-c['beam']
        tip = c['front']+c['pull']
        obstacles.extend([
            Manifold.cube((2*slot, c['ld']/2+tip+80, c['lt']+c['lift'])).translate(
                (x-slot, -c['ld']/2, c['h'])),
            Manifold.cube((c['arm'], tip-root, top-c['h']+6)).translate(
                (x-slot+c['split'], root, c['h'])),
        ])
        for dx in (-c['span']/2, c['span']/2):
            obstacles.append(Manifold.cylinder(top+12, c['port']/2, -1, 48).translate((x+dx, 0, -6)))

    # Use the full rectangular shaft over its travel and allow .25 mm flex
    # per tine while the clip slides on from 4 mm away. Check the envelopes
    # against each other as well as against the parts in their final positions.
    shaft = Manifold.cube((2.24, 1.4, top+pcb+12)).translate((-1.12, -.7, -pcb-6))
    slide = Manifold.cube((7.3, 19.5, 2)).translate((-3.65, -2.9, top))
    previous = []
    for x, y, bore, angle in mounts_list:
        def place(body):
            return body.rotate((0, 0, angle)).translate((x, y, 0))
        if min(bore, s['bore']) - np.hypot(2.24, 1.4) < .3:
            raise ValueError('Less than 0.15 mm radial pin clearance')
        # The pin, washer and clip are checked against one another separately.
        motion = place(shaft + slide + washer + pin)
        name = f'mount {x:g}, {y:g}'
        for obstacle in [board, *frame, *obstacles, *previous]:
            cad.check_clear(obstacle, motion, name)
        previous.append(motion)
        for part, surface, direction in [(washer, board, .05), (fork, frame[1]+frame[3], -.05)]:
            area = (place(part).translate((0, 0, direction)) ^ surface).volume() / abs(direction)
            if area < 10:
                raise ValueError(f'Insufficient bearing area at {name}')
    print('14 insertion envelopes, seats, 4 lids and latch sweeps, feed ports and X9 clear')


def retention_check(top, pcb, play):
    pin, fork, washer = parts(top, pcb, play)
    cad.check_clear(pin, fork, 'fork seated on neck')
    cad.check_clear(pin, washer, 'washer slot')
    # Check that the actual solids prevent sliding off in either direction
    # and prevent axial extraction after the nominal end play is taken up.
    for name, fixed, moved in [
        ('head', washer, pin.translate((0, 0, .1))),
        ('shoulders', fork, pin.translate((0, 0, -play-.1))),
        ('detents', pin, fork.translate((0, 1.45, 0))),
        ('backstop', pin, fork.translate((0, -.5, 0))),
    ]:
        if (fixed ^ moved).volume() < .05:
            raise ValueError(f'Missing engagement at {name}')
    # Test the insertion path with the jaws spread. This deformation is a
    # clearance model only. Material strain and recovery require a print test.
    _, spread, _ = profiles(top, pcb, play)
    for point in spread['outer']:
        point[0] += np.sign(point[0]) * .25 * np.clip((9.5-point[1])/7.4, 0, 1)
    open_fork = cad.extrude(spread)
    for travel in np.linspace(0, 4, 41):
        cad.check_clear(pin, open_fork.translate((0, travel, 0)), 'fork insertion')
    print('Head, shoulders, detents and backstop engaged. Spread fork inserts freely.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('design', nargs='?', type=Path, help='Constructor JSON, defaults to stock')
    parser.add_argument('--frames', type=Path, help='Check against four individual STLs in this directory')
    parser.add_argument('--play', type=float, help='Axial clearance in mm (0 to 0.30)')
    parser.add_argument('--out', type=Path, default=HERE.parent / 'print' / 'screw-free')
    args = parser.parse_args()
    job = cad.profiles(args.design)
    if args.play is None:
        settings = json.loads(args.design.read_text(encoding='utf-8')) if args.design else {}
        args.play = settings.get('shared', {}).get('pinPlay', .15)
    dims = job['hood']['top'], job['stations'][0]['bt'], args.play
    retention_check(*dims)
    assembly_check(job, args.play, args.frames)
    args.out.mkdir(exist_ok=True, parents=True)
    for name, count in [('fastener-test', 1), ('fasteners', 14)]:
        (args.out / f'bee-{name}.stl').write_bytes(plate(*dims, count))


if __name__ == '__main__':
    main()
