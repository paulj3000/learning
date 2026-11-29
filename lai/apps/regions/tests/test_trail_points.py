import math

import pytest

from apps.regions.trail_points import MAX_TRAIL_POINTS, arc_trail, curve_trail


def gaps(points):
    return [math.dist(a, b) for a, b in zip(points, points[1:], strict=False)]


def test_arc_hits_both_ends_and_peaks_in_the_middle():
    points = arc_trail((0, 1, 0), (4, 1, 0), 1.5, 5)
    assert points[0] == (0, 1, 0)
    assert points[-1] == (4, 1, 0)
    assert max(p[1] for p in points) > 2.0
    assert points[2][1] == max(p[1] for p in points)
    assert points[2][0] == pytest.approx(2, abs=0.01)


def test_arc_points_are_evenly_spaced():
    spacing = gaps(arc_trail((0, 0, 0), (6, 0, 2), 2.0, 12))
    assert max(spacing) - min(spacing) < 0.02


def test_zero_height_arc_is_a_straight_line():
    points = arc_trail((0, 0, 0), (3, 0, 0), 0, 4)
    assert [p[0] for p in points] == [0, 1, 2, 3]
    assert {p[1] for p in points} == {0}


def test_curve_passes_through_its_ends_and_is_even():
    controls = [(0, 0, 0), (3, 0, 2), (6, 0, 0), (9, 0, 3)]
    points = curve_trail(controls, 10)
    assert points[0] == (0, 0, 0)
    assert points[-1] == (9, 0, 3)
    spacing = gaps(points)
    # Chords on a bend are a little shorter than the arc between them; equal arc length is the rule.
    mean = sum(spacing) / len(spacing)
    assert all(abs(g - mean) < 0.1 * mean for g in spacing)


def test_curve_is_deterministic():
    controls = [(0, 0, 0), (2, 1, 3), (5, 0, 4)]
    assert curve_trail(controls, 7) == curve_trail(controls, 7)


def test_sixty_points_are_allowed():
    assert len(curve_trail([(0, 0, 0), (10, 0, 10)], 60)) == 60


@pytest.mark.parametrize("count", [0, 1, MAX_TRAIL_POINTS + 1])
def test_bad_counts_are_refused(count):
    with pytest.raises(ValueError):
        arc_trail((0, 0, 0), (1, 0, 0), 1, count)


def test_a_curve_needs_two_controls():
    with pytest.raises(ValueError):
        curve_trail([(0, 0, 0)], 4)
