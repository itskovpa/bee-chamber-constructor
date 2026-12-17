"""Generate and validate the low-support feeder STLs from constructor profiles."""
import argparse
import io
import json
from pathlib import Path
import subprocess
from zipfile import ZIP_DEFLATED, ZipFile

import numpy as np
import trimesh
from manifold3d import Manifold, Mesh64, triangulate

from export_stl import (ROOT, check_clear, check_joint, component_count, contour,
                        extrude, joined, make_half, printable)


def profiles(settings=None):
    data = settings.read_bytes() if settings else b''
    return json.loads(subprocess.check_output(
        ['node', str(ROOT / 'feeder-profiles.cjs')], input=data))


def loft(levels):
    """Closed mesh joining corresponding XY paths, including concave keyways."""
    paths = np.array([path for _, path in levels], dtype=float)
    x, y = paths[0].T
    if np.sum(x*np.roll(y, -1) - y*np.roll(x, -1)) < 0:
        paths = paths[:, ::-1].copy()
    layers, n, _ = paths.shape
    vertices = np.vstack([np.column_stack((ring, np.full(n, z)))
                          for (z, _), ring in zip(levels, paths)])
    faces = []
    for layer in range(layers-1):
        for i in range(n):
            a = layer*n+i
            b = layer*n+(i+1) % n
            faces.extend([(a, b, b+n), (a, b+n, a+n)])
    faces.extend(triangulate([paths[0]])[:, ::-1])
    faces.extend(triangulate([paths[-1]]) + (layers-1)*n)
    body = Manifold(Mesh64(vertices, np.array(faces, dtype=np.uint64)))
    if body.is_empty() or body.volume() <= 0:
        raise ValueError(f'Invalid loft: {body.status()}')
    return body


def panel(record):
    base = Manifold.extrude(contour(record['path']), record['upper']-record['lower'])
    base = base.translate((0, 0, record['lower']))
    for levels in record['holes']:
        base -= loft(levels)
    for path in record['pockets']:
        base -= Manifold.extrude(contour(path), 1.3).translate((0, 0, record['lower']-.1))
    return joined([base, *map(extrude, record['solids'])])


def clip_shape(clip):
    return Manifold.extrude(contour(clip['outline']), clip['width'])


def installed_clip(c):
    d = c['dir']
    return clip_shape(c).transform([[0, 0, -d, c['x']+d*c['width']/2],
                                    [-d, 0, 0, c['y']], [0, 1, 0, 0]])


