"""Pure authoring helpers for pickup trails (Treasure Rush 2.0 ER-07).

A course lays about 20 doubloons along arcs and curves (Crocodile Creek: four in a jump arc over
the first log, a curve across the islet). These helpers turn a few authored points into evenly
spaced positions for a seed to emit as collectible placements. They are data only: no engine
runtime, no Django, no randomness, so a seed is reproducible and the result is testable.

Positions are `(x, y, z)` tuples in metres, rounded to millimetres. "Even" means equal distance
along the path, endpoints included.
"""

from __future__ import annotations

import math

Point = tuple[float, float, float]

MAX_TRAIL_POINTS = 64
_DENSITY = 64  # samples per requested point before resampling by arc length


def arc_trail(start: Point, end: Point, apex_height: float, count: int) -> list[Point]:
    """A jump arc: `count` points from `start` to `end` over a parabola rising `apex_height`.

    The parabola peaks halfway, `apex_height` above the straight line between the ends, so a
    short trail over a log teaches the jump. A height of 0 is a straight line.
    """
    _check_count(count)
    steps = count * _DENSITY
    dense: list[Point] = []
    for i in range(steps + 1):
        t = i / steps
        dense.append(
            (
                start[0] + (end[0] - start[0]) * t,
                start[1] + (end[1] - start[1]) * t + 4 * apex_height * t * (1 - t),
                start[2] + (end[2] - start[2]) * t,
            )
        )
    return _resample(dense, count)


def curve_trail(controls: list[Point], count: int) -> list[Point]:
    """A smooth trail through every control point (Catmull-Rom), `count` points evenly spaced."""
    _check_count(count)
    if len(controls) < 2:
        raise ValueError("a curve needs at least two control points")
    padded = [controls[0], *controls, controls[-1]]
    per_segment = max(count, 2) * _DENSITY // (len(controls) - 1)
    dense: list[Point] = []
    for s in range(len(controls) - 1):
        p0, p1, p2, p3 = padded[s : s + 4]
        for i in range(per_segment):
            dense.append(_catmull_rom(p0, p1, p2, p3, i / per_segment))
    dense.append(controls[-1])
    return _resample(dense, count)


def _catmull_rom(p0: Point, p1: Point, p2: Point, p3: Point, t: float) -> Point:
    t2, t3 = t * t, t * t * t
    return (
        *(
            0.5
            * (
                2 * p1[k]
                + (p2[k] - p0[k]) * t
                + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
                + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3
            )
            for k in range(3)
        ),
    )  # type: ignore[return-value]


def _resample(dense: list[Point], count: int) -> list[Point]:
    lengths = [0.0]
    for a, b in zip(dense, dense[1:], strict=False):
        lengths.append(lengths[-1] + math.dist(a, b))
    total = lengths[-1]
    if total == 0:
        return [_round(dense[0])] * count
    out: list[Point] = []
    j = 0
    for i in range(count):
        target = total * i / (count - 1)
        while j < len(dense) - 2 and lengths[j + 1] < target:
            j += 1
        span = lengths[j + 1] - lengths[j]
        f = 0.0 if span == 0 else (target - lengths[j]) / span
        a, b = dense[j], dense[j + 1]
        out.append(
            _round((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f))
        )
    return out


def _round(p: Point) -> Point:
    return (round(p[0], 3), round(p[1], 3), round(p[2], 3))


def _check_count(count: int) -> None:
    if not 2 <= count <= MAX_TRAIL_POINTS:
        raise ValueError(f"a trail has 2 to {MAX_TRAIL_POINTS} points, not {count}")
