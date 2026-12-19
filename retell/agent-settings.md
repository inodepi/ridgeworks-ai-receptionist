# Retell agent settings (demo)

| Setting | Value |
|---|---|
| Agent name | Ridgeline Roof Works — Inbound Receptionist (demo) |
| Response engine | Retell LLM (single prompt) |
| Voice | `11labs-Andrew` — voice model `eleven_v3_conversational`, temperature `1.15` |
| Language | `en-US` |
| Timezone | `America/New_York` |
| Voice speed | 1.0 |
| Backchannel | on — frequency 0.7 (`mm-hmm`, `right` while the caller talks) |
| Responsiveness | 1 |
| Interruption sensitivity | 1 |
| Begin message delay (ms) | 0 |
| DNC detection | True |
| Max call duration (ms) | 240000 |
| Data retention (days) | 30 |
| Webhook events | `call_analyzed` |
| Webhook URL | `https://YOUR-N8N-HOST/webhook/ridgeworks-call-summary` |
| Boosted keywords | `Vallejos`, `Christian John Vallejos`, `Ridgeline Roof Works`, `Sarasota`, `Fruitville`, `standing-seam metal`, `kristiandyanbusiness`, `kristiandyan` |

## Post-call extraction fields

`post_call_analysis_data` on the agent — custom fields plus the three Retell system presets:

```json
[
  {
    "description": "Caller's full name, or empty if not given.",
    "name": "caller_name",
    "type": "string"
  },
  {
    "description": "Email address the caller gave for the summary and quote, spelled exactly as confirmed. Empty if not given.",
    "name": "caller_email",
    "type": "string"
  },
  {
    "description": "Best callback phone number for the caller.",
    "name": "callback_number",
    "type": "string"
  },
  {
    "description": "True if the caller is the homeowner, false if tenant or other.",
    "name": "homeowner",
    "type": "boolean"
  },
  {
    "description": "Roof material mentioned: asphalt shingle, standing-seam metal, clay tile, or unknown.",
    "name": "roof_type",
    "type": "string"
  },
  {
    "description": "Approximate roof age mentioned by the caller, or unknown.",
    "name": "roof_age",
    "type": "string"
  },
  {
    "description": "Approximate roof or house size in square feet if the caller said it, else empty.",
    "name": "roof_size_sqft",
    "type": "string"
  },
  {
    "description": "What the roof is doing: leak, missing shingles, storm damage, age, inspection only, etc.",
    "name": "issue",
    "type": "string"
  },
  {
    "choices": [
      "repair",
      "replacement",
      "inspection",
      "quote",
      "unknown"
    ],
    "description": "What the caller wants: repair, replacement, inspection, quote, or unknown.",
    "name": "intent",
    "type": "enum"
  },
  {
    "description": "Inspection slot the caller confirmed, or empty if none was booked.",
    "name": "appointment_slot",
    "type": "string"
  },
  {
    "description": "Summarize the call in 2-3 sentences: who called, what the roof issue is, and the booked inspection slot if any.",
    "name": "call_summary",
    "type": "system-presets"
  },
  {
    "description": "True only if the caller's roof issue was understood, an email or callback was captured, and an inspection slot or next step was agreed.",
    "name": "call_successful",
    "type": "system-presets"
  },
  {
    "description": "Overall sentiment of the caller.",
    "name": "user_sentiment",
    "type": "system-presets"
  }
]
```
