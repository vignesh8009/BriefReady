import { z } from "zod";
export const fields = [
  "Scope",
  "Features",
  "Design",
  "Audience",
  "Timeline",
  "Budget",
  "Content ownership",
  "Acceptance criteria",
];
const item = z.object({
  field: z.enum(fields),
  title: z.string().min(1).max(160),
  detail: z.string().max(600),
  status: z.enum(["confirmed", "unclear", "missing"]),
  evidence: z.string().max(500),
});
export const schema = z.object({
  requirements: z.array(item).min(1).max(40),
  questions: z.array(z.string().min(1).max(300)).max(20),
});
// Prefer a false "unclear" over inventing ownership. Only count an explicit
// actor-to-content assignment; a logo or a request for help is insufficient.
export function hasExplicitContentAssignment(quote) {
  if (
    /[?]/.test(quote) ||
    /\b(?:need(?:s)? help|help (?:with|us|me)|not sure|not yet|tbd|to be confirmed|will not|won't|cannot|can't|do not|don't|does not|doesn't|no content|no photos|if|unless|maybe|might|but|however)\b/i.test(
      quote,
    )
  )
    return false;
  const actor =
    "(?:we|i|the client|client|our team|the team|our agency|the agency|the designer|the developer|the freelancer|the customer)";
  const content =
    "(?:content|copy|text|photos?|photographs?|images?|descriptions?|assets|imagery|product information)";
  const assignment = new RegExp(
    `\\b${actor}\\s+(?:(?:will|shall|must)\\s+)?(?:provide|supply|create|write|deliver|produce|prepare)\\b[^.!?;]{0,100}\\b${content}\\b`,
    "i",
  );
  const responsibility = new RegExp(
    `\\b${actor}\\s+(?:is|are|am)\\s+responsible\\s+for\\s+(?:providing|supplying|creating|writing|producing|preparing)?\\s*[^.!?;]{0,60}\\b${content}\\b`,
    "i",
  );
  return assignment.test(quote) || responsibility.test(quote);
}
function sourceSentence(source, quote) {
  return (
    source
      .split(/(?<=[.!?])\s+|\n+/u)
      .find((part) => part.includes(quote))
      ?.trim() || quote
  );
}
const uncertain =
  /\b(?:may|might|maybe|perhaps|possibly|not sure|uncertain|undecided|considering|could|if|unless)\b/i;
