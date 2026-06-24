// ── Helpers ──────────────────────────────────────────────────

const fmt = {
  score(v) { return v == null ? '—' : (+v).toFixed(1) + '%'; },
  date(s)  { if (!s) return '—'; return new Date(s).toLocaleDateString('ru-RU'); },
  dt(s)    { if (!s) return '—'; const d = new Date(s); return d.toLocaleDateString('ru-RU') + ' ' + d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}); },
  initials(name) { return (name||'?').split(' ').slice(0,2).map(w=>w[0]).join('').toUpperCase(); },
  roleName(r) {
    return {employee:'Сотрудник', branch_manager:'Руководитель филиала', hr:'HR / L&D', admin:'Администратор'}[r] || r;
  },
  statusBadge(s) {
    const map = { published:'<span class="badge badge-green">Опубликован</span>', draft:'<span class="badge badge-gray">Черновик</span>', archived:'<span class="badge badge-yellow">Архив</span>' };
    return map[s] || s;
  },
  attemptBadge(s, passed) {
    if (s === 'completed') return passed ? '<span class="badge badge-green">Пройден</span>' : '<span class="badge badge-red">Не пройден</span>';
    if (s === 'in_progress') return '<span class="badge badge-yellow">В процессе</span>';
    return `<span class="badge badge-gray">${s}</span>`;
  },
  scoreClass(v) {
    if (v == null) return '';
    if (v >= 80) return 'score-high';
    if (v >= 60) return 'score-mid';
    if (v >= 50) return 'score-low';
    return 'score-crit';
  },
  heatClass(v) {
    if (v == null) return 'hm-empty';
    if (v >= 75) return 'hm-green';
    if (v >= 60) return 'hm-yellow';
    if (v >= 50) return 'hm-orange';
    return 'hm-red';
  },
  typeName(t) {
    return {single_choice:'Один ответ', multi_choice:'Несколько ответов', true_false:'Верно / Неверно'}[t] || t;
  },
  typeHint(t) {
    return {single_choice:'Выберите один вариант', multi_choice:'Выберите все верные варианты', true_false:'Выберите один вариант'}[t] || '';
  },
  catBadge(cat) {
    return `<span class="badge badge-blue">${cat}</span>`;
  },
  diffBadge(d) {
    const m = { easy:'<span class="badge badge-green">Лёгкий</span>', medium:'<span class="badge badge-yellow">Средний</span>', hard:'<span class="badge badge-red">Сложный</span>' };
    return m[d] || d;
  },
};

// ── State ─────────────────────────────────────────────────────

let currentUser = null;
let currentView = null;
let testSession = null; // { testId, questions, answers:{qId:[optId...]}, current, startedAt, attemptId, timerInterval }

// ── App ──────────────────────────────────────────────────────

const App = {
  init() {
    DB.init();
    this.renderLogin();
  },

  renderLogin() {
    const users = DB.getTable('users').filter(u => u.is_active);
    const list = document.getElementById('userList');
    list.innerHTML = users.map(u => `
      <div class="user-item" onclick="App.login(${u.id})">
        <div class="user-avatar-sm">${fmt.initials(u.full_name)}</div>
        <div>
          <div class="user-item-name">${u.full_name}</div>
          <div class="user-item-sub">${fmt.roleName(u.role)} · ${u.position}</div>
        </div>
      </div>
    `).join('');
  },

  login(userId) {
    currentUser = DB.findOne('users', u => u.id === userId);
    if (!currentUser) return;
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    this.renderSidebar();
    const firstView = this.defaultView();
    this.navigate(firstView);
  },

  logout() {
    currentUser = null;
    document.getElementById('app').classList.add('hidden');
    document.getElementById('loginScreen').classList.remove('hidden');
  },

  defaultView() {
    const r = currentUser.role;
    if (r === 'employee') return 'myTests';
    if (r === 'branch_manager') return 'branchDashboard';
    if (r === 'hr') return 'hrDashboard';
    if (r === 'admin') return 'adminUsers';
    return 'myTests';
  },

  renderSidebar() {
    document.getElementById('sidebarUser').innerHTML = `
      <div class="sidebar-user-name">${currentUser.full_name}</div>
      <div class="sidebar-user-role">${fmt.roleName(currentUser.role)}</div>
    `;
    const r = currentUser.role;
    const nav = [];

    if (['employee','branch_manager','hr','admin'].includes(r)) {
      nav.push({ label:'Мой кабинет', items:[
        { view:'myTests',   icon:'📋', text:'Мои тесты' },
        { view:'myResults', icon:'📊', text:'Мои результаты' },
        { view:'myZones',   icon:'🎯', text:'Зоны развития' },
      ]});
    }
    if (r === 'branch_manager') {
      nav.push({ label:'Филиал', items:[
        { view:'branchDashboard', icon:'🏢', text:'Дашборд филиала' },
        { view:'branchEmployees', icon:'👥', text:'Сотрудники' },
      ]});
    }
    if (['hr','admin'].includes(r)) {
      nav.push({ label:'HR / Аналитика', items:[
        { view:'hrDashboard',  icon:'📈', text:'Дашборд HR' },
        { view:'hrHeatmap',    icon:'🌡️', text:'Тепловая карта' },
        { view:'hrEmployees',  icon:'👥', text:'Сотрудники' },
      ]});
      nav.push({ label:'Управление тестами', items:[
        { view:'testsList', icon:'📝', text:'Тесты' },
        { view:'testNew',   icon:'➕', text:'Создать тест' },
      ]});
    }
    if (r === 'admin') {
      nav.push({ label:'Администрирование', items:[
        { view:'adminUsers',    icon:'👤', text:'Пользователи' },
        { view:'adminOrgUnits', icon:'🏗️', text:'Орг. структура' },
        { view:'adminSettings', icon:'⚙️', text:'Настройки' },
      ]});
    }

    document.getElementById('sidebarNav').innerHTML = nav.map(g => `
      <div class="nav-group-label">${g.label}</div>
      ${g.items.map(i => `<button class="nav-link" id="nav-${i.view}" onclick="App.navigate('${i.view}')"><span class="nav-icon">${i.icon}</span>${i.text}</button>`).join('')}
    `).join('');
  },

  navigate(view, params = {}) {
    currentView = view;
    document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));
    const navEl = document.getElementById(`nav-${view}`);
    if (navEl) navEl.classList.add('active');

    const titles = {
      myTests:'Мои тесты', myResults:'Мои результаты', myZones:'Зоны развития',
      branchDashboard:'Дашборд филиала', branchEmployees:'Сотрудники филиала',
      hrDashboard:'Дашборд HR', hrHeatmap:'Тепловая карта компетенций', hrEmployees:'Все сотрудники',
      testsList:'Управление тестами', testNew:'Новый тест',
      adminUsers:'Пользователи', adminOrgUnits:'Орг. структура', adminSettings:'Настройки',
    };
    document.getElementById('pageTitle').textContent = titles[view] || view;

    const content = document.getElementById('pageContent');
    const renders = {
      myTests:          () => Views.myTests(),
      myResults:        () => Views.myResults(),
      myZones:          () => Views.myZones(),
      branchDashboard:  () => Views.branchDashboard(),
      branchEmployees:  () => Views.branchEmployees(),
      hrDashboard:      () => Views.hrDashboard(),
      hrHeatmap:        () => Views.hrHeatmap(),
      hrEmployees:      () => Views.hrEmployees(),
      testsList:        () => Views.testsList(),
      testNew:          () => Views.testEditor(null),
      testEdit:         () => Views.testEditor(params.id),
      adminUsers:       () => Views.adminUsers(),
      adminOrgUnits:    () => Views.adminOrgUnits(),
      adminSettings:    () => Views.adminSettings(),
    };
    if (renders[view]) {
      content.innerHTML = renders[view]();
      if (typeof window._afterRender === 'function') { window._afterRender(); window._afterRender = null; }
    }
  },
};

