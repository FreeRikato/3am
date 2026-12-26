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

- **Selvam, Tamil:** `gokul_ta_narration`, `vijay_ta_narration`, `vetri_ta_ads`
- **Divya, Hindi and English:** `ishita_enhi_companion`, `shalini_enhi_companion`, `simran_enhi_companion`
- **Karthik, English:** not shortlisted yet

IDs with `enhi` are made for mixed Hindi and English. No Tamil and English version was found in the LiveKit plugin's list, so listen to Selvam's mixed lines carefully.

## LiveKit plugin settings

From Sarvam's own example:

- Use `sarvam.STTRealtime(model="saaras:v4", mode="codemix", stream_type="fast")`. The plugin's default model is older.
- Set `vad=None` and `turn_detection="stt"`, so Sarvam decides when the player has stopped talking.
- Most of the wait before a reply is making sure the player has finished. Tune that first.
- Use `session.say` for the fixed opening lines, so they don't wait for the AI.
- Saaras v4 accepts `keyterms`, useful for names and words like "debug logging".

## Test results

| Test | Result |
|---|---|
| `saaras:v4` with no language set | Misheard "Disk full ஆயிடுச்சு" |
| `saaras:v4` with `ta-IN` | Nearly exact, 0.30 s |
| `bulbul:v4-flash`, Selvam's line | Worked, 0.5 to 0.8 s |
| `sarvam-105b-conversations` | Replied in Tamil, 0.29 s |
| `livekit-plugins-sarvam` 1.9.7 | Accepts these models and two different voices |

These were single requests with generated speech, not a real person talking.
