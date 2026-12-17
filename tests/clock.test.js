import test from "node:test";
import assert from "node:assert/strict";
import { createClock, countThrough, filenameTime } from "./card.js";

const at = (iso) => Date.parse(iso) / 1000;

test("a day is midnight to midnight in the card's time zone", () => {
  const clock = createClock("Europe/London", "en-GB");
  assert.deepEqual(clock.day("2026-07-01"), { start: at("2026-06-30T23:00:00Z"), end: at("2026-07-01T23:00:00Z") });
  assert.deepEqual(createClock("UTC", "en-GB").day("2026-07-01"),
    { start: at("2026-07-01T00:00:00Z"), end: at("2026-07-02T00:00:00Z") });
});

test("daylight-saving days are 23 and 25 hours long", () => {
  const clock = createClock("Europe/London", "en-GB");
  const spring = clock.day("2026-03-29");
  const autumn = clock.day("2026-10-25");
  assert.equal(spring.end - spring.start, 23 * 3600);
  assert.equal(autumn.end - autumn.start, 25 * 3600);
  const sydney = createClock("Australia/Sydney", "en-AU").day("2026-04-05");
  assert.equal(sydney.end - sydney.start, 25 * 3600);
});

test("dateAt and timeAt give the local date and time", () => {
  const clock = createClock("America/New_York", "en-US");
  assert.equal(clock.dateAt(at("2026-01-15T03:30:00Z")), "2026-01-14");
  assert.equal(clock.timeAt(at("2026-01-15T03:30:00Z")), "22:30:00");
});

test("window keeps the last whole second inside the range", () => {
  const clock = createClock("UTC", "en-GB");
  assert.deepEqual(clock.window({ start: 100, end: 200 }), { start: 100, end: 200, last: 199 });
  assert.deepEqual(clock.window({ start: 100, end: 100 }), { start: 100, end: 100, last: 100 });
});

test("atTime finds a wall-clock time within the range", () => {
  const clock = createClock("Europe/London", "en-GB");
  const day = clock.day("2026-07-01");
  assert.equal(clock.atTime("2026-07-01", "09:30", day, day.start), at("2026-07-01T08:30:00Z"));
  assert.equal(clock.atTime("2026-07-01", "09:30:15", day, day.start), at("2026-07-01T08:30:15Z"));
  assert.equal(clock.atTime("2026-07-01", "", day, day.start), undefined);
});

test("atTime: a skipped time doesn't exist, a repeated time picks the one nearest the cursor", () => {
  const clock = createClock("Europe/London", "en-GB");
  const spring = clock.day("2026-03-29");
  assert.equal(clock.atTime("2026-03-29", "01:30", spring, spring.start), undefined);
  const autumn = clock.day("2026-10-25");
  const first = at("2026-10-25T00:30:00Z");
  const second = at("2026-10-25T01:30:00Z");
  assert.equal(clock.atTime("2026-10-25", "01:30", autumn, first), first);
  assert.equal(clock.atTime("2026-10-25", "01:30", autumn, second + 600), second);
});

test("countThrough counts samples up to a second (inclusive or not)", () => {
  const samples = [10, 20, 20, 30].map((second) => ({ second }));
  assert.equal(countThrough(samples, 20), 3);
  assert.equal(countThrough(samples, 20, false), 1);
  assert.equal(countThrough(samples, 5), 0);
  assert.equal(countThrough(samples, 99), 4);
  assert.equal(countThrough([], 10), 0);
  assert.equal(countThrough([{ second: 20.9 }], 20), 1, "fractional seconds count as their whole second");
});

test("filenameTime includes the local time and its UTC offset", () => {
  assert.equal(filenameTime(createClock("Europe/London", "en-GB"), at("2026-07-01T08:30:05Z")), "2026-07-01T09-30-05+0100");
  assert.equal(filenameTime(createClock("UTC", "en-GB"), at("2026-01-01T00:00:00Z")), "2026-01-01T00-00-00+0000");
  assert.equal(filenameTime(createClock("America/New_York", "en-US"), at("2026-01-15T03:30:00Z")), "2026-01-14T22-30-00-0500");
  assert.equal(filenameTime(createClock("Asia/Kolkata", "en-IN"), at("2026-01-01T00:00:00Z")), "2026-01-01T05-30-00+0530");
});