// ── Helpers: data queries ─────────────────────────────────────

function getAssignedTests(userId) {
  const user = DB.findOne('users', u => u.id === userId);
  const allAssignments = DB.getTable('testAssignments');
  const allTests = DB.getTable('tests').filter(t => t.status === 'published');
  const now = new Date();

  return allTests.filter(test => {
    return allAssignments.some(a => {
      if (a.test_id !== test.id) return false;
      if (a.available_from && new Date(a.available_from) > now) return false;
      if (a.available_until && new Date(a.available_until) < now) return false;
      if (a.scope_type === 'all') return true;
      if (a.scope_type === 'user') return a.user_id === userId;
      if (a.scope_type === 'org_unit') {
        const ids = DB.getDescendantIds(a.org_unit_id);
        return ids.includes(user.org_unit_id);
      }
      return false;
    });
  });
}

function getUserAttempts(userId, testId) {
  return DB.getTable('testAttempts').filter(a => a.user_id === userId && (!testId || a.test_id === testId) && a.status === 'completed');
}

function getLastAttempt(userId, testId) {
  const atts = getUserAttempts(userId, testId).sort((a,b) => new Date(b.finished_at) - new Date(a.finished_at));
  return atts[0] || null;
}

function canTakeTest(test, userId) {
  const atts = getUserAttempts(userId, test.id);
  return atts.length < (test.attempts_allowed || 1);
}

function getOrgUnitName(id) {
  const u = DB.findOne('orgUnits', o => o.id === id);
  return u ? u.name : '—';
}

function getUserName(id) {
  const u = DB.findOne('users', u => u.id === id);
  return u ? u.full_name : '—';
}

function getBranches() {
  return DB.getTable('orgUnits').filter(u => u.type === 'branch');
}

function getUsersInUnit(rootUnitId) {
  const ids = DB.getDescendantIds(rootUnitId);
  return DB.getTable('users').filter(u => ids.includes(u.org_unit_id) && u.is_active);
}

// ── Scoring ──────────────────────────────────────────────────

function scoreQuestion(question, options, selectedIds) {
  const correctIds = options.filter(o => o.is_correct).map(o => o.id);
  if (question.type === 'single_choice' || question.type === 'true_false') {
    return selectedIds.length === 1 && selectedIds[0] === correctIds[0] ? question.weight : 0;
  }
  if (question.type === 'multi_choice') {
    const selSet = new Set(selectedIds);
    const corSet = new Set(correctIds);
    const allMatch = correctIds.every(id => selSet.has(id)) && selectedIds.every(id => corSet.has(id));
    return allMatch ? question.weight : 0;
  }
  return 0;
}

function calcResults(attemptId, userId, testId, answersMap) {
  const questions = DB.getTable('questions').filter(q => q.test_id === testId && q.is_active);
  const allOptions = DB.getTable('questionOptions');
  const settings = DB.getSettings();
  const devThreshold = settings.dev_threshold || 60;

  let totalWeight = 0, totalScore = 0;
  const compMap = {}; // competency_id -> { weightSum, scoreSum }

  const answerRecords = [];
  questions.forEach(q => {
    const opts = allOptions.filter(o => o.question_id === q.id);
    const selected = answersMap[q.id] || [];
    const awarded = scoreQuestion(q, opts, selected);
    totalWeight += q.weight;
    totalScore += awarded;

    if (!compMap[q.competency_id]) compMap[q.competency_id] = { weightSum:0, scoreSum:0, count:0, correct:0 };
    compMap[q.competency_id].weightSum += q.weight;
    compMap[q.competency_id].scoreSum  += awarded;
    compMap[q.competency_id].count++;
    if (awarded > 0) compMap[q.competency_id].correct++;

    answerRecords.push({ attempt_id:attemptId, question_id:q.id, selected_option_ids:selected, is_correct:awarded > 0, score_awarded:awarded });
  });

  const total_score_pct = totalWeight > 0 ? (totalScore / totalWeight) * 100 : 0;
  const test = DB.findOne('tests', t => t.id === testId);
  const is_passed = total_score_pct >= (test.pass_threshold || 70);

  DB.update('testAttempts', attemptId, { status:'completed', finished_at:new Date().toISOString(), total_score_pct, is_passed });

  answerRecords.forEach(r => DB.insert('answerRecords', r));

  Object.keys(compMap).forEach(cid => {
    const c = compMap[cid];
    const score_pct = c.weightSum > 0 ? (c.scoreSum / c.weightSum) * 100 : 0;
    DB.insert('competencyResults', {
      attempt_id: attemptId, user_id: userId,
      competency_id: +cid,
      correct_count: c.correct, total_count: c.count,
      score_pct, is_development_zone: score_pct < devThreshold,
    });
  });

  return { total_score_pct, is_passed, compMap, devThreshold };
}

// ── Test Taking ───────────────────────────────────────────────

