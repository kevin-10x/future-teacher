/* =========================================================
   AI TEACHER — app.js
   Vanilla JS SPA. Works fully offline using built-in heuristics.
   Optional "Smart Mode": if the teacher adds their own Anthropic
   API key in Settings, calls are made directly from the browser
   to Claude for higher-quality feedback / generation. Without a
   key, every feature still works using local logic.
   ========================================================= */

const STORE_KEY = 'aiteacher_data_v1';

const DEFAULT_DATA = {
  grades: [],       // {id, studentName, title, subject, score, maxScore, feedback, date, keywords}
  exams: [],        // {id, title, subject, topic, difficulty, questions:[], date}
  lessonPlans: [],  // {id, title, subject, topic, gradeLevel, duration, content, date}
  apiKey: '',
  smartMode: false
};

const Store = {
  data: null,
  load(){
    try{
      const raw = localStorage.getItem(STORE_KEY);
      this.data = raw ? Object.assign({}, DEFAULT_DATA, JSON.parse(raw)) : Object.assign({}, DEFAULT_DATA);
    }catch(e){ this.data = Object.assign({}, DEFAULT_DATA); }
  },
  save(){
    localStorage.setItem(STORE_KEY, JSON.stringify(this.data));
  },
  addGrade(g){ g.id = 'g_'+Date.now(); g.date = new Date().toISOString(); this.data.grades.unshift(g); this.save(); },
  addExam(e){ e.id = 'e_'+Date.now(); e.date = new Date().toISOString(); this.data.exams.unshift(e); this.save(); },
  addLesson(l){ l.id = 'l_'+Date.now(); l.date = new Date().toISOString(); this.data.lessonPlans.unshift(l); this.save(); },
  removeById(list, id){ this.data[list] = this.data[list].filter(x=>x.id!==id); this.save(); }
};
Store.load();

/* ---------------- Utilities ---------------- */

const STOPWORDS = new Set(['the','a','an','is','are','was','were','be','been','of','to','in','on','and','or','it','that','this','as','for','with','at','by','from','into','their','its','they','he','she','we','you','i','but','not','so','if','then','than','also','which','who','what']);

