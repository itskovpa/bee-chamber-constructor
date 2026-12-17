"""Build binary STLs in millimetres using the offline constructor's profiles."""
import argparse
import io
import json
from pathlib import Path
import subprocess

from manifold3d import CrossSection, Manifold, Mesh64, OpType
import numpy as np
import trimesh


ROOT = Path(__file__).resolve().parent


def profiles(settings):
    # Only the local application code runs in Node. The optional design is JSON data.
    script = (ROOT / 'index.html').read_text(encoding='utf-8').split('<script>')[1]
    script = script.split('// Orthographic projection')[0] + """
    const data=require('node:fs').readFileSync(0,'utf8');
    if(data)design=validate(JSON.parse(data));
    visible.delete('Lids');visible.delete('Board');
    const solids=[];
    geometry(solids);
    console.log(JSON.stringify({solids,stations:ids.map(config),...inspect(),
      ...footprint(design.shared),spacing,plateSize,hood:canopy(design.shared),
      rear:[-1,1].map(side=>rearMounts(design.shared,side))}));
    """
    if settings and 'clipPlay' in json.loads(settings.read_text(encoding='utf-8')).get('shared', {}):
        raise ValueError('Use Bee-integrated.html to export integral clips. This CLI builds the screw-bore frame.')
    result = subprocess.run(['node', '-e', script], check=True, capture_output=True,
                            input=settings.read_text(encoding='utf-8') if settings else '',
                            encoding='utf-8')
    job = json.loads(result.stdout)
    if job['warnings']:
        raise ValueError('\n'.join(job['warnings']))
    return job


def contour(points):
    path = np.asarray(points, dtype=float)
    x, y = path.T
    if np.sum(x * np.roll(y, -1) - y * np.roll(x, -1)) < 0:
        path = path[::-1]
    return CrossSection(np.ascontiguousarray(path))


def grip_cutter(rows):
    """Join the constructor's front-facing sections into a closed cutting tool."""
    points = np.array(rows, dtype=float)
    # Carry the cutter past the front and top to avoid coincident faces.
    points[:, [0, -1], 2] += 1
    points = np.concatenate((points, points[-1:] + [0, 1, 0]))
    count, width, _ = points.shape
    # The first section collapses each corner arc to a single vertex.
    vertices, indices = np.unique(points.reshape(-1, 3), axis=0, return_inverse=True)
    rings = indices.reshape(count, width)
    triangles = []
    for front, back in zip(rings[1:], rings[:-1]):
        for i in range(width):
            triangles.extend([(back[i-1], back[i], front[i]),
                              (back[i-1], front[i], front[i-1])])
    for ring in [rings[0, ::-1], rings[-1]]:
        triangles.extend((ring[0], ring[i], ring[i+1]) for i in range(1, width-1))
    faces = np.array([t for t in triangles if len(set(t)) == 3], dtype=np.uint64)
    cutter = Manifold(Mesh64(vertices, faces))
    if cutter.is_empty() or cutter.volume() <= 0:
        raise ValueError(f'Invalid grip profile: {cutter.status()}')
    return cutter


def extrude(item):
    section = contour(item['outer'])
    for hole in item['holes']:
        section -= contour(hole)
    body = Manifold.extrude(section, item['length']).translate((0, 0, item['start']))
    return body - grip_cutter(item['grip']) if 'grip' in item else body


def mounts(job, side):
    s = job['stations'][0]
    yield 0, side*s['rows']/2, s['hole']
    for j in (1, 2):
        for y in [-s['rows']/2, s['rows']/2]:
            yield j*side*s['pitch'], y, s['hole']
    yield from job['rear'][int(side > 0)]


def joined(parts):
    return Manifold.batch_boolean(parts, OpType.Add).simplify(1e-5)


def check_clear(body, item, name):
    if (body ^ item).volume() > 1e-5:
        raise ValueError(f'Obstruction in {name}')


