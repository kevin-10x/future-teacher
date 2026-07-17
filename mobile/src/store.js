import AsyncStorage from '@react-native-async-storage/async-storage';

const STORE_KEY = 'aiteacher_data_v1';

const DEFAULT_DATA = {
  grades: [],
  exams: [],
  lessonPlans: [],
  apiKey: '',
  smartMode: false,
};

let data = { ...DEFAULT_DATA };
let listeners = [];

export const Store = {
  async load() {
    try {
      const raw = await AsyncStorage.getItem(STORE_KEY);
      data = raw ? { ...DEFAULT_DATA, ...JSON.parse(raw) } : { ...DEFAULT_DATA };
    } catch (e) {
      data = { ...DEFAULT_DATA };
    }
    notify();
    return data;
  },
  get() {
    return data;
  },
  async save() {
    await AsyncStorage.setItem(STORE_KEY, JSON.stringify(data));
    notify();
  },
  async addGrade(g) {
    g.id = 'g_' + Date.now();
    g.date = new Date().toISOString();
    data.grades = [g, ...data.grades];
    await Store.save();
  },
  async addExam(e) {
    e.id = 'e_' + Date.now();
    e.date = new Date().toISOString();
    data.exams = [e, ...data.exams];
    await Store.save();
  },
  async addLesson(l) {
    l.id = 'l_' + Date.now();
    l.date = new Date().toISOString();
    data.lessonPlans = [l, ...data.lessonPlans];
    await Store.save();
  },
  async removeById(list, id) {
    data[list] = data[list].filter((x) => x.id !== id);
    await Store.save();
  },
  async setSettings({ apiKey, smartMode }) {
    data.apiKey = apiKey;
    data.smartMode = smartMode;
    await Store.save();
  },
  async clearAll() {
    data = { ...DEFAULT_DATA };
    await Store.save();
  },
  subscribe(fn) {
    listeners.push(fn);
    return () => { listeners = listeners.filter((l) => l !== fn); };
  },
};

function notify() {
  listeners.forEach((fn) => fn(data));
}

/* ---------------- Utilities (same logic as web app) ---------------- */

const STOPWORDS = new Set(['the','a','an','is','are','was','were','be','been','of','to','in','on','and','or','it','that','this','as','for','with','at','by','from','into','their','its','they','he','she','we','you','i','but','not','so','if','then','than','also','which','who','what']);

