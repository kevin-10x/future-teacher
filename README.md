# AI Teacher — Classroom Assistant

A teacher's toolkit covering everything you asked for: auto-marking, exam generation, lesson planning, plagiarism
checking, concept explanations, student progress reports, and personalized learning suggestions.

This package has two apps, both fully functional and both working **offline by default**:

## 📁 `web/` — Web App

Open `web/index.html` in any browser. No install, no server, no account needed. See `web/README.md`.

## 📁 `mobile/` — Mobile App (iOS + Android)

A React Native / Expo source project with the same feature set in a native tab layout. Run it on your own phone
in a couple of minutes via the free Expo Go app — see `mobile/README.md` for exact steps, and how to produce an
installable `.apk`/`.ipa` if you want to share it.

## How grading/generation actually works

Every feature works immediately with **no API key and no internet connection**, using built-in logic:
- Auto-marking uses keyword coverage + text-similarity scoring against a model answer/rubric.
- Exam and lesson-plan generation use structured templates driven by your subject/topic/settings.
- Plagiarism checking compares shared 5-word phrases between two texts.
- Concept explanations pull from a small built-in glossary.

If you want richer, fully AI-generated output instead (better feedback wording, exam questions written specifically
for your topic, custom concept explanations on anything), both apps have an optional **Smart Mode** in Settings:
add your own Anthropic API key and the same features call Claude directly from your device instead of using the
built-in logic. This is entirely optional — everything works without it — and the key never leaves your device
except to talk to Anthropic's API.

## Notes on scope

This is a real, working prototype you can use as-is or extend. "Detect plagiarism" here is a lightweight, local
phrase-overlap check (a good first-pass signal), not a connection to an internet-wide plagiarism database —
adding one would require integrating a service like Turnitin or Copyleaks, which needs its own paid API key. Both
apps store data locally (browser local storage / on-device storage) rather than in a shared cloud database, so
data doesn't currently sync between the web app, the mobile app, or multiple devices.
