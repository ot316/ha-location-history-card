import test from "node:test";
import assert from "node:assert/strict";
import * as f from "./card.js";

const z = (id, name, extra = {}) => ({ entity_id: id, state: "0", attributes: { friendly_name: name, latitude: 51.6, longitude: -0.1, radius: 100, ...extra } });
const states = Object.fromEntries([
  z("zone.home", "Home"), z("zone.work", "Work", { icon: "mdi:briefcase" }), z("zone.kings_cross", "King's Cross"),
  z("zone.gym", "Gym", { passive: true }), { entity_id: "zone.nowhere", state: "0", attributes: { friendly_name: "Nowhere" } },
  { entity_id: "zone.unnamed", state: "0", attributes: { latitude: 1, longitude: 2 } },
  { entity_id: "person.oli", state: "home", attributes: { latitude: 51, longitude: 0 } },
].map((s) => [s.entity_id, s]));
const zones = f.zonesFrom(states);
const byId = (id) => zones.find((x) => x.id === id);
const s = (second, state) => ({ second, state });
const stays = (...a) => f.zoneStays(...a).map(({ zone, start, end }) => [zone.id, start, end]);

test("zonesFrom: only zones with a position, names, passive, radius", () => {
  assert.deepEqual(zones.map((x) => x.id).sort(), ["zone.gym", "zone.home", "zone.kings_cross", "zone.unnamed", "zone.work"]);
  assert.equal(byId("zone.unnamed").name, "unnamed", "falls back to the id without a friendly name");
  assert.equal(byId("zone.gym").passive, true);
  assert.equal(byId("zone.unnamed").radius, 0);
  assert.equal(f.zonesFrom(undefined).length, 0);
});

test("zoneForState: home, names (any case), id slugs, no zone", () => {
  assert.equal(f.zoneForState("home", zones).id, "zone.home");
  assert.equal(f.zoneForState("Work", zones).id, "zone.work");
  assert.equal(f.zoneForState("work", zones).id, "zone.work");
  assert.equal(f.zoneForState("King's Cross", zones).id, "zone.kings_cross");
  assert.equal(f.zoneForState("kings cross", zones).id, "zone.kings_cross", "slug match");
  for (const x of ["not_home", "unknown", "unavailable", "", null, undefined, 5, "Old zone name"]) {
    assert.equal(f.zoneForState(x, zones), undefined, String(x));
  }
});

test("zoneStays: a stay runs from its first sample until the state changes", () => {
  assert.deepEqual(stays([s(100, "home"), s(200, "home"), s(1000, "not_home")], undefined, zones, 5000), [["zone.home", 100, 1000]]);
});

test("zoneStays: the last stay runs to the end; nothing after the end", () => {
  assert.deepEqual(stays([s(100, "not_home"), s(1000, "Work")], undefined, zones, 4000), [["zone.work", 1000, 4000]]);
  assert.deepEqual(stays([s(1000, "Work")], undefined, zones, 1000), []);
  assert.deepEqual(stays([s(1000, "Work")], undefined, zones, 500), []);
});

test("zoneStays: the baseline (state before the dates shown) opens a stay", () => {
  assert.deepEqual(stays([s(5000, "not_home")], s(-3000, "home"), zones, 9000), [["zone.home", -3000, 5000]]);
  assert.deepEqual(stays([], s(-3000, "home"), zones, 9000), [["zone.home", -3000, 9000]]);
});

test("zoneStays: same zone up to 5 min apart joins; further apart doesn't", () => {
  const blip = [s(0, "home"), s(1000, "not_home"), s(1000 + 300, "home"), s(5000, "not_home")];
  assert.deepEqual(stays(blip, undefined, zones, 9000), [["zone.home", 0, 5000]]);
  const gap = [s(0, "home"), s(1000, "not_home"), s(1000 + 301, "home"), s(5000, "not_home")];
  assert.deepEqual(stays(gap, undefined, zones, 9000), [["zone.home", 0, 1000], ["zone.home", 1301, 5000]]);
});

test("zoneStays: a different zone in between is never joined across", () => {
  const seq = [s(0, "home"), s(1000, "Work"), s(1100, "home"), s(5000, "not_home")];
  assert.deepEqual(stays(seq, undefined, zones, 9000), [["zone.home", 0, 1000], ["zone.work", 1000, 1100], ["zone.home", 1100, 5000]]);
});

test("zoneStays: stays under a minute are hidden, a minute or more shown", () => {
  const pass = [s(0, "not_home"), s(1000, "Work"), s(1029, "not_home")];
  assert.deepEqual(stays(pass, undefined, zones, 9000), [], "29 s passing through");
  const minute = [s(0, "not_home"), s(1000, "Work"), s(1060, "not_home")];
  assert.deepEqual(stays(minute, undefined, zones, 9000), [["zone.work", 1000, 1060]]);
});

test("zoneStays: short pieces close together are joined first, then judged", () => {
  const seq = [s(0, "Work"), s(40, "not_home"), s(100, "Work"), s(140, "not_home")];
  assert.deepEqual(stays(seq, undefined, zones, 9000), [["zone.work", 0, 140]]);
});

test("zoneStays: an arrival under a minute ago isn't shown yet", () => {
  assert.deepEqual(stays([s(0, "not_home"), s(1000, "home")], undefined, zones, 1030), []);
});

test("zoneStays: a renamed or deleted zone, and no zones at all", () => {
  assert.deepEqual(stays([s(0, "Old office"), s(1000, "not_home")], undefined, zones, 9000), []);
  assert.deepEqual(stays([s(0, "home"), s(1000, "not_home")], undefined, [], 9000), []);
  assert.deepEqual(stays([], undefined, zones, 9000), []);
});

test("tripDistance and formatDistance (#29)", () => {
  const day = [{ point: [51.5, -0.1] }, { point: [51.5, -0.1] }, { point: [51.6, -0.1] }];
  const m = f.tripDistance(day, 0, 3);
  assert.ok(Math.abs(m - 11120) < 20, String(m));
  assert.equal(f.tripDistance(day, 1, 2), 0);
  assert.equal(f.formatDistance(218, "km", "en-GB"), "218 m");
  assert.equal(f.formatDistance(34240, "km", "en-GB"), "34.24 km");
  assert.equal(f.formatDistance(100, "mi", "en-US"), "328 ft");
  assert.equal(f.formatDistance(34240, "mi", "en-US"), "21.28 mi");
  assert.equal(f.lengthUnit("auto", { config: { unit_system: { length: "mi" } } }), "mi");
  assert.equal(f.lengthUnit("auto", undefined), "km");
  assert.equal(f.lengthUnit("km", { config: { unit_system: { length: "mi" } } }), "km");
});
