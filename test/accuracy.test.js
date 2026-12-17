import { test } from "node:test";
import assert from "node:assert/strict";
import { demo, validate } from "../server/analysis.js";
import { decision } from "../server/decisions.js";

const ai = (field, evidence, question = "") => ({
  requirements: [
    { field, title: field, status: "confirmed", detail: "", evidence },
  ],
  questions: question ? [question] : [],
});
const rows = (d, field) => d.requirements.filter((r) => r.field === field);
test("Indian currency formats, decimals and abbreviations keep their meaning", () => {
  for (const [a, b] of [
    ["Rs. 50,000", "INR 50k"],
    ["₹1.5 lakh", "₹1,50,000"],
    ["$1.5k", "1500 dollars"],
    ["£1,250", "GBP 1250"],
    ["€45.50", "45.50 EUR"],
  ]) {
    const request = "Budget is " + a + ". Budget: " + b + ".";
    const d = demo(request);
    assert.equal(d.conflicts.length, 0, request);
    assert.equal(rows(d, "Budget")[0].status, "confirmed", request);
  }
});
test("ranges do not become contradictory choices or exact decisions", () => {
  for (const range of [
    "₹40,000–₹60,000",
    "between $300 and $600",
    "USD 1500 to USD 3500",
    "₹50k - 70k",
    "₹75,000 per month",
  ]) {
    const fact = decision("Budget", "Budget: " + range);
    assert.equal(fact.status, "unclear", range);
    assert.ok(!fact.conflict);
  }
});
test("impossible and ambiguous deadlines cannot pass even with a real AI quote", () => {
  for (const value of [
    "31 April 2027",
    "2027-02-29",
    "03/04/2027",
    "31/02/2027",
    "May 15",
    "sometime next week",
  ]) {
    const d = validate(ai("Timeline", value), "Deadline: " + value);
    assert.equal(rows(d, "Timeline")[0].status, "unclear", value);
  }
  for (const value of [
    "29 February 2028",
    "2028-02-29",
    "15/01/2027",
    "15th May 2027",
    "January 15, 2027",
  ]) {
    assert.equal(
      decision("Timeline", "We need it by " + value).status,
      "confirmed",
      value,
    );
  }
});
test("unrelated prices and dates cannot be promoted into decisions", () => {
  for (const [field, value, text] of [
    ["Budget", "₹500", "Each product costs ₹500."],
    ["Timeline", "15 January 2027", "Our meeting is on 15 January 2027."],
  ]) {
    assert.notEqual(
      rows(validate(ai(field, value), text), field)[0].status,
      "confirmed",
    );
  }
});
test("a later statement of work survives and explicit exclusions stay out of tasks", () => {
  const d = demo(
    "Build a website for our bakery. Include login. Customers should book appointments. No payments. Budget is Rs. 50,000. Launch by 2027-01-02.",
  );
  assert.ok(d.deliverables.includes("Include login."));
  assert.ok(d.deliverables.some((x) => x.includes("book appointments")));
  assert.ok(!d.deliverables.some((x) => x.includes("payments")));
  assert.match(d.summary, /Out of scope\n- No payments\./);
  assert.equal(rows(d, "Budget")[0].evidence, "Budget is Rs. 50,000.");
});
test("an AI quote inside an exclusion or conditional never creates a task", () => {
  for (const t of [
    "We don't want payments.",
    "Maybe add payments.",
    "Can we have payments?",
    "Payments are optional.".toLowerCase(),
  ]) {
    const d = validate(ai("Features", "payments"), t);
    assert.equal(d.deliverables.length, 0, t);
  }
});
test("client confirmations replace competing amounts and stale questions", () => {
  const request = "Build a website. Budget ₹40k or ₹50k. Launch soon.";
  const replies =
    "Budget: ₹45,000\nConfirmed budget: ₹50k\nConfirmed deadline: 15 January 2027";
  const d = validate(
    ai("Budget", "₹40k", "Can you share the budget?"),
    request,
    replies,
  );
  assert.equal(d.conflicts.length, 0);
  assert.equal(rows(d, "Budget")[0].origin, "clarification");
  assert.ok(!d.questions.some((q) => /budget|deadline/i.test(q)));
  assert.doesNotMatch(d.summary, /40k|45,000|soon/);
  assert.match(d.summary, /15 January 2027/);
});
test("a tentative reply reopens a previously definite value", () => {
  const d = validate(
    ai("Budget", "$500"),
    "Budget: $500.",
    "Budget: around $700.",
  );
  assert.equal(rows(d, "Budget")[0].status, "unclear");
  assert.ok(!d.summary.includes("$500"));
});
test("missing source evidence is never replaced with a fabricated amount", () => {
  const d = validate(
    ai("Budget", "₹200,000"),
    "We need a website, budget undecided.",
  );
  assert.ok(!d.summary.includes("200,000"));
  assert.equal(rows(d, "Budget")[0].status, "unclear");
});
test("explicit acceptance is independent of unrelated exclusions", () => {
  const d = demo(
    "Build a website with login. No payments. It is complete when all tests pass.",
  );
  assert.equal(rows(d, "Acceptance criteria").length, 1);
  assert.equal(rows(d, "Acceptance criteria")[0].status, "confirmed");
});
test("existing assets and unspecified fields are not new project commitments", () => {
  const d = demo(
    "We already have a logo. Features: TBD. Audience: unknown. Acceptance criteria: pending.",
  );
  assert.equal(d.readiness.confirmed, 0);
  assert.deepEqual(d.deliverables, []);
});
