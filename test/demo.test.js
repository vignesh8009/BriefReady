import { test } from "node:test";
import assert from "node:assert/strict";
import { demo, validate } from "../server/analysis.js";

const request =
  "We need a modern e-commerce website for our handmade skincare brand. Customers should be able to browse products, create an account and pay online. We want to launch quickly. We have a logo but need help with the rest of the content.";
test("the built-in website example gains two confirmed fields after specific answers", () => {
  const before = demo(request);
  const answers =
    "The approved budget is ₹50,000. The launch deadline is 15 January 2027.";
  const after = demo(request, answers);
  assert.equal(after.readiness.confirmed, before.readiness.confirmed + 2);
  assert.equal(after.readiness.score, 50);
  assert.ok(
    after.deliverables.includes(
      "browse products, create an account and pay online",
    ),
  );
  assert.ok(!after.summary.includes("quickly"));
  assert.ok(!after.questions.some((q) => /budget|deadline/i.test(q)));
  for (const field of ["Budget", "Timeline"]) {
    const r = after.requirements.find((x) => x.field === field);
    assert.equal(r.status, "confirmed");
    assert.equal(r.origin, "clarification");
    assert.ok(answers.includes(r.evidence));
  }
  assert.equal(new Set(after.questions).size, after.questions.length);
});
test("estimates, contradictions, impossible dates and context-free prices stay unresolved", () => {
  for (const answer of [
    "Budget is around ₹50,000. Target date is June 15, 2027.",
    "Budget is $300 or $400. Deadline 31 February 2027.",
    "Budget is ₹50,000. Budget is ₹80,000. Due 2027-11-03 or 2027-12-03.",
    "Our products start at ₹500. We're hoping to launch on May 12, 2027.",
    "No budget approved yet. We may launch on 15 January 2027.",
  ]) {
    const d = demo(request, answer);
    assert.ok(
      d.requirements
        .filter((r) => ["Timeline", "Budget"].includes(r.field))
        .every((r) => r.status !== "confirmed"),
      answer,
    );
  }
});
test("a detailed demo can resolve all eight fields", () => {
  const result = demo(
    "Create a website for students with login. Follow the brand guidelines. We will supply text and photos. It is complete when all sign-in tests pass.",
    "Budget: USD 3000. Deadline: 2027-06-30.",
  );
  assert.deepEqual(result.readiness, { confirmed: 8, total: 8, score: 100 });
  assert.equal(result.questions.length, 0);
});
test("superseded prices do not reappear in the generated AI brief", () => {
  const requirements = ["$100", "$200"].map((evidence) => ({
    field: "Budget",
    title: "Budget",
    detail: "",
    status: "confirmed",
    evidence,
  }));
  const output = validate(
    { requirements, questions: [] },
    "Initial budget $100.",
    "New budget $200.",
  );
  assert.ok(output.summary.includes("$200"));
  assert.ok(!output.summary.includes("$100"));
});
