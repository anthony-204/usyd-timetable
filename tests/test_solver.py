import unittest

from api.lib.solver import solve


class TestChoices(unittest.TestCase):
    def test_linked_days_and_conflicts(self):
        problem = dict(choices=[[0, 1], [2]], weekdays=[[1], [2, 3], [1]], incompatible=[[0, 2]], max=3)
        self.assertEqual(solve(problem)['chosen'], [1, 2])
        problem['max'] = 2
        self.assertEqual(solve(problem)['chosen'], [])

    def test_same_clock_time_in_separate_weeks(self):
        result = solve(dict(choices=[[0], [1]], weekdays=[[0], [0]], incompatible=[], max=1))
        self.assertEqual(result['chosen'], [0, 1])