function tokenize(text){
  return (text||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(Boolean);
}
function contentWords(text){
  return tokenize(text).filter(w=>!STOPWORDS.has(w) && w.length>2);
}
function jaccard(setA, setB){
  const a = new Set(setA), b = new Set(setB);
  if(a.size===0 && b.size===0) return 0;
  let inter=0;
  a.forEach(x=>{ if(b.has(x)) inter++; });
  const union = new Set([...a, ...b]).size;
  return union===0 ? 0 : inter/union;
}
function shingles(text, k=5){
  const words = tokenize(text);
  const out = [];
  for(let i=0;i<=words.length-k;i++){ out.push(words.slice(i,i+k).join(' ')); }
  return out;
}
function escapeHtml(s){
  return (s||'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function fmtDate(iso){ const d=new Date(iso); return d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}); }
function toast(msg){
  const t = document.createElement('div');
  t.className='toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(()=>t.remove(), 2600);
}
function gradeClass(pct){ return pct>=80?'':pct>=60?'mid':'low'; }

/* ---------------- Optional Claude API call ---------------- */

async function askClaude(prompt, {json=false} = {}){
  if(!Store.data.smartMode || !Store.data.apiKey){
    throw new Error('smart-mode-off');
  }
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method:'POST',
    headers:{
      'Content-Type':'application/json',
      'x-api-key': Store.data.apiKey,
      'anthropic-version':'2023-06-01',
      'anthropic-dangerous-direct-browser-access':'true'
    },
    body: JSON.stringify({
      model:'claude-sonnet-4-6',
      max_tokens: 1200,
      messages:[{role:'user', content: prompt}]
    })
  });
  if(!res.ok){ throw new Error('API error '+res.status); }
  const data = await res.json();
  const text = (data.content||[]).map(b=>b.text||'').join('\n').trim();
  if(json){
    const cleaned = text.replace(/```json|```/g,'').trim();
    return JSON.parse(cleaned);
  }
  return text;
}

/* =========================================================
   FEATURE 1 — AUTO-MARK
   ========================================================= */

function heuristicMark({modelAnswer, keywords, studentAnswer, maxScore}){
  const kwList = (keywords||'').split(',').map(k=>k.trim().toLowerCase()).filter(Boolean);
  const lowerAnswer = (studentAnswer||'').toLowerCase();
  const matched = kwList.filter(k=> k && lowerAnswer.includes(k));
  const missing = kwList.filter(k=> !matched.includes(k));
  const kwCoverage = kwList.length ? matched.length/kwList.length : null;

  const overlap = jaccard(contentWords(modelAnswer), contentWords(studentAnswer));

  let coverage;
  if(kwCoverage!==null) coverage = 0.7*kwCoverage + 0.3*overlap;
  else coverage = overlap;

  const lengthPenalty = (studentAnswer||'').trim().length < 15 ? 0.5 : 1;
  coverage = Math.min(1, coverage*lengthPenalty);

  const score = Math.round(coverage*maxScore);
  const pct = maxScore? Math.round((score/maxScore)*100) : 0;

  let comment;
  if(pct>=85) comment = "Strong answer — covers the key ideas clearly.";
  else if(pct>=70) comment = "Good attempt, though a couple of key points could be developed further.";
  else if(pct>=50) comment = "Partial understanding shown. Some important ideas are missing or underdeveloped.";
  else comment = "This answer needs another look — most of the expected content isn't present yet.";

  let feedback = comment;
  if(matched.length) feedback += `\n\nMentioned: ${matched.join(', ')}.`;
  if(missing.length) feedback += `\nConsider adding: ${missing.join(', ')}.`;

  return {score, maxScore, pct, feedback, matched, missing};
}

async function smartMark(payload){
  const prompt = `You are grading a student's answer.
Assignment: ${payload.title}
Model answer / rubric: ${payload.modelAnswer}
Key concepts expected: ${payload.keywords || '(none specified)'}
Max score: ${payload.maxScore}

Student's answer: """${payload.studentAnswer}"""

Grade this fairly. Respond ONLY with JSON, no markdown fences, in this exact shape:
{"score": <number 0-${payload.maxScore}>, "feedback": "<2-4 sentences of constructive feedback, addressed to the student>"}`;
  const result = await askClaude(prompt, {json:true});
  const pct = payload.maxScore ? Math.round((result.score/payload.maxScore)*100) : 0;
  return {score: result.score, maxScore: payload.maxScore, pct, feedback: result.feedback, matched:[], missing:[]};
}

/* =========================================================
   FEATURE 2 — EXAM GENERATOR
   ========================================================= */

const QUESTION_STEMS = {
  mcq: (topic)=>`Which of the following best describes ${topic}?`,
  short: (topic)=>`In 2–3 sentences, explain ${topic} in your own words.`,
  essay: (topic)=>`Discuss ${topic} in detail, including at least one real-world example and its significance.`,
  truefalse: (topic)=>`True or False: ${topic} is best understood as a fixed, unchanging idea. Justify your answer.`,
  fill: (topic)=>`Fill in the blank: ______ is the term most closely associated with ${topic}.`
};

function heuristicExam({subject, topic, difficulty, counts}){
  const questions = [];
  let n=1;
  Object.entries(counts).forEach(([type,count])=>{
    for(let i=0;i<count;i++){
      const q = { n:n++, type, text: QUESTION_STEMS[type](topic) };
      if(type==='mcq'){
        q.options = ['Option A — customize me','Option B — customize me','Option C — customize me','Option D — customize me'];
        q.answer = 'A';
      }
      questions.push(q);
    }
  });
  return questions;
}

async function smartExam({subject, topic, difficulty, counts}){
  const spec = Object.entries(counts).filter(([,c])=>c>0).map(([t,c])=>`${c} ${t}`).join(', ');
  const prompt = `Create an exam for the subject "${subject}", topic "${topic}", difficulty "${difficulty}".
Include: ${spec}.
Respond ONLY with JSON (no markdown fences): an array of objects like
{"n":1,"type":"mcq","text":"...","options":["...","...","...","..."],"answer":"A"}
For non-mcq types omit "options" and "answer". Number questions sequentially starting at 1.`;
  return await askClaude(prompt, {json:true});
}

/* =========================================================
   FEATURE 3 — LESSON PLANNER
   ========================================================= */

function heuristicLessonPlan({subject, topic, gradeLevel, duration, objectives}){
  const obj = objectives && objectives.trim()
    ? objectives.split(',').map(o=>o.trim()).filter(Boolean)
    : [`Understand the core idea of ${topic}`, `Apply ${topic} to a simple example`, `Explain ${topic} in their own words`];

  const mins = parseInt(duration) || 45;
  const warm = Math.round(mins*0.12), direct = Math.round(mins*0.33), guided = Math.round(mins*0.25),
        indep = Math.round(mins*0.20), close = Math.max(mins - warm-direct-guided-indep, 5);

  return `LESSON PLAN — ${topic}
Subject: ${subject}  |  Grade level: ${gradeLevel}  |  Duration: ${mins} minutes

LEARNING OBJECTIVES
By the end of this lesson, students will be able to:
${obj.map(o=>'  • '+o).join('\n')}

MATERIALS
  • Whiteboard / slides
  • Handout or worked examples on ${topic}
  • Exit-ticket slips

LESSON FLOW

1) Warm-up (${warm} min)
   Quick question or short activity to activate prior knowledge related to ${topic}.

2) Direct Instruction (${direct} min)
   Introduce ${topic} with a clear definition, one worked example, and one non-example to
   sharpen the boundary of the concept.

3) Guided Practice (${guided} min)
   Students work through 2–3 problems on ${topic} in pairs while the teacher circulates
   and checks for misconceptions.

4) Independent Practice (${indep} min)
   Students complete a short set of practice items on ${topic} individually.

5) Closure (${close} min)
   Exit ticket: one question checking understanding of ${topic}. Cold-call 2–3 students
   to share their answer aloud.

DIFFERENTIATION
  • Support: provide a partially worked example / sentence starters for ${topic}.
  • Stretch: ask advanced students to connect ${topic} to a related concept or real-world case.

ASSESSMENT
  • Formative: guided practice circulation + exit ticket.
  • Summative (optional): short quiz on ${topic} next lesson.`;
}

async function smartLessonPlan({subject, topic, gradeLevel, duration, objectives}){
  const prompt = `Create a detailed, well-structured lesson plan.
Subject: ${subject}
Topic: ${topic}
Grade level: ${gradeLevel}
Duration: ${duration} minutes
Objectives provided by teacher (may be empty): ${objectives || '(let the teacher\'s implied goals guide you)'}

Include: learning objectives, materials, a timed lesson flow (warm-up, direct instruction, guided practice,
independent practice, closure) with minutes for each, differentiation notes, and assessment ideas.
Respond in plain text, well formatted with headers, no markdown asterisks.`;
  return await askClaude(prompt);
}

/* =========================================================
   FEATURE 4 — PLAGIARISM CHECK
   ========================================================= */

function plagiarismCheck(textA, textB){
  const shA = shingles(textA), shB = shingles(textB);
  const setA = new Set(shA), setB = new Set(shB);
  const shared = [...setA].filter(s=>setB.has(s));
  const sim = jaccard(shA, shB);
  return { simPct: Math.round(sim*100), sharedShingles: shared };
}

function highlightShared(text, sharedShingles){
  if(!sharedShingles.length) return escapeHtml(text);
  let html = escapeHtml(text);
  // Build set of shared phrases (longest first to avoid partial nesting issues)
  const phrases = [...new Set(sharedShingles)].sort((a,b)=>b.length-a.length);
  phrases.forEach(p=>{
    const esc = escapeHtml(p).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const re = new RegExp('('+esc+')','gi');
    html = html.replace(re, '<span class="highlight-match">$1</span>');
  });
  return html;
}

/* =========================================================
   FEATURE 5 — CONCEPT EXPLAINER (fallback glossary)
   ========================================================= */

const GLOSSARY = {
  'photosynthesis': "Photosynthesis is how green plants make their own food. Using sunlight, water, and carbon dioxide, chlorophyll in the leaves converts these into glucose (sugar) for energy, releasing oxygen as a byproduct. Think of a leaf as a tiny solar-powered kitchen.",
  'gravity': "Gravity is the force that pulls objects with mass toward each other. It's why things fall down instead of floating away, and why planets orbit the sun. The bigger the mass, the stronger the pull.",
  'fractions': "A fraction represents part of a whole, written as a numerator (top number, how many parts you have) over a denominator (bottom number, how many equal parts the whole is split into). For example, 3/4 means 3 out of 4 equal parts.",
  'photosynthesis reaction': "6CO2 + 6H2O + light energy -> C6H12O6 + 6O2",
  'french revolution': "The French Revolution (1789–1799) was a period of radical political and social upheaval in France, driven by financial crisis, inequality, and Enlightenment ideas. It ended the monarchy and led to major changes in government across Europe.",
  'metaphor': "A metaphor is a figure of speech that describes something by saying it is another thing, to highlight a shared quality — for example, 'time is a thief.' It differs from a simile, which uses 'like' or 'as.'",
  'photosynthesis vs respiration': "Photosynthesis builds sugar from CO2 and water using light energy; cellular respiration breaks sugar back down with oxygen to release energy. They are roughly opposite processes.",
  'newtons laws': "Newton's three laws describe motion: (1) an object stays at rest or in motion unless acted on by a force, (2) force equals mass times acceleration (F=ma), and (3) every action has an equal and opposite reaction.",
  'photosynthesis equation': "6CO2 + 6H2O + light -> C6H12O6 + 6O2",
  'supply and demand': "Supply and demand describes how price is set in a market: as demand for something rises relative to its supply, price tends to rise, and vice versa. The point where they balance is called equilibrium.",
  'algorithm': "An algorithm is a precise, step-by-step set of instructions for solving a problem or completing a task, like a recipe. Computers run algorithms, but the idea itself doesn't require a computer.",
};

function lookupGlossary(term){
  const key = term.trim().toLowerCase();
  if(GLOSSARY[key]) return GLOSSARY[key];
  // fuzzy: find any glossary key contained in or containing the term
  const found = Object.keys(GLOSSARY).find(k=> k.includes(key) || key.includes(k));
  if(found) return GLOSSARY[found];
  return null;
}

function heuristicExplain(term, gradeLevel){
  const known = lookupGlossary(term);
  if(known) return known + (gradeLevel ? `\n\n(Adjust vocabulary as needed for ${gradeLevel}.)` : '');
  return `"${term}" isn't in the built-in glossary yet. Try breaking it into: (1) a one-sentence plain definition, (2) why it matters / where it's used, and (3) one concrete example or analogy. Add your own written explanation here, or turn on Smart Mode in Settings with your Claude API key for a generated explanation on any topic.`;
}

async function smartExplain(term, gradeLevel){
  const prompt = `Explain the concept "${term}" clearly for a ${gradeLevel||'general'} student.
Use a short definition, then one concrete example or analogy, in 4-6 sentences total. Plain text, no markdown.`;
  return await askClaude(prompt);
}

/* =========================================================
   FEATURE 6 — PROGRESS REPORTS + PERSONALIZED LEARNING
   ========================================================= */

function studentSummaries(){
  const byStudent = {};
  Store.data.grades.forEach(g=>{
    const name = g.studentName || 'Unnamed';
    if(!byStudent[name]) byStudent[name] = [];
    byStudent[name].push(g);
  });
  return Object.entries(byStudent).map(([name, grades])=>{
    grades.sort((a,b)=> new Date(a.date)-new Date(b.date));
    const pcts = grades.map(g=>g.pct);
    const avg = Math.round(pcts.reduce((a,b)=>a+b,0)/pcts.length);
    const recent = pcts.slice(-3);
    const earlier = pcts.slice(0,-3);
    const recentAvg = recent.length ? recent.reduce((a,b)=>a+b,0)/recent.length : avg;
    const earlierAvg = earlier.length ? earlier.reduce((a,b)=>a+b,0)/earlier.length : recentAvg;
    const trend = recentAvg - earlierAvg;
    const weakest = [...grades].sort((a,b)=>a.pct-b.pct).slice(0,2);
    return {name, grades, avg, trend, weakest};
  }).sort((a,b)=> b.avg - a.avg);
}

/* =========================================================
   VIEW RENDERERS
   ========================================================= */

const Views = {};

Views.dashboard = ()=>{
  const g = Store.data.grades, e = Store.data.exams, l = Store.data.lessonPlans;
  const classAvg = g.length ? Math.round(g.reduce((a,x)=>a+x.pct,0)/g.length) : null;
  return `
  <div class="page-head">
    <div class="eyebrow">Overview</div>
    <h1>Good to see you 👋</h1>
    <p>Everything you need to mark, plan, and understand your class — in one place.</p>
  </div>
  <div class="grid-3">
    <div class="stat"><div class="num">${g.length}</div><div class="lbl">Assignments marked</div></div>
    <div class="stat"><div class="num">${classAvg!==null? classAvg+'%':'—'}</div><div class="lbl">Class average</div></div>
    <div class="stat"><div class="num">${e.length}</div><div class="lbl">Exams generated</div></div>
  </div>
  <div class="card" style="margin-top:20px;">
    <h3>Quick actions</h3>
    <div class="btn-row">
      <button class="btn" data-go="automark">✅ Mark an assignment</button>
      <button class="btn" data-go="exam">📝 Generate an exam</button>
      <button class="btn" data-go="lesson">📚 Build a lesson plan</button>
      <button class="btn secondary" data-go="progress">📊 View progress reports</button>
    </div>
  </div>
  <div class="card">
    <h3>Recently marked</h3>
    ${g.length===0 ? `<div class="empty-state"><span class="ic">🗂️</span>No assignments marked yet.</div>` :
      `<table><thead><tr><th>Student</th><th>Assignment</th><th>Score</th><th>Date</th></tr></thead><tbody>
      ${g.slice(0,6).map(x=>`<tr><td>${escapeHtml(x.studentName)}</td><td>${escapeHtml(x.title)}</td><td>${x.score}/${x.maxScore} (${x.pct}%)</td><td>${fmtDate(x.date)}</td></tr>`).join('')}
      </tbody></table>`}
  </div>
  <div class="card">
    <h3>Lesson plans & exams</h3>
    <div class="grid-2">
      <div>
        <div class="muted" style="margin-bottom:6px;">Lesson plans (${l.length})</div>
        ${l.slice(0,4).map(x=>`<div style="padding:6px 0;">📚 ${escapeHtml(x.title)} <span class="muted">— ${fmtDate(x.date)}</span></div>`).join('') || '<div class="muted">None yet.</div>'}
      </div>
      <div>
        <div class="muted" style="margin-bottom:6px;">Exams (${e.length})</div>
        ${e.slice(0,4).map(x=>`<div style="padding:6px 0;">📝 ${escapeHtml(x.title)} <span class="muted">— ${fmtDate(x.date)}</span></div>`).join('') || '<div class="muted">None yet.</div>'}
      </div>
    </div>
  </div>`;
};

Views.automark = ()=>`
  <div class="page-head">
    <div class="eyebrow">Auto-Mark</div>
    <h1>Mark an assignment</h1>
    <p>Give a model answer or key concepts, paste in the student's response, and get an instant score with feedback.</p>
  </div>
  <div class="grid-2">
    <div class="card">
      <h3>Assignment</h3>
      <label>Assignment title</label>
      <input id="am-title" placeholder="e.g. Photosynthesis short-answer">
      <label>Model answer or rubric</label>
      <textarea id="am-model" placeholder="Write the ideal answer, or a description of what a full-marks answer includes."></textarea>
      <label>Key concepts (comma-separated, optional but improves accuracy)</label>
      <input id="am-keywords" placeholder="e.g. chlorophyll, sunlight, carbon dioxide, glucose, oxygen">
      <label>Max score</label>
      <input id="am-max" type="number" value="10" min="1">
      <hr class="divider">
      <label>Student name</label>
      <input id="am-student" placeholder="e.g. Amina K.">
      <label>Student's answer</label>
      <textarea id="am-answer" placeholder="Paste the student's answer here."></textarea>
      <div class="btn-row">
        <button class="btn" id="am-mark-btn">Mark answer</button>
      </div>
    </div>
    <div class="card" id="am-result">
      <h3>Result</h3>
      <div class="empty-state"><span class="ic">✍️</span>Fill in the form and mark an answer to see the score and feedback here.</div>
    </div>
  </div>
  <div class="card">
    <h3>Marking history</h3>
    <div id="am-history"></div>
  </div>
`;

function renderAmHistory(){
  const g = Store.data.grades;
  const el = document.getElementById('am-history');
  if(!el) return;
  el.innerHTML = g.length===0 ? `<div class="empty-state"><span class="ic">🗂️</span>No history yet.</div>` :
    `<table><thead><tr><th>Student</th><th>Assignment</th><th>Score</th><th>Date</th><th></th></tr></thead><tbody>
    ${g.map(x=>`<tr><td>${escapeHtml(x.studentName)}</td><td>${escapeHtml(x.title)}</td><td>${x.score}/${x.maxScore} (${x.pct}%)</td><td>${fmtDate(x.date)}</td>
    <td><span class="btn secondary" style="padding:4px 10px;font-size:0.78rem;" data-del-grade="${x.id}">Remove</span></td></tr>`).join('')}
    </tbody></table>`;
  el.querySelectorAll('[data-del-grade]').forEach(b=>b.addEventListener('click', ()=>{
    Store.removeById('grades', b.dataset.delGrade); renderAmHistory();
  }));
}

function bindAutomark(){
  renderAmHistory();
  document.getElementById('am-mark-btn').addEventListener('click', async ()=>{
    const payload = {
      title: document.getElementById('am-title').value || 'Untitled assignment',
      modelAnswer: document.getElementById('am-model').value,
      keywords: document.getElementById('am-keywords').value,
      maxScore: parseInt(document.getElementById('am-max').value) || 10,
      studentName: document.getElementById('am-student').value || 'Unnamed',
      studentAnswer: document.getElementById('am-answer').value
    };
    if(!payload.studentAnswer.trim()){ toast('Add the student\'s answer first.'); return; }
    const resultBox = document.getElementById('am-result');
    resultBox.innerHTML = `<h3>Result</h3><div class="muted">Marking…</div>`;
    let result;
    try{
      result = Store.data.smartMode && Store.data.apiKey ? await smartMark(payload) : heuristicMark(payload);
    }catch(err){
      result = heuristicMark(payload);
      toast('Smart Mode unavailable, used built-in marking instead.');
    }
    Store.addGrade({
      studentName: payload.studentName, title: payload.title, score: result.score,
      maxScore: result.maxScore, pct: result.pct, feedback: result.feedback
    });
    resultBox.innerHTML = `
      <h3>Result</h3>
      <div style="display:flex; gap:18px; align-items:center;">
        <div class="grade-mark ${gradeClass(result.pct)}"><span class="score">${result.pct}%</span></div>
        <div>
          <div style="font-weight:700; font-size:1.1rem;">${result.score} / ${result.maxScore}</div>
          <div class="muted">${escapeHtml(payload.studentName)} — ${escapeHtml(payload.title)}</div>
        </div>
      </div>
      <hr class="divider">
      <div style="white-space:pre-wrap;">${escapeHtml(result.feedback)}</div>
    `;
    renderAmHistory();
  });
}

/* ---------- Exam Generator view ---------- */

Views.exam = ()=>`
  <div class="page-head">
    <div class="eyebrow">Exam Generator</div>
    <h1>Build an exam</h1>
    <p>Pick a subject, topic, and question mix — get a ready-to-edit exam in seconds.</p>
  </div>
  <div class="grid-2">
    <div class="card">
      <h3>Exam settings</h3>
      <label>Exam title</label>
      <input id="ex-title" placeholder="e.g. Unit 3 Test — Cell Biology">
      <label>Subject</label>
      <input id="ex-subject" placeholder="e.g. Biology">
      <label>Topic</label>
      <input id="ex-topic" placeholder="e.g. Photosynthesis">
      <label>Difficulty</label>
      <select id="ex-difficulty">
        <option>Easy</option><option selected>Medium</option><option>Hard</option>
      </select>
      <div class="grid-2" style="margin-top:8px;">
        <div><label>Multiple choice</label><input id="ex-mcq" type="number" value="3" min="0"></div>
        <div><label>Short answer</label><input id="ex-short" type="number" value="2" min="0"></div>
        <div><label>True / False</label><input id="ex-tf" type="number" value="2" min="0"></div>
        <div><label>Essay</label><input id="ex-essay" type="number" value="1" min="0"></div>
      </div>
      <div class="btn-row">
        <button class="btn" id="ex-gen-btn">Generate exam</button>
      </div>
    </div>
    <div class="card" id="ex-result">
      <h3>Exam preview</h3>
      <div class="empty-state"><span class="ic">📝</span>Your generated exam will appear here.</div>
    </div>
  </div>
  <div class="card">
    <h3>Saved exams</h3>
    <div id="ex-history"></div>
  </div>
`;

function renderExamText(exam){
  return `${exam.title}\nSubject: ${exam.subject}   Topic: ${exam.topic}   Difficulty: ${exam.difficulty}\n\n` +
    exam.questions.map(q=>{
      let s = `${q.n}. [${q.type.toUpperCase()}] ${q.text}`;
      if(q.options) s += '\n   ' + q.options.map((o,i)=>String.fromCharCode(65+i)+') '+o).join('\n   ');
      return s;
    }).join('\n\n');
}

function renderExHistory(){
  const el = document.getElementById('ex-history');
  if(!el) return;
  const exams = Store.data.exams;
  el.innerHTML = exams.length===0 ? `<div class="empty-state"><span class="ic">🗂️</span>No exams saved yet.</div>` :
    exams.map(x=>`<div style="padding:8px 0; border-bottom:1px dashed var(--paper-line); display:flex; justify-content:space-between; align-items:center;">
      <div><strong>${escapeHtml(x.title)}</strong> <span class="muted">— ${x.questions.length} questions — ${fmtDate(x.date)}</span></div>
      <span class="btn secondary" style="padding:4px 10px;font-size:0.78rem;" data-del-exam="${x.id}">Remove</span>
    </div>`).join('');
  el.querySelectorAll('[data-del-exam]').forEach(b=>b.addEventListener('click', ()=>{ Store.removeById('exams', b.dataset.delExam); renderExHistory(); }));
}

function bindExam(){
  renderExHistory();
  document.getElementById('ex-gen-btn').addEventListener('click', async ()=>{
    const subject = document.getElementById('ex-subject').value || 'General';
    const topic = document.getElementById('ex-topic').value || 'the topic';
    const difficulty = document.getElementById('ex-difficulty').value;
    const title = document.getElementById('ex-title').value || `${subject} exam — ${topic}`;
    const counts = {
      mcq: parseInt(document.getElementById('ex-mcq').value)||0,
      short: parseInt(document.getElementById('ex-short').value)||0,
      truefalse: parseInt(document.getElementById('ex-tf').value)||0,
      essay: parseInt(document.getElementById('ex-essay').value)||0
    };
    const resultBox = document.getElementById('ex-result');
    resultBox.innerHTML = `<h3>Exam preview</h3><div class="muted">Generating…</div>`;
    let questions;
    try{
      questions = Store.data.smartMode && Store.data.apiKey
        ? await smartExam({subject, topic, difficulty, counts})
        : heuristicExam({subject, topic, difficulty, counts});
    }catch(err){
      questions = heuristicExam({subject, topic, difficulty, counts});
      toast('Smart Mode unavailable, used built-in generator instead.');
    }
    const exam = {title, subject, topic, difficulty, questions};
    Store.addExam(exam);
    resultBox.innerHTML = `
      <h3>${escapeHtml(title)}</h3>
      <div class="muted" style="margin-bottom:10px;">${escapeHtml(subject)} • ${escapeHtml(topic)} • ${difficulty}</div>
      ${questions.map(q=>`<div class="q-item"><span class="q-num">${q.n}.</span><span class="tag amber">${q.type}</span><br><br>${escapeHtml(q.text)}
        ${q.options ? '<br>'+q.options.map((o,i)=>`<div style="padding-left:14px;">${String.fromCharCode(65+i)}) ${escapeHtml(o)}</div>`).join('') : ''}</div>`).join('')}
      <div class="btn-row"><button class="btn secondary" id="ex-copy-btn">Copy as text</button></div>
    `;
    document.getElementById('ex-copy-btn').addEventListener('click', ()=>{
      navigator.clipboard.writeText(renderExamText(exam)).then(()=>toast('Exam copied to clipboard.'));
    });
    renderExHistory();
  });
}

/* ---------- Lesson Planner view ---------- */

Views.lesson = ()=>`
  <div class="page-head">
    <div class="eyebrow">Lesson Plans</div>
    <h1>Create a lesson plan</h1>
    <p>A structured, timed lesson plan you can adjust to your class.</p>
  </div>
  <div class="grid-2">
    <div class="card">
      <h3>Lesson details</h3>
      <label>Subject</label>
      <input id="lp-subject" placeholder="e.g. Mathematics">
      <label>Topic</label>
      <input id="lp-topic" placeholder="e.g. Adding fractions with unlike denominators">
      <label>Grade level</label>
      <input id="lp-grade" placeholder="e.g. Grade 5">
      <label>Duration (minutes)</label>
      <input id="lp-duration" type="number" value="45">
      <label>Learning objectives (comma-separated, optional)</label>
      <textarea id="lp-objectives" placeholder="Leave blank to auto-generate objectives."></textarea>
      <div class="btn-row">
        <button class="btn" id="lp-gen-btn">Generate lesson plan</button>
      </div>
    </div>
    <div class="card" id="lp-result">
      <h3>Lesson plan</h3>
      <div class="empty-state"><span class="ic">📚</span>Your lesson plan will appear here.</div>
    </div>
  </div>
  <div class="card">
    <h3>Saved lesson plans</h3>
    <div id="lp-history"></div>
  </div>
`;

function renderLpHistory(){
  const el = document.getElementById('lp-history');
  if(!el) return;
  const list = Store.data.lessonPlans;
  el.innerHTML = list.length===0 ? `<div class="empty-state"><span class="ic">🗂️</span>No lesson plans saved yet.</div>` :
    list.map(x=>`<div style="padding:8px 0; border-bottom:1px dashed var(--paper-line); display:flex; justify-content:space-between; align-items:center;">
      <div><strong>${escapeHtml(x.title)}</strong> <span class="muted">— ${fmtDate(x.date)}</span></div>
      <span class="btn secondary" style="padding:4px 10px;font-size:0.78rem;" data-del-lp="${x.id}">Remove</span>
    </div>`).join('');
  el.querySelectorAll('[data-del-lp]').forEach(b=>b.addEventListener('click', ()=>{ Store.removeById('lessonPlans', b.dataset.delLp); renderLpHistory(); }));
}

function bindLesson(){
  renderLpHistory();
  document.getElementById('lp-gen-btn').addEventListener('click', async ()=>{
    const subject = document.getElementById('lp-subject').value || 'General';
    const topic = document.getElementById('lp-topic').value || 'today\'s topic';
    const gradeLevel = document.getElementById('lp-grade').value || 'mixed grade';
    const duration = document.getElementById('lp-duration').value || 45;
    const objectives = document.getElementById('lp-objectives').value;
    const resultBox = document.getElementById('lp-result');
    resultBox.innerHTML = `<h3>Lesson plan</h3><div class="muted">Building…</div>`;
    let content;
    try{
      content = Store.data.smartMode && Store.data.apiKey
        ? await smartLessonPlan({subject, topic, gradeLevel, duration, objectives})
        : heuristicLessonPlan({subject, topic, gradeLevel, duration, objectives});
    }catch(err){
      content = heuristicLessonPlan({subject, topic, gradeLevel, duration, objectives});
      toast('Smart Mode unavailable, used built-in template instead.');
    }
    const title = `${subject} — ${topic}`;
    Store.addLesson({title, subject, topic, gradeLevel, duration, content});
    resultBox.innerHTML = `<h3>${escapeHtml(title)}</h3><pre style="white-space:pre-wrap; font-family:inherit; font-size:0.9rem;">${escapeHtml(content)}</pre>
      <div class="btn-row"><button class="btn secondary" id="lp-copy-btn">Copy to clipboard</button></div>`;
    document.getElementById('lp-copy-btn').addEventListener('click', ()=>{
      navigator.clipboard.writeText(content).then(()=>toast('Lesson plan copied.'));
    });
    renderLpHistory();
  });
}

/* ---------- Plagiarism view ---------- */

Views.plagiarism = ()=>`
  <div class="page-head">
    <div class="eyebrow">Plagiarism Check</div>
    <h1>Compare two texts</h1>
    <p>Checks for shared 5-word phrases between two texts — useful for spotting copied passages or comparing a submission to a source.</p>
  </div>
  <div class="grid-2">
    <div class="card">
      <label>Text A (e.g. student submission)</label>
      <textarea id="pg-a" style="min-height:220px;" placeholder="Paste the first text here."></textarea>
    </div>
    <div class="card">
      <label>Text B (e.g. suspected source, or another student's work)</label>
      <textarea id="pg-b" style="min-height:220px;" placeholder="Paste the second text here."></textarea>
    </div>
  </div>
  <div class="btn-row" style="margin: -8px 0 20px;">
    <button class="btn" id="pg-check-btn">Check similarity</button>
  </div>
  <div class="card" id="pg-result" style="display:none;"></div>
`;

function bindPlagiarism(){
  document.getElementById('pg-check-btn').addEventListener('click', ()=>{
    const a = document.getElementById('pg-a').value, b = document.getElementById('pg-b').value;
    if(!a.trim() || !b.trim()){ toast('Paste both texts first.'); return; }
    const {simPct, sharedShingles} = plagiarismCheck(a,b);
    const level = simPct>=40 ? ['High overlap — review closely','red'] : simPct>=15 ? ['Some overlap — worth a look','amber'] : ['Low overlap','green'];
    const box = document.getElementById('pg-result');
    box.style.display='block';
    box.innerHTML = `
      <h3>Similarity: ${simPct}% <span class="tag ${level[1]==='green'?'green':level[1]==='amber'?'amber':''}">${level[0]}</span></h3>
      <p class="muted">Based on matching 5-word phrases between the two texts. This is a heuristic signal, not a definitive plagiarism verdict — always review matches yourself.</p>
      <div class="grid-2">
        <div><div class="muted" style="margin-bottom:6px;">Text A</div><div style="white-space:pre-wrap; font-size:0.88rem; line-height:1.6;">${highlightShared(a, sharedShingles)}</div></div>
        <div><div class="muted" style="margin-bottom:6px;">Text B</div><div style="white-space:pre-wrap; font-size:0.88rem; line-height:1.6;">${highlightShared(b, sharedShingles)}</div></div>
      </div>
    `;
  });
}

/* ---------- Concept Explainer view ---------- */

Views.explain = ()=>`
  <div class="page-head">
    <div class="eyebrow">Explain a Concept</div>
    <h1>Explain it simply</h1>
    <p>Type any concept, get a plain-language explanation you can read aloud or adapt for a handout.</p>
  </div>
  <div class="card">
    <label>Concept</label>
    <input id="ec-term" placeholder="e.g. photosynthesis, gravity, supply and demand">
    <label>Explain for (grade level, optional)</label>
    <input id="ec-grade" placeholder="e.g. Grade 6">
    <div class="btn-row"><button class="btn" id="ec-go-btn">Explain</button></div>
  </div>
  <div class="card" id="ec-result">
    <div class="empty-state"><span class="ic">💡</span>Your explanation will appear here.</div>
  </div>
`;

function bindExplain(){
  document.getElementById('ec-go-btn').addEventListener('click', async ()=>{
    const term = document.getElementById('ec-term').value;
    const grade = document.getElementById('ec-grade').value;
    if(!term.trim()){ toast('Type a concept first.'); return; }
    const box = document.getElementById('ec-result');
    box.innerHTML = `<div class="muted">Thinking…</div>`;
    let text;
    try{
      text = Store.data.smartMode && Store.data.apiKey ? await smartExplain(term, grade) : heuristicExplain(term, grade);
    }catch(err){
      text = heuristicExplain(term, grade);
      toast('Smart Mode unavailable, used built-in glossary instead.');
    }
    box.innerHTML = `<h3>${escapeHtml(term)}</h3><div style="white-space:pre-wrap; line-height:1.6;">${escapeHtml(text)}</div>`;
  });
}

/* ---------- Progress Reports view ---------- */

Views.progress = ()=>{
  const summaries = studentSummaries();
  return `
  <div class="page-head">
    <div class="eyebrow">Progress Reports</div>
    <h1>Student progress</h1>
    <p>Built automatically from everything you've marked in Auto-Mark.</p>
  </div>
  ${summaries.length===0 ? `<div class="card"><div class="empty-state"><span class="ic">📊</span>Mark a few assignments first — reports build themselves from that data.</div></div>` :
    summaries.map(s=>`
    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <h3 style="margin:0;">${escapeHtml(s.name)}</h3>
        <span class="tag ${s.avg>=80?'green':s.avg>=60?'amber':''}">${s.avg}% average</span>
      </div>
      <div class="muted" style="margin:6px 0 12px;">
        ${s.grades.length} assignment${s.grades.length>1?'s':''} marked ·
        Trend: ${s.trend>2?'▲ improving':s.trend<-2?'▼ slipping':'— steady'}
      </div>
      ${s.grades.map(g=>`
        <div style="margin-bottom:8px;">
          <div style="display:flex; justify-content:space-between; font-size:0.85rem;"><span>${escapeHtml(g.title)}</span><span>${g.pct}%</span></div>
          <div class="bar-wrap"><div class="bar-fill" style="width:${g.pct}%; background:${g.pct>=80?'var(--green-check)':g.pct>=60?'var(--amber)':'var(--red-pen)'}"></div></div>
        </div>`).join('')}
    </div>`).join('')}
  `;
};

/* ---------- Personalized Learning view ---------- */

Views.personalized = ()=>{
  const summaries = studentSummaries();
  return `
  <div class="page-head">
    <div class="eyebrow">Personalized Learning</div>
    <h1>Focus areas per student</h1>
    <p>Suggested next steps, based on each student's lowest-scoring assignments.</p>
  </div>
  ${summaries.length===0 ? `<div class="card"><div class="empty-state"><span class="ic">🎯</span>Mark a few assignments first to unlock personalized suggestions.</div></div>` :
    summaries.map(s=>`
    <div class="card">
      <h3>${escapeHtml(s.name)}</h3>
      <div class="muted" style="margin-bottom:10px;">Overall average: ${s.avg}%</div>
      <div class="muted" style="margin-bottom:4px;">Suggested focus areas:</div>
      ${s.weakest.map(w=>`
        <div class="q-item">
          <strong>${escapeHtml(w.title)}</strong> <span class="tag ${w.pct>=60?'amber':''}">${w.pct}%</span>
          <div class="muted" style="margin-top:6px;">
            Recommended: a short re-teach of the core idea, 2–3 targeted practice questions, and a quick recheck next week.
            ${w.feedback ? '<br>Original feedback: '+escapeHtml(w.feedback.split('\n')[0]) : ''}
          </div>
        </div>`).join('')}
    </div>`).join('')}
  `;
};

/* ---------- Settings view ---------- */

Views.settings = ()=>`
  <div class="page-head">
    <div class="eyebrow">Settings</div>
    <h1>Settings</h1>
    <p>AI Teacher works fully offline by default. Smart Mode is optional.</p>
  </div>
  <div class="card">
    <h3>Smart Mode (optional)</h3>
    <p class="muted">Add your own Anthropic API key to get richer, AI-generated feedback, exam questions, lesson
    plans, and concept explanations. Your key is stored only in this browser's local storage and is sent directly
    from your browser to Anthropic's API — never to any other server. Without a key, every feature still works
    using the built-in logic.</p>
    <label>Anthropic API key</label>
    <input id="st-key" type="password" placeholder="sk-ant-..." value="${escapeHtml(Store.data.apiKey)}">
    <label style="display:flex; align-items:center; gap:8px; margin-top:14px;">
      <input type="checkbox" id="st-smart" style="width:auto;" ${Store.data.smartMode?'checked':''}> Enable Smart Mode
    </label>
    <div class="btn-row"><button class="btn" id="st-save-btn">Save settings</button></div>
  </div>
  <div class="card">
    <h3>Your data</h3>
    <p class="muted">Everything (grades, exams, lesson plans) lives only in this browser.</p>
    <div class="btn-row">
      <button class="btn secondary" id="st-export-btn">Export data (JSON)</button>
      <button class="btn danger" id="st-clear-btn">Clear all data</button>
    </div>
  </div>
`;

function bindSettings(){
  document.getElementById('st-save-btn').addEventListener('click', ()=>{
    Store.data.apiKey = document.getElementById('st-key').value.trim();
    Store.data.smartMode = document.getElementById('st-smart').checked;
    Store.save();
    toast('Settings saved.');
  });
  document.getElementById('st-export-btn').addEventListener('click', ()=>{
    const blob = new Blob([JSON.stringify(Store.data, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download='ai-teacher-data.json'; a.click();
    URL.revokeObjectURL(url);
  });
  document.getElementById('st-clear-btn').addEventListener('click', ()=>{
    if(confirm('This will permanently delete all locally stored grades, exams, and lesson plans. Continue?')){
      Store.data = Object.assign({}, DEFAULT_DATA);
      Store.save();
      toast('All data cleared.');
      render('dashboard');
    }
  });
}

/* =========================================================
   ROUTER
   ========================================================= */

const BINDERS = {
  automark: bindAutomark, exam: bindExam, lesson: bindLesson,
  plagiarism: bindPlagiarism, explain: bindExplain, settings: bindSettings
};

function render(view){
  document.querySelectorAll('.nav-item').forEach(n=> n.classList.toggle('active', n.dataset.view===view));
  document.getElementById('main').innerHTML = Views[view] ? Views[view]() : Views.dashboard();
  if(BINDERS[view]) BINDERS[view]();
  document.querySelectorAll('[data-go]').forEach(b=> b.addEventListener('click', ()=>render(b.dataset.go)));
  window.scrollTo(0,0);
}

document.getElementById('nav').addEventListener('click', (e)=>{
  const item = e.target.closest('.nav-item');
  if(item) render(item.dataset.view);
});

render('dashboard');
