# BriefReady

[Open BriefReady](https://briefready-rouge-six.vercel.app/) to turn a client request into a project brief, an editable checklist and follow-up questions.

## Fast demo

1. Choose **Website** and switch from **Gemini AI** to **Demo mode** for this walkthrough. Quick check flags two competing amounts as you type. Click a value to select it in the input.
2. Choose **Generate brief**. Inspect the 25% score and click the ₹50,000 quote to locate it in the message.
3. Choose **Add client answer**. Enter ₹50,000 and 15 January 2027, then choose **Update brief**. The sample reaches 50%. Use **Needs review** to focus on open decisions and **History** to compare versions.
4. For an exclusion example, try “Build a bakery website. Include a menu. Customers should book appointments. No payments. Budget is Rs. 50,000.” Inspect **Out of scope** and the checklist.

## Try the questionnaire and version history

1. Select **Website**, choose **Demo mode** in the review menu, and generate a brief. Demo uses rules and needs no API key. The skincare example starts at 25% with two of eight fields confirmed.
2. In **Requirements**, select ₹40,000 and ₹50,000 to highlight both amounts in the original message. The budget is unresolved. **Brief & tasks** shows shipping and returns as open decisions. Check a task, edit the heading and select **Save brief**. Reload and reopen it from **My briefs**.
3. Under **Questions**, choose **Share questions** and create a link. Open it in another tab to play the client. Answer the budget question with ₹50,000 and the deadline with 15 January 2027. Create a reply link and copy it.
4. Back in the workspace, use **Import reply**, review the answers, and regenerate. The score rises to 50%. Both new answers are linked to client evidence. **History** shows the previous score, text and checklist, and can restore the earlier version.
5. Save the updated version and download Markdown or use **Print / Save PDF**. The generated brief includes unresolved shipping and returns even after the budget conflict is settled.

AI results can vary. The walkthrough above uses Demo so the same input produces the same result.

## What is saved and shared

- Saving is explicit. The current request, client answers, review, edits, checklist, questions and up to 20 prior review versions are stored in this browser on this origin. Click **Save brief** again after making changes. Clearing site data removes the saved workspace. There is no account or cross-device sync.
- The questionnaire includes the questions and reference IDs. Reply links include the questions and answers. Links use URL fragments, and anyone with the link can read or modify its contents. Always review answers. Links have no server-side inbox, authentication or revocation. No message is sent automatically.
- A reply can be opened in the original browser or pasted into the matching brief. An outdated version triggers a warning. Original messages and private notes are excluded from the shared payload unless you include them in a question. Keep sensitive information out of requests and links.
- Regeneration retains the earlier version in History and keeps completed tasks when their text still matches. Restoring a version keeps the version it replaced. Save after regeneration or restoration.
- Gemini AI is selected by default on each visit when configured. Generating a brief with Gemini sends the text through the app server to Google Gemini. Google's retention rules apply. Choose Demo mode to analyse text in your browser. Demo is selected automatically if the server cannot confirm Gemini is configured.

## Implementation

React, Vite, Tailwind base styles, CSS, SVG and Lucide power the interface. On supported desktops a lazy-loaded Three.js scene folds the floating notes into a paper plane and draws the eight segments of the readiness score. The canvas pauses off screen. Text stays in HTML. Phones and browsers without WebGL use a lighter CSS and SVG scene. The header control skips animations, and the app respects reduced motion.

Express serves the API locally and through a Vercel function. The server checks input limits, calls Gemini when selected, validates structured output with Zod and matches quotes against the two source texts. If Gemini fails, the user sees an error and can retry with Demo.

Readiness counts confirmed fields out of eight. The fields are scope, features, design, audience, timeline, budget, content ownership and acceptance criteria. An unresolved item keeps its field open. The score measures completeness. Users still need to check the interpretation of each quote.

The preview and final review use the same amount and date checks. Currency abbreviations, Indian digit groupings, equivalent amounts, ranges, leap years and ambiguous numeric dates have dedicated checks. Competing labelled budget amounts and dated deadlines are flagged for review. Clear corrections can supersede previous values. Marketplace reviews check for unmentioned shipping, returns and seller payouts where applicable. These checks use patterns, so distinct costs, milestones or unfamiliar wording can be misinterpreted. Demo may miss details. Always review the brief before sharing.

## Run locally

Use Node 22.12 or later. In PowerShell, run the following commands from the project directory.

```powershell
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run dev
```

Open the local address printed by Vite. For AI mode, configure GEMINI_API_KEY on the server, then restart. Keep credentials out of the repository. The optional GEMINI_MODEL setting is in .env.example.

## Verification and hosting

```powershell
npm.cmd test
npm.cmd run build
npm.cmd start
```

Tests cover quote validation, uncertain and contradictory statements, scoring, resolution, question links, historical snapshots, missing details and retry handling. The production server serves dist and the API on PORT, default 3001. On Vercel, set GEMINI_API_KEY as a private environment variable. Limit public provider spending and API traffic. The built-in request throttle operates per server instance.

## Credits

Vignesh Bajjuri developed BriefReady as a solo hackathon participant with substantial ChatGPT/Codex assistance for design, implementation, testing and deployment. The sample projects are synthetic. No user research or measured impact is claimed. Dependency versions and licences are listed in package-lock.json.
