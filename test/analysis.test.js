import { test } from "node:test";
import assert from "node:assert/strict";
import { demo, validate, readiness, fields } from "../server/analysis.js";
const item = (field, status, evidence, detail = "detail") => ({
  field,
  title: field,
  status,
  evidence,
  detail,
});
test("recovers only exact seller and buyer statements and retains explicit logistics", () => {
  const request =
    "Sellers should be able to list an item with photos. Buyers should be able to save favourites.";
  const answers =
    "Delivery is handled by the seller. Returns are accepted within 14 days. Seller payouts are weekly.";
  const d = validate(
    {
      requirements: [
        {
          ...item("Features", "confirmed", "sellers list photos"),
          title: "Seller Functionality",
        },
        {
          ...item("Features", "confirmed", "buyers save favourites"),
          title: "Buyer Functionality",
        },
      ],
      questions: [],
    },
    request,
    answers,
  );
  assert.ok(
    d.deliverables.includes(
      "Sellers should be able to list an item with photos.",
    ),
  );
  assert.ok(
    d.deliverables.includes("Buyers should be able to save favourites."),
  );
  for (const sentence of answers.match(/[^.]+\./g))
    assert.ok(d.summary.includes(sentence.trim()));
  for (const r of d.requirements.filter((r) => r.evidence))
    assert.ok(
      (r.origin === "request" ? request : answers).includes(r.evidence),
    );
});
test("does not recover uncertain seller or logistics statements as confirmed", () => {
  const request = "Sellers may be able to list items. Delivery is not decided.";
  const d = validate(
    {
      requirements: [
        {
          ...item("Features", "confirmed", "sellers list items"),
          title: "Seller Functionality",
        },
      ],
      questions: [],
    },
    request,
  );
  assert.equal(d.requirements[0].status, "unclear");
  assert.equal(d.deliverables.length, 0);
});
test("score uses confirmed required fields and displays denominator", () => {
  const d = validate(
    {
      requirements: [
        item("Scope", "confirmed", "website"),
        item("Timeline", "unclear", "quickly"),
      ],
      questions: ["When?"],
    },
    "Build a website quickly",
  );
  assert.deepEqual(d.readiness, { confirmed: 1, total: 8, score: 13 });
  assert.equal(d.requirements.filter((r) => r.status === "missing").length, 6);
});
test("unsupported confirmed evidence is flagged and never used in brief or checklist", () => {
  const d = validate(
    {
      requirements: [item("Features", "confirmed", "payment gateway")],
      questions: [],
    },
    "Build a website",
  );
  assert.equal(d.requirements[0].status, "unclear");
  assert.equal(d.requirements[0].evidence, "");
  assert.ok(!d.summary.includes("payment gateway"));
  assert.deepEqual(d.deliverables, []);
});
test("clarifications are distinguished and exact quotes cannot cross the boundary", () => {
  const d = validate(
    {
      requirements: [
        item("Budget", "confirmed", "₹50,000"),
        item("Scope", "confirmed", "website\n\nClient clarifications:"),
      ],
      questions: [],
    },
    "Build a website",
    "Budget is ₹50,000",
  );
  assert.equal(d.requirements[0].origin, "clarification");
  assert.equal(d.requirements[1].status, "unclear");
  assert.match(d.summary, /client clarification/);
});
test("unresolved contradiction prevents the field counting as complete", () => {
  const d = validate(
    {
      requirements: [
        item("Timeline", "confirmed", "June 1"),
        item("Timeline", "unclear", "July 1"),
      ],
      questions: ["Which date?"],
    },
    "Launch June 1 or July 1",
  );
  assert.equal(d.readiness.confirmed, 0);
  assert.match(d.summary, /Timeline: To be confirmed/);
});
test("schema rejects invalid statuses, fields and empty output", () => {
  assert.throws(() =>
    validate(
      { requirements: [item("Scope", "invented", "website")], questions: [] },
      "website",
    ),
  );
  assert.throws(() =>
    validate(
      {
        requirements: [item("Unknown", "confirmed", "website")],
        questions: [],
      },
      "website",
    ),
  );
  assert.throws(() => validate({ requirements: [], questions: [] }, "website"));
});
test("demo is conservative and includes every field", () => {
  const d = demo("Build a modern website quickly with login and payment");
  assert.equal(
    d.requirements.find((r) => r.field === "Timeline").status,
    "unclear",
  );
  assert.deepEqual(
    d.requirements.map((r) => r.field),
    fields,
  );
  assert.match(d.summary, /To be confirmed/);
});
test("twenty synthetic unsupported quotes never remain confirmed", () => {
  for (let i = 0; i < 20; i++) {
    const source = `Example request ${i}: build a website.`;
    const d = validate(
      {
        requirements: [item("Scope", "confirmed", `invented detail ${i}`)],
        questions: [],
      },
      source,
    );
    assert.notEqual(d.requirements[0].status, "confirmed");
    assert.equal(d.requirements[0].evidence, "");
  }
});
test("duplicate confirmed source phrases appear only once in the checklist", () => {
  const d = validate(
    {
      requirements: [
        item("Features", "confirmed", "login and payments"),
        item("Features", "confirmed", "login and payments"),
      ],
      questions: [],
    },
    "Need login and payments",
  );
  assert.deepEqual(d.deliverables, ["login and payments"]);
});
test("content help or a logo does not confirm ownership, even if the model says it does", () => {
  for (const quote of [
    "We have a logo but need help with the rest of the content.",
    "We have a logo.",
    "We will provide the logo but need help with the product photos.",
    "We will not provide the product photos.",
    "The client will provide no content.",
    "We will provide content if the budget allows.",
    "We will provide the content?",
  ]) {
    const d = validate(
      {
        requirements: [item("Content ownership", "confirmed", quote)],
        questions: [],
      },
      quote,
    );
    assert.equal(d.requirements[0].status, "unclear");
    assert.equal(d.readiness.confirmed, 0);
    assert.match(d.summary, /Content ownership: To be confirmed/);
    assert.ok(d.questions.includes("Who will provide the content and assets?"));
  }
});
test("explicit content assignments remain confirmed, including client clarifications", () => {
  for (const quote of [
    "Our team will provide product photos and descriptions.",
    "The client is responsible for providing the content.",
  ]) {
    const d = validate(
      {
        requirements: [item("Content ownership", "confirmed", quote)],
        questions: [],
      },
      "Build a website.",
      quote,
    );
    assert.equal(d.requirements[0].status, "confirmed");
    assert.equal(d.requirements[0].origin, "clarification");
  }
});

