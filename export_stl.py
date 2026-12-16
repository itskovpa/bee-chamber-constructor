"""Build binary STLs in millimetres using the offline constructor's profiles."""
import argparse
import io
import json
from pathlib import Path
import subprocess

from manifold3d import CrossSection, Manifold, OpType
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


def extrude(item):
    section = contour(item['outer'])
    for hole in item['holes']:
        section -= contour(hole)
    solid = Manifold.extrude(section, item['length'])
    if item['axis'] == 'y':
        return solid.rotate((90, 0, 0)).translate((0, item['start'] + item['length'], 0))
    return solid.translate((0, 0, item['start']))


def clearance_check(body, job, side):
    def clear(block, name):
        if (body ^ block).volume() > 1e-5:
            raise ValueError(f'Obstruction in {name}')

    s = job['stations'][0]
    # The plug envelope continues past the skirt. The seal is intentionally open here.
    clear(Manifold.cube((s['plugW'], 40, s['plugH'] + s['air'])).translate(
        (.04 - s['plugW']/2, -89, 0)), 'X9 connector')
    for i in ([0, 1] if side < 0 else [2, 3]):
        c = job['stations'][i]
        x = (i - 1.5) * c['pitch']
        clear(Manifold.cube((16, 12, c['chipH'] + c['air'])).translate(
            (x - 9, -51.25, 0)), 'component group')
        # Sweep from fully closed past the front face, allowing lateral play.
        clear(Manifold.cube((c['lw'] + 2*c['gap'] - .002, c['ld'] + c['front'],
                             c['lt'] + c['lift'] - .002)).translate(
            (x - c['lw']/2 - c['gap'] + .001, -c['ld']/2 + .001, c['h'] + .001)),
            'sliding lid')
        for dx in [-c['span']/2, c['span']/2]:
            clear(Manifold.cylinder(c['h'], c['port']/2, -1, 48).translate(
                (x + dx, 0, 0)), 'feed hole')
    # A complete annulus at every seat proves the hole belongs to this part.
    for x, y, d, z in mounts(job, side):
        clear(Manifold.cylinder(100, d/2, -1, 48).translate((x, y, 0)), 'mounting hole')
        clear(Manifold.cylinder(100, 3, -1, 48).translate((x, y, z-2)), 'screw head')
        ring = Manifold.cylinder(1, s['bore']/2+.55, -1, 64) - Manifold.cylinder(
            1, s['bore']/2+.08, -1, 64)
        if (ring.translate((x, y, 1)) - body).volume() > 1e-5:
            raise ValueError(f'Incomplete screw seat at {x}, {y}')


def mounts(job, side):
    s = job['stations'][0]
    pair = job['stations'][:2][::-1] if side < 0 else job['stations'][2:]
    yield 0, side*s['rows']/2, s['hole'], pair[0]['h']
    for j in (1, 2):
        z = min(c['h'] for c in pair[j-1:])
        for y in [-s['rows']/2, s['rows']/2]:
            yield j*side*s['pitch'], y, s['hole'], z
    for x, y, d in job['rear'][int(side > 0)]:
        yield x, y, d, job['hood']['top']


def make_half(job, side):
    s = job['stations'][0]
    pieces, cuts = [], []
    for item in job['solids']:
        if item['side'] != side:
            continue
        solid = extrude(item)
        # Clearance between the right canopy and left rear tab on insertion.
        if side > 0 and item['axis'] == 'y' and item['start'] < -s['back']:
            solid -= Manifold.cube((6, s['seam']+1, 100)).translate(
                (0, -s['back']-s['seam'], 0))
        (cuts if item.get('cut') else pieces).append(solid)
    for x, y, _, z in mounts(job, side):
        cuts.append(Manifold.cylinder(100, 3.1, -1, 64).translate((x, y, z-2.2)))
    body = Manifold.batch_boolean(pieces, OpType.Add) - Manifold.batch_boolean(cuts, OpType.Add)
    body = body.simplify(1e-5)
    clearance_check(body, job, side)
    return body


def check_joint(left, right):
    # Non-overlapping XY projections guarantee a free vertical assembly path.
    if (left.project() ^ right.project()).area() > 1e-5:
        raise ValueError('Halves obstruct vertical assembly')
    for delta in [(2, 0, 0), (0, 1, 0), (0, -1, 0)]:
        if (left ^ right.translate(delta)).volume() < .1:
            raise ValueError(f'Joint does not constrain translation {delta}')


def printable(body):
    # In the editor +Y is the front. STL +Y points away from the operator.
    mesh = body.mirror((0, 1, 0)).to_mesh()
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


def verify(mesh, count):
    if not mesh.is_volume or component_count(mesh) != count or mesh.area_faces.min() < 1e-9:
        raise ValueError('Not a closed solid or unexpected component count')
    if abs(mesh.bounds[0, 2]) > 1e-5:
        raise ValueError('Part is not flat on the bed')
    # A horizontal base on the build plate is allowed. Elsewhere require
    # downward-facing normals to have slope at least 45 degrees from horizontal.
    unsupported = (mesh.face_normals[:, 2] < -2**-.5 - 1e-4) & (
        mesh.triangles[:, :, 2].max(axis=1) > 1e-5)
    if unsupported.any():
        raise ValueError(f'Unsupported triangles: {mesh.triangles[unsupported][:3]}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('design', nargs='?', type=Path)
    parser.add_argument('--out', type=Path, default=ROOT / 'print')
    args = parser.parse_args()
    job = profiles(args.design)
    bodies = [make_half(job, side) for side in (-1, 1)]
    check_joint(*bodies)
    meshes, samples = {}, []
    s = job['stations'][0]
    strip = Manifold.cube((18, s['back']+s['front'], 4)).translate((-9, -s['back'], 0))
    for body, label in zip(bodies, ('left', 'right')):
        mesh = printable(body)
        samples.append(printable(body ^ strip))
        if not np.allclose(mesh.extents[:2], [job['half'], job['depth']], atol=1e-4):
            raise ValueError('Print footprint differs from the constructor')
        meshes[label] = mesh
    samples[1].apply_translation([samples[0].extents[0]+5, 0, 0])
    meshes['joint-test'] = trimesh.util.concatenate(samples)
    if job['both']:
        upper = meshes['left'].copy()
        upper.apply_translation([0, job['depth'] + job['spacing'], 0])
        meshes['plate'] = trimesh.util.concatenate([upper, meshes['right']])
    files = {}
    for label, mesh in meshes.items():
        data = mesh.export(file_type='stl')
        # Verify the serialized 32-bit file after welding duplicate vertices.
        loaded = trimesh.load_mesh(io.BytesIO(data), file_type='stl')
        verify(loaded, 2 if label in ('plate', 'joint-test') else 1)
        if max(loaded.extents) > job['plateSize']:
            raise ValueError('Part exceeds bed dimensions')
        files[label] = data
        print(label, loaded.extents.round(3), len(loaded.faces), 'triangles,',
              component_count(loaded), 'closed bodies;', round(loaded.volume, 2), 'mm^3')
    args.out.mkdir(exist_ok=True, parents=True)
    for label, data in files.items():
        (args.out / f'bee-{label}.stl').write_bytes(data)


if __name__ == '__main__':
    main()
