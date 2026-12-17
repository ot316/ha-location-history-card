import test from "node:test";
import assert from "node:assert/strict";
import {
  entityId, isPerson, isTracker, friendlyName, entityName, hasCoordinates, hasLinkedGpsTracker,
  observedPeople, groupMarkersBy, nameInitials, markerLabels,
} from "./card.js";

test("entity ids from strings or { entity } entries", () => {
  assert.equal(entityId("person.oli"), "person.oli");
  assert.equal(entityId({ entity: "device_tracker.phone" }), "device_tracker.phone");
  assert.equal(entityId(undefined), undefined);
  assert.ok(isPerson("person.oli_2"));
  for (const id of ["person.Oli", "person.", "persons.oli", "device_tracker.oli", 5]) assert.equal(isPerson(id), false, String(id));
  assert.ok(isTracker("device_tracker.phone"));
  assert.equal(isTracker("person.oli"), false);
});

test("names: trimmed friendly name, then the recorded name, then the id", () => {
  assert.equal(friendlyName({ friendly_name: "  Oli " }), "Oli");
  assert.equal(friendlyName({ friendly_name: 5 }), "");
  assert.equal(friendlyName(undefined), "");
  const states = { "person.oli": { attributes: { friendly_name: "Oli" } }, "person.x": { attributes: {} } };
  assert.equal(entityName(states, "person.oli", "Old"), "Oli");
  assert.equal(entityName(states, "person.x", "Recorded"), "Recorded");
  assert.equal(entityName(states, "person.x"), "person.x");
  assert.equal(entityName(undefined, "person.y"), "person.y");
});

test("hasCoordinates: finite numbers within range only", () => {
  assert.ok(hasCoordinates({ latitude: 51.5, longitude: -0.1 }));
  assert.ok(hasCoordinates({ latitude: -90, longitude: 180 }));
  for (const a of [{ latitude: 91, longitude: 0 }, { latitude: 0, longitude: -181 }, { latitude: "51", longitude: 0 },
    { latitude: NaN, longitude: 0 }, { latitude: 0 }, {}, null, undefined]) {
    assert.equal(hasCoordinates(a), false, JSON.stringify(a));
  }
});

test("hasLinkedGpsTracker: a linked tracker that is GPS or has coordinates", () => {
  const states = {
    "device_tracker.gps": { attributes: { source_type: "gps" } },
    "device_tracker.router": { attributes: { source_type: "router" } },
    "device_tracker.placed": { attributes: { latitude: 1, longitude: 2 } },
  };
  const person = (trackers) => ({ attributes: { device_trackers: trackers } });
  assert.ok(hasLinkedGpsTracker(person(["device_tracker.router", "device_tracker.gps"]), states));
  assert.ok(hasLinkedGpsTracker(person(["device_tracker.placed"]), states));
  assert.equal(hasLinkedGpsTracker(person(["device_tracker.router"]), states), false);
  assert.equal(hasLinkedGpsTracker(person(["sensor.gps"]), states), false);
  assert.equal(hasLinkedGpsTracker(person(["device_tracker.missing"]), states), false);
  assert.equal(hasLinkedGpsTracker(person("device_tracker.gps"), states), false);
  assert.equal(hasLinkedGpsTracker(undefined, states), false);
});

test("observedPeople: every person, plus configured ones, minus excluded, sorted and unique", () => {
  const states = { "person.zed": {}, "person.amy": {}, "device_tracker.phone": {} };
  assert.deepEqual(observedPeople({ entities: ["person.bob", { entity: "person.amy" }, "device_tracker.phone"] }, states),
    ["person.amy", "person.bob", "person.zed"]);
  assert.deepEqual(observedPeople({ excluded_people: ["person.zed"] }, states), ["person.amy"]);
  assert.deepEqual(observedPeople({}, undefined), []);
});

test("groupMarkersBy keeps first-seen order", () => {
  const groups = groupMarkersBy([{ k: "b", n: 1 }, { k: "a", n: 2 }, { k: "b", n: 3 }], "k");
  assert.deepEqual([...groups.keys()], ["b", "a"]);
  assert.deepEqual(groups.get("b").map(({ n }) => n), [1, 3]);
});

test("nameInitials: one per word, every character in unspaced scripts, marks kept with their letter", () => {
  assert.deepEqual(nameInitials("oli thompson"), ["O", "T"]);
  assert.deepEqual(nameInitials("  Mary-Jane   Watson "), ["M", "W"]);
  assert.deepEqual(nameInitials("王小明"), ["王", "小", "明"]);
  assert.deepEqual(nameInitials("éva"), ["É"]);
  assert.deepEqual(nameInitials("éva"), ["É"], "a combining accent stays with its letter");
  assert.deepEqual(nameInitials(""), []);
});

test("markerLabels: one marker keeps its full name", () => {
  assert.deepEqual([...markerLabels([{ id: "person.oli", name: "Oli Thompson" }])], [["person.oli", "Oli Thompson"]]);
});

test("markerLabels: initials when they differ, given names, then full names to tell people apart", () => {
  const labels = markerLabels([
    { id: "person.oli", name: "Oli Thompson" },
    { id: "person.purnima", name: "Purnima Thompson" },
    { id: "person.otto", name: "Otto Smith" },
    { id: "person.otto_2", name: "Otto Jones" },
    { id: "person.pic", name: "Has Picture", picture: "/x.jpg" },
  ]);
  assert.equal(labels.get("person.purnima"), "P");
  assert.equal(labels.get("person.oli"), "Oli");
  assert.equal(labels.get("person.otto"), "Otto Smith");
  assert.equal(labels.get("person.otto_2"), "Otto Jones");
  assert.equal(labels.has("person.pic"), false, "markers with a picture need no label");
});

test("markerLabels: an unnamed entity is labelled from its object id", () => {
  const labels = markerLabels([{ id: "device_tracker.car_tracker", name: "device_tracker.car_tracker" }]);
  assert.equal(labels.get("device_tracker.car_tracker"), "car tracker");
});
