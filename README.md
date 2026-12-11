# BriefReady

Turn client requests into an editable project brief, requirement classifications, source evidence, a checklist and clarification questions. Demo mode is deterministic and rule-based; it is not AI. Gemini and Claude are server-side optional integrations. Verify generated claims with the client.

Live app: https://briefready-rouge-six.vercel.app/

## Project and disclosure

BriefReady was developed for a hackathon by solo participant Vignesh Bajjuri with substantial ChatGPT/Codex assistance for design, implementation, testing and deployment. It uses React, Tailwind CSS, Express, Zod, Vite, Lucide and the Gemini API; Vercel hosts the deployed service. Claude support is present in the server but is not exposed in the current interface. See `package-lock.json` for exact dependency versions and each dependency's licence. The repository's initial commit records the source as it existed when the repository was created; it does not reconstruct earlier development history.

The project uses user-provided request text and synthetic samples; no external dataset is bundled. Users should review all outputs before sharing. Exact source matching verifies a quote's presence, not the correctness of a classification. The in-memory throttle is per server instance and is not a complete production rate limit. AI requests are sent to the configured provider; do not submit secrets or personal information.

## Run locally

Requires Node 20+. In this folder run:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open the Vite address printed in the terminal (normally http://localhost:5173). Demo mode requires no key. To use AI, put `GEMINI_API_KEY` and/or `ANTHROPIC_API_KEY` in `.env` and restart the server. Never commit or share `.env`. The selected provider is attempted first, followed by the other configured provider. If neither succeeds, an error is shown; demo is never silently presented as AI. Models can be changed in `.env` according to your account access.

## Verify and deploy

Run `npm test` and `npm run build`. For a single-service deployment, build with `npm install && npm run build` and start with `npm start`; the Express service serves the built frontend and API on `PORT`. Set provider keys as private environment variables in the hosting dashboard. A public AI endpoint can incur costs: configure platform rate limits, authentication or spending caps before sharing broadly. Test the public URL, provider access and fallback from a separate browser before submission. No database is used; content and edits are held in the browser session and will be lost on refresh. Regeneration replaces the editable brief, so copy edits first.

The readiness score is confirmed fields divided by eight required intake fields: scope, features, design, audience, timeline, budget, content ownership and acceptance criteria. A field with any unclear or missing item is not counted; for budget and timeline, a confirmed client clarification supersedes earlier items for scoring. This is completeness, not AI confidence; applicability and model classification still require human review. Exact quotes are checked separately against the original request and the clarifications. Unsupported items are flagged for review. The generated brief and checklist use confirmed quotes, while unresolved fields remain to be confirmed. A matching quote does not prove its interpretation is correct.

Approximate budgets, relative or tentative timelines, subjective design language, and optional features are treated conservatively as unresolved. For physical-goods marketplace requests, the app prompts about unmentioned delivery, returns and seller payouts where applicable. These pattern-based checks are not exhaustive and can flag a clear requirement as unclear; users should verify every interpretation and edit the output.
