import { decision, sentences } from "./decisions.js";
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
    sentences(source)
      .find((part) => part.includes(quote))
      ?.trim() || quote
  );
}
const uncertain =
  /\b(?:may(?!\s+\d)|might|maybe|perhaps|possibly|not sure|optional|nice[- ]to[- ]have|later|phase 2|future|uncertain|undecided|considering|could|if|unless)\b/i;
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
        title: r.title.trim() || r.field,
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
    if (
      r.field === "Acceptance criteria" &&
      (!exactAcceptance(quote) ||
        !exactAcceptance(context) ||
        !/(?:when|if|:)\s+\S+/i.test(quote) ||
        /[?]|\b(?:unknown|pending|undecided|unclear)\b/i.test(context))
    )
      return {
        ...r,
        status: "missing",
        title: "Acceptance criteria",
        detail: "To be confirmed",
        evidence: "",
        origin: null,
      };
    if (
      r.field === "Features" &&
      explicitExclusion(context) &&
      context.length <= 500
    ) {
      return {
        ...r,
        title: "Out of scope",
        detail: "Explicitly excluded by the client.",
        status: "unclear",
        evidence: context,
        origin,
        excluded: true,
      };
    }
    const excluded =
      /\b(?:don['’]t|do not|doesn['’]t|does not|won['’]t|not|no|never|without|exclude|excluded|out of scope|remove|skip|unknown|unconfirmed|tbd|tbc)\b/i.test(
        context,
      );
    if (
      r.status === "confirmed" &&
      ["Scope", "Features", "Audience"].includes(r.field) &&
      (excluded || uncertain.test(context) || context.includes("?"))
    ) {
      return {
        ...r,
        status: "unclear",
        title: r.field,
        detail: excluded
          ? "This statement contains an exclusion. Check the scope before including it."
          : "This needs client confirmation.",
        evidence: context.length <= 500 ? context : quote,
        origin,
      };
    }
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
      (!hasExplicitContentAssignment(quote) ||
        !hasExplicitContentAssignment(context))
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
  data.exclusions = data.requirements.filter((r) => r.excluded);
  data.requirements = data.requirements.filter((r) => !r.excluded);
  // Run the same checks for model output and for Demo. Even a verbatim
  // number can be an example price, an estimate or an impossible date.
  const conflicts = [];
  for (const field of ["Budget", "Timeline"]) {
    const latest = decision(field, answers);
    const fact = latest || decision(field, request);
    const index = data.requirements.findIndex((r) => r.field === field);
    const origin = latest ? "clarification" : "request";
    if (!fact) {
      for (const r of data.requirements)
        if (r.field === field && r.status === "confirmed") {
          r.status = "unclear";
          r.detail =
            "The source does not clearly link this value to the project.";
        }
      continue;
    }
    const label = field === "Budget" ? "budget" : "deadline";
    const detail = fact.conflict
      ? "Conflicting values: " +
        fact.conflict.join(" / ") +
        ". Ask the client which one applies."
      : fact.status === "confirmed"
        ? "Explicit value in the source."
        : fact.range
          ? "This is a range. Confirm the final " + label + "."
          : field === "Budget"
            ? "Confirm a single approved amount and currency."
            : "Confirm a valid, specific deadline including the year.";
    if (fact.conflict)
      conflicts.push({
        field,
        detail,
        values: fact.conflict,
        question:
          "Which " + label + " is final, " + fact.conflict.join(" or ") + "?",
      });
    data.requirements = data.requirements.filter((r) => r.field !== field);
    data.requirements.splice(
      index < 0 ? data.requirements.length : index,
      0,
      ...(fact.conflict || [fact.evidence]).map((evidence) => ({
        field,
        title: field + (fact.conflict ? " conflict" : ""),
        status: fact.status,
        detail,
        evidence,
        origin,
      })),
    );
  }
  data.conflicts = conflicts;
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
      !uncertain.test(sourceSentence(text, mobile[0])) &&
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
    Scope: "What should the finished project include?",
    Features: "Which features and integrations are required?",
    Design: "What design references and style requirements should be used?",
    Audience: "Who is the intended audience?",
    Timeline: "What is the exact deadline?",
    Budget: "What is the approved budget?",
    "Content ownership": "Who will provide the content and assets?",
    "Acceptance criteria": "What acceptance criteria determine completion?",
  };
  const topics = {
    Budget: /\b(?:budget|funding|cost)\b/i,
    Timeline: /\b(?:deadline|timeline|launch date|due date)\b/i,
    Audience: /\b(?:audience|target users?)\b/i,
    Design: /\b(?:design|style guide)\b/i,
    "Content ownership":
      /\b(?:provide|supply|write).*(?:photos|text|content|assets)\b/i,
    "Acceptance criteria": /\b(?:acceptance criteria|sign.off)\b/i,
  };
  data.questions = [
    ...conflicts.map((c) => c.question),
    ...unresolved
      .filter((f) => !conflicts.some((c) => c.field === f))
      .filter(
        (f) =>
          f !== "Features" ||
          !marketplaceGaps.length ||
          !confirmed.some((r) => r.field === "Features"),
      )
      .map((f) => prompts[f]),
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
        unresolved.length > 0 &&
        !fields.some((f) => prompts[f].toLowerCase() === q.toLowerCase()) &&
        !Object.entries(topics).some(
          ([field, pattern]) =>
            pattern.test(q) &&
            (!unresolved.includes(field) ||
              conflicts.some((c) => c.field === field)),
        ),
    ),
  ]
    .map((q) => q.replace(/\s+/g, " ").trim())
    .filter((q, i, all) => q && all.indexOf(q) === i)
    .slice(0, 20);
  const missingDetails = data.requirements.filter(
    (r) =>
      r.status === "missing" && r.title.toLowerCase() !== r.field.toLowerCase(),
  );
  const openItems = unresolved.map((field) => {
    const conflict = conflicts.find((c) => c.field === field);
    const details = [
      ...new Set(
        missingDetails.filter((r) => r.field === field).map((r) => r.title),
      ),
    ];
    if (conflict) return "- " + field + " · " + conflict.detail;
    return (
      "- " +
      field +
      ": To be confirmed" +
      (details.length ? " (" + details.join(", ") + ")" : "")
    );
  });
  data.summary = [
    "Confirmed details",
    ...(uniqueConfirmed.length
      ? uniqueConfirmed.map(
          (r) =>
            `- ${/^(?:confirmed )?(?:budget|deadline|timeline|audience|features|scope|design|acceptance criteria):/i.test(r.evidence) ? "" : r.field + ": "}${r.evidence} (${r.origin === "request" ? "original request" : "client clarification"})`,
        )
      : ["- None verified."]),
    "",
    ...(data.exclusions.length
      ? ["Out of scope", ...data.exclusions.map((r) => "- " + r.evidence), ""]
      : []),
    "Open decisions",
    ...(unresolved.length
      ? openItems
      : ["- Review all details with the client."]),
    ...data.requirements
      .filter(
        (r) =>
          r.status === "unclear" &&
          r.evidence &&
          !conflicts.some((c) => c.field === r.field),
      )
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
function explicitExclusion(text) {
  return (
    /^(?:no (?!problem|limit|extra cost)|(?:we |i )?(?:do not|don['’]t|won['’]t) (?:need|want|include|require)|(?:please )?(?:exclude|skip|remove) )/i.test(
      text,
    ) &&
    !/[?]|\b(?:maybe|unless|except|but|however|if|yet|until|might|not sure)\b/i.test(
      text,
    )
  );
}
const featureTerms =
  /\b(?:browse products|create an account|pay online|see class schedules|book (?:a |an )?(?:sessions?|appointments?|classes|tickets?|tables?|rooms?|slots?)|(?:get )?reminders|logo and packaging(?: direction)?|contact form|sign[- ]?in|sign[- ]?up|log[- ]?in|payments?|bookings?|dashboard|checkout|search|(?:shopping )?cart|product catalog(?:ue)?|online order(?:ing|s)?|reservations?|newsletter|notifications?|order tracking|track orders|wishlist|reviews?|filters?|gallery|contact page|about us|menu|testimonials?|chatbot|analytics|whatsapp|razorpay|stripe|upi|maps?|subscriptions?|scheduling|upload photos|list items|inventory management|dark mode|recommendations?)\b/gi;
const conditional =
  /\b(?:unclear|pending|unconfirmed|unknown|undecided|tbc|don't|without|not|never|no|optional|maybe|might|won't|exclude|skip|later|phase 2|tbd)\b|\?/i;
function featureRows(lines) {
  const rows = [];
  for (const line of lines) {
    if (
      exactAcceptance(line) ||
      (/\b(?:budget|price per|deadline)\b/i.test(line) &&
        !/\b(?:need|include|add|build|with|features?)\b/i.test(line))
    )
      continue;
    const matches = Array.from(line.matchAll(featureTerms));
    const label = line.match(
      /^(?:features?|deliverables?|must[- ]haves?|include|integrations?)\s*:\s*(.+)/i,
    );
    if (
      (!matches.length && !label) ||
      (label &&
        /^(?:none|not sure|undecided|unknown|tbd|tbc|unclear|pending|n\/a)\b/i.test(
          label[1],
        ))
    )
      continue;
    const open =
      explicitExclusion(line) || conditional.test(line) || uncertain.test(line);
    const first = matches[0],
      last = matches.at(-1);
    let evidence = line;
    if (
      !open &&
      !label &&
      first &&
      (matches.length > 1 || /\b(?:website|app|portal|platform)\b/i.test(line))
    ) {
      evidence = line.slice(first.index, last.index + last[0].length);
    }
    if (!rows.some((r) => r.evidence === evidence))
      rows.push({
        field: "Features",
        title: open ? "Check scope" : "Features",
        status: open ? "unclear" : "confirmed",
        detail: "Check whether this belongs in the first release.",
        evidence,
      });
  }
  return rows;
}

export function demo(request, answers = "") {
  const original = sentences(request).filter((s) => s.length <= 500);
  const replies = sentences(answers).filter((s) => s.length <= 500);
  const lines = [...original, ...replies];
  const patterns = {
    Scope:
      /\b(?:scope(?=\s*:)|e-commerce website|online store|website|web app|mobile app|app|application|marketplace|platform|brand identity|branding|landing page|brochure|dashboard|portal|logo|ecommerce site|portfolio|web site|webpage|flyer|poster|campaign|redesign|online shop)\b/i,
    Design:
      /\b(?:modern|design|polished|beautiful|easy to use|intuitive|elegant|warm|minimalist|premium|style|colou?rs?|brand guidelines|figma)\b/i,
    Audience:
      /\b(?:customers|students|members|clients|businesses|sellers|buyers|users|visitors|parents|freelancers|shoppers|patients|teachers|travellers|families|professionals|audience|target market)\b/i,
    "Content ownership":
      /\b(?:content|photos|copy|assets|descriptions|logo|images|text)\b/i,
    "Acceptance criteria":
      /\b(?:acceptance criteria|definition of done|accepted when|complete when|done when)\b/i,
  };
  const explicit = {
    "Content ownership": hasExplicitContentAssignment,
    "Acceptance criteria": (s) =>
      exactAcceptance(s) && /(?:when|if|:)\s+\S+/i.test(s),
    Design: (s) =>
      /\b(?:use|follow|match)\b.*\b(?:brand guidelines|style guide|brand guide|figma mockup|figma file|brand kit)\b/i.test(
        s,
      ) &&
      !uncertain.test(s) &&
      !conditional.test(s),
  };
  const requirements = fields.flatMap((field) => {
    let evidence = "",
      status = "missing";
    if (field === "Features") {
      const rows = featureRows(lines);
      if (rows.length) return rows.slice(0, 33);
    } else if (patterns[field]) {
      const preferred =
        field === "Scope"
          ? lines.filter(
              (s) =>
                !/\b(?:we have|already have|we own|our existing)\b/i.test(s) ||
                /\b(?:need|build|create|redesign|want)\b/i.test(s),
            )
          : [...replies, ...original];
      const stated = explicit[field] && preferred.find(explicit[field]);
      const sentence = stated || preferred.find((s) => patterns[field].test(s));
      if (sentence) {
        evidence = sentence;
        status =
          stated ||
          (!explicit[field] &&
            !conditional.test(sentence) &&
            !uncertain.test(sentence))
            ? "confirmed"
            : "unclear";
        if (field === "Design" && !stated)
          evidence = sentence.match(patterns.Design)[0];
        if (
          status === "confirmed" &&
          field === "Audience" &&
          !/audience|target market/i.test(sentence)
        )
          evidence = sentence.match(patterns[field])[0];
        if (field === "Scope") {
          // Keep the project description without attaching unrelated money or dates.
          const parts = sentence.split(
            /\s+(?:with|including|and (?:a |the )?(?:budget|deadline))\s+/i,
          );
          if (patterns.Scope.test(parts[0])) evidence = parts[0];
          const subject = evidence.match(
            /\b(?:modern|premium|elegant|minimalist|polished|beautiful)\s+((?:e-?commerce |mobile |web )?(?:website|app|platform|marketplace|portal|dashboard)\b.*)/i,
          );
          if (subject) evidence = subject[1];
          if (/\b(?:budget|deadline|launch|quickly|soon)\b/i.test(evidence))
            evidence = evidence.match(patterns.Scope)[0];
        }
      }
    }
    return [
      {
        field,
        title: field,
        detail:
          status === "unclear"
            ? "Confirm the specifics with your client."
            : "To be confirmed",
        status,
        evidence,
      },
    ];
  });
  return validate({ requirements, questions: [] }, request, answers);
}
