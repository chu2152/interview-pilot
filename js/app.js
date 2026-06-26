/* ============================================================
   面试模拟官 InterviewPilot — GitHub Pages 增强版
   纯前端：题库、评分、收藏、错题、日历、看板均在浏览器端完成
   ============================================================ */

const DATA = window.INTERVIEW_PILOT_DATA || { questions: [], targets: {} };
const QUESTIONS = DATA.questions || [];
const TARGETS = DATA.targets || {};

const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));

let currentUser = null;
let sim = { questions: [], index: 0, answers: [], mode: "" };
let recognition = null;
let isListening = false;
let timer = { start: null, id: null, seconds: 0 };
let favMode = "favorites";

function getDB(){
  try { return JSON.parse(localStorage.getItem("ip_db_super")) || { users: [], reports: [], favorites: [], wrongs: [], daily: [] }; }
  catch { return { users: [], reports: [], favorites: [], wrongs: [], daily: [] }; }
}
function saveDB(db){ localStorage.setItem("ip_db_super", JSON.stringify(db)); }
function getSession(){
  try { return JSON.parse(localStorage.getItem("ip_session_super")); }
  catch { return null; }
}
function setSession(user){ currentUser = { id:user.id, username:user.username, createdAt:user.createdAt }; localStorage.setItem("ip_session_super", JSON.stringify(currentUser)); }
function clearSession(){ currentUser = null; localStorage.removeItem("ip_session_super"); }
function todayKey(d = new Date()){
  const y = d.getFullYear(), m = String(d.getMonth()+1).padStart(2,"0"), day = String(d.getDate()).padStart(2,"0");
  return `${y}-${m}-${day}`;
}
function publicQuestion(q){ const { keywords, ...rest } = q; return rest; }
function findQuestion(id){ return QUESTIONS.find(q => q.id === id); }
function shuffle(list){ return [...list].sort(() => Math.random() - .5); }

function filterQuestions(opts = {}){
  const mode = opts.mode || "all";
  const target = opts.target || "全部";
  const difficulty = opts.difficulty || "all";
  const search = String(opts.search || "").toLowerCase();
  return QUESTIONS.filter(q => {
    const modeOk = mode === "all" || q.mode === mode;
    const targetOk = target === "全部" || q.target === target;
    const difficultyOk = difficulty === "all" || q.difficulty === difficulty;
    const haystack = [q.label,q.target,q.role,q.type,q.difficulty,q.question].join(" ").toLowerCase();
    return modeOk && targetOk && difficultyOk && (!search || haystack.includes(search));
  });
}

function scoreAnswer(question, answer){
  const text = String(answer || "").trim();
  const len = text.replace(/\s/g, "").length;
  const structureWords = ["首先","其次","最后","第一","第二","第三","原因","措施","总结","背景","行动","结果","STAR","一方面","另一方面"];
  const structureHits = structureWords.filter(w => text.includes(w)).length;
  const keywordHits = (question.keywords || []).filter(w => text.toLowerCase().includes(String(w).toLowerCase())).length;
  const hasExample = /例如|比如|项目|经历|案例|数据|成果|复盘|调研|活动|实验/.test(text);
  const risky = /不知道|不会|没想过|随便|无所谓/.test(text) ? 8 : 0;
  const lengthScore = len < 30 ? 42 : len < 80 ? 62 : len < 180 ? 80 : 88;
  const structureScore = Math.min(94, 52 + structureHits * 8);
  const relevanceScore = Math.min(95, 52 + keywordHits * 8);
  const evidenceScore = Math.min(92, 55 + (hasExample ? 18 : 0));
  const total = Math.max(30, Math.min(98, Math.round(lengthScore*.22 + structureScore*.28 + relevanceScore*.28 + evidenceScore*.22 - risky)));
  const dims = {};
  (question.dimensions || ["内容完整度","逻辑结构","表达清晰度","案例支撑"]).forEach((d,i)=>{ dims[d] = Math.max(30, Math.min(98, total + [0,-3,4,-4][i%4])); });
  return {
    total,
    dimensions: dims,
    strengths: [
      len >= 80 ? "回答内容较充实，能够展开说明。" : "能够完成基本作答。",
      structureHits >= 2 ? "回答中出现结构化表达，层次较清楚。" : "建议加强结构化表达。",
      keywordHits >= 2 ? "回答与题目关键词有一定匹配度。" : "需要更贴合题目核心要求。",
      hasExample ? "包含案例或经历支撑，可信度更强。" : "建议补充具体案例或经历。"
    ],
    problems: [
      len < 80 ? "回答偏短，建议补充背景、过程和结果。" : "",
      structureHits < 2 ? "结构感不足，可使用“观点—理由—例子—总结”或 STAR 法。" : "",
      keywordHits < 2 ? "与题目核心要求关联不够明显，需要更贴合岗位、题型或专业方向。" : "",
      !hasExample ? "案例和细节不足，建议加入具体经历、数据或行动过程。" : ""
    ].filter(Boolean),
    suggestions: ["开头先给出明确观点。","中间用 2—3 个分点展开。","至少加入一个具体案例或经历。","结尾回扣岗位、报考动机或专业方向。"]
  };
}

