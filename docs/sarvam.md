# Sarvam notes

Docs index: https://docs.sarvam.ai/llms.txt. Every request uses the `api-subscription-key` header.

## Models

| Job | Model | Settings |
|---|---|---|
| Speech to text | `saaras:v4` | `mode="codemix"`, and always set a language such as `ta-IN` |
| Dialogue | `sarvam-105b-conversations` | 32K context, made for live dialogue |
| Voices | `bulbul:v4-flash` | Full voice IDs only, such as `gokul_ta_narration` |

Always name the model. Some defaults still point to older ones.

## Voices to try

- **Selvam, Tamil:** `gokul_ta_narration` (in use), `vijay_ta_narration`. The API rejects `vetri_ta_ads`
- **Divya, Hindi and English:** `ishita_enhi_companion`, `shalini_enhi_companion`, `simran_enhi_companion`
- **Karthik, English:** not shortlisted yet

IDs with `enhi` are made for mixed Hindi and English.

- **Customer voice notes:** `bulbul:v3` with `ishita` or `shubh` works in Telugu, Bengali and Marathi. Those two names do not work with v4 Flash.

## How we use 105B

It fills in [a small form](architecture.md#the-brains-form) and never writes a risky command. We call `POST /v2/chat/completions`, because Sarvam marks v1 as legacy, with a strict JSON schema made from our own shape. Ask for the JSON on one line and show examples: without them it sometimes fills the answer with blank lines until it is cut off. A burst of several hundred calls a minute got 429 answers with no `retry-after`. 120 a minute was fine. The language is chosen before the call, because hearing Hindi as Tamil gives Hindi words in Tamil script.

## Hearing and speaking

We send 16 kHz WAV clips with the chosen language and a short list of words to expect. `keyterms` must be one JSON array, or the request is refused. Silence and clips over 29 seconds are stopped before they are sent. Selvam's Tamil voice also reads Hindi and English.

## What it costs

Sarvam's prices leave out 18% GST, so our purse counts ₹0.60 a minute for hearing, ₹2.40 per 1,000 characters for speaking, and ₹12 in and ₹30 out per 10 lakh tokens for thinking. Hearing is billed per second. The price page names no minimum for a short clip, but we have not confirmed that on a bill.

An earlier limit counted calls instead of rupees. It ended at 1,500 calls, many of them refused.

## Test results

| Test | Result |
|---|---|
| `saaras:v4` with no language set | Misheard "Disk full ஆயிடுச்சு" |
| `saaras:v4` with `ta-IN` | Nearly exact, 0.30 s |
| `bulbul:v4-flash`, Selvam's line | Worked, 0.5 to 0.8 s |
| `sarvam-105b-conversations` | Replied in Tamil, 0.29 s |
| 105B writes a Tamil delete command | 0 of 6 right. It would delete the newest logs |
| 105B fills in the form, 6 kinds of orders | 18 of 18 right, about 0.2 s |
| Voice notes in Telugu, Bengali and Marathi | Spoken, then understood correctly, one try each |
| 105B fills in the form with steps, 55 kinds of orders | 55 of 55 right, about 0.14 s |

These were small tests with typed text or generated speech. A larger set belongs in [the checks](verification.md#3-understanding).
