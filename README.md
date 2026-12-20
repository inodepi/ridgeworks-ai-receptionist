# Ridgeworks — AI receptionist for a home-service company (demo)

A working demo of an inbound AI phone receptionist that answers, qualifies a roofing lead, emails the caller a **call summary + ballpark quote** seconds after hangup, and alerts the owner.

**Live demo:** [inodepi.github.io/demo/ridgeworks](https://inodepi.github.io/demo/ridgeworks/) — click **Start test call** to talk to the receptionist in your browser, or watch the [0:30 Speed-to-Lead recording](https://inodepi.github.io/#speed-to-lead) / [2:57 walkthrough](https://inodepi.github.io/demo/ridgeworks/#walkthrough).

<img src="media/speed-to-lead-poster.jpg" alt="The summary and ballpark quote email arriving seconds after the call" width="720" />

Ridgeline Roof Works is a fictional roofing company. Everything here is the real stack behind the demo, with secrets replaced by placeholders.

## What it does

```mermaid
flowchart LR
  A[Caller] -->|browser call or phone| B[Retell voice agent<br/>Ridgeline Roof Works receptionist]
  B -->|call_analyzed webhook| C[n8n: Call Summary Email]
  C --> D[Format summary + ballpark quote]
  D -->|successful call + valid email| E[Gmail: summary + quote to caller]
  W[Website form or browser call] -->|webhook| F[n8n: Estimate Intake / Web Call Token]
  F --> G[Google Sheets row + Telegram alert]
```

1. **Caller talks to the AI receptionist** — one question per turn: name, roof issue, material, age, size, repair vs replacement, email (spelled back letter by letter), callback number, inspection window, readback, warm goodbye.
2. **Retell extracts structured data** after the call (`call_analyzed` webhook) using `post_call_analysis_data` fields: caller name/email/phone, homeowner, roof type/age/size, issue, intent, appointment slot, plus summary, success and sentiment presets.
3. **n8n formats and sends the email** — call summary, captured details, transcript, recording link, and a **ballpark quote** computed from the same rates as the demo site's estimator:
   - Repair: `$450 – $1,200`
   - Replacement: sq ft × material rate — asphalt shingle `$5.50–$8`, standing-seam metal `$13–$19`, clay tile `$16–$24` per sq ft (150 m² is converted to ~1,615 sq ft; 2,200 sq ft assumed if size wasn't given)
   - The email only goes out when `call_successful` is true (boolean `true` or the string `"true"`) **and** a valid caller email was captured — unfinished or early hang-ups send nothing. The live build also posts a short call alert to the owner on Telegram.
4. **Owner notifications** — the estimate form appends a row to Google Sheets and pings Telegram.

## Repo contents

| Path | What it is |
|---|---|
| [`workflows/ridgeworks-call-summary-email.json`](workflows/ridgeworks-call-summary-email.json) | n8n workflow: `call_analyzed` webhook → format summary + quote → Gmail (the live build adds owner Telegram) |
| [`workflows/format-summary-email.js`](workflows/format-summary-email.js) | The readable Code-node source from that workflow |
| [`workflows/ridgeworks-estimate-intake.json`](workflows/ridgeworks-estimate-intake.json) | n8n workflow: website estimate form → validate/rate-limit/honeypot → Google Sheets + Telegram |
| [`workflows/ridgeworks-web-call-token.json`](workflows/ridgeworks-web-call-token.json) | n8n workflow: rate-limited Retell browser web-call token so the API key stays server-side |
| [`retell/agent-prompt.md`](retell/agent-prompt.md) | The voice agent's system prompt and 11-step call workflow |
| [`retell/agent-settings.md`](retell/agent-settings.md) | Voice, cadence, webhook events and post-call extraction fields |
| [`media/speed-to-lead-poster.jpg`](media/speed-to-lead-poster.jpg) | Poster frame from the live recording |

The website side (the Ridgeline demo page, roof inspector, estimator, browser-call button) lives in the site repo: [`inodepi/inodepi.github.io`](https://github.com/inodepi/inodepi.github.io/blob/main/src/pages/demo/ridgeworks.astro).

## Stack

- **Voice:** [Retell AI](https://www.retellai.com/) — single-prompt voice agent, `cartesia-Cleo` (Cartesia voice), backchannel on, warm prompt, `en-US`, Retell LLM (`gpt-4.1-mini`), DNC detection on, max 4 min, 30-day retention.
- **Automation:** n8n (webhooks, Code node, Gmail, Google Sheets, Telegram, HTTP Request).
- **Site:** Astro static page, vanilla JS, Retell browser client SDK for the in-page test call.
- **Telephony (optional):** any SIP trunk imported into Retell (e.g. Telnyx) to use a real phone number; the browser call needs no carrier.

## Setup notes

1. **Retell:** create a Retell LLM + voice agent with the prompt and extraction fields from `retell/`. Copy the agent id.
2. **n8n:** import the three workflow JSONs and fill in the placeholders:
   - `YOUR_EMAIL@example.com` — where the summary goes if you want a copy (currently the email goes to the caller; change `to` in the Code node for tests).
   - `YOUR_GOOGLE_SHEET_ID`, `YOUR_TELEGRAM_CHAT_ID`, `YOUR_RETELL_AGENT_ID`
   - Create a **Header Auth** credential (for example `Retell API`) with Header Name
     `Authorization` and Value `Bearer YOUR_RETELL_API_KEY`, and attach it to
     `Create Retell Web Call`; `YOUR_WEBHOOK_SECRET` is the shared query key on the summary webhook.
   - Attach your own Gmail / Google Sheets / Telegram credentials.
3. **Retell webhook:** set the agent's webhook URL to `https://YOUR-N8N-HOST/webhook/ridgeworks-call-summary?key=YOUR_WEBHOOK_SECRET`, events: `call_analyzed`. Requests without the key are ignored.
4. **Site:** the demo page posts the estimate form to `/webhook/ridgeworks-estimate` and requests browser-call tokens from `/webhook/ridgeworks-web-call`.

## Before using this for a real client

- **Disclose that the caller is talking to an AI** in the greeting (required in some jurisdictions, and this repo's prompt says it only if asked).
- **Consent + privacy:** calls are recorded/transcribed. Add a privacy notice and recording consent appropriate to your state/country; shorten the data-retention window if needed.
- **Harden the public endpoints:** the token webhook uses per-IP (3 per 10 min) and global (30 per hour) throttles stored in workflow static data, pruning stale IP buckets; the estimate form validates fields, rejects honeypot fills and allows 3 per IP per 10 min, 20 per hour globally; the summary webhook requires `?key=YOUR_WEBHOOK_SECRET`. For real public traffic add a CAPTCHA/Turnstile and verify Retell's `x-retell-signature`.
- **Keep the Retell API key in an n8n credential** (Header Auth) instead of the HTTP node header — the live build now uses a `Retell API` Header Auth credential; do the same on import.
- **Replace the tailwind fallbacks:** demo quote rates, inspection windows and the fictional company details are sample content, not advice on real pricing.
- **GoHighLevel / CRM / Google Calendar** can replace the Sheet + email notifications without changing the Retell side.

## What's demo vs real

- **Real:** the voice agent, the live browser call, the n8n workflows, the call analysis extraction, the summary + quote email.
- **Demo only:** Ridgeline Roof Works, the storm-watch numbers, the roof inspector/estimator, the inspection slots, and the quote math (ballpark, not a binding quote).

## License

MIT — see [LICENSE](LICENSE).

Built by [inodepi](https://inodepi.github.io/) — automation systems & websites for home services, and more.
