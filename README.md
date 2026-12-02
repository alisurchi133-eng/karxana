V1.2: Dark dashboard, project navigation, localStorage persistence, existing receipt/worker/advance/extra/export tools. Local only; no Firebase authentication, Live ID, DOCX or direct WhatsApp API. PDF/XLSX require internet libraries. Local storage quota applies. Exchange rate field uses IQD per 100 USD. Browser testing required.
V1.3: Node.js 20.6+ required. Run START.cmd, replace YOUR_KEY_HERE in .env with Gemini API key, save and close Notepad. Open http://localhost:8787. Never upload .env. Receipt images are sent to Google for analysis. Local storage at localhost differs from file://. Cloud auth not implemented.

AI update: automatic model discovery and fallback. Copy your existing .env privately into this folder before starting. Use the same browser and http://localhost:8787 to retain origin-local data. Live Gemini requests have not been tested.

V2.0: Select sections and export PDF, XLSX, DOCX. CDN internet required. Excel includes image metadata, not embedded images. Browser downloads supported.

V2.1 experimental: Firebase Setup accepts JSON from Firebase Project settings > Your apps. Convert firebaseConfig keys to quoted JSON keys; do not include Gemini key. Login with the existing Firebase user. First login imports local accounting only after confirmation; later login pulls cloud after confirmation. Refresh Cloud manually to retrieve other-device changes. Automatic save uses a revision transaction; conflicts stop writes. Local images are excluded. Single backup document limit 850 KB; not yet multi-user or real-time. GitHub Pages: publish index.html, cloud.js, manifest.webmanifest, sw.js, icon.png only; AI needs separate secure backend. Never publish .env. Local server supports these files. Existing local data remains on the device after logout; do not use shared devices. 

V2.2: Firebase config embedded; no setup prompt. Publish firestore.rules in Firebase Console before login. Each account accesses only its own backup. Local data is shared within the browser origin; do not switch accounts on a shared device or upload another person's local data. Live project sharing not implemented. Do not publish .env. 

## Sorani voice and receipt dates

Run `START.cmd` and open `http://localhost:8787` in a browser. Keep the existing
`GEMINI_API_KEY` and any `GEMINI_MODEL` override in the private `.env`. Add
`KURDISH_STT_API_KEY` from [KurdishTTS](https://www.kurdishtts.com/docs/api)
and restart the server. The receipt and worker forms accept short microphone
recordings or WAV, MP3, FLAC, OGG, and M4A files up to 10 MB. KurdishTTS
receives the audio and Gemini receives the transcript to propose field values.
Review the transcript and draft, confirm to copy fields, and use the existing
Save button to write the record.

When AI returns a known month and day with an absent or uncertain year, Karxana
uses the current Asia/Baghdad year. It preserves explicit historical dates.
The local Gemini receipt prompt uses this contract. GitHub Pages calls a
separately deployed Cloudflare Worker whose source is outside this repository.
To get the same behavior there, update its receipt prompt to return YYYY-MM-DD
for explicit years, MM-DD for known month/day only, and an empty string if
month/day is unclear. Hosted voice requires an authenticated backend route
before enabling the controls. Keep both provider keys in server-side secrets.

## WhatsApp Business Cloud API

The optional account check is read-only. In Meta, create or select a Business
Portfolio, WhatsApp Business Account (WABA), Meta app with WhatsApp, and a
test or registered business phone number. Grant the app and system user access
to the WABA and provision a token with the appropriate
`whatsapp_business_management` permission. Set `WHATSAPP_GRAPH_VERSION`
(e.g. the supported version in the app dashboard), `WHATSAPP_BUSINESS_ACCOUNT_ID`
and `WHATSAPP_ACCESS_TOKEN` in the private `.env`. Run
`node --env-file=.env whatsapp-check.mjs`. The check reports only whether the
token can read the configured account.

Direct messaging and imports require a separately deployed HTTPS backend and
the Meta dashboard's webhook subscription for the WABA. Before going live,
that backend needs a separate verification token, raw-body signature checks with
the Meta app secret, sender-to-project authorization, event deduplication and
a review step before accounting writes. Sending also requires
`whatsapp_business_messaging` and approved templates where required.
The existing paste-and-review flow remains available. See
[Meta's WhatsApp Business Platform documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/).