def clearance_check(base, top, released, job, side, *, screw_mounts=True):
    s = job['stations'][0]
    check_clear(base, top, 'top seating on base')
    body = base + top
    check_clear(body, Manifold.cube((s['plugW'], 40, s['plugH'] + s['air'])).translate(
        (.04 - s['plugW']/2, -89, 0)), 'X9 connector')
    for i in ([0, 1] if side < 0 else [2, 3]):
        c = job['stations'][i]
        x = (i - 1.5) * c['pitch']
        check_clear(body, Manifold.cube((16, 12, c['chipH'] + c['air'])).translate(
            (x - 9, -51.25, 0)), 'component group')
        for dx in [-c['span']/2, c['span']/2]:
            check_clear(body, Manifold.cylinder(c['h'], c['port']/2, -1, 48).translate(
                (x + dx, 0, 0)), 'feed hole')

        if c['grip'] and c['cut']:
            # The central portion must be completely open above mid-height
            # and backed by solid material all the way down to the board.
            radius = c['gripRadius']
            width = c['grip'] - 2*radius
            lower = Manifold.cube((width, c['cut'], c['h']/2)).translate(
                (x-width/2, c['front']-c['cut'], 0))
            if (lower - base).volume() > 1e-5:
                raise ValueError(f'Missing recess floor in chamber {4-i}')
            # Above the floor fillet the full central width must be clear.
            upper = Manifold.cube((width, c['cut'], c['h']/2-radius)).translate(
                (x-width/2, c['front']-c['cut'], c['h']/2+radius))
            check_clear(base, upper, 'upper finger recess')
            centre = Manifold.cube((width, c['cut']-radius, c['h']/2)).translate(
                (x-width/2, c['front']-c['cut']+radius, c['h']/2))
            check_clear(base, centre, 'finger recess floor')

        # Validate maximum slot occupancy, then try pulling a real-size panel
        # past the tooth at both extremes of its lateral and vertical play.
        org = (x-c['lw']/2-c['gap']+.001, -c['ld']/2+.001, c['h']+.001)
        w, h = c['lw']+2*c['gap']-.002, c['lt']+c['lift']-.002
        check_clear(body, Manifold.cube((w, c['ld']-.002, h)).translate(org), 'closed lid')
        sweep = Manifold.cube((w, c['ld']+c['front']+c['pull'], h)).translate(org)
        check_clear(base + released, sweep, 'lid travel with teeth lifted clear')
        for dx in [-c['gap'], c['gap']]:
            for dz in [0, c['lift']]:
                panel = Manifold.cube((c['lw'], c['ld'], c['lt'])).translate(
                    (x-c['lw']/2+dx, -c['ld']/2+c['play']+.5, c['h']+dz))
                if (top ^ panel).volume() < .1:
                    raise ValueError(f'Catch misses lid {4-i}')
                check_clear(released, panel, 'rail under play')

    if not screw_mounts:
        return
    for x, y, d in mounts(job, side):
        check_clear(body, Manifold.cylinder(120, d/2, -1, 48).translate((x, y, 0)), 'mount')
        ring = Manifold.cylinder(1, s['bore']/2+.55, -1, 64) - Manifold.cylinder(
            1, s['bore']/2+.08, -1, 64)
        for part, z in [(base, 1), (top, job['hood']['top']-1)]:
            if (ring.translate((x, y, z)) - part).volume() > 1e-5:
                raise ValueError(f'Incomplete screw seat at {x}, {y}')


def make_half(job, side, *, screw_mounts=True):
    parts = {'base': [], 'top': [], 'teeth': []}
    for item in job['solids']:
        if item['side'] != side:
            continue
        key = 'teeth' if item['tab'] == 'tooth' else item['part']
        parts[key].append(extrude(item))
    # Removing just the teeth from the clearance model is conservative for
    # the beam, which moves further away from the lid when lifted.
    released = joined(parts['top'])
    base = joined(parts['base'])
    top = joined([released, *parts['teeth']])
    clearance_check(base, top, released, job, side, screw_mounts=screw_mounts)
    return base, top


def check_joint(left, right):
    # Non-overlapping XY projections guarantee a free vertical assembly path.
    if (left.project() ^ right.project()).area() > 1e-5:
        raise ValueError('Halves obstruct vertical assembly')
    for delta in [(2, 0, 0), (0, 1, 0), (0, -1, 0)]:
        if (left ^ right.translate(delta)).volume() < .1:
            raise ValueError(f'Joint does not constrain translation {delta}')


def printable(body, upside_down=False):
    # In the editor +Y is the front. STL +Y points away from the operator.
    oriented = body.mirror((0, 1, 0))
    if upside_down:
        # A rigid flip preserves the handedness of the offset screw tabs.
        oriented = oriented.rotate((180, 0, 0))
    mesh = oriented.to_mesh()
    result = trimesh.Trimesh(mesh.vert_properties[:, :3], mesh.tri_verts, process=False)
    result.apply_translation(-result.bounds[0])
    return result


def component_count(mesh):
    remaining = set(range(len(mesh.vertices)))
    edges = [set() for _ in mesh.vertices]
    for a, b in mesh.edges:
        edges[a].add(b)
        edges[b].add(a)
    count = 0
    while remaining:
        count += 1
        todo = [remaining.pop()]
        while todo:
            found = edges[todo.pop()] & remaining
            remaining.difference_update(found)
            todo.extend(found)
    return count


def in_pocket(triangle, objects):
    for obj in objects:
        if 'engraving' not in obj.metadata:
            continue
        depth, paths = obj.metadata['engraving']
        if np.max(np.abs(triangle[:, 2] - depth)) > 1e-5:
            continue
        x, y = triangle.mean(axis=0)[:2] - obj.bounds[0, :2]
        for path in paths:
            inside = False
            for (u, v), (r, s) in zip(path, np.roll(path, 1, axis=0)):
                if (v > y) != (s > y) and x < u + (y-v)*(r-u)/(s-v):
                    inside = not inside
            if inside:
                return True
    return False


