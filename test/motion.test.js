import {test} from "node:test";
import assert from "node:assert/strict";
import {
  sheets, notePose, gatherNotes, flightAt, foldPoint,
  displayFields, fieldLights, resolvedChoices, orbitAt,
} from "../src/paperMotion.js";
import { decision } from "../server/decisions.js";
import { demo, fields, readiness } from "../server/analysis.js";

test("notes move away from a nearby pointer", () => {
  const sheet = sheets[0];
  const neutral = notePose(sheet, 0, 0, {x:-500,y:-500});
  const pushed = notePose(sheet, 0, 0, {x:sheet.x-20,y:sheet.y+20});
  assert.ok(pushed.x > neutral.x && pushed.y < neutral.y);
});

test("a fast result flies immediately in the same animation, a slow one waits folded", () => {
  for (const duration of [0, 180, 510, 24000]) {
    const result = (t) => flightAt(t, t < duration ? -Infinity : t - duration);
    assert.equal(result(0).gather, 0);
    assert.equal(result(270).press, 1);
    assert.equal(result(270).fold, 0);
    assert.equal(result(500).fold, 1);
    assert.equal(result(500).fly, 0);
    assert.equal(result(duration + 1090).arrived, true);
    assert.equal(result(duration + 1090).fold, 0);
    assert.equal(result(duration + 1090).alpha, 0);
    if (duration > 500) assert.equal(result(duration - 1).fly, 0);
    const poses = gatherNotes(sheets, result(500));
    assert.equal(poses.filter(p => p.scale > 0).length, 1);
    assert.equal(poses[0].x, 280);
  }
});

test("sheet corners rotate on hinges and unfold to the original coordinates", () => {
  const { w, h } = sheets[0];
  for (const y of [-h/2, h/2]) {
    const x = w/2;
    const tip = foldPoint(x, y, w, h, 0);
    const folded = foldPoint(x, y, w, h, 1);
    assert.equal(tip[0], x);
    assert.equal(tip[1], y);
    assert.ok(Math.abs(folded[1]) < Math.abs(y));
    assert.ok(folded[0] < x);
    assert.ok(foldPoint(x, y, w, h, .5)[2] < -10);
  }
});

test("every combination of eight field lights agrees with existing readiness", () => {
  assert.deepEqual(displayFields, fields);
  for (let i = 0; i < 256; i++) {
    const requirements = fields.map((field, n) => ({
      field, status: i & (1 << n) ? "confirmed" : "missing",
      evidence: i & (1 << n) ? "confirmed detail" : "",
    })).reverse();
    const lit = fieldLights(requirements);
    assert.equal(lit.filter(Boolean).length, readiness(requirements).confirmed);
    assert.equal(lit.length, 8);
    assert.equal(lit[0], !!(i & 1));
    requirements.push({field: "Features", status: "unclear", evidence: "Maybe"});
    assert.equal(fieldLights(requirements)[1], false);
  }
});

test("only confirmed answers stamp a conflict, including a new third amount", () => {
  const request = "Build a website. Budget: INR 40,000 or INR 50,000. Deadline: 15 January 2027 or 10 February 2027.";
  const before = demo(request);
  const resolve = text => resolvedChoices(before, demo(request, text), decision);
  assert.deepEqual(resolve(""), []);
  assert.deepEqual(resolve("Budget: around INR 50,000"), []);
  assert.deepEqual(resolve("Confirmed budget: INR 50000"), [
    {field:"Budget", value:"INR 50000", retired:["INR 40,000"]},
  ]);
  assert.deepEqual(resolve("Confirmed budget: INR 60,000"), [
    {field:"Budget", value:"INR 60,000", retired:["INR 40,000", "INR 50,000"]},
  ]);
  assert.deepEqual(resolve("Confirmed deadline: 2027-02-10"), [
    {field:"Timeline", value:"2027-02-10", retired:["15 January 2027"]},
  ]);
});

test("the completion plane flies one revolution and stays gone", () => {
  assert.equal(orbitAt(0).angle - orbitAt(910).angle, 2 * Math.PI);
  assert.equal(orbitAt(455).scale, 1);
  assert.equal(orbitAt(920).scale, 0);
  assert.deepEqual(orbitAt(24000), orbitAt(910));
});
