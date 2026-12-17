import test from "node:test";
import assert from "node:assert/strict";
import { distanceMeters, tripDistance, movementIntervals, clamp, compactFollowBounds } from "./card.js";

const near = (actual, expected, tolerance) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≉ ${expected}`);

test("distanceMeters: great-circle distance", () => {
  near(distanceMeters([51.5074, -0.1278], [48.8566, 2.3522]), 343_560, 600); // London to Paris
  near(distanceMeters([0, 0], [0, 1]), 111_195, 5);
  assert.equal(distanceMeters([10, 10], [10, 10]), 0);
  near(distanceMeters([0, 179.9], [0, -179.9]), 22_239, 5); // across the date line
  near(distanceMeters([0, 0], [0, 180]), Math.PI * 6371008.8, 1); // antipodes
});

test("tripDistance: sums the legs between two sample indexes", () => {
  const day = [[0, 0], [0, 1], [0, 2], [0, 3]].map((point) => ({ point }));
  near(tripDistance(day, 0, 4), 3 * 111_195, 15);
  near(tripDistance(day, 1, 3), 111_195, 5);
  assert.equal(tripDistance(day, 2, 3), 0);
});

// Samples about `metres` east of the last, `seconds` apart.
function walk(steps) {
  let second = 0;
  let lon = 0;
  return steps.map(([seconds, metres, accuracy]) => {
    second += seconds;
    lon += metres / 111_195;
    return { second, point: [0, lon], attributes: accuracy === undefined ? {} : { gps_accuracy: accuracy } };
  });
}

test("movementIntervals: staying put is no movement", () => {
  assert.deepEqual(movementIntervals(walk([[0, 0], [60, 5], [60, 5], [60, 5]]), 50), []);
  assert.deepEqual(movementIntervals(walk([[0, 0]]), 50), []);
});

test("movementIntervals: a move is shaded from when it started", () => {
  const intervals = movementIntervals(walk([[0, 0], [60, 0], [60, 40], [60, 40], [60, 0]]), 50);
  assert.deepEqual(intervals, [{ start: 60, end: 180 }]);
});

test("movementIntervals: consecutive moves join into one interval", () => {
  assert.deepEqual(movementIntervals(walk([[0, 0], [60, 100], [60, 100], [60, 100]]), 50), [{ start: 0, end: 180 }]);
});

test("movementIntervals: GPS accuracy raises the threshold", () => {
  assert.deepEqual(movementIntervals(walk([[0, 0, 200], [60, 100, 200]]), 50), []);
  assert.deepEqual(movementIntervals(walk([[0, 0, 200], [60, 250, 200]]), 50), [{ start: 0, end: 60 }]);
});

test("movementIntervals: a jump after a long gap between samples is an instant, not a shaded hour", () => {
  assert.deepEqual(movementIntervals(walk([[0, 0], [3600, 1000]]), 50), [{ start: 3600, end: 3600 }]);
});

test("clamp", () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-1, 0, 10), 0);
  assert.equal(clamp(11, 0, 10), 10);
});

test("compactFollowBounds: unchanged within half the globe", () => {
  const points = [[0, -10], [0, 10]];
  assert.equal(compactFollowBounds(points, 0), points);
});

test("compactFollowBounds: points across the date line are kept together near the map's longitude", () => {
  const shifted = compactFollowBounds([[0, 179], [0, -179]], 180);
  assert.deepEqual(shifted, [[0, 179], [0, 181]]);
  const west = compactFollowBounds([[0, 179], [0, -179]], -180);
  assert.deepEqual(west, [[0, -181], [0, -179]]);
});