function setPage(){
  const hash = location.hash || "#home";
  $$(".page").forEach(p => p.classList.toggle("active", "#" + p.id === hash));
  $$("nav a").forEach(a => a.classList.toggle("active", a.getAttribute("href") === hash));
  if(hash === "#bank") loadQuestionBank();
  if(hash === "#reports") loadReports();
  if(hash === "#favorites") loadFavorites();
  if(hash === "#calendar") loadCalendar();
  if(hash === "#dashboard") loadDashboard();
  if(hash === "#plan") loadPlan();
  $("#siteNav")?.classList.remove("open");
  $("#menuBtn")?.setAttribute("aria-expanded","false");
}
window.addEventListener("hashchange", setPage);

function init(){
  document.documentElement.classList.toggle("dark", localStorage.getItem("ip_theme") === "dark");
  currentUser = getSession();
  bindEvents();
  updateTargets();
  updateBankTargets();
  renderAuth();
  setPage();
  maybeShowOnboarding();
  updateTimer();
}

function bindEvents(){
  $("#menuBtn").addEventListener("click", () => {
    const nav = $("#siteNav");
    const open = !nav.classList.contains("open");
    nav.classList.toggle("open", open);
    $("#menuBtn").setAttribute("aria-expanded", String(open));
  });
  $("#themeBtn").addEventListener("click", toggleTheme);
  $("#loginOpenBtn").addEventListener("click", () => $("#authDialog").showModal());
  $("#loginBtn").addEventListener("click", doLogin);
  $("#registerBtn").addEventListener("click", doRegister);
  $("#logoutBtn").addEventListener("click", doLogout);
  $("#modeSelect").addEventListener("change", updateTargets);
  $("#startBtn").addEventListener("click", startInterview);
  $("#randomBtn").addEventListener("click", randomInterview);
  $("#submitBtn").addEventListener("click", submitAnswer);
  $("#followBtn").addEventListener("click", generateFollowup);
  $("#nextBtn").addEventListener("click", nextQuestion);
  $("#finishBtn").addEventListener("click", saveReport);
  $("#voiceBtn").addEventListener("click", toggleVoiceInput);
  $("#favoriteBtn").addEventListener("click", () => addCurrentQuestionTo("favorites"));
  $("#wrongBtn").addEventListener("click", () => addCurrentQuestionTo("wrongs"));
  $("#templateBtn").addEventListener("click", insertTemplate);
  $("#bankMode").addEventListener("change", () => { updateBankTargets(); loadQuestionBank(); });
  $("#bankTarget").addEventListener("change", loadQuestionBank);
  $("#bankSearch").addEventListener("input", loadQuestionBank);
  $("#showFavBtn").addEventListener("click", () => { favMode="favorites"; loadFavorites(); });
  $("#showWrongBtn").addEventListener("click", () => { favMode="wrongs"; loadFavorites(); });
  $("#exportJsonBtn").addEventListener("click", exportJson);
  $("#exportCsvBtn").addEventListener("click", exportCsv);
  $("#printBtn").addEventListener("click", () => window.print());
  $("#resetGuideBtn").addEventListener("click", () => { localStorage.removeItem("ip_seen_guide"); maybeShowOnboarding(true); });
  $("#makePlanBtn")?.addEventListener("click", makePlan);
  $("#closeGuideBtn").addEventListener("click", closeGuide);
  $("#guideLaterBtn").addEventListener("click", closeGuide);
  $("#guideStartLink").addEventListener("click", closeGuide);

  document.addEventListener("keydown", (e) => {
    if(e.ctrlKey && e.key === "Enter"){ e.preventDefault(); submitAnswer(); }
    if(e.altKey && e.key.toLowerCase() === "n"){ e.preventDefault(); nextQuestion(); }
    if(e.altKey && e.key.toLowerCase() === "f"){ e.preventDefault(); addCurrentQuestionTo("favorites"); }
  });
}