function tokenize(text) {
  return (text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
}
function contentWords(text) {
  return tokenize(text).filter((w) => !STOPWORDS.has(w) && w.length > 2);
}
function jaccard(setA, setB) {
  const a = new Set(setA), b = new Set(setB);
  if (a.size === 0 && b.size === 0) return 0;
  let inter = 0;
  a.forEach((x) => { if (b.has(x)) inter++; });
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : inter / union;
}
export function shingles(text, k = 5) {
  const words = tokenize(text);
  const out = [];
  for (let i = 0; i <= words.length - k; i++) out.push(words.slice(i, i + k).join(' '));
  return out;
}

/* ---------------- Optional Claude API call ---------------- */

export async function askClaude(prompt, { json = false } = {}) {
  const d = Store.get();
  if (!d.smartMode || !d.apiKey) throw new Error('smart-mode-off');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': d.apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 1200,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) throw new Error('API error ' + res.status);
  const resData = await res.json();
  const text = (resData.content || []).map((b) => b.text || '').join('\n').trim();
  if (json) {
    const cleaned = text.replace(/```json|```/g, '').trim();
    return JSON.parse(cleaned);
  }
  return text;
}

/* ---------------- Feature 1: Auto-Mark ---------------- */

export function heuristicMark({ modelAnswer, keywords, studentAnswer, maxScore }) {
  const kwList = (keywords || '').split(',').map((k) => k.trim().toLowerCase()).filter(Boolean);
  const lowerAnswer = (studentAnswer || '').toLowerCase();
  const matched = kwList.filter((k) => k && lowerAnswer.includes(k));
  const missing = kwList.filter((k) => !matched.includes(k));
  const kwCoverage = kwList.length ? matched.length / kwList.length : null;
  const overlap = jaccard(contentWords(modelAnswer), contentWords(studentAnswer));

  let coverage = kwCoverage !== null ? 0.7 * kwCoverage + 0.3 * overlap : overlap;
  const lengthPenalty = (studentAnswer || '').trim().length < 15 ? 0.5 : 1;
  coverage = Math.min(1, coverage * lengthPenalty);

  const score = Math.round(coverage * maxScore);
  const pct = maxScore ? Math.round((score / maxScore) * 100) : 0;

  let comment;
  if (pct >= 85) comment = 'Strong answer — covers the key ideas clearly.';
  else if (pct >= 70) comment = 'Good attempt, though a couple of key points could be developed further.';
  else if (pct >= 50) comment = 'Partial understanding shown. Some important ideas are missing or underdeveloped.';
  else comment = "This answer needs another look — most of the expected content isn't present yet.";

  let feedback = comment;
  if (matched.length) feedback += `\n\nMentioned: ${matched.join(', ')}.`;
  if (missing.length) feedback += `\nConsider adding: ${missing.join(', ')}.`;

  return { score, maxScore, pct, feedback, matched, missing };
}

export async function smartMark(payload) {
  const prompt = `You are grading a student's answer.
Assignment: ${payload.title}
Model answer / rubric: ${payload.modelAnswer}
Key concepts expected: ${payload.keywords || '(none specified)'}
Max score: ${payload.maxScore}

Student's answer: """${payload.studentAnswer}"""

Grade this fairly. Respond ONLY with JSON, no markdown fences, in this exact shape:
{"score": <number 0-${payload.maxScore}>, "feedback": "<2-4 sentences of constructive feedback, addressed to the student>"}`;
  const result = await askClaude(prompt, { json: true });
  const pct = payload.maxScore ? Math.round((result.score / payload.maxScore) * 100) : 0;
  return { score: result.score, maxScore: payload.maxScore, pct, feedback: result.feedback, matched: [], missing: [] };
}

/* ---------------- Feature 2: Exam Generator ---------------- */

const QUESTION_STEMS = {
  mcq: (topic) => `Which of the following best describes ${topic}?`,
  short: (topic) => `In 2–3 sentences, explain ${topic} in your own words.`,
  essay: (topic) => `Discuss ${topic} in detail, including at least one real-world example and its significance.`,
  truefalse: (topic) => `True or False: ${topic} is best understood as a fixed, unchanging idea. Justify your answer.`,
};

export function heuristicExam({ topic, counts }) {
  const questions = [];
  let n = 1;
  Object.entries(counts).forEach(([type, count]) => {
    for (let i = 0; i < count; i++) {
      const q = { n: n++, type, text: QUESTION_STEMS[type](topic) };
      if (type === 'mcq') {
        q.options = ['Option A — customize me', 'Option B — customize me', 'Option C — customize me', 'Option D — customize me'];
        q.answer = 'A';
      }
      questions.push(q);
    }
  });
  return questions;
}

export async function smartExam({ subject, topic, difficulty, counts }) {
  const spec = Object.entries(counts).filter(([, c]) => c > 0).map(([t, c]) => `${c} ${t}`).join(', ');
  const prompt = `Create an exam for the subject "${subject}", topic "${topic}", difficulty "${difficulty}".
Include: ${spec}.
Respond ONLY with JSON (no markdown fences): an array of objects like
{"n":1,"type":"mcq","text":"...","options":["...","...","...","..."],"answer":"A"}
For non-mcq types omit "options" and "answer". Number questions sequentially starting at 1.`;
  return await askClaude(prompt, { json: true });
}

/* ---------------- Feature 3: Lesson Planner ---------------- */

export function heuristicLessonPlan({ subject, topic, gradeLevel, duration, objectives }) {
  const obj = objectives && objectives.trim()
    ? objectives.split(',').map((o) => o.trim()).filter(Boolean)
    : [`Understand the core idea of ${topic}`, `Apply ${topic} to a simple example`, `Explain ${topic} in their own words`];

  const mins = parseInt(duration) || 45;
  const warm = Math.round(mins * 0.12), direct = Math.round(mins * 0.33), guided = Math.round(mins * 0.25),
    indep = Math.round(mins * 0.20), close = Math.max(mins - warm - direct - guided - indep, 5);

  return `LESSON PLAN — ${topic}
Subject: ${subject}  |  Grade level: ${gradeLevel}  |  Duration: ${mins} minutes

LEARNING OBJECTIVES
By the end of this lesson, students will be able to:
${obj.map((o) => '  • ' + o).join('\n')}

MATERIALS
  • Whiteboard / slides
  • Handout or worked examples on ${topic}
  • Exit-ticket slips

LESSON FLOW

1) Warm-up (${warm} min)
   Quick question or short activity to activate prior knowledge related to ${topic}.

2) Direct Instruction (${direct} min)
   Introduce ${topic} with a clear definition, one worked example, and one non-example.

3) Guided Practice (${guided} min)
   Students work through 2–3 problems on ${topic} in pairs while the teacher circulates.

4) Independent Practice (${indep} min)
   Students complete a short set of practice items on ${topic} individually.

5) Closure (${close} min)
   Exit ticket: one question checking understanding of ${topic}.

DIFFERENTIATION
  • Support: partially worked example / sentence starters for ${topic}.
  • Stretch: connect ${topic} to a related concept or real-world case.

ASSESSMENT
  • Formative: guided practice circulation + exit ticket.
  • Summative (optional): short quiz on ${topic} next lesson.`;
}

export async function smartLessonPlan({ subject, topic, gradeLevel, duration, objectives }) {
  const prompt = `Create a detailed, well-structured lesson plan.
Subject: ${subject}
Topic: ${topic}
Grade level: ${gradeLevel}
Duration: ${duration} minutes
Objectives provided by teacher (may be empty): ${objectives || "(let the teacher's implied goals guide you)"}

Include: learning objectives, materials, a timed lesson flow (warm-up, direct instruction, guided practice,
independent practice, closure) with minutes for each, differentiation notes, and assessment ideas.
Respond in plain text, well formatted with headers, no markdown asterisks.`;
  return await askClaude(prompt);
}

/* ---------------- Feature 4: Plagiarism ---------------- */

export function plagiarismCheck(textA, textB) {
  const shA = shingles(textA), shB = shingles(textB);
  const setA = new Set(shA), setB = new Set(shB);
  const shared = [...setA].filter((s) => setB.has(s));
  const sim = jaccard(shA, shB);
  return { simPct: Math.round(sim * 100), sharedShingles: shared };
}

/* ---------------- Feature 5: Concept Explainer ---------------- */

const GLOSSARY = {
  'photosynthesis': 'Photosynthesis is how green plants make their own food. Using sunlight, water, and carbon dioxide, chlorophyll in the leaves converts these into glucose (sugar) for energy, releasing oxygen as a byproduct.',
  'gravity': "Gravity is the force that pulls objects with mass toward each other. It's why things fall down instead of floating away, and why planets orbit the sun.",
  'fractions': 'A fraction represents part of a whole, written as a numerator (top number) over a denominator (bottom number). For example, 3/4 means 3 out of 4 equal parts.',
  'french revolution': 'The French Revolution (1789–1799) was a period of radical political and social upheaval in France, driven by financial crisis, inequality, and Enlightenment ideas.',
  'metaphor': "A metaphor is a figure of speech that describes something by saying it is another thing, to highlight a shared quality — for example, 'time is a thief.'",
  'newtons laws': "Newton's three laws describe motion: (1) an object stays at rest or in motion unless acted on by a force, (2) F=ma, and (3) every action has an equal and opposite reaction.",
  'supply and demand': 'Supply and demand describes how price is set in a market: as demand rises relative to supply, price tends to rise, and vice versa.',
  'algorithm': 'An algorithm is a precise, step-by-step set of instructions for solving a problem, like a recipe.',
};

function lookupGlossary(term) {
  const key = term.trim().toLowerCase();
  if (GLOSSARY[key]) return GLOSSARY[key];
  const found = Object.keys(GLOSSARY).find((k) => k.includes(key) || key.includes(k));
  return found ? GLOSSARY[found] : null;
}

export function heuristicExplain(term, gradeLevel) {
  const known = lookupGlossary(term);
  if (known) return known + (gradeLevel ? `\n\n(Adjust vocabulary as needed for ${gradeLevel}.)` : '');
  return `"${term}" isn't in the built-in glossary yet. Try: (1) a one-sentence plain definition, (2) why it matters, (3) one concrete example. Turn on Smart Mode in Settings for AI-generated explanations on any topic.`;
}

export async function smartExplain(term, gradeLevel) {
  const prompt = `Explain the concept "${term}" clearly for a ${gradeLevel || 'general'} student.
Use a short definition, then one concrete example or analogy, in 4-6 sentences total. Plain text, no markdown.`;
  return await askClaude(prompt);
}

/* ---------------- Feature 6: Progress summaries ---------------- */

export function studentSummaries() {
  const byStudent = {};
  Store.get().grades.forEach((g) => {
    const name = g.studentName || 'Unnamed';
    if (!byStudent[name]) byStudent[name] = [];
    byStudent[name].push(g);
  });
  return Object.entries(byStudent).map(([name, grades]) => {
    grades.sort((a, b) => new Date(a.date) - new Date(b.date));
    const pcts = grades.map((g) => g.pct);
    const avg = Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length);
    const recent = pcts.slice(-3);
    const earlier = pcts.slice(0, -3);
    const recentAvg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : avg;
    const earlierAvg = earlier.length ? earlier.reduce((a, b) => a + b, 0) / earlier.length : recentAvg;
    const trend = recentAvg - earlierAvg;
    const weakest = [...grades].sort((a, b) => a.pct - b.pct).slice(0, 2);
    return { name, grades, avg, trend, weakest };
  }).sort((a, b) => b.avg - a.avg);
}
