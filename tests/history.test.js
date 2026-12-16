import test from "node:test";
import assert from "node:assert/strict";
import { loadHistoryBatches, toSamples, trailSections } from "./card.js";

test("loadHistoryBatches: fetches the range in spans and joins each entity's rows in order", async () => {
  const calls = [];
  const progress = [];
  const rows = await loadHistoryBatches(0, 25, 10, async (from, to) => {
    calls.push([from, to]);
    return { "person.a": [{ at: from }], ...(from === 10 ? { "person.b": [{ at: from }] } : {}) };
  }, (fraction) => progress.push(fraction), () => true);
  assert.deepEqual(calls, [[0, 10], [10, 20], [20, 25]]);
  assert.deepEqual(rows["person.a"].map(({ at }) => at), [0, 10, 20]);
  assert.deepEqual(rows["person.b"].map(({ at }) => at), [10]);
  assert.deepEqual(progress, [0.4, 0.8, 1]);
});

test("loadHistoryBatches: stops with an AbortError once superseded", async () => {
  let current = true;
  await assert.rejects(loadHistoryBatches(0, 30, 10, async () => { current = false; return {}; }, undefined, () => current),
    { name: "AbortError" });
});

test("loadHistoryBatches: an empty range fetches nothing", async () => {
  assert.deepEqual(Object.keys(await loadHistoryBatches(5, 5, 10, () => assert.fail("fetched"), undefined, () => true)), []);
});

const row = (second, lat, lon, extra = {}) => ({ lu: second, s: "not_home", a: { latitude: lat, longitude: lon, ...extra } });

test("toSamples: sorted samples from the start, with the last earlier one as the baseline", () => {
  const { day, baseline, trail } = toSamples([row(300, 1, 1), row(100, 0, 0), row(200, 0.5, 0.5)], 150);
  assert.deepEqual(day.map(({ second }) => second), [200, 300]);
  assert.equal(baseline.second, 100);
  assert.equal(trail.length, 2);
  assert.deepEqual(day[0].point, [0.5, 0.5]);
  assert.equal(day[0].timestamp.getTime(), 200_000);
});

test("toSamples: last_changed when there is no last_updated; rows without a position are skipped", () => {
  const { day } = toSamples([{ lc: 10, a: { latitude: 1, longitude: 2 } }, { lu: 20, a: {} }, { a: { latitude: 1, longitude: 2 } },
    { lu: 30, a: { latitude: 99, longitude: 2 } }], 0);
  assert.deepEqual(day.map(({ second }) => second), [10]);
});

test("toSamples: nothing in range keeps the latest earlier sample as the baseline", () => {
  const { day, baseline, trail } = toSamples([row(100, 0, 0), row(200, 1, 1)], 500);
  assert.deepEqual(day, []);
  assert.equal(baseline.second, 200);
  assert.deepEqual(trail, []);
});

test("toSamples: the trail skips repeated positions; the name is the latest friendly name", () => {
  const { day, trail, name } = toSamples([row(1, 0, 0, { friendly_name: "Old" }), row(2, 0, 0), row(3, 1, 1, { friendly_name: "New " }), row(4, 1, 1)], 0);
  assert.equal(day.length, 4);
  assert.deepEqual(trail.map(({ second }) => second), [1, 3]);
  assert.equal(name, "New");
  assert.equal(toSamples([], 0).name, "");
});

test("trailSections: the played part is solid, before and after are faded", () => {
  const trail = [0, 1, 2, 3, 4, 5];
  assert.deepEqual(trailSections(trail, 0, 6, 6), [{ points: trail, faded: false }]);
  assert.deepEqual(trailSections(trail, 2, 4, 5), [
    { points: [0, 1, 2], faded: true },
    { points: [4, 5], faded: true },
    { points: [2, 3], faded: false },
  ]);
});

test("trailSections: nothing to draw, or nothing in range", () => {
  assert.deepEqual(trailSections([0], 0, 1, 1), []);
  assert.deepEqual(trailSections([0, 1, 2], 3, 3, 3), [{ points: [0, 1, 2], faded: true }]);
});