function toggleTheme(){
  document.documentElement.classList.toggle("dark");
  localStorage.setItem("ip_theme", document.documentElement.classList.contains("dark") ? "dark" : "light");
}

function maybeShowOnboarding(force=false){
  if(force || !localStorage.getItem("ip_seen_guide")){
    const dlg = $("#onboardingDialog");
    if(dlg && typeof dlg.showModal === "function") dlg.showModal();
  }
}
function closeGuide(){
  localStorage.setItem("ip_seen_guide","1");
  $("#onboardingDialog").close();
}

function renderAuth(){
  $("#userBadge").textContent = currentUser ? `你好，${currentUser.username}` : "";
  $("#loginOpenBtn").classList.toggle("hidden", !!currentUser);
  $("#logoutBtn").classList.toggle("hidden", !currentUser);
}

function doRegister(){
  const username = $("#usernameInput").value.trim();
  const password = $("#passwordInput").value;
  if(!/^[a-zA-Z0-9_\u4e00-\u9fa5]{2,20}$/.test(username)){ $("#authMsg").textContent = "用户名需为 2-20 位中文、英文、数字或下划线。"; return; }
  if(password.length < 6){ $("#authMsg").textContent = "密码至少 6 位。"; return; }
  const db = getDB();
  if(db.users.some(u => u.username === username)){ $("#authMsg").textContent = "用户名已存在。"; return; }
  const user = { id:"u_"+Date.now()+"_"+Math.random().toString(36).slice(2,8), username, createdAt:new Date().toISOString() };
  db.users.push({ ...user, pw: password });
  saveDB(db); setSession(user); $("#authDialog").close(); $("#authMsg").textContent = ""; renderAuth();
}
function doLogin(){
  const username = $("#usernameInput").value.trim();
  const password = $("#passwordInput").value;
  const db = getDB();
  const found = db.users.find(u => u.username === username && u.pw === password);
  if(!found){ $("#authMsg").textContent = "用户名或密码错误。"; return; }
  setSession({ id: found.id, username: found.username, createdAt: found.createdAt });
  $("#authDialog").close(); $("#authMsg").textContent = ""; renderAuth(); loadReports();
}
function doLogout(){ clearSession(); renderAuth(); loadReports(); }

function updateTargets(){
  const mode = $("#modeSelect").value;
  $("#targetSelect").innerHTML = (TARGETS[mode] || ["全部"]).map(v => `<option value="${v}">${v}</option>`).join("");
}
function updateBankTargets(){
  const mode = $("#bankMode").value;
  const opts = mode === "all" ? ["全部"] : (TARGETS[mode] || ["全部"]);
  $("#bankTarget").innerHTML = opts.map(v => `<option value="${v}">${v === "全部" ? "全部方向" : v}</option>`).join("");
}

function startInterview(){
  const mode = $("#modeSelect").value;
  const target = $("#targetSelect").value;
  const difficulty = $("#difficultySelect").value;
  const count = Number($("#countSelect").value || 5);
  let list = filterQuestions({ mode, target, difficulty });
  if(!list.length) list = filterQuestions({ mode, target:"全部", difficulty });
  list = shuffle(list).slice(0, count).map(publicQuestion);
  if(!list.length){ alert("没有找到匹配题目，请更换筛选条件。"); return; }
  sim = { questions:list, index:0, answers:[], mode };
  startTimer();
  renderQuestion();
}
function randomInterview(){
  const list = shuffle(QUESTIONS).slice(0, Number($("#countSelect").value || 5)).map(publicQuestion);
  sim = { questions:list, index:0, answers:[], mode:"mixed" };
  startTimer();
  renderQuestion();
}
function renderQuestion(){
  const q = sim.questions[sim.index];
  if(!q){ $("#questionBox").textContent = "没有题目，请重新配置训练。"; return; }
  $("#progressText").textContent = `第 ${sim.index + 1} / ${sim.questions.length} 题`;
  $("#questionMeta").textContent = `${q.label} · ${q.target} · ${q.type} · ${q.difficulty}`;
  $("#questionBox").innerHTML = `<div class="tag-row"><span class="tag">${q.label}</span><span class="tag">${q.target}</span><span class="tag">${q.type}</span><span class="tag">${q.difficulty}</span></div>${q.question}`;
  $("#answerInput").value = "";
  $("#feedbackBox").innerHTML = "";
}