const TestRunner = {
  start(testId) {
    const test = DB.findOne('tests', t => t.id === testId);
    if (!test) return;
    if (!canTakeTest(test, currentUser.id)) {
      alert('Вы исчерпали все попытки для этого теста.');
      return;
    }

    let questions = DB.getTable('questions').filter(q => q.test_id === testId && q.is_active);
    if (test.shuffle_questions) questions = questions.sort(() => Math.random() - .5);

    const prevAttempts = getUserAttempts(currentUser.id, testId);
    const attempt = DB.insert('testAttempts', {
      test_id: testId, user_id: currentUser.id,
      started_at: new Date().toISOString(),
      status: 'in_progress',
      total_score_pct: null, is_passed: null,
      attempt_number: prevAttempts.length + 1,
    });

    testSession = { testId, test, questions, answers:{}, current:0, attemptId: attempt.id, timerSec: test.time_limit_min ? test.time_limit_min * 60 : null };

    document.getElementById('testModal').classList.remove('hidden');
    this.renderQuestion();
    if (testSession.timerSec) this.startTimer();
  },

  startTimer() {
    testSession.timerInterval = setInterval(() => {
      testSession.timerSec--;
      const el = document.getElementById('testTimer');
      if (el) {
        const m = Math.floor(testSession.timerSec / 60);
        const s = testSession.timerSec % 60;
        el.textContent = `${m}:${s.toString().padStart(2,'0')}`;
        if (testSession.timerSec <= 60) el.style.color = 'var(--red)';
      }
      if (testSession.timerSec <= 0) {
        clearInterval(testSession.timerInterval);
        this.finish();
      }
    }, 1000);
  },

  renderQuestion() {
    const { test, questions, current, answers } = testSession;
    const q = questions[current];
    const opts = DB.getTable('questionOptions').filter(o => o.question_id === q.id).sort((a,b) => a.order_index - b.order_index);
    const selected = answers[q.id] || [];
    const isMulti = q.type === 'multi_choice';
    const inputType = isMulti ? 'checkbox' : 'radio';
    const progress = ((current + 1) / questions.length * 100).toFixed(0);
    const timerHtml = testSession.timerSec ? `<span class="test-timer" id="testTimer">${Math.floor(testSession.timerSec/60)}:${(testSession.timerSec%60).toString().padStart(2,'0')}</span>` : '';

    document.getElementById('testContent').innerHTML = `
      <div class="test-box">
        <div class="test-header">
          <div style="flex:1">
            <h3>${test.title}</h3>
            <div style="font-size:12px;color:var(--gray-5);margin-top:2px">Вопрос ${current+1} из ${questions.length}</div>
          </div>
          ${timerHtml}
        </div>
        <div class="test-progress-bar"><div class="test-progress-fill" style="width:${progress}%"></div></div>
        <div class="test-body">
          <div class="question-num">Вопрос ${current+1} / ${questions.length}</div>
          <div class="question-text">${q.text}</div>
          <div class="question-type-hint">${fmt.typeHint(q.type)}</div>
          <div class="options-list">
            ${opts.map(o => `
              <label class="option-item ${selected.includes(o.id) ? 'selected' : ''}" id="opt-label-${o.id}">
                <input type="${inputType}" name="q${q.id}" value="${o.id}"
                  ${selected.includes(o.id) ? 'checked' : ''}
                  onchange="TestRunner.selectOption(${q.id}, ${o.id}, '${inputType}', this)">
                <span class="option-text">${o.text}</span>
              </label>
            `).join('')}
          </div>
        </div>
        <div class="test-footer">
          <span class="test-q-counter">${test.title.length > 30 ? test.title.substring(0,30)+'…' : test.title}</span>
          <div style="display:flex;gap:10px">
            ${current > 0 ? `<button class="btn btn-ghost" onclick="TestRunner.prev()">← Назад</button>` : ''}
            ${current < questions.length - 1
              ? `<button class="btn btn-primary" onclick="TestRunner.next()">Далее →</button>`
              : `<button class="btn btn-success" onclick="TestRunner.finish()">✔ Завершить тест</button>`
            }
          </div>
        </div>
      </div>
    `;
  },

  selectOption(qId, optId, inputType, el) {
    if (!testSession.answers[qId]) testSession.answers[qId] = [];
    if (inputType === 'radio') {
      testSession.answers[qId] = [optId];
      document.querySelectorAll(`input[name="q${qId}"]`).forEach(inp => {
        inp.closest('.option-item').classList.toggle('selected', inp.value == optId);
      });
    } else {
      const idx = testSession.answers[qId].indexOf(optId);
      if (el.checked) { if (idx === -1) testSession.answers[qId].push(optId); }
      else { if (idx !== -1) testSession.answers[qId].splice(idx, 1); }
      el.closest('.option-item').classList.toggle('selected', el.checked);
    }
  },

  next() {
    if (testSession.current < testSession.questions.length - 1) {
      testSession.current++;
      this.renderQuestion();
    }
  },
  prev() {
    if (testSession.current > 0) { testSession.current--; this.renderQuestion(); }
  },

  finish() {
    if (testSession.timerInterval) clearInterval(testSession.timerInterval);
    const result = calcResults(testSession.attemptId, currentUser.id, testSession.testId, testSession.answers);
    this.renderResult(result);
  },

  renderResult(result) {
    const { total_score_pct, is_passed, compMap, devThreshold } = result;
    const competencies = DB.getTable('competencies');
    const compRows = Object.keys(compMap).map(cid => {
      const c = compMap[cid];
      const score = c.weightSum > 0 ? (c.scoreSum / c.weightSum * 100) : 0;
      const comp = competencies.find(x => x.id === +cid);
      const isDev = score < devThreshold;
      return `
        <tr>
          <td>${comp ? comp.name : cid}</td>
          <td class="score-cell ${fmt.scoreClass(score)}">${fmt.score(score)}</td>
          <td>${isDev ? '<span class="badge badge-red">Зона развития</span>' : '<span class="badge badge-green">OK</span>'}</td>
        </tr>`;
    }).join('');

    document.getElementById('testContent').innerHTML = `
      <div class="test-box">
        <div class="test-header"><h3>Результаты теста</h3></div>
        <div class="test-body" style="overflow-y:auto">
          <div class="result-box">
            <div class="result-score-ring ${is_passed ? 'passed' : 'failed'}">
              <div>${fmt.score(total_score_pct)}</div>
              <div class="result-label">${is_passed ? '✔ Пройден' : '✗ Не пройден'}</div>
            </div>
            <p style="color:var(--gray-5);font-size:13px">Проходной балл: ${testSession.test.pass_threshold}%</p>
          </div>
          <div class="result-comp-list">
            <div class="card-header" style="padding:12px 0;border:none;border-bottom:1px solid var(--gray-2);margin-bottom:0">Результаты по компетенциям</div>
            <div class="table-wrap">
              <table><thead><tr><th>Компетенция</th><th>Балл</th><th>Статус</th></tr></thead>
              <tbody>${compRows}</tbody></table>
            </div>
            ${!is_passed ? `<div class="alert alert-warn mt-2">Перейдите в раздел <strong>«Зоны развития»</strong>, чтобы увидеть рекомендованные материалы для подготовки.</div>` : ''}
          </div>
        </div>
        <div class="test-footer" style="justify-content:flex-end">
          <button class="btn btn-primary" onclick="TestRunner.close()">Закрыть</button>
        </div>
      </div>
    `;
    testSession = null;
  },

  close() {
    document.getElementById('testModal').classList.add('hidden');
    App.navigate(currentView || 'myResults');
  },
};