function exactAcceptance(text) {
  return (
    !/\b(?:no|not|without|missing|tbd|to be confirmed)\b/i.test(text) &&
    /\b(?:acceptance criteria|definition of done|accepted (?:if|when)|(?:complete|completed|done|successful) (?:if|when))\b/i.test(
      text,
    )
  );
}
export function validate(raw, request, answers = "") {
  const data = schema.parse(raw);
  data.requirements = data.requirements.map((r) => {
    const quote = r.evidence.trim();
    const origin =
      quote && request.includes(quote)
        ? "request"
        : quote && answers.includes(quote)
          ? "clarification"
          : null;
    if (r.status === "missing")
      return {
        ...r,
        title: r.field,
        evidence: "",
        origin: null,
        detail: "To be confirmed",
      };
    if (!origin) {
      // Recover only a directly stated seller/buyer sentence, not the model's paraphrase.
      if (r.field === "Features" && r.status === "confirmed") {
        const subject = /\bseller/i.test(r.title)
          ? /\bsellers?\s+(?:should|must|will|can)\s+(?:be able to\s+)?/i
          : /\bbuyer/i.test(r.title)
            ? /\bbuyers?\s+(?:should|must|will|can)\s+(?:be able to\s+)?/i
            : null;
        if (subject)
          for (const [candidateOrigin, text] of [
            ["request", request],
            ["clarification", answers],
          ]) {
            const sentence = text
              .split(/(?<=[.!?])\s+|\n+/u)
              .map((s) => s.trim())
              .find(
                (s) =>
                  subject.test(s) &&
                  !uncertain.test(s) &&
                  !/\b(?:not|never|without|don't|doesn't)\b/i.test(s),
              );
            if (sentence && sentence.length <= 500)
              return {
                ...r,
                title: "Features",
                detail:
                  "Explicit source statement; review its meaning with the client.",
                evidence: sentence,
                origin: candidateOrigin,
              };
          }
      }
      if (r.field === "Design") {
        const match =
          request.match(
            /\b(?:premium but approachable|warm and welcoming|modern|elegant)\b/i,
          ) ||
          answers.match(
            /\b(?:premium but approachable|warm and welcoming|modern|elegant)\b/i,
          );
        if (match)
          return {
            ...r,
            status: "unclear",
            evidence: match[0],
            origin: request.includes(match[0]) ? "request" : "clarification",
            detail:
              "The design direction is subjective and needs clarification.",
          };
      }
      return {
        ...r,
        status: "unclear",
        evidence: "",
        origin: null,
        detail: "Needs review: no exact supporting quote was found.",
      };
    }
    const context = sourceSentence(
      origin === "request" ? request : answers,
      quote,
    );
    if (
      r.field === "Acceptance criteria" &&
      uncertain.test(context) &&
      /\b(?:AI|feature|recommend(?:s|ation|ations)?)\b/i.test(context)
    )
      return {
        ...r,
        field: "Features",
        status: "unclear",
        title: "Possible feature",
        detail: "This feature is not yet agreed for the initial scope.",
        evidence: context.length <= 500 ? context : quote,
        origin,
      };
    if (r.field === "Acceptance criteria" && !exactAcceptance(quote))
      return {
        ...r,
        status: "missing",
        title: "Acceptance criteria",
        detail: "To be confirmed",
        evidence: "",
        origin: null,
      };
    const tentative =
      r.status === "confirmed" &&
      ((r.field === "Design" &&
        /\b(?:modern|premium|approachable|polished|elegant|simple|beautiful|warm|welcoming|professional|intuitive)\b/i.test(
          context,
        )) ||
        (r.field === "Budget" &&
          /\b(?:around|about|approximately|approx\.?|roughly|estimated|estimate|up to)\b/i.test(
            context,
          )) ||
        (r.field === "Timeline" &&
          (/\b(?:hoping|hope|aim|target|tentative|ideally|approximately|around|about|asap|soon|quickly)\b/i.test(
            context,
          ) ||
            /\b(?:within|in|over)\s+(?:\d+|one|two|three|four|six|twelve)\s+(?:days?|weeks?|months?)\b/i.test(
              context,
            ))) ||
        (r.field === "Features" && uncertain.test(context)));
    if (tentative)
      return {
        ...r,
        status: "unclear",
        title:
          r.field === "Features"
            ? "Possible feature"
            : `Provisional ${r.field.toLowerCase()}`,
        detail: "This is tentative and needs client confirmation.",
        evidence: context.length <= 500 ? context : quote,
        origin,
      };
    if (
      r.field === "Content ownership" &&
      r.status === "confirmed" &&
      !hasExplicitContentAssignment(quote)
    )
      return {
        ...r,
        status: "unclear",
        title: "Content responsibility",
        detail:
          "Who supplies or creates the remaining content needs confirmation.",
        evidence: quote,
        origin,
      };
    return {
      ...r,
      title: r.status === "confirmed" ? r.field : r.title,
      detail:
        r.status === "confirmed"
          ? "Explicit source statement; review its meaning with the client."
          : r.detail,
      evidence: quote,
      origin,
    };
  });
  // Preserve explicit mobile support and optional features even when a model omits them.
  for (const [origin, text] of [
    ["request", request],
    ["clarification", answers],
  ]) {
    // Keep explicit, non-tentative logistics statements visible after clarification.
    for (const sentence of text
      .split(/(?<=[.!?])\s+|\n+/u)
      .map((s) => s.trim())) {
      const logistics =
        /\b(?:shipping|delivery|returns?|refunds?|seller payouts?)\b/i.test(
          sentence,
        );
      const assertion = /\b(?:is|are|will be|must be)\b/i.test(sentence);
      const tentativeLogistics =
        /\b(?:not|no|unknown|undecided|tbd|pending|maybe|might|if|unless|discuss|decide|fast|quick|soon|later)\b/i.test(
          sentence,
        );
      if (
        logistics &&
        assertion &&
        !tentativeLogistics &&
        sentence.length <= 500 &&
        !data.requirements.some(
          (r) =>
            r.field === "Features" &&
            r.status === "confirmed" &&
            r.evidence &&
            (sentence.includes(r.evidence) || r.evidence.includes(sentence)),
        )
      )
        data.requirements.push({
          field: "Features",
          title: "Marketplace logistics",
          detail:
            "Explicit source statement; review its meaning with the client.",
          status: "confirmed",
          evidence: sentence,
          origin,
        });
    }
    const mobile = text.match(
      /\b(?:mobile[- ]friendly|work(?:s)? well on (?:mobile|phones)|responsive (?:website|design))\b/i,
    );
    if (
      mobile &&
      !/\b(?:not|no|don't|doesn't|without|optional)\b/i.test(
        sourceSentence(text, mobile[0]),
      ) &&
      !data.requirements.some(
        (r) =>
          r.field === "Features" &&
          r.status === "confirmed" &&
          r.evidence.toLowerCase().includes(mobile[0].toLowerCase()),
      )
    )
      data.requirements.push({
        field: "Features",
        title: "Mobile support",
        detail:
          "Explicit source statement; review its meaning with the client.",
        status: "confirmed",
        evidence: mobile[0],
        origin,
      });
    const optional = text
      .split(/(?<=[.!?])\s+|\n+/u)
      .find(
        (s) =>
          uncertain.test(s) &&
          /\b(?:AI|recommend(?:s|ation|ations)?|feature)\b/i.test(s),
      );
    if (
      optional &&
      optional.length <= 500 &&
      !(
        origin === "request" &&
        /\b(?:AI|outfit|recommendation)\b/i.test(answers)
      ) &&
      !data.requirements.some(
        (r) =>
          r.field === "Features" &&
          r.status === "unclear" &&
          r.evidence &&
          (optional.includes(r.evidence) || r.evidence.includes(optional)),
      )
    )
      data.requirements.push({
        field: "Features",
        title: "Possible feature",
        detail: "This feature is not yet agreed for the initial scope.",
        status: "unclear",
        evidence: optional.trim(),
        origin,
      });
  }
  if (
    !exactAcceptance(request + "\n" + answers) &&
    !data.requirements.some(
      (r) => r.field === "Acceptance criteria" && r.status === "missing",
    )
  )
    data.requirements.push({
      field: "Acceptance criteria",
      title: "Acceptance criteria",
      detail: "To be confirmed",
      status: "missing",
      evidence: "",
      origin: null,
    });
  for (const field of fields)
    if (!data.requirements.some((r) => r.field === field))
      data.requirements.push({
        field,
        title: field,
        detail: "To be confirmed",
        status: "missing",
        evidence: "",
        origin: null,
      });
  const contextText = request + " " + answers;
  const marketplaceGaps = [];
  if (
    /\b(?:marketplace|e-commerce|ecommerce)\b/i.test(request) &&
    /\b(?:cloth(?:ing|es)?|products?|items?)\b/i.test(request)
  ) {
    if (!/\b(?:shipping|delivery|fulfilment|fulfillment)\b/i.test(contextText))
      marketplaceGaps.push([
        "Delivery and shipping",
        "How will delivery and shipping be handled?",
      ]);
    if (!/\b(?:returns?|refunds?)\b/i.test(contextText))
      marketplaceGaps.push([
        "Returns and refunds",
        "What is the returns and refunds process?",
      ]);
    if (
      /\b(?:sellers?|sell(?:ing)?)\b/i.test(request) &&
      !/\b(?:payouts?|seller payments?|commission)\b/i.test(contextText)
    )
      marketplaceGaps.push([
        "Seller payouts and commissions",
        "How will seller payouts and marketplace commissions work?",
      ]);
  }
  for (const [title] of marketplaceGaps)
    data.requirements.push({
      field: "Features",
      title,
      detail: "To be confirmed",
      status: "missing",
      evidence: "",
      origin: null,
    });
  const confirmed = data.requirements.filter(
    (r) => r.status === "confirmed" && r.evidence,
  );
  const uniqueConfirmed = confirmed.filter(
    (r, i) =>
      confirmed.findIndex(
        (x) => x.evidence === r.evidence && x.origin === r.origin,
      ) === i,
  );
  const unresolved = fields.filter(
    (field) => !resolved(data.requirements, field),
  );
  const prompts = {
    Scope: "What pages and purchase flow are required?",
    Features: "Which features and integrations are required?",
    Design: "What design references and style requirements should be used?",
    Audience: "Who is the intended audience?",
    Timeline: "What is the exact deadline?",
    Budget: "What is the approved budget?",
    "Content ownership": "Who will provide the content and assets?",
    "Acceptance criteria": "What acceptance criteria determine completion?",
  };
  data.questions = [
    ...unresolved.map((f) => prompts[f]),
    ...data.requirements
      .filter(
        (r) => r.field === "Features" && r.status === "unclear" && r.evidence,
      )
      .map(
        (r) => `Should this be included in the initial scope? “${r.evidence}”`,
      ),
    ...marketplaceGaps.map(([, question]) => question),
    ...data.questions.filter(
      (q) =>
        !unresolved.some((f) => prompts[f].toLowerCase() === q.toLowerCase()),
    ),
  ].slice(0, 20);
  data.summary = [
    "Confirmed source details:",
    ...(uniqueConfirmed.length
      ? uniqueConfirmed.map(
          (r) =>
            `- ${r.evidence} (${r.origin === "request" ? "original request" : "client clarification"})`,
        )
      : ["- None verified."]),
    "",
    "To be confirmed:",
    ...(unresolved.length
      ? unresolved.map((x) => `- ${x}: To be confirmed`)
      : ["- Review all details with the client."]),
    ...data.requirements
      .filter((r) => r.status === "unclear" && r.evidence)
      .filter(
        (r, i, all) =>
          all.findIndex(
            (x) => x.evidence === r.evidence && x.origin === r.origin,
          ) === i,
      )
      .map(
        (r) =>
          `- Unresolved ${r.field}: “${r.evidence}” (${r.origin === "request" ? "original request" : "client clarification"})`,
      ),
  ].join("\n");
  data.deliverables = [
    ...new Set(
      confirmed
        .filter((r) => ["Scope", "Features"].includes(r.field))
        .map((r) => r.evidence),
    ),
  ];
  data.readiness = readiness(data.requirements);
  return data;
}
function resolved(items, field) {
  let matching = items.filter((r) => r.field === field);
  if (
    ["Budget", "Timeline"].includes(field) &&
    matching.some(
      (r) => r.origin === "clarification" && r.status === "confirmed",
    )
  )
    matching = matching.filter((r) => r.origin === "clarification");
  return (
    matching.some((r) => r.status === "confirmed" && r.evidence) &&
    matching.every((r) => r.status === "confirmed" && r.evidence)
  );
}
export function readiness(items) {
  const confirmed = fields.filter((f) => resolved(items, f)).length;
  return {
    confirmed,
    total: fields.length,
    score: Math.round((100 * confirmed) / fields.length),
  };
}
export function score(items) {
  return readiness(items).score;
}
export function demo(request, answers = "") {
  const source = request + (answers ? "\n" + answers : "");
  const patterns = [
    ["Scope", /\b(e-commerce website|website|web app|application|platform)\b/i],
    ["Features", /\b(login|payment|booking|dashboard|checkout|search)\b/i],
    ["Design", /\b(modern|design)\b/i],
    ["Audience", /\b(customers|students|businesses)\b/i],
    ["Timeline", /\b(quickly|asap|urgent)\b/i],
    ["Budget", /\b(budget)\b/i],
    ["Content ownership", /\b(content|logo)\b/i],
    ["Acceptance criteria", /\b(acceptance criteria)\b/i],
  ];
  const requirements = patterns.map(([field, re]) => {
    const m = source.match(re);
    const conservative = [
      "Design",
      "Timeline",
      "Budget",
      "Content ownership",
      "Acceptance criteria",
    ].includes(field);
    return {
      field,
      title: field,
      detail: m
        ? conservative
          ? "Mentioned but details need agreement."
          : `Mentioned: ${m[0]}`
        : "To be confirmed",
      status: m ? (conservative ? "unclear" : "confirmed") : "missing",
      evidence: m?.[0] || "",
    };
  });
  return validate(
    {
      requirements,
      questions: requirements
        .filter((r) => r.status !== "confirmed")
        .map(
          (r) => `What are the agreed details for ${r.field.toLowerCase()}?`,
        ),
    },
    request,
    answers,
  );
}