test("ReThread gaps stay visible even when the model labels them as confirmed or misgroups the optional feature", () => {
  const request =
    "ReThread is a marketplace for pre-owned clothing. We need a polished, mobile-friendly website for customers and sellers. Our initial budget is around ₹1.5 lakh, and we’re hoping to launch within three months. We may want an AI feature that recommends outfits, but I’m not sure if that should be included in the first release.";
  const d = validate(
    {
      requirements: [
        item("Scope", "confirmed", "marketplace for pre-owned clothing"),
        item("Budget", "confirmed", "₹1.5 lakh"),
        item("Timeline", "confirmed", "within three months"),
        item(
          "Acceptance criteria",
          "unclear",
          "AI feature that recommends outfits",
        ),
        item("Design", "unclear", "polished, approachable"),
      ],
      questions: [],
    },
    request,
  );
  assert.equal(
    d.requirements.find((r) => r.field === "Budget").status,
    "unclear",
  );
  assert.equal(
    d.requirements.find((r) => r.field === "Timeline").status,
    "unclear",
  );
  assert.ok(
    d.requirements.some(
      (r) =>
        r.field === "Features" &&
        r.status === "confirmed" &&
        r.evidence === "mobile-friendly",
    ),
  );
  assert.ok(
    d.requirements.some(
      (r) =>
        r.field === "Features" &&
        r.status === "unclear" &&
        r.evidence.includes("AI feature"),
    ),
  );
  assert.ok(
    d.requirements.some(
      (r) => r.field === "Acceptance criteria" && r.status === "missing",
    ),
  );
  assert.match(d.summary, /Unresolved Features:.*AI feature/);
  assert.ok(
    d.requirements.some(
      (r) => r.title === "Delivery and shipping" && r.status === "missing",
    ),
  );
  assert.ok(
    d.requirements.some(
      (r) => r.title === "Returns and refunds" && r.status === "missing",
    ),
  );
  assert.ok(
    d.requirements.some(
      (r) =>
        r.title === "Seller payouts and commissions" && r.status === "missing",
    ),
  );
  assert.ok(d.questions.some((q) => /shipping/i.test(q)));
  assert.ok(d.questions.some((q) => /returns/i.test(q)));
  for (const r of d.requirements.filter((r) => r.evidence))
    assert.ok(request.includes(r.evidence));
});
test("specific budget and date in clarifications can resolve tentative originals", () => {
  const request =
    "Budget is around ₹1.5 lakh and we hope to launch within three months.";
  const answers =
    "The approved budget is ₹150,000. The deadline is 15 March 2027.";
  const d = validate(
    {
      requirements: [
        item("Budget", "confirmed", "around ₹1.5 lakh"),
        item("Budget", "confirmed", "The approved budget is ₹150,000."),
        item("Timeline", "confirmed", "within three months"),
        item("Timeline", "confirmed", "The deadline is 15 March 2027."),
      ],
      questions: [],
    },
    request,
    answers,
  );
  assert.equal(d.readiness.confirmed, 2);
  assert.ok(!d.questions.includes("What is the approved budget?"));
  assert.ok(!d.questions.includes("What is the exact deadline?"));
});
test("negated mobile and optional phrases do not become confirmed deliverables", () => {
  const source =
    "We do not need a mobile-friendly website. We may want an AI feature later.";
  const d = validate(
    {
      requirements: [item("Features", "unclear", "AI feature")],
      questions: [],
    },
    source,
  );
  assert.ok(
    !d.requirements.some(
      (r) => r.status === "confirmed" && r.evidence === "mobile-friendly",
    ),
  );
  assert.ok(!d.deliverables.some((x) => x.includes("AI feature")));
});

test("subjective design is flagged rather than confirmed", () => {
  const request = "The experience should feel premium but approachable.";
  const d = validate(
    {
      requirements: [item("Design", "confirmed", "premium but approachable")],
      questions: [],
    },
    request,
  );
  assert.equal(
    d.requirements.find((r) => r.field === "Design").status,
    "unclear",
  );
  assert.ok(
    d.requirements
      .find((r) => r.field === "Design")
      .evidence.includes("premium but approachable"),
  );
});
test("a clarified feature does not hide other missing features", () => {
  const request = "We need a marketplace for clothing sold by sellers.";
  const answers = "Use Stripe for payments.";
  const d = validate(
    {
      requirements: [item("Features", "confirmed", "Use Stripe for payments.")],
      questions: [],
    },
    request,
    answers,
  );
  assert.ok(
    d.requirements.some(
      (r) => r.title === "Delivery and shipping" && r.status === "missing",
    ),
  );
  assert.ok(d.summary.includes("Features: To be confirmed"));
});
