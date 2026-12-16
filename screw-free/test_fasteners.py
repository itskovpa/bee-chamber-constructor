"""Regression checks for the printable through-pin kit."""
import io
import unittest

import numpy as np
import trimesh

import fasteners as kit


class FastenerTest(unittest.TestCase):
    def test_stack_variants(self):
        for top, pcb, play in [(27.8, 1.6, .15), (33, 2, 0), (25, 1, .30)]:
            with self.subTest(top=top, pcb=pcb, play=play):
                kit.retention_check(top, pcb, play)
                pin, fork, washer = kit.parts(top, pcb, play)
                self.assertAlmostEqual(pin.bounding_box()[2], -pcb-3.6)
                self.assertAlmostEqual(pin.bounding_box()[5], top+play+4.6)
                self.assertAlmostEqual(fork.bounding_box()[2], top)
                self.assertAlmostEqual(washer.bounding_box()[5], -pcb)
                kit.cad.check_clear(pin.translate((0, 0, -play)), fork, 'nominal play')
        for play in [-.05, .4, float('nan')]:
            with self.assertRaises(ValueError):
                kit.parts(27.8, 1.6, play)

    def test_actual_plate(self):
        for count, width in [(1, 7), (14, 163)]:
            data = kit.plate(27.8, 1.6, .15, count)
            mesh = trimesh.load_mesh(io.BytesIO(data), file_type='stl')
            np.testing.assert_allclose(mesh.extents, (width, 68.25, 2), atol=1e-5)
            self.assertEqual(kit.cad.component_count(mesh), count*3)
            self.assertTrue(mesh.is_volume)

    def test_stock_and_asymmetric_joint(self):
        job = kit.cad.profiles(None)
        rear, front = [(0, sign*35, 3.2) for sign in (-1, 1)]
        self.assertIn(rear, kit.cad.mounts(job, -1))
        self.assertIn(front, kit.cad.mounts(job, 1))
        self.assertEqual([angle for *_, angle in kit.mounts(job)].count(180), 5)
        self.assertEqual([angle for *_, angle in kit.mounts(job)].count(0), 5)
        kit.assembly_check(job, .15)


if __name__ == '__main__':
    unittest.main()
