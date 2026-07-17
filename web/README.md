# AI Teacher — Web App

A classroom assistant that runs entirely in your browser. No installation, no server, no account.

## Run it

Just open `index.html` in any modern browser (Chrome, Edge, Firefox, Safari). That's it.

Optional but nicer: serve it locally so browser security settings behave normally:

```bash
cd web
python3 -m http.server 8080
# then open http://localhost:8080
```

## What's inside

- **Auto-Mark** — paste a model answer / key concepts + a student's answer, get an instant score and written feedback.
- **Exam Generator** — pick subject, topic, difficulty, and a question mix (multiple choice, short answer, true/false, essay) to generate a ready-to-edit exam.
- **Lesson Plans** — generates a full timed lesson plan (objectives, warm-up, direct instruction, guided/independent practice, closure, differentiation, assessment).
- **Plagiarism Check** — compares two texts for shared 5-word phrases and highlights overlaps with a similarity score.
- **Explain a Concept** — plain-language explanations of common concepts, adjustable by grade level.
- **Progress Reports** — automatically built from your Auto-Mark history: per-student averages, trend, and a visual bar per assignment.
- **Personalized Learning** — surfaces each student's weakest-scoring topics with suggested next steps.

## Works fully offline by default

All the logic above runs locally with built-in heuristics (keyword/overlap matching for grading, phrase-shingle
comparison for plagiarism, template generation for exams/lesson plans, a small built-in glossary for concepts). You
don't need any API key or internet connection to use any feature.

## Optional: Smart Mode

In **Settings**, you can add your own Anthropic API key to get AI-generated feedback, exam questions, lesson plans,
and concept explanations instead of the built-in logic. Your key:

- is stored only in this browser's local storage,
- is sent directly from your browser to Anthropic's API,
- is never sent anywhere else, and this app has no backend of its own.

Get a key at https://console.anthropic.com — this is entirely optional.

## Your data

Everything you create (grades, exams, lesson plans) is saved in your browser's local storage only. Use **Settings →
Export data** to back it up as a JSON file, or **Clear all data** to start fresh. Data does not sync between
browsers or devices.