def build(job):
    frames, rails = zip(*(make_half(job, side, screw_mounts=False) for side in (-1, 1)))
    left, right, insert = job['parts']
    panels = [panel(left), panel(right)]
    holder = joined([*map(extrude, insert['solids']), *map(loft, insert['lugs'])])
    clips = [installed_clip(c) for c in job['clips']]
    for kind, bodies in [('frames', frames), ('tops', rails), ('panels', panels)]:
        print(kind, [round(b.volume(), 2) for b in bodies], flush=True)
        check_joint(*bodies)
    for a in frames:
        for b in rails:
            check_clear(a, b, 'rail socket')
    s = job['design']['shared']
    board = Manifold.cube((s['bw'], s['bd'], s['bt'])).translate(
        (-s['bw']/2, s['offset']-s['bd'], -s['bt']))
    for x, y, d in job['mounts']:
        board -= Manifold.cylinder(s['bt']+2, d/2, -1, 80).translate((x, y, -s['bt']-1))
    for p in panels:
        check_clear(p, board, 'PCB locators')
        for f in frames:
            check_clear(p, f, 'frame socket')
    for i, c in enumerate(clips):
        for b in [*frames, *rails, *panels, board, *clips[:i]]:
            check_clear(c, b, f'clip {i+1}')
        for j, station in enumerate(job['stations']):
            channel = Manifold.cube((station['lw']+2*station['gap'], 145, station['lt']+station['lift']))
            check_clear(c, channel.translate(((j-1.5)*s['pitch']-station['lw']/2-station['gap'],
                                               -station['ld']/2, station['h'])), 'clamp in lid travel')
    # Displacing either of the seated halves should bring the pilots into
    # contact. Both the inner/outer pair and the centre/rear pair must engage.
    for i, seats in enumerate(job['seats']):
        for name, pin in seats.items():
            upper = name in ('inner', 'outer')
            bottom, top = (frames[i], rails[i]) if upper else (panels[i], frames[i])
            station = 1+i if name == 'inner' else i*3
            h = job['stations'][station]['h'] if upper else 0
            r = pin['d']/2
            point = (pin['x'], pin['y'], h+.05)
            core = Manifold.cylinder(pin['z']-.1, r-.05, -1, 48).translate(point)
            if (core-bottom).volume() > .001 or (core.translate((0, .6, 0)) ^ top).volume() < .01:
                raise ValueError(f'Missing or loose {name} locating pin')
    # The eight seats share identical profiles. Test every locked position
    # plus a sweep in each handed half of the tray.
    for i, x in enumerate(job['ports']):
        tray = panels[i//4]
        seated = holder.translate((x, 0, 0))
        check_clear(tray, seated, 'locked insert')
        check_clear(board, seated, 'insert against PCB')
        if (tray ^ seated.translate((0, 0, -1))).volume() < .1:
            raise ValueError('Insert does not catch')
        if i in (0, 4):
            for angle in range(0, 91, 3):
                turned = holder.rotate((0, 0, angle)).translate((x, 0, 0))
                check_clear(tray, turned, f'insert at {angle} degrees')
            for drop in np.arange(0, s['tray']+s['cavity']+1, .2):
                check_clear(tray, turned.translate((0, 0, -drop)), 'insert withdrawal')
    return frames, rails, panels, holder


def serialize(meshes, label):
    mesh = trimesh.util.concatenate(meshes)
    data = mesh.export(file_type='stl')
    checked = trimesh.load_mesh(io.BytesIO(data), file_type='stl')
    if not checked.is_volume or component_count(checked) != len(meshes) or checked.area_faces.min() < 1e-9:
        raise ValueError(f'Bad STL {label}: {checked.is_volume}, {component_count(checked)} components, '
                         f'minimum area {checked.area_faces.min()}')
    if max(checked.extents) > 256 or any(abs(m.bounds[0, 2]) > 1e-4 for m in meshes):
        raise ValueError(f'Bed fit: {label}')
    print(label, checked.extents.round(3), len(meshes), 'closed bodies', flush=True)
    return data


def pack(meshes, columns, spacing=8):
    result = []
    x = y = height = 0
    for i, part in enumerate(meshes):
        if i and i % columns == 0:
            x, y, height = 0, y+height+spacing, 0
        result.append(part.copy().apply_translation((x, y, 0)))
        x += part.extents[0]+spacing
        height = max(height, part.extents[1])
    return result


def files(job):
    frames, rails, panels, holder = build(job)
    pieces, plates = {}, {}
    for number, (kind, bodies) in enumerate([('frames', frames), ('rail-tops', rails),
                                             ('bottom-panels', panels)], 1):
        meshes = [printable(b, kind == 'rail-tops') for b in bodies]
        for side, mesh in zip(('left', 'right'), meshes):
            pieces[f'{kind}-{side}'] = serialize([mesh], f'{kind}-{side}')
        name = f'{number:02}-{kind}'
        plates[name] = serialize(pack(meshes, 1), name)
    ring = printable(holder)
    pieces['insert-x8'] = serialize([ring], 'insert')
    clips = []
    for c in job['clips']:
        name = 'leg-clamp-x4' if c['leg'] else 'clamp-x7'
        obj = printable(clip_shape(c))
        if name not in pieces:
            pieces[name] = serialize([obj], name)
        clips.append(obj)
    group = pack(clips, len(clips), 4.18)
    row = pack([ring]*8, 4, 5)
    dx = (max(b.bounds[1, 0] for b in group)-max(b.bounds[1, 0] for b in row))/2
    dy = max(b.extents[1] for b in group)+8.5
    group.extend(b.apply_translation((dx, dy, 0)) for b in row)
    plates['04-inserts-and-clamps'] = serialize(group, 'small parts')
    # A shallow crop of chamber 1 tests both rail pins, the latch, slot
    # and actual acrylic sheet without consuming a full frame.
    s = job['stations'][3]
    x = s['pitch']-7
    depth = s['back']+s['front']+s['pull']
    def strip(body, z):
        return body ^ Manifold.cube((job['hood']['edge']-x+1, depth+1, 100)).translate((x, -s['back'], z))
    trial = [printable(strip(frames[1], s['h']-4)), printable(strip(rails[1], 0), True)]
    sample = serialize(pack(trial, 1), 'optional lid and alignment trial')
    # A short cut through the two panel keys tests the joint gap separately
    # from the lid trial, which only spans chamber 1.
    key_crop = Manifold.cube((16, 38, s['tray'])).translate((-8, -19, job['sizes']['lower']))
    keys = [printable(b ^ key_crop) for b in panels]
    joint_sample = serialize(pack(keys, 2), 'optional centre joint trial')
    return plates, pieces, sample, joint_sample


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('revision', type=Path, nargs='?')
    parser.add_argument('--out', type=Path, default=ROOT / 'print' / 'aligned')
    args = parser.parse_args()
    job = profiles(args.revision)
    plates, pieces, sample, joint_sample = files(job)
    args.out.mkdir(exist_ok=True, parents=True)
    for label, entries in [('plates', plates), ('individual', pieces)]:
        with ZipFile(args.out / f'bee-{label}.zip', 'w', compression=ZIP_DEFLATED) as z:
            for name, data in entries.items():
                filename = f'bee-{name}.stl'
                z.writestr(filename, data)
                if label == 'plates':
                    (args.out / filename).write_bytes(data)
    (args.out / 'bee-fit-test.stl').write_bytes(sample)
    (args.out / 'bee-joint-test.stl').write_bytes(joint_sample)
    (args.out / 'bee-feeders.json').write_text(json.dumps(job['design'], indent=2)+'\n', encoding='utf-8')


if __name__ == '__main__':
    main()
