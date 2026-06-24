// ───── Data Layer (localStorage) ─────

const DB = {
  TABLES: {
    orgUnits: 'kb_org_units',
    users: 'kb_users',
    competencies: 'kb_competencies',
    tests: 'kb_tests',
    questions: 'kb_questions',
    questionOptions: 'kb_question_options',
    testAssignments: 'kb_test_assignments',
    testAttempts: 'kb_test_attempts',
    answerRecords: 'kb_answer_records',
    competencyResults: 'kb_comp_results',
    learningResources: 'kb_resources',
    settings: 'kb_settings',
  },

  getTable(name) {
    return JSON.parse(localStorage.getItem(this.TABLES[name]) || '[]');
  },
  setTable(name, data) {
    localStorage.setItem(this.TABLES[name], JSON.stringify(data));
  },
  getSettings() {
    return JSON.parse(localStorage.getItem(this.TABLES.settings) || '{"dev_threshold":60,"crit_threshold":50}');
  },
  setSettings(obj) {
    localStorage.setItem(this.TABLES.settings, JSON.stringify(obj));
  },

  insert(tableName, record) {
    const rows = this.getTable(tableName);
    const maxId = rows.length ? Math.max(...rows.map(r => r.id)) : 0;
    const row = { ...record, id: maxId + 1, created_at: new Date().toISOString() };
    rows.push(row);
    this.setTable(tableName, rows);
    return row;
  },

  update(tableName, id, updates) {
    const rows = this.getTable(tableName);
    const i = rows.findIndex(r => r.id === id);
    if (i === -1) return null;
    rows[i] = { ...rows[i], ...updates, updated_at: new Date().toISOString() };
    this.setTable(tableName, rows);
    return rows[i];
  },

  delete(tableName, id) {
    const rows = this.getTable(tableName).filter(r => r.id !== id);
    this.setTable(tableName, rows);
  },

  find(tableName, pred) {
    return this.getTable(tableName).filter(pred);
  },

  findOne(tableName, pred) {
    return this.getTable(tableName).find(pred) || null;
  },

  // Get all org_unit IDs in a subtree rooted at rootId (inclusive)
  getDescendantIds(rootId) {
    const all = this.getTable('orgUnits');
    const result = new Set([rootId]);
    const queue = [rootId];
    while (queue.length) {
      const cur = queue.shift();
      all.filter(u => u.parent_id === cur).forEach(u => {
        if (!result.has(u.id)) { result.add(u.id); queue.push(u.id); }
      });
    }
    return [...result];
  },

  init() {
    if (localStorage.getItem('kb_initialized_v3')) return;
    localStorage.clear();

    // ── Org Units ──
    this.setTable('orgUnits', [
      { id:1, parent_id:null, name:'Алматы',                      type:'city',       code:'ALA',      is_active:true },
      { id:2, parent_id:null, name:'Астана',                       type:'city',       code:'AST',      is_active:true },
      { id:3, parent_id:1,    name:'Филиал Алматы КБ',             type:'branch',     code:'ALA-KB',   is_active:true },
      { id:4, parent_id:2,    name:'Филиал Астана КБ',             type:'branch',     code:'AST-KB',   is_active:true },
      { id:5, parent_id:3,    name:'Отдел продаж СМБ (Алматы)',    type:'department', code:'ALA-SMB',  is_active:true },
      { id:6, parent_id:3,    name:'Отдел продаж ЕПБ (Алматы)',    type:'department', code:'ALA-EPB',  is_active:true },
      { id:7, parent_id:4,    name:'Отдел продаж КБ (Астана)',     type:'department', code:'AST-SALES',is_active:true },
    ]);

    // ── Users ──
    this.setTable('users', [
      { id:1, full_name:'Айгерим Сейткали',  email:'admin@kb.kz',   role:'admin',          org_unit_id:1, position:'Администратор системы',    is_active:true },
      { id:2, full_name:'Лаура Ахметова',    email:'hr@kb.kz',      role:'hr',             org_unit_id:1, position:'HR / L&D специалист',       is_active:true },
      { id:3, full_name:'Дамир Нурланов',    email:'mgr1@kb.kz',    role:'branch_manager', org_unit_id:3, position:'Руководитель филиала Алматы',is_active:true, managed_unit_id:3 },
      { id:8, full_name:'Серік Байжанов',    email:'mgr2@kb.kz',    role:'branch_manager', org_unit_id:4, position:'Руководитель филиала Астана',is_active:true, managed_unit_id:4 },
      { id:4, full_name:'Асель Жумабаева',   email:'emp1@kb.kz',    role:'employee',       org_unit_id:5, position:'Менеджер КБ',               is_active:true },
      { id:5, full_name:'Бауыржан Қасымов',  email:'emp2@kb.kz',    role:'employee',       org_unit_id:5, position:'Старший менеджер КБ',        is_active:true },
      { id:6, full_name:'Жанна Смагулова',   email:'emp3@kb.kz',    role:'employee',       org_unit_id:6, position:'Менеджер КБ',               is_active:true },
      { id:7, full_name:'Нурлан Сагинтаев',  email:'emp4@kb.kz',    role:'employee',       org_unit_id:7, position:'Менеджер КБ',               is_active:true },
    ]);

    // ── Competencies ──
    this.setTable('competencies', [
      { id:1, name:'Тарифы B2B',         category:'Продукты',   is_active:true },
      { id:2, name:'Облачные сервисы',   category:'Продукты',   is_active:true },
      { id:3, name:'Корпоративная связь',category:'Продукты',   is_active:true },
      { id:4, name:'Техника продаж',     category:'Soft skills',is_active:true },
      { id:5, name:'Кибербезопасность',  category:'Продукты',   is_active:true },
      { id:6, name:'Интернет и сети',    category:'Продукты',   is_active:true },
    ]);

    // ── Learning Resources ──
    this.setTable('learningResources', [
      { id:1, competency_id:1, title:'Тарифный справочник B2B 2026', type:'document', url:'#' },
      { id:2, competency_id:2, title:'Презентация: Облачные сервисы КТ', type:'presentation', url:'#' },
      { id:3, competency_id:4, title:'Курс: SPIN-продажи для B2B', type:'course_link', url:'#' },
      { id:4, competency_id:5, title:'Видео: Основы кибербезопасности', type:'video', url:'#' },
    ]);

    // ── Settings ──
    this.setSettings({ dev_threshold: 60, crit_threshold: 50 });

    // ── Tests ──
    this.setTable('tests', [
      { id:1, title:'Облачные сервисы и тарифы B2B', description:'Знание облачных продуктов и тарифных планов КБ', status:'published', pass_threshold:70, time_limit_min:30, shuffle_questions:true, attempts_allowed:2, created_by:2, created_at:'2026-06-01T00:00:00Z', updated_at:'2026-06-01T00:00:00Z' },
      { id:2, title:'Техника продаж в сегменте КБ',  description:'Навыки продаж и работа с корпоративными клиентами', status:'published', pass_threshold:65, time_limit_min:20, shuffle_questions:false, attempts_allowed:1, created_by:2, created_at:'2026-06-10T00:00:00Z', updated_at:'2026-06-10T00:00:00Z' },
      { id:3, title:'Кибербезопасность для МСБ',     description:'Продукты ИБ для клиентов малого и среднего бизнеса', status:'draft', pass_threshold:70, time_limit_min:null, shuffle_questions:true, attempts_allowed:1, created_by:2, created_at:'2026-06-20T00:00:00Z', updated_at:'2026-06-20T00:00:00Z' },
    ]);

    // ── Questions ──
    this.setTable('questions', [
      // Test 1
      { id:1,  test_id:1, competency_id:2, type:'single_choice', text:'Что такое IaaS?', explanation:'IaaS — Инфраструктура как услуга. Предоставляет виртуальные вычислительные ресурсы.', weight:1, difficulty:'easy', order_index:1, is_active:true },
      { id:2,  test_id:1, competency_id:2, type:'multi_choice',  text:'Какие из перечисленных продуктов относятся к облачным сервисам Казахтелеком?', explanation:'Виртуальный ЦОД, Резервное копирование и VDI — собственные облачные сервисы КТ.', weight:1.5, difficulty:'medium', order_index:2, is_active:true },
      { id:3,  test_id:1, competency_id:1, text:'Какова минимальная скорость интернета в тарифе «Бизнес Лайт»?', type:'single_choice', explanation:'Базовый тариф начинается с 10 Мбит/с.', weight:1, difficulty:'medium', order_index:3, is_active:true },
      { id:4,  test_id:1, competency_id:1, text:'Тариф «Бизнес Про» включает безлимитные звонки внутри корпоративной сети', type:'true_false', explanation:'Верно — безлимитные звонки внутри сети входят в тариф Бизнес Про.', weight:1, difficulty:'easy', order_index:4, is_active:true },
      { id:5,  test_id:1, competency_id:2, text:'Какой уровень SLA предоставляется для Виртуального ЦОД?', type:'single_choice', explanation:'SLA для Виртуального ЦОД составляет 99.9%.', weight:1, difficulty:'hard', order_index:5, is_active:true },
      { id:6,  test_id:1, competency_id:3, text:'Какой протокол используется для корпоративной IP-телефонии?', type:'single_choice', explanation:'SIP (Session Initiation Protocol) — стандартный протокол для IP-телефонии.', weight:1, difficulty:'medium', order_index:6, is_active:true },
      // Test 2
      { id:7,  test_id:2, competency_id:4, text:'Какой метод продаж наиболее эффективен при работе с крупным корпоративным клиентом?', type:'single_choice', explanation:'SPIN-продажи позволяют выявить скрытые потребности и сформировать ценность решения.', weight:1, difficulty:'medium', order_index:1, is_active:true },
      { id:8,  test_id:2, competency_id:4, text:'Какие этапы входят в воронку продаж КБ?', type:'multi_choice', explanation:'Квалификация, Презентация и Закрытие сделки — три ключевых этапа воронки.', weight:1.5, difficulty:'medium', order_index:2, is_active:true },
      { id:9,  test_id:2, competency_id:4, text:'При работе с корпоративным клиентом допустимо обсуждать скидки без согласования с руководством', type:'true_false', explanation:'Неверно — все скидки должны быть согласованы согласно коммерческой политике.', weight:1, difficulty:'easy', order_index:3, is_active:true },
      { id:10, test_id:2, competency_id:4, text:'Что такое «болевые точки» клиента в контексте B2B-продаж?', type:'single_choice', explanation:'Болевые точки — это проблемы и задачи, которые клиент хочет решить с помощью продукта.', weight:1, difficulty:'easy', order_index:4, is_active:true },
    ]);

    // ── Question Options ──
    this.setTable('questionOptions', [
      // Q1
      { id:1,  question_id:1, text:'Программное обеспечение как услуга', is_correct:false, order_index:1 },
      { id:2,  question_id:1, text:'Инфраструктура как услуга',          is_correct:true,  order_index:2 },
      { id:3,  question_id:1, text:'Платформа как услуга',               is_correct:false, order_index:3 },
      { id:4,  question_id:1, text:'Безопасность как услуга',            is_correct:false, order_index:4 },
      // Q2
      { id:5,  question_id:2, text:'Виртуальный ЦОД',                   is_correct:true,  order_index:1 },
      { id:6,  question_id:2, text:'Microsoft Azure (сторонний)',         is_correct:false, order_index:2 },
      { id:7,  question_id:2, text:'Резервное копирование',              is_correct:true,  order_index:3 },
      { id:8,  question_id:2, text:'VDI (виртуальные рабочие места)',    is_correct:true,  order_index:4 },
      // Q3
      { id:9,  question_id:3, text:'1 Мбит/с',   is_correct:false, order_index:1 },
      { id:10, question_id:3, text:'5 Мбит/с',   is_correct:false, order_index:2 },
      { id:11, question_id:3, text:'10 Мбит/с',  is_correct:true,  order_index:3 },
      { id:12, question_id:3, text:'100 Мбит/с', is_correct:false, order_index:4 },
      // Q4 (true_false)
      { id:13, question_id:4, text:'Верно',   is_correct:true,  order_index:1 },
      { id:14, question_id:4, text:'Неверно', is_correct:false, order_index:2 },
      // Q5
      { id:15, question_id:5, text:'95%',   is_correct:false, order_index:1 },
      { id:16, question_id:5, text:'99%',   is_correct:false, order_index:2 },
      { id:17, question_id:5, text:'99.9%', is_correct:true,  order_index:3 },
      { id:18, question_id:5, text:'100%',  is_correct:false, order_index:4 },
      // Q6
      { id:19, question_id:6, text:'HTTP',  is_correct:false, order_index:1 },
      { id:20, question_id:6, text:'SIP',   is_correct:true,  order_index:2 },
      { id:21, question_id:6, text:'FTP',   is_correct:false, order_index:3 },
      { id:22, question_id:6, text:'SMTP',  is_correct:false, order_index:4 },
      // Q7
      { id:23, question_id:7, text:'Холодные звонки',   is_correct:false, order_index:1 },
      { id:24, question_id:7, text:'SPIN-продажи',      is_correct:true,  order_index:2 },
      { id:25, question_id:7, text:'Агрессивные продажи',is_correct:false, order_index:3 },
      { id:26, question_id:7, text:'Пассивное ожидание',is_correct:false, order_index:4 },
      // Q8
      { id:27, question_id:8, text:'Квалификация клиента', is_correct:true,  order_index:1 },
      { id:28, question_id:8, text:'Презентация решения',  is_correct:true,  order_index:2 },
      { id:29, question_id:8, text:'Игнорирование возражений', is_correct:false, order_index:3 },
      { id:30, question_id:8, text:'Закрытие сделки',      is_correct:true,  order_index:4 },
      // Q9 (true_false)
      { id:31, question_id:9, text:'Верно',   is_correct:false, order_index:1 },
      { id:32, question_id:9, text:'Неверно', is_correct:true,  order_index:2 },
      // Q10
      { id:33, question_id:10, text:'Возражения клиента против продукта', is_correct:false, order_index:1 },
      { id:34, question_id:10, text:'Проблемы и задачи, которые клиент хочет решить', is_correct:true, order_index:2 },
      { id:35, question_id:10, text:'Скидки, которые клиент хочет получить', is_correct:false, order_index:3 },
      { id:36, question_id:10, text:'Технические требования к продукту',    is_correct:false, order_index:4 },
    ]);

    // ── Test Assignments ──
    this.setTable('testAssignments', [
      { id:1, test_id:1, scope_type:'all',      org_unit_id:null, user_id:null, available_from:'2026-06-01T00:00:00Z', available_until:'2026-07-31T23:59:59Z', created_by:2 },
      { id:2, test_id:2, scope_type:'org_unit', org_unit_id:3,    user_id:null, available_from:'2026-06-10T00:00:00Z', available_until:'2026-07-31T23:59:59Z', created_by:2 },
    ]);

    // ── Pre-seeded Attempts (demo analytics data) ──
    this.setTable('testAttempts', [
      { id:1,  test_id:1, user_id:4, started_at:'2026-06-05T10:00:00Z', finished_at:'2026-06-05T10:25:00Z', status:'completed', total_score_pct:57.14, is_passed:false, attempt_number:1 },
      { id:2,  test_id:1, user_id:5, started_at:'2026-06-06T11:00:00Z', finished_at:'2026-06-06T11:20:00Z', status:'completed', total_score_pct:80.95, is_passed:true,  attempt_number:1 },
      { id:3,  test_id:1, user_id:6, started_at:'2026-06-07T09:00:00Z', finished_at:'2026-06-07T09:30:00Z', status:'completed', total_score_pct:42.86, is_passed:false, attempt_number:1 },
      { id:4,  test_id:1, user_id:7, started_at:'2026-06-08T14:00:00Z', finished_at:'2026-06-08T14:28:00Z', status:'completed', total_score_pct:71.43, is_passed:true,  attempt_number:1 },
      { id:5,  test_id:2, user_id:4, started_at:'2026-06-12T10:00:00Z', finished_at:'2026-06-12T10:18:00Z', status:'completed', total_score_pct:75.00, is_passed:true,  attempt_number:1 },
      { id:6,  test_id:2, user_id:5, started_at:'2026-06-13T11:00:00Z', finished_at:'2026-06-13T11:16:00Z', status:'completed', total_score_pct:45.00, is_passed:false, attempt_number:1 },
      { id:7,  test_id:2, user_id:6, started_at:'2026-06-14T09:00:00Z', finished_at:'2026-06-14T09:14:00Z', status:'completed', total_score_pct:90.00, is_passed:true,  attempt_number:1 },
    ]);

    // ── Pre-seeded Competency Results ──
    this.setTable('competencyResults', [
      // Attempt 1 (user 4, test 1): облако 25%, тарифы 50%, связь 33%
      { id:1,  attempt_id:1, user_id:4, competency_id:2, correct_count:1, total_count:3, score_pct:25.00, is_development_zone:true  },
      { id:2,  attempt_id:1, user_id:4, competency_id:1, correct_count:1, total_count:2, score_pct:50.00, is_development_zone:true  },
      { id:3,  attempt_id:1, user_id:4, competency_id:3, correct_count:0, total_count:1, score_pct:0.00,  is_development_zone:true  },
      // Attempt 2 (user 5, test 1): облако 80%, тарифы 90%, связь 100%
      { id:4,  attempt_id:2, user_id:5, competency_id:2, correct_count:3, total_count:3, score_pct:80.00, is_development_zone:false },
      { id:5,  attempt_id:2, user_id:5, competency_id:1, correct_count:2, total_count:2, score_pct:90.00, is_development_zone:false },
      { id:6,  attempt_id:2, user_id:5, competency_id:3, correct_count:1, total_count:1, score_pct:100.00,is_development_zone:false },
      // Attempt 3 (user 6, test 1): облако 10%, тарифы 45%, связь 0%
      { id:7,  attempt_id:3, user_id:6, competency_id:2, correct_count:0, total_count:3, score_pct:10.00, is_development_zone:true  },
      { id:8,  attempt_id:3, user_id:6, competency_id:1, correct_count:1, total_count:2, score_pct:45.00, is_development_zone:true  },
      { id:9,  attempt_id:3, user_id:6, competency_id:3, correct_count:0, total_count:1, score_pct:0.00,  is_development_zone:true  },
      // Attempt 4 (user 7, test 1): облако 75%, тарифы 70%, связь 100%
      { id:10, attempt_id:4, user_id:7, competency_id:2, correct_count:2, total_count:3, score_pct:75.00, is_development_zone:false },
      { id:11, attempt_id:4, user_id:7, competency_id:1, correct_count:2, total_count:2, score_pct:70.00, is_development_zone:false },
      { id:12, attempt_id:4, user_id:7, competency_id:3, correct_count:1, total_count:1, score_pct:100.00,is_development_zone:false },
      // Attempt 5 (user 4, test 2): продажи 75%
      { id:13, attempt_id:5, user_id:4, competency_id:4, correct_count:3, total_count:4, score_pct:75.00, is_development_zone:false },
      // Attempt 6 (user 5, test 2): продажи 45%
      { id:14, attempt_id:6, user_id:5, competency_id:4, correct_count:2, total_count:4, score_pct:45.00, is_development_zone:true  },
      // Attempt 7 (user 6, test 2): продажи 90%
      { id:15, attempt_id:7, user_id:6, competency_id:4, correct_count:4, total_count:4, score_pct:90.00, is_development_zone:false },
    ]);

    localStorage.setItem('kb_initialized_v3', 'true');
  }
};