function insertTemplate(){
  const type = $("#templateSelect")?.value || "star";
  const templates = {
    star: "【STAR 模板】\\n背景 Situation：当时的场景是……\\n任务 Task：我需要完成的目标是……\\n行动 Action：我具体做了三件事：第一……第二……第三……\\n结果 Result：最后取得的结果是……这体现了我与岗位的匹配点是……",
    structured: "【考公结构化模板】\\n表态：我认为这个问题需要理性看待。\\n分析：一方面……另一方面……\\n对策：第一……第二……第三……\\n总结：我会坚持问题导向和群众立场，把工作落到实处。",
    postgrad: "【考研复试模板】\\n报考动机：我选择这个方向是因为……\\n本科积累：我在课程/项目/阅读方面做过……\\n研究计划：研究生阶段我希望重点关注……\\n匹配总结：因此我认为自己与本专业具有较好的匹配度。",
    english: "【English Template】\\nMy point is that...\\nThe main reason is...\\nFor example, I once...\\nIn the future, I plan to...",
    project: "【项目经历模板】\\n项目目标：这个项目主要解决……\\n我的职责：我负责……\\n关键难点：过程中最大的难点是……\\n解决方法：我采取了……\\n结果复盘：最终结果是……我学到的是……"
  };
  const area = $("#answerInput");
  const text = templates[type];
  if(area.value.trim()) area.value += "\\n\\n" + text;
  else area.value = text;
  area.focus();
}

function submitAnswer(){
  const q = sim.questions[sim.index];
  if(!q) return alert("请先开始模拟。");
  const answer = $("#answerInput").value.trim();
  if(!answer) return alert("请先输入或语音录入回答。");
  const original = findQuestion(q.id) || q;
  const result = scoreAnswer(original, answer);
  sim.answers[sim.index] = { question:q, answer, result, seconds: timer.seconds, createdAt:new Date().toISOString() };
  renderFeedback(result);
  recordDaily(result.total);
  if(result.total < 70) addQuestionTo("wrongs", q.id, false);
}
function renderFeedback(result){
  const dims = Object.entries(result.dimensions || {});
  $("#feedbackBox").innerHTML = `<div class="feedback">
    <div class="feedback-head"><div class="score">${result.total}</div><div><h3>即时反馈</h3><p class="muted">${result.problems?.[0] || "已生成本题训练反馈。"}</p></div></div>
    ${dims.map(([k,v]) => `<div class="dimension"><span>${k}</span><div class="bar"><i style="width:${v}%"></i></div><b>${v}</b></div>`).join("")}
    <h4>优势</h4><ul>${result.strengths.map(s => `<li>${s}</li>`).join("")}</ul>
    <h4>改进建议</h4><ul>${result.suggestions.map(s => `<li>${s}</li>`).join("")}</ul>
    <p class="muted">低于 70 分的题目会自动加入错题本。</p>
  </div>`;
}

function generateFollowup(){
  const q = sim.questions[sim.index];
  if(!q) return alert("请先开始模拟。");
  const original = findQuestion(q.id);
  const arr = original?.followUps || ["请进一步展开你的回答。"];
  const f = arr[Math.floor(Math.random()*arr.length)];
  $("#questionBox").innerHTML += `<hr><b>追问：</b><br>${f}`;
}
function nextQuestion(){
  if(!sim.questions.length) return;
  if(sim.index >= sim.questions.length - 1) return alert("已经是最后一题，可以保存报告。");
  sim.index += 1; renderQuestion();
}