// ── Views ────────────────────────────────────────────────────

const Views = {

  // ── MY TESTS ──
  myTests() {
    const tests = getAssignedTests(currentUser.id);
    if (!tests.length) return `<div class="empty-state"><div class="empty-icon">📋</div><p>Нет назначенных тестов</p></div>`;
    const cards = tests.map(t => {
      const last = getLastAttempt(currentUser.id, t.id);
      const canTake = canTakeTest(t, currentUser.id);
      const attsDone = getUserAttempts(currentUser.id, t.id).length;
      return `
        <div class="test-card">
          <div class="test-card-header">
            <div class="test-card-title">${t.title}</div>
            <div class="test-card-desc">${t.description || ''}</div>
          </div>
          <div class="test-card-meta">
            <div class="test-card-meta-row"><span>Проходной балл</span><span>${t.pass_threshold}%</span></div>
            <div class="test-card-meta-row"><span>Лимит времени</span><span>${t.time_limit_min ? t.time_limit_min + ' мин' : 'Без лимита'}</span></div>
            <div class="test-card-meta-row"><span>Попытки</span><span>${attsDone} / ${t.attempts_allowed}</span></div>
            ${last ? `<div class="test-card-meta-row"><span>Последний результат</span><span class="${fmt.scoreClass(last.total_score_pct)}">${fmt.score(last.total_score_pct)}</span></div>` : ''}
          </div>
          <div class="test-card-footer">
            ${canTake
              ? `<button class="btn btn-primary" onclick="TestRunner.start(${t.id})">▶ Начать тест</button>`
              : `<button class="btn btn-ghost" disabled>Попытки исчерпаны</button>`}
          </div>
        </div>`;
    }).join('');
    return `<div class="test-cards">${cards}</div>`;
  },

  // ── MY RESULTS ──
  myResults() {
    const attempts = DB.getTable('testAttempts')
      .filter(a => a.user_id === currentUser.id && a.status === 'completed')
      .sort((a,b) => new Date(b.finished_at) - new Date(a.finished_at));
    if (!attempts.length) return `<div class="empty-state"><div class="empty-icon">📊</div><p>Нет завершённых тестов</p></div>`;
    const tests = DB.getTable('tests');
    const rows = attempts.map(a => {
      const t = tests.find(x => x.id === a.test_id);
      return `<tr>
        <td>${t ? t.title : '—'}</td>
        <td>${fmt.dt(a.finished_at)}</td>
        <td class="score-cell ${fmt.scoreClass(a.total_score_pct)}">${fmt.score(a.total_score_pct)}</td>
        <td>${fmt.attemptBadge(a.status, a.is_passed)}</td>
        <td>${a.attempt_number}</td>
      </tr>`;
    }).join('');
    return `
      <div class="card">
        <div class="card-header">История попыток</div>
        <div class="table-wrap">
          <table><thead><tr><th>Тест</th><th>Дата</th><th>Балл</th><th>Статус</th><th>Попытка</th></tr></thead>
          <tbody>${rows}</tbody></table>
        </div>
      </div>`;
  },

  // ── MY ZONES ──
  myZones() {
    const settings = DB.getSettings();
    const devT = settings.dev_threshold || 60;
    const devResults = DB.getTable('competencyResults').filter(r => r.user_id === currentUser.id && r.is_development_zone);
    if (!devResults.length) return `
      <div class="empty-state">
        <div class="empty-icon">🎉</div>
        <p>Зон развития не обнаружено</p>
        <div style="color:var(--gray-5);font-size:13px">Все пройденные компетенции выше порога ${devT}%</div>
      </div>`;
    const comps = DB.getTable('competencies');
    const resources = DB.getTable('learningResources');
    const byComp = {};
    devResults.forEach(r => {
      if (!byComp[r.competency_id] || byComp[r.competency_id].score_pct > r.score_pct) byComp[r.competency_id] = r;
    });
    const blocks = Object.keys(byComp).map(cid => {
      const r = byComp[cid];
      const comp = comps.find(c => c.id === +cid);
      const resItems = resources.filter(res => res.competency_id === +cid);
      const typeIcon = { document:'📄', video:'🎬', course_link:'🔗', presentation:'📊' };
      const resHtml = resItems.length ? resItems.map(res => `
        <a href="${res.url}" class="flex-center" style="padding:8px 0;border-bottom:1px solid var(--gray-2);color:var(--gray-8)" target="_blank">
          <span>${typeIcon[res.type] || '📎'}</span> ${res.title}
        </a>`).join('') : `<div style="color:var(--gray-5);font-size:13px;padding:8px 0">Материалы скоро появятся</div>`;
      return `
        <div class="card" style="margin-bottom:16px">
          <div class="card-body">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px">
              <div style="flex:1">
                <div style="font-weight:700;font-size:15px">${comp ? comp.name : cid}</div>
                <div style="font-size:12px;color:var(--gray-5)">${comp ? comp.category : ''}</div>
              </div>
              <div class="score-cell ${fmt.scoreClass(r.score_pct)}" style="font-size:22px">${fmt.score(r.score_pct)}</div>
              <span class="zone-dev">Зона развития</span>
            </div>
            <div style="font-size:13px;font-weight:600;margin-bottom:8px;color:var(--gray-5)">📚 Рекомендованные материалы</div>
            ${resHtml}
          </div>
        </div>`;
    }).join('');
    return `
      <div class="alert alert-info">Зоны развития — компетенции, где ваш балл ниже ${devT}%. Изучите рекомендованные материалы и пройдите тест повторно.</div>
      ${blocks}`;
  },

  // ── BRANCH DASHBOARD ──
  branchDashboard() {
    const rootId = currentUser.managed_unit_id || currentUser.org_unit_id;
    const users = getUsersInUnit(rootId).filter(u => u.role === 'employee');
    const attempts = DB.getTable('testAttempts').filter(a => a.status === 'completed' && users.some(u => u.id === a.user_id));
    const compResults = DB.getTable('competencyResults').filter(r => users.some(u => u.id === r.user_id));
    const devZones = compResults.filter(r => r.is_development_zone).length;
    const totalComp = compResults.length;
    const avgScore = attempts.length ? (attempts.reduce((s,a) => s + (a.total_score_pct||0), 0) / attempts.length).toFixed(1) : null;
    const branch = DB.findOne('orgUnits', u => u.id === rootId);

    return `
      <div class="alert alert-info" style="margin-bottom:20px">Данные показаны только для вашего филиала: <strong>${branch ? branch.name : ''}</strong></div>
      <div class="stats-grid">
        <div class="stat-card blue"><div class="stat-label">Сотрудников</div><div class="stat-value">${users.length}</div></div>
        <div class="stat-card"><div class="stat-label">Попыток</div><div class="stat-value">${attempts.length}</div></div>
        <div class="stat-card ${avgScore && +avgScore >= 70 ? 'green' : 'orange'}"><div class="stat-label">Средний балл</div><div class="stat-value">${avgScore ? avgScore + '%' : '—'}</div></div>
        <div class="stat-card red"><div class="stat-label">Зон развития</div><div class="stat-value">${devZones}</div><div class="stat-sub">из ${totalComp} измерений</div></div>
      </div>
      ${Views._employeeTable(users, 'branch')}`;
  },

  // ── BRANCH EMPLOYEES ──
  branchEmployees() {
    const rootId = currentUser.managed_unit_id || currentUser.org_unit_id;
    const users = getUsersInUnit(rootId).filter(u => u.role === 'employee');
    return Views._employeeTable(users, 'branch');
  },

  _employeeTable(users, context) {
    if (!users.length) return `<div class="empty-state"><div class="empty-icon">👥</div><p>Нет сотрудников</p></div>`;
    const rows = users.map(u => {
      const atts = DB.getTable('testAttempts').filter(a => a.user_id === u.id && a.status === 'completed');
      const avg = atts.length ? (atts.reduce((s,a) => s+(a.total_score_pct||0), 0)/atts.length) : null;
      const devCount = DB.getTable('competencyResults').filter(r => r.user_id === u.id && r.is_development_zone).length;
      return `<tr>
        <td><div style="font-weight:600">${u.full_name}</div><div style="font-size:12px;color:var(--gray-5)">${u.position}</div></td>
        <td>${getOrgUnitName(u.org_unit_id)}</td>
        <td>${atts.length}</td>
        <td class="score-cell ${fmt.scoreClass(avg)}">${avg != null ? fmt.score(avg) : '—'}</td>
        <td>${devCount > 0 ? `<span class="badge badge-red">${devCount} зон</span>` : '<span class="badge badge-green">Нет</span>'}</td>
      </tr>`;
    }).join('');
    return `
      <div class="card">
        <div class="card-header">Сотрудники</div>
        <div class="table-wrap">
          <table><thead><tr><th>Сотрудник</th><th>Подразделение</th><th>Попыток</th><th>Средний балл</th><th>Зоны развития</th></tr></thead>
          <tbody>${rows}</tbody></table>
        </div>
      </div>`;
  },

  // ── HR DASHBOARD ──
  hrDashboard() {
    const allEmployees = DB.getTable('users').filter(u => u.role === 'employee' && u.is_active);
    const allAttempts  = DB.getTable('testAttempts').filter(a => a.status === 'completed');
    const allCompRes   = DB.getTable('competencyResults');
    const settings     = DB.getSettings();
    const critT        = settings.crit_threshold || 50;

    const tested = new Set(allAttempts.map(a => a.user_id));
    const coverage = allEmployees.length ? (tested.size / allEmployees.length * 100).toFixed(0) : 0;
    const avgScore = allAttempts.length ? (allAttempts.reduce((s,a) => s+(a.total_score_pct||0),0)/allAttempts.length) : null;

    const compMap = {};
    allCompRes.forEach(r => {
      if (!compMap[r.competency_id]) compMap[r.competency_id] = { sum:0, cnt:0, devCnt:0 };
      compMap[r.competency_id].sum += r.score_pct;
      compMap[r.competency_id].cnt++;
      if (r.is_development_zone) compMap[r.competency_id].devCnt++;
    });
    const critCount = Object.values(compMap).filter(c => c.cnt > 0 && (c.sum/c.cnt) < critT).length;

    const comps = DB.getTable('competencies');
    const problemRows = Object.keys(compMap)
      .map(cid => ({ cid, avg: compMap[cid].cnt ? compMap[cid].sum/compMap[cid].cnt : null, failRate: compMap[cid].cnt ? compMap[cid].devCnt/compMap[cid].cnt*100 : null }))
      .filter(x => x.avg !== null && x.avg < 70)
      .sort((a,b) => a.avg - b.avg)
      .map(x => {
        const comp = comps.find(c => c.id === +x.cid);
        return `<tr>
          <td><strong>${comp ? comp.name : x.cid}</strong></td>
          <td class="score-cell ${fmt.scoreClass(x.avg)}">${fmt.score(x.avg)}</td>
          <td>${fmt.score(x.failRate)}</td>
          <td>${x.avg < critT ? '<span class="badge badge-red">Критично</span>' : '<span class="badge badge-yellow">Внимание</span>'}</td>
        </tr>`;
      }).join('');

    return `
      <div class="stats-grid">
        <div class="stat-card blue"><div class="stat-label">Сотрудников</div><div class="stat-value">${allEmployees.length}</div></div>
        <div class="stat-card blue"><div class="stat-label">Охват тестированием</div><div class="stat-value">${coverage}%</div><div class="stat-sub">${tested.size} из ${allEmployees.length}</div></div>
        <div class="stat-card ${avgScore && avgScore >= 70 ? 'green' : 'orange'}"><div class="stat-label">Средний балл</div><div class="stat-value">${avgScore ? fmt.score(avgScore) : '—'}</div></div>
        <div class="stat-card red"><div class="stat-label">Критичных зон</div><div class="stat-value">${critCount}</div><div class="stat-sub">порог < ${critT}%</div></div>
      </div>
      <div class="card">
        <div class="card-header">🔴 Проблемные зоны (компетенции ниже 70%)</div>
        ${problemRows ? `<div class="table-wrap"><table>
          <thead><tr><th>Компетенция</th><th>Средний балл</th><th>Доля «зон развития»</th><th>Уровень</th></tr></thead>
          <tbody>${problemRows}</tbody></table></div>` :
          `<div class="card-body" style="color:var(--gray-5)">Нет проблемных зон 🎉</div>`}
      </div>`;
  },

  // ── HR HEATMAP ──
  hrHeatmap() {
    const branches = getBranches();
    const comps    = DB.getTable('competencies').filter(c => c.is_active);
    const users    = DB.getTable('users');
    const allRes   = DB.getTable('competencyResults');

    // For each (competency, branch) pair: avg score
    function cellData(compId, branchId) {
      const branchUserIds = getUsersInUnit(branchId).map(u => u.id);
      const rows = allRes.filter(r => r.competency_id === compId && branchUserIds.includes(r.user_id));
      if (!rows.length) return null;
      return rows.reduce((s,r) => s + r.score_pct, 0) / rows.length;
    }

    const headerCells = branches.map(b => `<th class="text-center">${b.name.replace('Филиал ','')}</th>`).join('');
    const bodyRows = comps.map(comp => {
      const cells = branches.map(b => {
        const v = cellData(comp.id, b.id);
        if (v == null) return `<td class="hm-cell hm-empty">нет данных</td>`;
        return `<td class="hm-cell ${fmt.heatClass(v)}" title="${comp.name} · ${b.name}">${v.toFixed(0)}%</td>`;
      }).join('');
      return `<tr><td class="row-label">${comp.name}<br><span style="font-size:11px;color:var(--gray-5);font-weight:400">${comp.category}</span></td>${cells}</tr>`;
    }).join('');

    return `
      <div class="card">
        <div class="card-header">Тепловая карта: средний балл по компетенциям × филиалам</div>
        <div class="card-body">
          <div class="hm-legend">
            <div class="hm-legend-item"><div class="hm-dot" style="background:#27AE60"></div> 75–100% (хорошо)</div>
            <div class="hm-legend-item"><div class="hm-dot" style="background:#F1C40F"></div> 60–74% (внимание)</div>
            <div class="hm-legend-item"><div class="hm-dot" style="background:#E67E22"></div> 50–59% (зона развития)</div>
            <div class="hm-legend-item"><div class="hm-dot" style="background:#E74C3C"></div> 0–49% (критично)</div>
          </div>
          <div class="heatmap-wrap" style="margin-top:16px">
            <table class="heatmap-table">
              <thead><tr><th></th>${headerCells}</tr></thead>
              <tbody>${bodyRows}</tbody>
            </table>
          </div>
        </div>
      </div>`;
  },

  // ── HR EMPLOYEES ──
  hrEmployees() {
    const employees = DB.getTable('users').filter(u => u.is_active && u.role === 'employee');
    return Views._employeeTable(employees, 'hr');
  },

  // ── TESTS LIST ──
  testsList() {
    const tests = DB.getTable('tests').sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
    if (!tests.length) return `<div class="empty-state"><div class="empty-icon">📝</div><p>Тестов ещё нет</p><button class="btn btn-primary" onclick="App.navigate('testNew')">Создать тест</button></div>`;
    const rows = tests.map(t => `
      <tr>
        <td><strong>${t.title}</strong><br><span style="font-size:12px;color:var(--gray-5)">${t.description || ''}</span></td>
        <td>${fmt.statusBadge(t.status)}</td>
        <td>${t.pass_threshold}%</td>
        <td>${t.time_limit_min ? t.time_limit_min + ' мин' : '∞'}</td>
        <td>${t.attempts_allowed}</td>
        <td>${fmt.date(t.created_at)}</td>
        <td>
          <button class="btn btn-sm btn-outline" onclick="App.navigate('testEdit',{id:${t.id}})">Редактировать</button>
          ${t.status === 'draft' ? `<button class="btn btn-sm btn-success" onclick="Views.publishTest(${t.id})" style="margin-left:6px">Опубликовать</button>` : ''}
        </td>
      </tr>`).join('');
    return `
      <div class="section-header">
        <h3>Все тесты (${tests.length})</h3>
        <button class="btn btn-primary ml-auto" onclick="App.navigate('testNew')">➕ Создать тест</button>
      </div>
      <div class="card">
        <div class="table-wrap">
          <table><thead><tr><th>Тест</th><th>Статус</th><th>Порог</th><th>Время</th><th>Попытки</th><th>Создан</th><th></th></tr></thead>
          <tbody>${rows}</tbody></table>
        </div>
      </div>`;
  },

  publishTest(testId) {
    DB.update('tests', testId, { status: 'published' });
    App.navigate('testsList');
  },

  // ── TEST EDITOR ──
  testEditor(testId) {
    const test = testId ? DB.findOne('tests', t => t.id === testId) : null;
    const questions = testId ? DB.getTable('questions').filter(q => q.test_id === testId && q.is_active) : [];
    const allOpts   = DB.getTable('questionOptions');
    const comps     = DB.getTable('competencies').filter(c => c.is_active);
    const compOpts  = comps.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

    const questionsHtml = questions.map((q,qi) => {
      const opts = allOpts.filter(o => o.question_id === q.id).sort((a,b) => a.order_index - b.order_index);
      const optsHtml = opts.map((o,oi) => `
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
          <input type="checkbox" ${o.is_correct ? 'checked' : ''} id="opt-correct-${o.id}" onchange="Views._toggleCorrect(${o.id}, this.checked)">
          <input class="form-control" value="${o.text}" style="flex:1" id="opt-text-${o.id}" placeholder="Вариант ответа" onchange="Views._saveOptText(${o.id}, this.value)">
        </div>`).join('');
      return `
        <div class="question-editor-item" id="qeditor-${q.id}">
          <div class="question-editor-item-header">
            <span style="font-weight:700;color:var(--gray-5)">В${qi+1}</span>
            <select class="form-control" style="width:180px" onchange="Views._updateQField(${q.id},'type',this.value)">
              <option value="single_choice" ${q.type==='single_choice'?'selected':''}>Один ответ</option>
              <option value="multi_choice"  ${q.type==='multi_choice'?'selected':''}>Несколько</option>
              <option value="true_false"    ${q.type==='true_false'?'selected':''}>Верно/Неверно</option>
            </select>
            <select class="form-control" style="width:200px" onchange="Views._updateQField(${q.id},'competency_id',+this.value)">
              ${comps.map(c => `<option value="${c.id}" ${q.competency_id===c.id?'selected':''}>${c.name}</option>`).join('')}
            </select>
            <button class="btn btn-sm btn-danger" style="margin-left:auto" onclick="Views._deleteQuestion(${q.id})">Удалить</button>
          </div>
          <textarea class="form-control" rows="2" style="margin-bottom:10px" placeholder="Текст вопроса" onchange="Views._updateQField(${q.id},'text',this.value)">${q.text}</textarea>
          <div style="font-size:12px;color:var(--gray-5);margin-bottom:8px">✓ отметьте правильные варианты</div>
          ${optsHtml}
          <button class="btn btn-sm btn-ghost" style="margin-top:6px" onclick="Views._addOption(${q.id})">+ Добавить вариант</button>
        </div>`;
    }).join('');

    window._afterRender = () => {
      const orgs = DB.getTable('orgUnits').filter(u => u.is_active);
      const sel = document.getElementById('assignScopeType');
      const setOrgList = () => {
        const type = sel ? sel.value : 'all';
        const orgSel = document.getElementById('assignOrgUnit');
        if (!orgSel) return;
        if (type === 'org_unit') {
          orgSel.style.display = 'block';
          orgSel.innerHTML = orgs.map(o => `<option value="${o.id}">${o.name} (${o.type})</option>`).join('');
        } else { orgSel.style.display = 'none'; }
      };
      if (sel) { sel.addEventListener('change', setOrgList); setOrgList(); }
    };

    return `
      <div class="grid-2" style="align-items:start">
        <div>
          <div class="card" style="margin-bottom:16px">
            <div class="card-header">${test ? 'Редактирование теста' : 'Новый тест'}</div>
            <div class="card-body">
              <div class="form-group"><label class="form-label">Название</label>
                <input class="form-control" id="testTitle" value="${test ? test.title : ''}" placeholder="Название теста"></div>
              <div class="form-group"><label class="form-label">Описание</label>
                <textarea class="form-control" id="testDesc" rows="2" placeholder="Описание">${test ? (test.description || '') : ''}</textarea></div>
              <div class="form-row">
                <div class="form-group"><label class="form-label">Проходной балл (%)</label>
                  <input class="form-control" type="number" id="testThreshold" value="${test ? test.pass_threshold : 70}" min="0" max="100"></div>
                <div class="form-group"><label class="form-label">Лимит времени (мин)</label>
                  <input class="form-control" type="number" id="testTimeLimit" value="${test && test.time_limit_min ? test.time_limit_min : ''}" placeholder="Без лимита"></div>
              </div>
              <div class="form-row">
                <div class="form-group"><label class="form-label">Попытки</label>
                  <input class="form-control" type="number" id="testAttempts" value="${test ? test.attempts_allowed : 1}" min="1"></div>
                <div class="form-group"><label class="form-label">Перемешивать вопросы</label>
                  <select class="form-control" id="testShuffle">
                    <option value="1" ${!test || test.shuffle_questions ? 'selected' : ''}>Да</option>
                    <option value="0" ${test && !test.shuffle_questions ? 'selected' : ''}>Нет</option>
                  </select></div>
              </div>
              <div style="display:flex;gap:10px">
                <button class="btn btn-primary" onclick="Views._saveTest(${testId || 'null'})">💾 Сохранить</button>
                ${test && test.status === 'draft' ? `<button class="btn btn-success" onclick="Views._saveAndPublish(${test.id})">✔ Сохранить и опубликовать</button>` : ''}
              </div>
            </div>
          </div>

          ${testId ? `
          <div class="card" style="margin-bottom:16px">
            <div class="card-header">📤 Назначение теста</div>
            <div class="card-body">
              <div class="form-group"><label class="form-label">Кому назначить</label>
                <select class="form-control" id="assignScopeType">
                  <option value="all">Всем сотрудникам</option>
                  <option value="org_unit">Подразделению / Филиалу</option>
                </select></div>
              <select class="form-control" id="assignOrgUnit" style="display:none;margin-bottom:12px"></select>
              <div class="form-row">
                <div class="form-group"><label class="form-label">Доступно с</label>
                  <input type="date" class="form-control" id="assignFrom" value="${new Date().toISOString().slice(0,10)}"></div>
                <div class="form-group"><label class="form-label">Доступно до</label>
                  <input type="date" class="form-control" id="assignUntil" value="${new Date(Date.now()+30*864e5).toISOString().slice(0,10)}"></div>
              </div>
              <button class="btn btn-outline" onclick="Views._assignTest(${testId})">Назначить</button>
            </div>
          </div>` : ''}
        </div>

        <div>
          ${testId ? `
          <div class="section-header">
            <h3>Вопросы (${questions.length})</h3>
            <button class="btn btn-primary ml-auto" onclick="Views._addQuestion(${testId})">➕ Вопрос</button>
          </div>
          <div id="questionsContainer">${questionsHtml || '<div class="empty-state" style="background:var(--white);border-radius:8px;padding:32px"><div class="empty-icon">❓</div><p>Вопросов пока нет</p></div>'}</div>
          ` : `<div class="card"><div class="card-body" style="color:var(--gray-5);text-align:center;padding:32px">Сначала сохраните тест, чтобы добавить вопросы</div></div>`}
        </div>
      </div>`;
  },

  _saveTest(testId) {
    const title = document.getElementById('testTitle').value.trim();
    if (!title) { alert('Введите название теста'); return; }
    const data = {
      title, description: document.getElementById('testDesc').value.trim(),
      pass_threshold: +document.getElementById('testThreshold').value || 70,
      time_limit_min: +document.getElementById('testTimeLimit').value || null,
      attempts_allowed: +document.getElementById('testAttempts').value || 1,
      shuffle_questions: document.getElementById('testShuffle').value === '1',
      status: 'draft', created_by: currentUser.id,
    };
    if (testId) { DB.update('tests', testId, data); App.navigate('testEdit', { id: testId }); }
    else { const t = DB.insert('tests', data); App.navigate('testEdit', { id: t.id }); }
  },

  _saveAndPublish(testId) {
    Views._saveTest(testId);
    setTimeout(() => { DB.update('tests', testId, { status: 'published' }); App.navigate('testsList'); }, 50);
  },

  _addQuestion(testId) {
    const comps = DB.getTable('competencies').filter(c => c.is_active);
    const q = DB.insert('questions', { test_id:testId, competency_id:comps[0]?.id, type:'single_choice', text:'', explanation:'', weight:1, difficulty:'medium', order_index:99, is_active:true });
    DB.insert('questionOptions', { question_id:q.id, text:'Вариант А', is_correct:true,  order_index:1 });
    DB.insert('questionOptions', { question_id:q.id, text:'Вариант Б', is_correct:false, order_index:2 });
    App.navigate('testEdit', { id: testId });
  },

  _deleteQuestion(qId) {
    if (!confirm('Удалить вопрос?')) return;
    DB.delete('questions', qId);
    DB.getTable('questionOptions').filter(o => o.question_id === qId).forEach(o => DB.delete('questionOptions', o.id));
    const q = DB.findOne('questions', x => x.id === qId) || { test_id: null };
    // Re-render — find test id from remaining questions or from the editor
    const testId = document.querySelector('[id^="qeditor-"]') ? null : null;
    App.navigate('testEdit', { id: Views._currentEditTestId });
  },

  _currentEditTestId: null,

  _updateQField(qId, field, value) {
    DB.update('questions', qId, { [field]: value });
  },

  _toggleCorrect(optId, isCorrect) {
    DB.update('questionOptions', optId, { is_correct: isCorrect });
  },

  _saveOptText(optId, text) {
    DB.update('questionOptions', optId, { text });
  },

  _addOption(qId) {
    const existing = DB.getTable('questionOptions').filter(o => o.question_id === qId);
    DB.insert('questionOptions', { question_id:qId, text:'Новый вариант', is_correct:false, order_index: existing.length + 1 });
    const q = DB.findOne('questions', x => x.id === qId);
    if (q) App.navigate('testEdit', { id: q.test_id });
  },

  _assignTest(testId) {
    const scopeType = document.getElementById('assignScopeType').value;
    const orgEl = document.getElementById('assignOrgUnit');
    const orgUnitId = scopeType === 'org_unit' && orgEl ? +orgEl.value : null;
    const availFrom  = document.getElementById('assignFrom').value;
    const availUntil = document.getElementById('assignUntil').value;
    DB.insert('testAssignments', { test_id:testId, scope_type:scopeType, org_unit_id:orgUnitId, user_id:null, available_from:availFrom+'T00:00:00Z', available_until:availUntil+'T23:59:59Z', created_by:currentUser.id });
    alert('Тест назначен!');
  },

  // ── ADMIN USERS ──
  adminUsers() {
    const users = DB.getTable('users');
    const rows = users.map(u => `
      <tr>
        <td><strong>${u.full_name}</strong></td>
        <td>${u.email}</td>
        <td><span class="badge badge-blue">${fmt.roleName(u.role)}</span></td>
        <td>${u.position || '—'}</td>
        <td>${getOrgUnitName(u.org_unit_id)}</td>
        <td>${u.is_active ? '<span class="badge badge-green">Активен</span>' : '<span class="badge badge-gray">Неактивен</span>'}</td>
        <td><button class="btn btn-sm btn-ghost" onclick="Views._toggleUser(${u.id},${!u.is_active})">${u.is_active ? 'Деакт.' : 'Активир.'}</button></td>
      </tr>`).join('');
    return `
      <div class="card">
        <div class="card-header">Пользователи системы (${users.length})</div>
        <div class="table-wrap">
          <table><thead><tr><th>ФИО</th><th>Email</th><th>Роль</th><th>Должность</th><th>Орг. единица</th><th>Статус</th><th></th></tr></thead>
          <tbody>${rows}</tbody></table>
        </div>
      </div>`;
  },

  _toggleUser(id, newState) {
    DB.update('users', id, { is_active: newState });
    App.navigate('adminUsers');
  },

  // ── ADMIN ORG UNITS ──
  adminOrgUnits() {
    const units = DB.getTable('orgUnits').sort((a,b) => (a.type==='city'?0:a.type==='branch'?1:2) - (b.type==='city'?0:b.type==='branch'?1:2));
    const typeLabel = { city:'Город', branch:'Филиал', department:'Подразделение' };
    const rows = units.map(u => `
      <tr>
        <td>${'&nbsp;&nbsp;&nbsp;'.repeat(u.type==='city'?0:u.type==='branch'?1:2)}<strong>${u.name}</strong></td>
        <td><span class="badge badge-blue">${typeLabel[u.type]}</span></td>
        <td>${u.code || '—'}</td>
        <td>${u.parent_id ? getOrgUnitName(u.parent_id) : '—'}</td>
        <td>${u.is_active ? '<span class="badge badge-green">Активна</span>' : '<span class="badge badge-gray">Неактивна</span>'}</td>
      </tr>`).join('');
    return `
      <div class="card">
        <div class="card-header">Организационная структура</div>
        <div class="table-wrap">
          <table><thead><tr><th>Название</th><th>Тип</th><th>Код</th><th>Родительская ед.</th><th>Статус</th></tr></thead>
          <tbody>${rows}</tbody></table>
        </div>
      </div>`;
  },

  // ── ADMIN SETTINGS ──
  adminSettings() {
    const s = DB.getSettings();
    return `
      <div class="card" style="max-width:480px">
        <div class="card-header">⚙️ Настройки системы</div>
        <div class="card-body">
          <div class="form-group">
            <label class="form-label">Порог «зоны развития» (%)</label>
            <input type="number" class="form-control" id="settingDev" value="${s.dev_threshold}" min="0" max="100">
            <div class="form-hint">Балл ниже этого порога = зона развития сотрудника</div>
          </div>
          <div class="form-group">
            <label class="form-label">Порог «критичной зоны» (%)</label>
            <input type="number" class="form-control" id="settingCrit" value="${s.crit_threshold}" min="0" max="100">
            <div class="form-hint">Балл ниже этого порога = критичная зона на дашборде HR</div>
          </div>
          <button class="btn btn-primary" onclick="Views._saveSettings()">💾 Сохранить</button>
        </div>
      </div>`;
  },

  _saveSettings() {
    const dev  = +document.getElementById('settingDev').value;
    const crit = +document.getElementById('settingCrit').value;
    DB.setSettings({ dev_threshold: dev, crit_threshold: crit });
    alert('Настройки сохранены');
  },
};

// ── Intercept delete question navigation fix ──────────────────

const _origNavigate = App.navigate.bind(App);
App.navigate = function(view, params = {}) {
  if (view === 'testEdit' && params.id) Views._currentEditTestId = params.id;
  _origNavigate(view, params);
};

// ── Boot ──────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => App.init());