def verify(mesh, objects):
    count = len(objects)
    if not mesh.is_volume or component_count(mesh) != count or mesh.area_faces.min() < 1e-9:
        raise ValueError('Not a closed solid or unexpected component count')
    if abs(mesh.bounds[0, 2]) > 1e-5:
        raise ValueError('Part is not flat on the bed')
    # Only the horizontal floors of the engraved digits may bridge.
    nz = mesh.face_normals[:, 2]
    unsupported = (nz < -1e-5) & (mesh.triangles[:, :, 2].max(axis=1) > 1e-5)
    for triangle in mesh.triangles[unsupported]:
        if not in_pocket(triangle, objects):
            raise ValueError(f'Unsupported triangle: {triangle}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('design', nargs='?', type=Path)
    parser.add_argument('--out', type=Path, default=ROOT / 'print' / 'stl')
    parser.add_argument('--extras', action='store_true', help='Also write plate layouts and fit tests')
    args = parser.parse_args()
    job = profiles(args.design)
    halves = [make_half(job, side) for side in (-1, 1)]
    bases, tops = zip(*halves)
    check_joint(*bases)
    check_joint(*tops)
    check_clear(bases[0], tops[1], 'opposite top')
    check_clear(bases[1], tops[0], 'opposite top')
    s = job['stations'][0]
    files = {}

    def add(label, objects):
        mesh = trimesh.util.concatenate(objects)
        if max(mesh.extents) > job['plateSize']:
            raise ValueError(f'{label} exceeds bed dimensions')
        data = mesh.export(file_type='stl')
        loaded = trimesh.load_mesh(io.BytesIO(data), file_type='stl')
        verify(loaded, objects)
        files[label] = data
        print(label, loaded.extents.round(3), len(loaded.faces), 'triangles,',
              component_count(loaded), 'closed bodies;', round(loaded.volume, 2), 'mm^3')
        return loaded

    def pair(label, a, b, axis=1):
        a = a.copy()
        delta = [0, 0, 0]
        delta[axis] = b.extents[axis]+job['spacing']
        a.apply_translation(delta)
        if axis == 1:
            b = b.copy()
            b.apply_translation(((a.extents[0]-b.extents[0])/2, 0, 0))
        if a.bounds[1, axis] <= job['plateSize']:
            add(label, [a, b])

    for kind, bodies in [('base', bases), ('top', tops)]:
        meshes = []
        for body, side in zip(bodies, ['left', 'right']):
            mesh = printable(body, kind == 'top')
            depth = job['topDepth' if kind == 'top' else 'depth']
            width = job['half']
            if kind == 'top':
                sign = -1 if side == 'left' else 1
                for item in job['solids']:
                    if item['side'] == sign and 'pockets' in item:
                        origin = np.array(body.bounding_box()[:2])
                        paths = [np.array(path) - origin for path in item['pockets']]
                        mesh.metadata['engraving'] = (item['length'], paths)
            if not np.allclose(mesh.extents[:2], [width, depth], atol=1e-4):
                raise ValueError(f'{kind} footprint differs from the constructor')
            meshes.append(mesh)
            loaded = add(f'{kind}-{side}', [mesh])
            # Return the serialized print to assembly space by rotating the
            # top about X. Translation alone must then align all vertices.
            actual = loaded.vertices.copy()
            if kind == 'top':
                actual[:, 1:] *= -1
            expected = body.mirror((0, 1, 0)).to_mesh().vert_properties[:, :3].astype(float)
            actual += expected.min(axis=0) - actual.min(axis=0)
            for point in actual:
                if not np.any(np.max(np.abs(expected-point), axis=1) < 5e-5):
                    raise ValueError(f'Print rotation does not restore {kind}-{side}')
        if args.extras and job['both']:
            pair(f'{kind}-plate', *meshes)

    if args.extras:
        fit_tests(job, bases, tops, pair)
    args.out.mkdir(exist_ok=True, parents=True)
    for label, data in files.items():
        (args.out / f'bee-{label}.stl').write_bytes(data)


def fit_tests(job, bases, tops, pair):
    s = job['stations'][0]
    strip = Manifold.cube((18, s['back']+s['front'], 4)).translate((-9, -s['back'], 0))
    pair('joint-test', *(printable(body ^ strip) for body in bases), axis=0)

    # Keep the whole finger recess and 2 mm of material beneath it.
    start = -job['hood']['edge']
    w = -s['pitch']+4-start
    def crop(z, h):
        return Manifold.cube((w, s['front']+s['pull']+s['back'], h)).translate(
            (start, -s['back'], z))
    trial_h = s['h']/2 + 2
    trial = printable(bases[0] ^ crop(s['h']-trial_h, trial_h))
    rail = printable(tops[0] ^ crop(0, job['hood']['top']+1), True)
    pair('latch-test', trial, rail)


if __name__ == '__main__':
    main()
