# AfterCall

AfterCall is a multi-agent desk for the minutes after a customer call, voicemail, or messy email. A solo operator pastes a transcript, drops in a short audio file, or opens one of three fictional samples. The desk returns three things:

1. A structured job ticket (who, what, where, how urgent, what was promised, what is still missing).
2. A QA score for opening, diagnosis, next step, and tone. Every point carries a quote, and a point counts only when that quote is actually in the source.
3. An email and an SMS draft. **Copy** and **Approve** are the actions. Approve marks the draft on the page. AfterCall never sends mail or texts.

There is no login. The job board lives in this browser’s `localStorage`.

This repository was written for the [Zyrelyx Global AI Hackathon](https://zyrelyx-global-ai-hackathon.devpost.com/) sprint window, 1–7 December 2026. All core application code, prompts, and agent logic were written for this submission. AfterCall is not Applymat, not a fork of Applymat, and not a rebrand of any earlier product. Srihari Reddy Vunadi also works on other software. Those codebases are not in this repository.

## Live demo

The app is deployed on Render’s free plan:

- Desk: [https://aftercall-sh39.onrender.com](https://aftercall-sh39.onrender.com)
- Architecture: [https://aftercall-sh39.onrender.com/architecture](https://aftercall-sh39.onrender.com/architecture)

Open the desk in a private window, confirm the header says the key is set, and click **Run sample** on a fictional sample. A GitHub Actions workflow requests `/health` every 5 minutes so this free instance stays awake. See [Staying awake](#staying-awake).

## Architecture

```mermaid
flowchart LR
  intake[Transcript, email, or audio]
  orch[Orchestrator]
  tr[Transcriber]
  ex[Extraction]
  qa[QA coach]
  ver[Verifier]
  dr[Follow-up drafter]
  human[Person: copy or approve]
  board[Browser job board]

  intake --> orch --> tr --> ex --> qa --> ver --> dr --> human --> board
  ver -.->|quote not in the source, one repair| qa
```

| Piece | Role |
| --- | --- |
| Orchestrator | `lib/agents/orchestrator.ts`. Runs the agents in order, records the trace, and stops on a typed error. |
| Transcriber | Text and email pass through with no model call. Audio is transcribed once. |
| Extraction | Structured ticket. Unknown fields stay empty instead of being invented. |
| QA coach | Four scores, each with a verbatim quote and a short coaching note. |
| Verifier | Code in `lib/agents/citations.ts`. A quote must be a continuous excerpt. Paraphrases fail. One QA repair, then ungrounded points are dropped from the average. |
| Follow-up drafter | Subject, email, and SMS. The approval helpers in `lib/approval.ts` fix `sent` to `false`. |

The same diagram is on the `/architecture` page, with the failure policy next to it.

The model is Google Gemini, default `gemini-3.5-flash-lite`, called only from the server with `GEMINI_API_KEY`. Set `GEMINI_MODEL` to use another current Gemini model id. The client asks for JSON schema output and minimal thinking, and retries once without those fields if a model rejects them.

### Failure policy

- Missing `GEMINI_API_KEY`: a configuration banner. No Gemini call.
- HTTP 429, 502, 503, 504: up to three attempts. Wait is `Retry-After` when it is 20 seconds or less, otherwise 0.8s, then 1.6s, then 3.2s. The trace shows the retry. The banner shows the failure. The UI does not show a stack trace.
- Timeout: 40 seconds for text, 90 seconds for audio. One timeout ends the run.
- Invalid JSON or schema: one repair prompt, then a clear error.
- Citation miss: one QA repair, then the point is marked “Not scored”.
- Public demo limit: 8 runs per 10 minutes per network, separate from a Gemini 429, so a free key is harder to drain.
- “Preview the rate-limit banner” draws that banner and does not send a request.

## Run a sample

Open the [live desk](https://aftercall-sh39.onrender.com), confirm the header says the key is set, and click **Run sample** on Northline Heating, Bramble Dental, or Harbor & Pine. Each card is marked **Fictional**. Names, phone numbers, and businesses in the samples are invented.

Then:

- Read the trace as each agent finishes.
- Edit the ticket if a field is wrong, and accept it onto the board. Refresh the page. The ticket is still there.
- Open a rubric point and read the quote. Ungrounded quotes are labeled and left out of the average.
- Edit the draft, click **Copy email** or **Approve draft**. The stamp says the draft was not sent.

Audio upload accepts WAV, MP3, M4A, WebM, or Ogg under 7 MB. If transcription fails, paste the words.

## Run locally

Requirements: Node.js 20 or newer (22 is what Render is set to use).

```bash
cp .env.example .env.local
# Put a free Gemini key in GEMINI_API_KEY. Do not commit .env.local.
npm ci
npm test
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The dev server listens on `0.0.0.0` and `$PORT` when that variable is set, otherwise port 3000.

`npm test` runs the agent pipeline with the model mocked. `npm run typecheck` runs the TypeScript compiler. `npm run build && npm start` matches the production process.

## Deployed on Render

The public demo already runs on a Render free web service at [https://aftercall-sh39.onrender.com](https://aftercall-sh39.onrender.com). The service auto-deploys from the `main` branch of this repository. The plan is Free. No paid hosting plan is required for the demo.

The health check is `GET /health` and does not call Gemini, so a missing key will not fail the deploy. A missing key **will** show a banner in the app.

### Staying awake

Render spins a free web service down after 15 minutes without an inbound HTTP request, then shows its own “SERVICE WAKING UP” page for about a minute. Render’s platform health checks do not count as that traffic, and the wake page is served before this app starts, so it cannot be restyled on the free plan.

[`.github/workflows/keep-alive.yml`](.github/workflows/keep-alive.yml) sends `GET /health` every 5 minutes from a public-repo GitHub Actions runner. `/health` returns `ok` and does not call Gemini. The request URL includes a timestamp so a cache cannot answer without reaching the instance. Five minutes is the shortest GitHub schedule. Ten minutes would leave almost no slack when GitHub delays a scheduled run, which it sometimes does. If a delay is longer than about 10 minutes, the next visitor can still see the wake page. Wait for it to finish and refresh. No secret is required, and Actions on this public repository does not bill the owner for the standard runner.

Free instance hours are the real limit. Render grants **750 hours per workspace per calendar month**. A spun-down service spends none. One service that never sleeps uses about **744 hours in a 31-day month**, which fits, with only a few hours of margin. This workspace also has the free web service **applymat-staging** (`applymat-staging.onrender.com`). It shares the same 750 hours. While that service stays spun down it costs nothing. If it is also left running, the workspace can use up the grant, and Render then suspends **every** free web service in the workspace until the next month, including AfterCall. Hours reset on the 1st and do not roll over. Disable the `keep-alive` workflow in the Actions tab if you need the remaining hours for something else.

This ping is ordinary inbound traffic to our own public URL, inside the published hour allowance. It is not a scrape, and it does not bypass authentication. Render’s free-tier docs describe the idle spin-down and the 750-hour cap as the controls. The acceptable-use rule against abusing capacity “for the purpose of evading payment” is aimed at unreasonable load that hides from billing. A few hundred bytes, twelve times an hour, still counts against the 750 hours.

Open the live URL once before you record, in case the latest scheduled ping was delayed.

The Gemini key stays in the host environment, never in git, a pull request, or chat.

Record the 2–4 minute walkthrough from the **live** URL, not localhost. Upload it to YouTube or Vimeo as Public or Unlisted. The internal cutoff for the Devpost submission is Saturday, 6 December 2026, 9:00 PM Eastern.

### Rebuild the service

If you need to recreate the service, spend nothing:

1. Create a free Gemini API key in [Google AI Studio](https://aistudio.google.com/apikey). The free tier is enough. The default model is `gemini-3.5-flash-lite`. Confirm the key is allowed to call that model. If AI Studio offers a different current free-tier Flash model, set `GEMINI_MODEL` to that id.
2. In the [Render dashboard](https://dashboard.render.com), choose **New → Blueprint**. Connect the public GitHub repo `vsrihari444/aftercall` on branch `main`. Render reads `render.yaml`.
3. When Render asks for `GEMINI_API_KEY`, paste the key. Leave the plan on **Free**. `GEMINI_MODEL` is already set in the Blueprint.
4. Wait for the deploy. Then open [https://aftercall-sh39.onrender.com](https://aftercall-sh39.onrender.com) in a private window, confirm the header says the key is set, and run the Northline Heating sample. You should see a ticket, quoted scores, and a draft. Click **Approve draft** and confirm the stamp says it was not sent.

Manual equivalent: **New → Web Service**, runtime Node, build command `npm ci && npm run build`, start command `npm start`, health check path `/health`, plan Free. Add `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-3.5-flash-lite`. The start command binds `0.0.0.0` and Render’s `PORT`.

### Cloudflare

This app is a Node server: the pages and the agent route run in one process, which is the shape Render’s free web service hosts. A Cloudflare Pages deploy would need an OpenNext (or similar) adapter this repo does not include. Use the Render service as the judge URL.

## Tests

```bash
npm test
```

The suite mocks the LLM and covers:

- agent order on a text run, including the transcriber pass-through
- schema repair, and a hard stop when the repair is still invalid
- citation success, a paraphrase that forces one QA repair, and a quote that stays ungrounded
- audio transcription feeding the later agents
- Gemini header auth, 429 backoff, the generation-config fallback, and timeouts
- approval and reject leaving `sent` false
- the demo rate limiter and fictional sample labels

No test calls the live Gemini API.

## Third-party credits

- [Next.js](https://nextjs.org/) and [React](https://react.dev/) — app framework and UI. The project was written for this sprint against the public App Router docs. It is not based on a third-party UI kit or an existing product template.
- [Tailwind CSS](https://tailwindcss.com/) — styling.
- [TypeScript](https://www.typescriptlang.org/) — types.
- [Vitest](https://vitest.dev/) — tests.
- [Google Gemini API](https://ai.google.dev/gemini-api/docs), model `gemini-3.5-flash-lite` by default — the only model. Free tier. No other LLM, speech vendor, or agent platform.
- [Fraunces](https://fonts.google.com/specimen/Fraunces), [Source Sans 3](https://fonts.google.com/specimen/Source+Sans+3), and [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono), loaded with `next/font` from Google Fonts.
- [Render](https://render.com/) — the free web service at [https://aftercall-sh39.onrender.com](https://aftercall-sh39.onrender.com), described in `render.yaml`.

No shadcn/ui, LangChain, LangGraph, or paid API. Sample transcripts were written for this demo and are fictional.

## License

MIT. Copyright 2026 Srihari Reddy Vunadi. See `LICENSE`.
