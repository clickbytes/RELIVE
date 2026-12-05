import math
import unittest
from analysis.population import merger, sample, time_to_threshold

class PopulationTests(unittest.TestCase):
    def test_merger(self):
        self.assertAlmostEqual(merger(3e10,3e10,.05),5.7e10)
    def test_dormant(self):
        self.assertTrue(math.isinf(time_to_threshold(1,2,0,.1)))
    def test_threshold(self):
        self.assertEqual(time_to_threshold(2,2,0,.1),0)
        self.assertAlmostEqual(time_to_threshold(1,2,2,.5),1)
    def test_reproducibility(self):
        self.assertEqual(sample(1000,.1,42),sample(1000,.1,42))
    def test_edges(self):
        self.assertEqual(sample(100,0,42),(0,0))
        self.assertEqual(sample(100,1,42),(100,1))
