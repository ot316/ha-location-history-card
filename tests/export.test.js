import test from "node:test";
import assert from "node:assert/strict";
import { trackFile, storedZip } from "./card.js";

const sample = (iso, lat, lon) => ({ timestamp: new Date(iso), point: [lat, lon] });
const samples = [sample("2026-07-01T08:00:00Z", 51.5, -0.12), sample("2026-07-01T08:05:00Z", 51.51, -0.1)];

test("CSV: a header, one row per sample, CRLF line endings", () => {
  assert.equal(trackFile(samples, "csv"),
    "timestamp_utc,latitude,longitude\r\n2026-07-01T08:00:00.000Z,51.5,-0.12\r\n2026-07-01T08:05:00.000Z,51.51,-0.1\r\n");
  assert.equal(trackFile([], "csv"), "timestamp_utc,latitude,longitude\r\n");
});

test("GPX: a track with each point's time", () => {
  const gpx = trackFile(samples, "gpx");
  assert.match(gpx, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<gpx /);
  assert.match(gpx, /<trkpt lat="51.5" lon="-0.12"><time>2026-07-01T08:00:00.000Z<\/time><\/trkpt>/);
  assert.equal(gpx.match(/<trkpt /g).length, 2);
  assert.ok(gpx.endsWith("</gpx>\n"));
});

test("GPX: no exponent notation, and +180 longitude written as -180", () => {
  const gpx = trackFile([sample("2026-07-01T00:00:00Z", 0.0000001, 180)], "gpx");
  assert.match(gpx, /lat="0.0000001" lon="-180"/);
});

test("GPX: no samples means no track", () => {
  assert.doesNotMatch(trackFile([], "gpx"), /<trk>/);
});

test("KML: a gx:Track with times then longitude-latitude coordinates", () => {
  const kml = trackFile(samples, "kml");
  assert.match(kml, /<gx:Track>\n<altitudeMode>clampToGround<\/altitudeMode>\n<when>2026-07-01T08:00:00.000Z<\/when>\n<when>2026-07-01T08:05:00.000Z<\/when>\n<gx:coord>-0.12 51.5 0<\/gx:coord>/);
  assert.doesNotMatch(trackFile([], "kml"), /<Placemark>/);
});

// Reads a stored (uncompressed) zip back: entries from the central directory, checked against
// their local headers.
async function readZip(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const endAt = bytes.length - 22;
  assert.equal(view.getUint32(endAt, true), 0x06054b50, "end of central directory");
  const count = view.getUint16(endAt + 10, true);
  let at = view.getUint32(endAt + 16, true);
  const entries = [];
  for (let i = 0; i < count; i++) {
    assert.equal(view.getUint32(at, true), 0x02014b50, "central directory entry");
    const crc = view.getUint32(at + 16, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    assert.equal(view.getUint32(local, true), 0x04034b50, "local header");
    assert.equal(view.getUint32(local + 14, true), crc, "same CRC in both headers");
    const dataAt = local + 30 + view.getUint16(local + 26, true);
    entries.push({ name, crc, text: new TextDecoder().decode(bytes.subarray(dataAt, dataAt + size)) });
    at += 46 + nameLength;
  }
  return entries;
}

test("zip: every file comes back with its name, contents and CRC-32", async () => {
  const blob = storedZip([{ name: "oli.gpx", contents: "hello" }, { name: "purnima é.csv", contents: "" }]);
  assert.equal(blob.type, "application/zip");
  const entries = await readZip(blob);
  assert.deepEqual(entries.map(({ name, text }) => [name, text]), [["oli.gpx", "hello"], ["purnima é.csv", ""]]);
  assert.equal(entries[0].crc, 0x3610a686, "CRC-32 of 'hello'");
  assert.equal(entries[1].crc, 0);
});

test("zip: an empty archive is still a valid zip", async () => {
  assert.deepEqual(await readZip(storedZip([])), []);
});
