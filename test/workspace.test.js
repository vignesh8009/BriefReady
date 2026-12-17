import { test } from "node:test";
import assert from "node:assert/strict";
import {
  archive,
  questionsFor,
  encodeLink,
  decodeLink,
  formatReply,
  diffFields,
} from "../src/workspace.js";
import { demo, validate } from "../server/analysis.js";
const website =
  "We need an e-commerce website for customers with login to sell products. Launch quickly. Our initial budget was ₹40,000, but the latest budget sheet says ₹50,000.";
const review = {
  id: crypto.randomUUID(),
  version: crypto.randomUUID(),
  request: website,
  brief: "private note",
  questions: demo(website).questions.join("\n"),
  checklist: [{ text: "Website", checked: true }],
};
const roundTrip = (item) =>
  decodeLink(new URL(encodeLink("https://example.org/", item)).hash);
test("a questionnaire contains only questions and its reference, and preserves Unicode", () => {
  const form = roundTrip(questionsFor(review));
  assert.ok(form.questions[0].includes("₹50,000"));
  assert.ok(!JSON.stringify(form).includes("private note"));
  assert.equal(form.request, undefined);
  assert.equal(form.id, review.id);
  const answers = form.questions.map((_, i) => (i === 0 ? "₹50,000 ✓" : ""));
  assert.equal(
    formatReply(roundTrip({ ...form, answers })),
    form.questions[0] + "\n₹50,000 ✓",
  );
});
test("damaged, empty, mismatched and oversized replies are rejected", () => {
  const form = questionsFor(review);
  assert.ok(decodeLink("#brief/!").invalid);
  for (const answers of [
    [],
    ["One"],
    form.questions.map(() => ""),
    form.questions.map(() => "a".repeat(1501)),
  ])
    assert.ok(roundTrip({ ...form, answers }).invalid);
  assert.ok(roundTrip({ ...form, id: "not-a-workspace" }).invalid);
  assert.throws(() => encodeLink("/", { text: "x".repeat(40000) }));
});
test("version history captures edits, completed checklist items and replies without recursive snapshots", () => {
  let item = { ...review, answers: "First response" };
  for (let i = 0; i < 23; i++)
    item = { ...item, history: archive(item), answers: "Reply " + i };
  assert.equal(item.history.length, 20);
  assert.equal(item.history[0].history, undefined);
  assert.ok(item.history[0].checklist[0].checked);
  assert.equal(item.history[0].answers, "Reply 21");
});
test("verified competing budgets are unresolved, reported in exports and corrected by the client", () => {
  const before = demo(website);
  assert.match(before.summary, /Delivery and shipping, Returns and refunds/);
  assert.match(before.summary, /Conflicting values: ₹40,000 \/ ₹50,000/);
  const after = demo(website, "Budget: ₹50,000\nDeadline: 15 January 2027");
  assert.ok(!after.summary.includes("₹40,000"));
  assert.deepEqual([before.readiness.score, after.readiness.score], [25, 50]);
  assert.deepEqual(
    diffFields(before.requirements, after.requirements)
      .map((x) => x.field)
      .sort(),
    ["Budget", "Timeline"],
  );
});
test("a conflict overrides an AI claim of confirmation and retains both quotes", () => {
  const raw = {
    requirements: [
      {
        field: "Timeline",
        title: "Timeline",
        detail: "",
        status: "confirmed",
        evidence: "1 March 2027",
      },
    ],
    questions: [],
  };
  const source = "We will launch on 1 March 2027 or 8 March 2027.";
  const initial = validate(raw, source);
  assert.match(initial.questions[0], /Which deadline is final/);
  const dates = initial.requirements.filter((x) => x.field === "Timeline");
  assert.equal(dates.length, 2);
  assert.ok(
    dates.every((r) => r.status === "unclear" && source.includes(r.evidence)),
  );
});
test("a labelled correction supersedes the old amount even if an AI missed the reply", () => {
  const raw = {
    requirements: [
      {
        field: "Budget",
        title: "Budget",
        detail: "",
        status: "confirmed",
        evidence: "₹40,000",
      },
    ],
    questions: [],
  };
  const result = validate(raw, website, "Budget: ₹50,000");
  assert.doesNotMatch(result.summary, /40,000/);
  assert.match(result.summary, /Budget: ₹50,000 \(client clarification\)/);
});
test("specific open decisions in an AI review carry into the editable brief", () => {
  const raw = {
    requirements: [
      {
        field: "Features",
        title: "Delivery zones",
        detail: "",
        status: "missing",
        evidence: "",
      },
    ],
    questions: [],
  };
  const result = validate(raw, "Build a bakery website.");
  assert.match(result.summary, /Delivery zones/);
});