function addCurrentQuestionTo(kind){
  const q = sim.questions[sim.index];
  if(!q) return alert("请先开始模拟，当前没有题目。");
  addQuestionTo(kind, q.id, true);
}
function addQuestionTo(kind, qid, showMsg=true){
  if(!currentUser){ $("#authDialog").showModal(); return; }
  const db = getDB();
  const list = db[kind] || [];
  if(!list.some(x => x.userId === currentUser.id && x.questionId === qid)){
    list.push({ id:`${kind}_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, userId:currentUser.id, questionId:qid, createdAt:new Date().toISOString() });
    db[kind] = list; saveDB(db);
    if(showMsg) alert(kind === "favorites" ? "已加入收藏题。" : "已加入错题本。");
  } else if(showMsg) alert("该题已存在。");
}

function saveReport(){
  if(!currentUser){ $("#authDialog").showModal(); return; }
  const answered = sim.answers.filter(Boolean);
  if(!answered.length) return alert("请至少提交一次回答。");
  const avg = Math.round(answered.reduce((sum,item)=>sum+item.result.total,0)/answered.length);
  const dimTotals = {};
  answered.forEach(item => Object.entries(item.result.dimensions || {}).forEach(([k,v]) => dimTotals[k] = (dimTotals[k] || 0) + v));
  const dimAvg = {};
  Object.entries(dimTotals).forEach(([k,v]) => dimAvg[k] = Math.round(v / answered.length));
  const db = getDB();
  const report = {
    id:"r_"+Date.now()+"_"+Math.random().toString(36).slice(2,8),
    userId:currentUser.id,title:"面试训练报告",mode:sim.mode,
    summary:{ avg, answered:answered.length, seconds:timer.seconds, dimensions:dimAvg },
    details:answered,createdAt:new Date().toISOString()
  };
  db.reports.push(report); saveDB(db);
  alert(`报告已保存，综合分：${avg}`);
  location.hash = "#reports"; loadReports();
}

function recordDaily(score){
  if(!currentUser) return;
  const db = getDB(); const key = todayKey();
  let item = db.daily.find(d => d.userId === currentUser.id && d.date === key);
  if(!item){ item = { userId: currentUser.id, date:key, count:0, total:0 }; db.daily.push(item); }
  item.count += 1; item.total += score;
  saveDB(db);
}


function loadPlan(){
  const saved = localStorage.getItem("ip_training_plan");
  if(saved && $("#planResult")){
    try{
      renderPlan(JSON.parse(saved));
    }catch{
      $("#planResult").innerHTML = "";
    }
  }
}

function makePlan(){
  const goal = $("#planGoal").value;
  const days = Number($("#planDays").value);
  const minutes = Number($("#planTime").value);
  const goalName = { enterprise:"企业面试 / 校招实习", public:"考公 / 事业单位面试", postgrad:"考研复试" }[goal];
  const focus = {
    enterprise:["自我介绍与岗位理解","项目经历 STAR 表达","行业与岗位题库练习","行为面试与压力追问","案例分析与复盘"],
    public:["综合分析题框架","组织管理题流程","人际沟通题表达","应急应变题处置","岗位认知与群众意识"],
    postgrad:["中文自我介绍","专业基础问答","本科经历与研究计划","英语问答","导师追问与复盘"]
  }[goal];

  const plan = [];
  for(let i=1;i<=days;i++){
    const stage = i <= Math.ceil(days*0.3) ? "基础搭建" : i <= Math.ceil(days*0.75) ? "强化训练" : "冲刺复盘";
    const topic = focus[(i-1) % focus.length];
    const taskCount = minutes <= 20 ? 2 : minutes <= 40 ? 4 : 6;
    plan.push({
      day:i,
      stage,
      topic,
      tasks:[
        `完成 ${taskCount} 道「${topic}」相关题目`,
        "至少 1 题使用语音输入完整作答",
        "保存一次报告，并把低分题加入错题本",
        i % 3 === 0 ? "复盘近三天平均分趋势，调整下一阶段重点" : "用回答模板重写其中 1 道题"
      ]
    });
  }
  const data = { goal, goalName, days, minutes, createdAt:new Date().toISOString(), plan };
  localStorage.setItem("ip_training_plan", JSON.stringify(data));
  renderPlan(data);
}

function renderPlan(data){
  if(!$("#planResult")) return;
  $("#planResult").innerHTML = `
    <div class="panel">
      <div class="section-head">
        <div>
          <p class="eyebrow">Generated plan</p>
          <h2>${data.goalName}｜${data.days} 天训练计划</h2>
          <p class="muted">每日约 ${data.minutes} 分钟。建议完成当天训练后保存报告，再到数据看板查看变化。</p>
        </div>
        <a class="btn primary" href="#sim">去训练</a>
      </div>
      <div class="plan-list">
        ${data.plan.map(item => `
          <article class="plan-card">
            <span>Day ${item.day}</span>
            <h3>${item.stage}：${item.topic}</h3>
            <ul>${item.tasks.map(t => `<li>${t}</li>`).join("")}</ul>
          </article>
        `).join("")}
      </div>
    </div>
  `;
}


function loadQuestionBank(){
  const mode = $("#bankMode")?.value || "all";
  const target = $("#bankTarget")?.value || "全部";
  const search = $("#bankSearch")?.value || "";
  const list = filterQuestions({ mode, target, search }).map(publicQuestion);
  $("#bankCount").textContent = `当前显示 ${list.length} 道题；总题库 ${QUESTIONS.length} 道。`;
  $("#questionList").innerHTML = list.map(q => cardForQuestion(q)).join("") || `<div class="card">没有匹配题目。</div>`;
}
function cardForQuestion(q){
  return `<article class="card">
    <div class="tag-row"><span class="tag">${q.label}</span><span class="tag">${q.target}</span><span class="tag">${q.type}</span><span class="tag">${q.difficulty}</span></div>
    <h3>${q.question}</h3><p class="muted">角色：${q.role}</p>
    <div class="card-actions">
      <button class="btn ghost" type="button" data-action="fav" data-id="${q.id}">收藏</button>
      <button class="btn ghost" type="button" data-action="wrong" data-id="${q.id}">加入错题</button>
      <button class="btn primary" type="button" data-action="practice" data-id="${q.id}">练这道题</button>
    </div>
  </article>`;
}
document.addEventListener("click", e => {
  const btn = e.target.closest("[data-action]");
  if(!btn) return;
  const id = btn.dataset.id, action = btn.dataset.action;
  if(action === "fav") addQuestionTo("favorites", id, true);
  if(action === "wrong") addQuestionTo("wrongs", id, true);
  if(action === "practice"){
    const q = findQuestion(id);
    if(q){ sim = { questions:[publicQuestion(q)], index:0, answers:[], mode:q.mode }; location.hash="#sim"; setTimeout(renderQuestion, 50); startTimer(); }
  }
});

function loadFavorites(){
  if(!currentUser){ $("#favList").innerHTML = `<div class="card">请先登录后查看收藏题和错题本。</div>`; return; }
  $("#showFavBtn").classList.toggle("primary", favMode === "favorites");
  $("#showFavBtn").classList.toggle("ghost", favMode !== "favorites");
  $("#showWrongBtn").classList.toggle("primary", favMode === "wrongs");
  $("#showWrongBtn").classList.toggle("ghost", favMode !== "wrongs");
  const db = getDB();
  const rows = (db[favMode] || []).filter(x => x.userId === currentUser.id).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  const list = rows.map(x => findQuestion(x.questionId)).filter(Boolean).map(publicQuestion);
  $("#favList").innerHTML = list.map(q => cardForQuestion(q)).join("") || `<div class="card">${favMode === "favorites" ? "暂无收藏题。" : "暂无错题。"}</div>`;
}

function loadReports(){
  if(!currentUser){ $("#reportList").innerHTML = `<div class="card">请先登录后查看个人报告。</div>`; return; }
  const db = getDB();
  const reports = db.reports.filter(r => r.userId === currentUser.id).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
  $("#reportList").innerHTML = reports.map(r => `<article class="card">
    <h3>${r.title}｜${r.summary?.avg || "-"} 分</h3>
    <p class="muted">类型：${modeLabel(r.mode)}｜答题数：${r.summary?.answered || 0}｜用时：${formatTime(r.summary?.seconds || 0)}｜时间：${new Date(r.createdAt).toLocaleString()}</p>
    <div class="pill-row">${Object.entries(r.summary?.dimensions || {}).map(([k,v])=>`<span class="tag">${k} ${v}</span>`).join("")}</div>
  </article>`).join("") || `<div class="card">暂无报告。</div>`;
}

function loadCalendar(){
  const db = getDB();
  const days = [];
  for(let i=29;i>=0;i--){ const d=new Date(); d.setDate(d.getDate()-i); days.push(todayKey(d)); }
  const mine = currentUser ? db.daily.filter(d=>d.userId===currentUser.id) : [];
  $("#calendarGrid").innerHTML = days.map(day => {
    const item = mine.find(d=>d.date===day);
    const avg = item ? Math.round(item.total/item.count) : 0;
    return `<article class="day-card ${item ? "active-day":""}">
      <time datetime="${day}">${day.slice(5)}</time>
      <p>${item ? `训练 ${item.count} 次<br>平均 ${avg} 分` : "暂无训练"}</p>
    </article>`;
  }).join("");
}

function loadDashboard(){
  if(!currentUser){ $("#dashboardBox").innerHTML = `<div class="card">请先登录后查看数据看板。</div>`; return; }
  const db = getDB();
  const reports = db.reports.filter(r => r.userId === currentUser.id).sort((a,b)=>new Date(a.createdAt)-new Date(b.createdAt));
  const totalSessions = reports.length;
  const totalQuestions = reports.reduce((sum,r)=>sum+(r.summary?.answered || 0),0);
  const avgScore = reports.length ? Math.round(reports.reduce((sum,r)=>sum+(r.summary?.avg || 0),0)/reports.length) : 0;
  const favCount = (db.favorites||[]).filter(x=>x.userId===currentUser.id).length;
  const wrongCount = (db.wrongs||[]).filter(x=>x.userId===currentUser.id).length;

  const latest = reports.slice(-8);
  const trendSvg = makeTrendSvg(latest);
  const radarSvg = makeRadarSvg(reports);
  const typeBars = makeTypeBars(reports);

  $("#dashboardBox").innerHTML = `
    <div class="metric-grid">
      <div class="metric-card"><strong>${totalSessions}</strong><span>报告次数</span></div>
      <div class="metric-card"><strong>${totalQuestions}</strong><span>已答题目</span></div>
      <div class="metric-card"><strong>${avgScore}</strong><span>平均分</span></div>
      <div class="metric-card"><strong>${favCount}/${wrongCount}</strong><span>收藏/错题</span></div>
    </div>
    <div class="chart-grid">
      <section class="chart-card"><h3>平均分趋势</h3>${trendSvg}</section>
      <section class="chart-card"><h3>能力维度雷达图</h3>${radarSvg}</section>
    </div>
    <section class="chart-card" style="margin-top:18px"><h3>训练类型分布</h3>${typeBars}</section>
  `;
}

function makeTrendSvg(reports){
  if(!reports.length) return `<p class="muted">暂无报告，完成训练后将显示趋势。</p>`;
  const w=640,h=260,p=36;
  const scores = reports.map(r=>r.summary?.avg || 0);
  const max = 100, min = 0;
  const pts = scores.map((s,i)=> {
    const x = p + (reports.length===1 ? 0 : i*(w-2*p)/(reports.length-1));
    const y = h-p - (s-min)/(max-min)*(h-2*p);
    return [x,y,s];
  });
  const d = pts.map((pt,i)=>`${i?"L":"M"}${pt[0]},${pt[1]}`).join(" ");
  return `<svg class="svg-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="最近报告平均分趋势图">
    <line x1="${p}" y1="${h-p}" x2="${w-p}" y2="${h-p}" stroke="currentColor" opacity=".25"/>
    <line x1="${p}" y1="${p}" x2="${p}" y2="${h-p}" stroke="currentColor" opacity=".25"/>
    <path class="chart-line" d="${d}"/>
    ${pts.map((pt,i)=>`<circle class="chart-dot" cx="${pt[0]}" cy="${pt[1]}" r="5"><title>第${i+1}次：${pt[2]}分</title></circle>`).join("")}
    <text class="axis-text" x="${p}" y="${p-8}">100</text><text class="axis-text" x="${p}" y="${h-p+18}">0</text>
  </svg>`;
}
function makeRadarSvg(reports){
  if(!reports.length) return `<p class="muted">暂无报告，完成训练后将显示维度雷达图。</p>`;
  const acc={}, count={};
  reports.forEach(r => Object.entries(r.summary?.dimensions || {}).forEach(([k,v]) => { acc[k]=(acc[k]||0)+v; count[k]=(count[k]||0)+1; }));
  let dims = Object.keys(acc).slice(0,6);
  if(!dims.length) return `<p class="muted">报告中暂无维度数据。</p>`;
  const vals = dims.map(k=>Math.round(acc[k]/count[k]));
  const w=360,h=300,cx=180,cy=145,R=100;
  const levels = [25,50,75,100];
  function point(i,val){ const a = -Math.PI/2 + i*2*Math.PI/dims.length; const r=R*val/100; return [cx+Math.cos(a)*r, cy+Math.sin(a)*r]; }
  function poly(val){ return dims.map((_,i)=>point(i,val).join(",")).join(" "); }
  const dataPoly = vals.map((v,i)=>point(i,v).join(",")).join(" ");
  return `<svg class="svg-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="能力维度雷达图">
    ${levels.map(l=>`<polygon class="radar-grid" points="${poly(l)}"/>`).join("")}
    ${dims.map((d,i)=>{ const [x,y]=point(i,115); return `<text class="radar-label" x="${x}" y="${y}" text-anchor="middle">${d}</text>`; }).join("")}
    <polygon class="radar-fill" points="${dataPoly}"/>
    ${vals.map((v,i)=>{ const [x,y]=point(i,v); return `<circle class="chart-dot" cx="${x}" cy="${y}" r="4"><title>${dims[i]}：${v}</title></circle>`; }).join("")}
  </svg>`;
}
function makeTypeBars(reports){
  const map = {};
  reports.forEach(r => map[modeLabel(r.mode)] = (map[modeLabel(r.mode)] || 0) + 1);
  const max = Math.max(1, ...Object.values(map));
  const rows = ["企业面试","考公面试","考研面试","混合训练"].map(k => {
    const v = map[k] || 0;
    return `<div class="dimension"><span>${k}</span><div class="bar"><i style="width:${v/max*100}%"></i></div><b>${v}</b></div>`;
  }).join("");
  return rows;
}

function exportJson(){
  if(!currentUser) return $("#authDialog").showModal();
  const db = getDB();
  const data = db.reports.filter(r=>r.userId===currentUser.id);
  download("interview_reports.json", JSON.stringify(data,null,2), "application/json");
}
function exportCsv(){
  if(!currentUser) return $("#authDialog").showModal();
  const db = getDB();
  const data = db.reports.filter(r=>r.userId===currentUser.id);
  const rows = [["时间","类型","平均分","答题数","用时秒"]];
  data.forEach(r=>rows.push([r.createdAt, modeLabel(r.mode), r.summary?.avg||"", r.summary?.answered||"", r.summary?.seconds||""]));
  download("interview_reports.csv", rows.map(r=>r.map(x=>`"${String(x).replace(/"/g,'""')}"`).join(",")).join("\n"), "text/csv");
}
function download(name, content, type){
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href=url; a.download=name; a.click();
  URL.revokeObjectURL(url);
}

function startTimer(){ stopTimer(); timer.start=Date.now(); timer.seconds=0; timer.id=setInterval(updateTimer,1000); }
function stopTimer(){ if(timer.id) clearInterval(timer.id); timer.id=null; }
function updateTimer(){
  if(timer.start) timer.seconds = Math.floor((Date.now()-timer.start)/1000);
  const el = $("#timerText"); if(el) el.textContent = formatTime(timer.seconds || 0);
}
function formatTime(sec){ const m=String(Math.floor(sec/60)).padStart(2,"0"); const s=String(sec%60).padStart(2,"0"); return `${m}:${s}`; }
function modeLabel(mode){ return { enterprise:"企业面试", public:"考公面试", postgrad:"考研面试", mixed:"混合训练" }[mode] || mode || "未知"; }

function toggleVoiceInput(){
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SpeechRecognition){ alert("当前浏览器不支持 Web Speech API。建议使用 Chrome 或 Edge 浏览器，并在 HTTPS 环境下使用。"); return; }
  if(!recognition){
    recognition = new SpeechRecognition();
    recognition.lang = "zh-CN";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = event => {
      let finalText = "", interim = "";
      for(let i = event.resultIndex; i < event.results.length; i++){
        const text = event.results[i][0].transcript;
        if(event.results[i].isFinal) finalText += text;
        else interim += text;
      }
      if(finalText) $("#answerInput").value += finalText + " ";
      $("#voiceBtn").textContent = interim ? `识别中：${interim.slice(0,8)}...` : "正在听";
    };
    recognition.onerror = e => { isListening=false; $("#voiceBtn").textContent="开始语音输入"; alert("语音识别出错：" + e.error); };
    recognition.onend = () => { isListening=false; $("#voiceBtn").textContent="开始语音输入"; };
  }
  if(isListening){ recognition.stop(); isListening=false; $("#voiceBtn").textContent="开始语音输入"; }
  else { recognition.start(); isListening=true; $("#voiceBtn").textContent="正在听"; }
}

init();
