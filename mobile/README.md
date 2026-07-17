# AI Teacher — Mobile App (Expo / React Native)

This is a real React Native source project. Since a mobile app can't be "double-clicked" like a webpage, you'll
run it with Expo — no Mac, Xcode, or Android Studio required to try it on your own phone.

## Run it (easiest way — on your phone)

1. Install [Node.js](https://nodejs.org) if you don't have it.
2. Install the **Expo Go** app on your phone (App Store / Google Play).
3. In this folder, run:
   ```bash
   npm install
   npx expo start
   ```
4. Scan the QR code that appears with your phone's camera (iOS) or the Expo Go app (Android). The app opens live
   on your phone. Any edits you make to the code will reload instantly.

## Run it as a simulator (if you have Xcode / Android Studio)

```bash
npm install
npx expo start --ios      # requires Xcode, macOS only
npx expo start --android  # requires Android Studio
```

## Building an installable app file (.apk / .ipa)

For a real installable app to share with others (not just Expo Go), use Expo's build service:

```bash
npm install -g eas-cli
eas login
eas build --platform android   # produces an .apk / .aab
eas build --platform ios       # produces an .ipa (requires an Apple Developer account)
```

See https://docs.expo.dev/build/setup/ for details — this step needs a free (or paid, for iOS) Expo/Apple account.

## What's inside

Same feature set as the web app, in a native tab layout:

- **Dashboard** — quick stats and recent activity
- **Auto-Mark** — score + feedback for a student's answer
- **Exams** — generate a mix of MCQ / short answer / true-false / essay questions
- **Lessons** — timed lesson plan generator
- **Plagiarism** — similarity check between two texts
- **Explain** — plain-language concept explanations
- **Progress** — per-student averages, trend, and focus areas, built from your Auto-Mark history
- **Settings** — optional Smart Mode (bring your own Anthropic API key for AI-generated output)

## Works fully offline by default

All grading, exam generation, lesson planning, and explanations use built-in local logic — no internet or API key
required. Data is stored on-device with AsyncStorage only.

## Optional: Smart Mode

In Settings, add your own Anthropic API key to get AI-generated feedback, exam questions, lesson plans, and
concept explanations instead of the built-in logic. The key is stored only on your device and is sent directly
from the app to Anthropic's API — this app has no backend of its own. Get a key at https://console.anthropic.com.

## Project structure

```
mobile/
├── App.js                 # navigation shell (bottom tabs)
├── app.json                # Expo config
├── package.json
└── src/
    ├── theme.js             # shared colors
    ├── store.js             # data store + grading/exam/lesson/plagiarism logic + Claude API helper
    ├── components.js        # shared UI primitives (Card, Button, Field, etc.)
    └── screens/             # one file per tab
```
