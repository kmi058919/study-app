// 画面の表示と操作。データはこの端末のブラウザ（localStorage）に保存する
(function () {
  'use strict';

  const LEGACY_KEY = 'study-app-v1';   // ログイン機能を入れる前の保存場所
  const PURPOSES = [
    { v: 'high', label: '高校受験', hint: '中学生の方' },
    { v: 'univ', label: '大学受験', hint: '高校生・浪人生の方' },
    { v: 'cert', label: '資格試験', hint: '宅建・簿記・FPなど' },
    { v: 'school', label: '定期テスト・その他', hint: 'ふだんの勉強に' },
  ];
  const JOBS = ['中学生', '高校生', '大学生・専門学校生', '社会人', 'その他'];
  const SUBJECTS = ['国語', '数学', '英語', '理科', '社会', 'その他'];
  const UNITS = ['ページ', '問', '単語', '回'];

  const ICON = {
    check: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>',
    compass: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/><circle cx="12" cy="12" r="10"/></svg>',
    flame: '<svg aria-hidden="true" viewBox="0 0 24 24" style="width:16px;height:16px;color:#C2410C"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
    alert: '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>',
    plus: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h14"/><path d="M12 5v14"/></svg>',
    feet: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/></svg>',
    pin: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>',
    pinSmall: '<svg aria-hidden="true" class="pin-mark" viewBox="0 0 24 24"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>',
    trash: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>',
    swipe: '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/></svg>',
  };

  // ---- 保存と読み込み ----
  let storeKey = LEGACY_KEY;
  let state = null;
  function blank() { return { version: 1, profile: null, settings: null, materials: [], history: [], plan: null }; }
  function load() {
    try {
      const raw = localStorage.getItem(storeKey);
      if (raw) return JSON.parse(raw);
      // ログインする前に使っていたデータがあれば、最初にログインしたアカウントへ引き継ぐ
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy && storeKey !== LEGACY_KEY) {
        localStorage.setItem(storeKey, legacy);
        localStorage.removeItem(LEGACY_KEY);
        return JSON.parse(legacy);
      }
    } catch (e) { /* 読めないときは新しく始める */ }
    return blank();
  }
  function save() {
    if (!state) return;
    try { localStorage.setItem(storeKey, JSON.stringify(state)); } catch (e) { /* 容量不足などは無視 */ }
  }

  const ui = { tab: 'today', editing: null, user: null };
  const view = document.getElementById('view');
  const tabs = document.getElementById('tabs');

  function today() { return Plan.ymd(new Date()); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function uid() { return Math.random().toString(36).slice(2, 10); }
  function md(s) { const d = Plan.parseYmd(s); return (d.getMonth() + 1) + '月' + d.getDate() + '日'; }
  function mdw(s) { const d = Plan.parseYmd(s); return md(s) + '(' + '日月火水木金土'[d.getDay()] + ')'; }

  function rangeText(t) {
    const r = t.from === t.to ? String(t.from) : t.from + '〜' + t.to;
    switch (t.unit) {
      case 'ページ': return 'p.' + r;
      case '問': return '第' + r + '問';
      case '単語': return 'No.' + r;
      case '回': return '第' + r + '回';
      default: return r;
    }
  }

  // ---- 今日の計画 ----
  function ensureTodayPlan() {
    if (!state || !state.settings) return;
    const t = today();
    if (state.plan && state.plan.date === t) return;
    const prev = state.plan;
    state.lastPlanHadLeftover = !!(prev && Plan.daysBetween(prev.date, t) === 1 && prev.tasks.some(x => !x.done));
    state.lastPlanDate = prev ? prev.date : null;
    state.plan = Plan.buildToday(t, state.settings, state.materials);
    save();
  }

  // 教材を変えたときは、今日終えた分は残して、残りだけ作り直す
  function rebuildToday() {
    if (!state || !state.settings) return;
    const t = today();
    const old = state.plan && state.plan.date === t ? state.plan : null;
    const doneTasks = old ? old.tasks.filter(x => x.done) : [];
    const doneIds = new Set(doneTasks.map(x => x.materialId));
    const used = doneTasks.reduce((s, x) => s + x.minutes, 0);
    const s2 = Object.assign({}, state.settings, {
      weekdayMin: Math.max(0, state.settings.weekdayMin - used),
      weekendMin: Math.max(0, state.settings.weekendMin - used),
    });
    const fresh = Plan.buildToday(t, s2, state.materials.filter(m => !doneIds.has(m.id)));
    if (Plan.isWeekend(t) ? s2.weekendMin <= 0 : s2.weekdayMin <= 0) fresh.tasks = [];
    fresh.budget = Plan.isWeekend(t) ? state.settings.weekendMin : state.settings.weekdayMin;
    fresh.tasks = fresh.tasks.concat(doneTasks);
    state.plan = fresh;
    save();
  }

  // ---- 画面 ----
  function examWord() {
    const p = state && state.profile ? state.profile.purpose : 'high';
    return p === 'cert' ? '試験' : p === 'school' ? 'テスト' : '入試';
  }

  function render() {
    if (!ui.user) {
      tabs.hidden = true;
      view.innerHTML = renderLogin();
      return;
    }
    ensureTodayPlan();
    if (!state.profile || !state.settings) {
      tabs.hidden = true;
      view.innerHTML = renderSetup();
      return;
    }
    tabs.hidden = false;
    tabs.querySelectorAll('.tab').forEach(b => {
      if (b.dataset.tab === ui.tab) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    if (ui.editing) view.innerHTML = renderMaterialForm(ui.editing);
    else if (ui.tab === 'today') view.innerHTML = renderToday();
    else if (ui.tab === 'materials') view.innerHTML = renderMaterials();
    else if (ui.tab === 'footprints') view.innerHTML = renderFootprints();
    else view.innerHTML = renderSettings();
  }

  function renderLogin() {
    const demo = Auth.mode === 'demo';
    return '<div class="login">' +
      '<img src="icon.svg" alt="" width="72" height="72" class="login-icon">' +
      '<h1>今日やることを、<br>迷わず始めよう。</h1>' +
      '<p class="sub" style="margin:0;font-size:15px;line-height:1.7">手元の教材を登録するだけで、試験日から逆算して毎日の分を決めます。</p>' +
      (Auth.error ? '<div class="warn">' + ICON.alert + '<span>' + esc(Auth.error) + '</span></div>' : '') +
      '<button type="button" class="btn google-btn" data-action="login">' + (demo ? 'お試しではじめる' : 'Googleでログイン') + '</button>' +
      (demo ? '<p class="sub" style="margin:0;line-height:1.7">今はお試しモードです。Googleログインは設定が終わると使えるようになります。</p>'
            : '<p class="sub" style="margin:0;line-height:1.7">ログインすると、利用規約とプライバシーポリシーに同意したものとみなします。</p>') +
      '<a class="link-btn" href="index.html" style="align-self:center;display:inline-flex;align-items:center">サービスの紹介を見る</a>' +
      '</div>';
  }

  function profileFields(pr) {
    pr = pr || { purpose: '', job: '' };
    return '<fieldset class="field choices"><legend>何のために使いますか？</legend>' +
      PURPOSES.map(p => '<label class="choice"><input type="radio" name="purpose" value="' + p.v + '" required' + (pr.purpose === p.v ? ' checked' : '') + '>' +
        '<span class="choice-body"><b>' + p.label + '</b><span>' + p.hint + '</span></span></label>').join('') +
      '</fieldset>' +
      '<div class="field"><label for="job">職業・学年</label><select id="job" name="job" required>' +
      '<option value="">選んでください</option>' +
      JOBS.map(j => '<option' + (pr.job === j ? ' selected' : '') + '>' + j + '</option>').join('') +
      '</select></div>';
  }

  function settingsFields(s) {
    s = s || { examDate: '', weekdayMin: 90, weekendMin: 180, bufferDays: 14 };
    const w = examWord();
    const opts = (val, list) => list.map(v => '<option value="' + v + '"' + (Number(val) === v ? ' selected' : '') + '>' + (v >= 60 ? (v / 60) + '時間' : v + '分') + '</option>').join('');
    const times = [30, 60, 90, 120, 150, 180, 240, 300];
    return '' +
      '<div class="field"><label for="examDate"><span data-word>' + w + '</span>の日</label>' +
      '<input id="examDate" name="examDate" type="date" required value="' + esc(s.examDate) + '" min="' + today() + '"></div>' +
      '<div class="row2">' +
      '<div class="field"><label for="weekdayMin">平日の勉強時間</label><select id="weekdayMin" name="weekdayMin">' + opts(s.weekdayMin, times) + '</select></div>' +
      '<div class="field"><label for="weekendMin">休日の勉強時間</label><select id="weekendMin" name="weekendMin">' + opts(s.weekendMin, times) + '</select></div>' +
      '</div>' +
      '<div class="field"><label for="bufferDays">教材を終える目安</label>' +
      '<select id="bufferDays" name="bufferDays">' +
      [7, 14, 30, 45].map(v => '<option value="' + v + '"' + (Number(s.bufferDays) === v ? ' selected' : '') + '>' + w + 'の' + v + '日前まで</option>').join('') +
      '</select><span class="hint">残りの日は過去問や総復習に使います</span></div>';
  }

  function renderSetup() {
    const name = ui.user && ui.user.name && ui.user.uid !== 'guest' ? ui.user.name + 'さん、' : '';
    return '' +
      '<h1>' + esc(name) + 'はじめまして</h1>' +
      '<p class="sub" style="margin:0;font-size:15px;line-height:1.7">あなたに合わせて計画を作るために、少しだけ教えてください。</p>' +
      '<form data-form="setup" class="card" style="padding:18px">' + profileFields(state.profile) + settingsFields(state.settings) +
      '<button type="submit" class="btn">はじめる</button></form>';
  }

  function renderToday() {
    const p = state.plan;
    const fp = Plan.footprints(state, p.date);
    const tasks = p.tasks.filter(t => !t.done).concat(p.tasks.filter(t => t.done));
    const doneCount = p.tasks.filter(t => t.done).length;
    const leftMin = p.tasks.filter(t => !t.done).reduce((s, t) => s + t.minutes, 0);
    const pct = p.tasks.length ? Math.round(doneCount / p.tasks.length * 100) : 0;
    const toExam = Plan.daysBetween(p.date, state.settings.examDate);

    let main = '<div class="head"><div><span class="sub">' + mdw(p.date) + '</span><h1>今日やること</h1></div>' +
      (fp.streak > 0 ? '<span class="pill">' + ICON.flame + fp.streak + '日連続</span>' : '') + '</div>';

    main += '<div class="card say"><span class="face">' + ICON.compass + '</span><p>' + esc(Plan.message(state, p.date)) + '</p></div>';

    if (!state.materials.length) {
      main += '<div class="card empty">まだ教材がありません。<br>塾のテキストや学校のワークを登録しましょう。<br><br>' +
        '<button type="button" class="btn" data-action="new-material">' + ICON.plus + '教材を登録する</button></div>';
      return main;
    }

    main += '<div class="progress"><div class="row"><span>' + doneCount + ' / ' + p.tasks.length + ' 完了</span><span>残り 約' + leftMin + '分</span></div>' +
      '<div class="bar" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="今日の進み具合"><span style="width:' + pct + '%"></span></div></div>';

    if (p.overloaded) {
      main += '<div class="warn">' + ICON.alert + '<span>全部の教材を間に合わせるには、1日 約' + p.needMinutes + '分が必要です（今の設定は' + p.budget + '分）。急ぐものから出しています。</span></div>';
    }

    if (!tasks.length) {
      main += '<div class="card empty">今日の分はありません。ゆっくり休もう。</div>';
    } else {
      main += '<ul class="tasks">' + tasks.map(t => {
        const m = state.materials.find(x => x.id === t.materialId);
        const pin = m && m.pinned ? ICON.pinSmall : '';
        return '<li class="task' + (t.done ? ' done' : '') + '">' +
          '<button type="button" class="check" data-action="toggle" data-id="' + esc(t.id) + '" aria-pressed="' + t.done + '" aria-label="' + esc(t.name + ' ' + rangeText(t)) + (t.done ? ' 完了を取り消す' : ' 完了にする') + '">' +
          '<span class="ring">' + (t.done ? ICON.check : '') + '</span></button>' +
          '<div class="body"><span class="what">' + pin + esc(t.subject + '・' + t.name) + '</span><span class="range">' + esc(rangeText(t)) + '</span></div>' +
          '<span class="min">' + (t.done ? '完了' : t.minutes + '分') + '</span></li>';
      }).join('') + '</ul>';
    }

    const planned = p.tasks.reduce((s, t) => s + t.minutes, 0);
    let side = '<div class="mini-stats">' +
      '<div class="card"><span class="k">' + examWord() + 'まで</span><span class="v">' + Math.max(0, toExam) + '日</span></div>' +
      '<div class="card"><span class="k">今日の予定 / 使える時間</span><span class="v">約' + planned + '分 / ' + p.budget + '分</span></div></div>';
    side += '<section class="card side-week" style="flex-direction:column;gap:10px"><h2>この7日間</h2>' + weekChart(fp) + '</section>';

    return '<div class="today-grid"><div class="col">' + main + '</div><aside class="col" aria-label="まとめ">' + side + '</aside></div>';
  }

  function weekChart(fp) {
    const max = Math.max(1, ...fp.week.map(w => w.count));
    return '<div class="week" role="img" aria-label="直近7日に終えたタスクの数 ' + fp.week.map(w => md(w.date) + ' ' + w.count).join('、') + '">' +
      fp.week.map(w => '<span class="' + (w.count ? '' : 'zero') + '" style="height:' + Math.max(6, Math.round(w.count / max * 100)) + '%"></span>').join('') + '</div>' +
      '<div class="week-labels" aria-hidden="true">' + fp.week.map((w, i) => '<span>' + (i === 6 ? '今日' : '日月火水木金土'[Plan.parseYmd(w.date).getDay()]) + '</span>').join('') + '</div>';
  }

  function renderMaterials() {
    // ピン止めした教材を上に
    const byPin = (a, b) => (!!b.pinned - !!a.pinned);
    const active = state.materials.filter(m => !m.paused).sort(byPin);
    const paused = state.materials.filter(m => m.paused).sort(byPin);
    const card = m => {
      const total = Plan.totalUnits(m);
      const rem = Plan.remainingUnits(m);
      const pct = total ? Math.round(m.done / total * 100) : 0;
      const dl = Plan.deadlineFor(m, state.settings);
      const days = Math.max(1, Plan.daysBetween(today(), dl) + 1);
      const perDay = Math.ceil(rem / days);
      const meta = rem === 0 ? 'やりきりました'
        : m.paused ? '今は後回し・計画に入りません'
        : '残り ' + rem + m.unit + ' ・ 1日 約' + perDay + m.unit + ' ・ ' + md(dl) + 'まで';
      return '<li class="swipe" data-id="' + m.id + '">' +
        '<div class="bg" aria-hidden="true"><span class="pin">' + ICON.pin + (m.pinned ? 'ピンを外す' : 'ピン止め') + '</span><span class="del">' + ICON.trash + '削除</span></div>' +
        '<div class="fg card book' + (m.paused ? ' paused' : '') + (m.pinned ? ' pinned' : '') + '">' +
        '<div class="top"><span class="name">' + (m.pinned ? ICON.pinSmall : '') + esc(m.name) + '</span>' +
        '<span style="display:flex;align-items:center;gap:8px"><span class="pct">' + pct + '%</span>' +
        '<button type="button" class="icon-btn" data-action="pin" data-id="' + m.id + '" aria-pressed="' + !!m.pinned + '" aria-label="' + esc(m.name) + (m.pinned ? 'のピン止めを外す' : 'をピン止め') + '">' + ICON.pin + '</button></span></div>' +
        '<div class="bar thin"><span style="width:' + pct + '%"></span></div>' +
        '<span class="meta">' + esc(m.subject) + ' ・ ' + esc(meta) + '</span>' +
        '<div class="actions"><button type="button" class="btn ghost small" data-action="edit-material" data-id="' + m.id + '">編集</button>' +
        '<button type="button" class="btn ghost small" data-action="pause" data-id="' + m.id + '">' + (m.paused ? '計画に戻す' : '後回しにする') + '</button></div></div></li>';
    };
    let html = '<div><h1>教材</h1><span class="sub">' + active.length + '冊を使用中' + (paused.length ? '・' + paused.length + '冊は後回し' : '') + '</span></div>';
    html += '<button type="button" class="btn" data-action="new-material">' + ICON.plus + '教材を追加</button>';
    if (!state.materials.length) {
      html += '<div class="card empty">塾のテキスト、学校のワーク、問題集など、<br>手元の教材を登録しましょう。</div>';
      return html;
    }
    html += '<p class="hint-row" style="margin:0">' + ICON.swipe + 'カードを右へスワイプでピン止め、左へスワイプで削除</p>';
    if (active.length) html += '<ul class="books">' + active.map(card).join('') + '</ul>';
    if (paused.length) html += '<span class="section-title">今は後回しにする教材</span><ul class="books">' + paused.map(card).join('') + '</ul>';
    return html;
  }

  function renderMaterialForm(id) {
    const isNew = id === 'new';
    const m = isNew ? { name: '', subject: '数学', unit: 'ページ', start: 1, end: '', minPerUnit: 6, deadline: '' } : state.materials.find(x => x.id === id);
    const sel = (name, list, val) => '<select id="' + name + '" name="' + name + '">' + list.map(v => '<option' + (v === val ? ' selected' : '') + '>' + v + '</option>').join('') + '</select>';
    return '<h1>' + (isNew ? '教材を追加' : '教材を編集') + '</h1>' +
      '<form data-form="material" class="card" style="padding:18px">' +
      '<div class="field"><label for="name">教材の名前</label><input id="name" name="name" required maxlength="40" placeholder="例: 塾テキスト 数学 中2" value="' + esc(m.name) + '"></div>' +
      '<div class="row2"><div class="field"><label for="subject">科目</label>' + sel('subject', SUBJECTS, m.subject) + '</div>' +
      '<div class="field"><label for="unit">数える単位</label>' + sel('unit', UNITS, m.unit) + '</div></div>' +
      '<div class="row2"><div class="field"><label for="start">はじめ</label><input id="start" name="start" type="number" inputmode="numeric" min="1" required value="' + esc(m.start) + '"></div>' +
      '<div class="field"><label for="end">おわり</label><input id="end" name="end" type="number" inputmode="numeric" min="1" required placeholder="例: 120" value="' + esc(m.end) + '"></div></div>' +
      '<div class="field"><label for="minPerUnit">1単位にかかる時間（分）</label><input id="minPerUnit" name="minPerUnit" type="number" inputmode="decimal" min="0.5" step="0.5" required value="' + esc(m.minPerUnit) + '"><span class="hint">だいたいでOK。1ページ6分、単語なら1語0.5分など</span></div>' +
      '<div class="field"><label for="deadline">いつまでに終えたいか（空欄なら自動）</label><input id="deadline" name="deadline" type="date" value="' + esc(m.deadline || '') + '"></div>' +
      '<button type="submit" class="btn">' + (isNew ? '追加する' : '保存する') + '</button>' +
      '<button type="button" class="btn ghost" data-action="cancel">やめる</button>' +
      (isNew ? '' : '<button type="button" class="btn danger" data-action="delete-material" data-id="' + m.id + '">この教材を削除</button>') +
      '</form>';
  }

  function renderFootprints() {
    const fp = Plan.footprints(state, today());
    let html = '<h1>足跡</h1>';
    if (!fp.tasksDone) {
      return html + '<div class="card empty">最初のタスクを終えると、<br>ここにあなたの足跡が残ります。</div>';
    }
    const unitLabel = fp.pages ? { n: fp.pages.toLocaleString('ja-JP'), u: 'ページ' } : { n: fp.tasksDone, u: 'タスク' };
    html += '<section class="hero">' + ICON.feet.replace('<svg', '<svg class="deco"') +
      '<p>' + md(fp.firstDay) + 'に歩きはじめてから、<br>あなたはここまで来ました。</p>' +
      '<div class="big"><b>' + unitLabel.n + '</b><span>' + unitLabel.u + '</span></div>' +
      '<div class="grid"><div><span>歩いた日</span><b>' + fp.studyDays + '日</b></div>' +
      '<div><span>終えたタスク</span><b>' + fp.tasksDone + '個</b></div>' +
      '<div><span>やりきった本</span><b>' + fp.finishedBooks + '冊</b></div></div></section>';

    html += '<div class="foot-grid"><section class="card" style="display:flex;flex-direction:column;gap:10px"><h2>この7日間</h2>' + weekChart(fp) + '</section>';

    const finished = state.materials.filter(m => Plan.remainingUnits(m) === 0).map(m => {
      const last = state.history.filter(h => h.materialId === m.id).map(h => h.date).sort().pop();
      return { date: last || today(), text: m.name + 'をやりきった' };
    });
    const steps = [{ date: today(), text: fp.streak > 1 ? fp.streak + '日連続で歩いています' : '今日も一歩進みました' }]
      .concat(finished.sort((a, b) => b.date.localeCompare(a.date)))
      .concat([{ date: fp.firstDay, text: 'ここから歩きはじめた' }]);
    html += '<section class="card"><h2 style="margin-bottom:8px">これまでの道のり</h2><ol class="tasks" style="gap:6px">' +
      steps.map(s => '<li style="display:flex;gap:12px;align-items:baseline"><span class="sub" style="min-width:64px">' + md(s.date) + '</span><span style="font-weight:700;font-size:14px">' + esc(s.text) + '</span></li>').join('') +
      '</ol></section></div>';
    return html;
  }

  function renderSettings() {
    const u = ui.user;
    const demo = Auth.mode === 'demo';
    const avatar = u.photo
      ? '<img src="' + esc(u.photo) + '" alt="" width="48" height="48" class="avatar" referrerpolicy="no-referrer">'
      : '<span class="avatar avatar-empty" aria-hidden="true">' + esc((u.name || 'ゲ').slice(0, 1)) + '</span>';
    return '<h1>マイページ</h1>' +
      '<section class="card account">' + avatar +
      '<div class="who"><b>' + esc(u.name || 'ゲスト') + '</b><span class="sub">' + esc(demo ? 'お試しモード（ログインなし）' : u.email) + '</span></div>' +
      '<button type="button" class="btn ghost small" data-action="logout">ログアウト</button></section>' +
      '<form data-form="setup" class="card" style="padding:18px"><h2>あなたについて・計画の設定</h2>' + profileFields(state.profile) + settingsFields(state.settings) +
      '<button type="submit" class="btn">保存する</button></form>' +
      '<div class="card" style="display:flex;flex-direction:column;gap:10px"><h2>データについて</h2>' +
      '<p class="sub" style="margin:0;line-height:1.7">データは今のところ、この端末のブラウザの中にアカウントごとに分けて保存しています。別の端末との同期は、これからの更新で対応します。</p>' +
      '<button type="button" class="btn danger small" data-action="reset">このアカウントのデータを消す</button></div>';
  }

  // ---- モーダル（確認ダイアログ） ----
  const modal = document.getElementById('modal');
  function openModal(opt) {
    modal.innerHTML = '<form method="dialog" class="modal-box">' +
      '<h2 id="modal-title">' + esc(opt.title) + '</h2>' +
      '<p>' + esc(opt.body) + '</p>' +
      '<div class="modal-actions">' +
      '<button type="submit" value="cancel" class="btn ghost small">' + esc(opt.cancel || 'やめる') + '</button>' +
      '<button type="submit" value="ok" class="btn small' + (opt.danger ? ' danger-solid' : '') + '">' + esc(opt.confirm) + '</button>' +
      '</div></form>';
    modal.setAttribute('aria-labelledby', 'modal-title');
    modal.returnValue = '';
    modal.onclose = () => { if (modal.returnValue === 'ok') opt.onConfirm(); };
    modal.showModal();
    modal.querySelector('[value="cancel"]').focus();
  }
  // 背景をクリックしたら閉じる
  modal.addEventListener('click', e => { if (e.target === modal) modal.close('cancel'); });

  // ---- 教材カードのスワイプ（右: ピン止め / 左: 削除）。マウスのドラッグでも動く ----
  const SWIPE_DONE = 90;   // これ以上動かしたら実行
  let drag = null;
  let suppressClick = false;

  view.addEventListener('pointerdown', e => {
    const fg = e.target.closest('.swipe .fg');
    if (!fg || e.target.closest('button, a, input, select')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag = { fg, li: fg.parentElement, id: fg.parentElement.dataset.id, x: e.clientX, y: e.clientY, dx: 0, active: false, pid: e.pointerId };
  });

  view.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.pid) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.active) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; } // 縦スクロール
      if (Math.abs(dx) < 8) return;
      drag.active = true;
      drag.fg.setPointerCapture(e.pointerId);
      drag.fg.classList.remove('animate');
    }
    drag.dx = Math.max(-140, Math.min(140, dx));
    drag.fg.style.transform = 'translateX(' + drag.dx + 'px)';
    drag.li.classList.toggle('to-pin', drag.dx > 0);
    drag.li.classList.toggle('to-del', drag.dx < 0);
  });

  function endDrag(e) {
    if (!drag || (e && e.pointerId !== drag.pid)) return;
    const d = drag;
    drag = null;
    if (!d.active) return;
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
    d.fg.classList.add('animate');
    if (d.dx >= SWIPE_DONE) {
      d.fg.style.transform = 'translateX(0)';
      setTimeout(() => togglePin(d.id), 160);
    } else if (d.dx <= -SWIPE_DONE) {
      d.fg.style.transform = 'translateX(-110%)';
      setTimeout(() => deleteMaterial(d.id), 200);
    } else {
      d.fg.style.transform = 'translateX(0)';
    }
  }
  view.addEventListener('pointerup', endDrag);
  view.addEventListener('pointercancel', endDrag);
  view.addEventListener('click', e => { if (suppressClick) { e.stopPropagation(); e.preventDefault(); } }, true);

  function togglePin(id) {
    const m = state.materials.find(x => x.id === id);
    if (!m) return;
    m.pinned = !m.pinned;
    rebuildToday();
    render();
    showToast(m.pinned ? '「' + m.name + '」をピン止めしました。優先して出します。' : 'ピン止めを外しました');
  }

  // 削除は確認ダイアログを出さず、すぐ消して「元に戻す」を出す
  let lastDeleted = null;
  function deleteMaterial(id) {
    const i = state.materials.findIndex(x => x.id === id);
    if (i < 0) return;
    lastDeleted = { material: state.materials[i], index: i };
    state.materials.splice(i, 1);
    ui.editing = null;
    rebuildToday();
    render();
    showToast('「' + lastDeleted.material.name + '」を削除しました', '元に戻す', () => {
      if (!lastDeleted) return;
      state.materials.splice(Math.min(lastDeleted.index, state.materials.length), 0, lastDeleted.material);
      lastDeleted = null;
      rebuildToday();
      render();
      showToast('元に戻しました');
    });
  }

  const toast = document.getElementById('toast');
  let toastTimer = null;
  function showToast(text, actionLabel, action) {
    clearTimeout(toastTimer);
    toast.innerHTML = '<span>' + esc(text) + '</span>' + (actionLabel ? '<button type="button">' + esc(actionLabel) + '</button>' : '');
    toast.hidden = false;
    if (actionLabel) {
      toast.querySelector('button').addEventListener('click', () => { toast.hidden = true; action(); }, { once: true });
    }
    toastTimer = setTimeout(() => { toast.hidden = true; }, actionLabel ? 6000 : 2500);
  }

  // ---- 操作 ----
  function readForm(form) { return Object.fromEntries(new FormData(form).entries()); }

  view.addEventListener('submit', e => {
    const form = e.target;
    e.preventDefault();
    const f = readForm(form);
    if (form.dataset.form === 'setup') {
      state.profile = { purpose: f.purpose, job: f.job };
      state.settings = {
        examDate: f.examDate,
        weekdayMin: Number(f.weekdayMin),
        weekendMin: Number(f.weekendMin),
        bufferDays: Number(f.bufferDays),
      };
      const first = !state.plan;
      rebuildToday();
      if (first) ui.tab = 'materials';
      else showToast('保存しました');
    } else if (form.dataset.form === 'material') {
      const start = Math.max(1, parseInt(f.start, 10) || 1);
      const end = Math.max(start, parseInt(f.end, 10) || start);
      const data = {
        name: f.name.trim() || '名前のない教材',
        subject: f.subject,
        unit: f.unit,
        start, end,
        minPerUnit: Math.max(0.5, Number(f.minPerUnit) || 6),
        deadline: f.deadline || '',
      };
      if (ui.editing === 'new') {
        state.materials.push(Object.assign({ id: uid(), done: 0, paused: false, createdAt: today() }, data));
      } else {
        const m = state.materials.find(x => x.id === ui.editing);
        Object.assign(m, data);
        m.done = Math.min(m.done, Plan.totalUnits(m));
      }
      ui.editing = null;
      rebuildToday();
    }
    render();
    view.focus({ preventScroll: true });
  });

  view.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = btn.dataset.id;
    switch (btn.dataset.action) {
      case 'toggle': {
        const t = state.plan.tasks.find(x => x.id === id);
        if (!t) return;
        if (t.done) Plan.undoTask(state, t); else Plan.completeTask(state, t);
        save();
        render();
        const again = view.querySelector('[data-id="' + CSS.escape(id) + '"]');
        if (again) again.focus({ preventScroll: true });
        return;
      }
      case 'new-material': ui.editing = 'new'; ui.tab = 'materials'; break;
      case 'edit-material': ui.editing = id; break;
      case 'cancel': ui.editing = null; break;
      case 'pause': {
        const m = state.materials.find(x => x.id === id);
        m.paused = !m.paused;
        rebuildToday();
        break;
      }
      case 'delete-material': deleteMaterial(id); view.focus({ preventScroll: true }); return;
      case 'pin': togglePin(id); { const b = view.querySelector('[data-action="pin"][data-id="' + CSS.escape(id) + '"]'); if (b) b.focus({ preventScroll: true }); } return;
      case 'login': {
        btn.disabled = true;
        Auth.signIn().catch(() => showToast('ログインできませんでした。もう一度お試しください。')).finally(() => { btn.disabled = false; });
        return;
      }
      case 'logout':
        openModal({ title: 'ログアウトしますか？', body: '次に使うときは、もう一度ログインしてください。データは消えません。', confirm: 'ログアウト', onConfirm: () => Auth.signOut() });
        return;
      case 'reset':
        openModal({
          title: 'データを消しますか？', body: 'このアカウントの教材・計画・足跡がすべて消え、元に戻せません。',
          confirm: '消す', danger: true,
          onConfirm: () => {
            try { localStorage.removeItem(storeKey); } catch (err) { /* noop */ }
            state = blank(); ui.tab = 'today'; ui.editing = null; render();
          },
        });
        return;
    }
    save();
    render();
    view.focus({ preventScroll: true });
  });

  view.addEventListener('change', e => {
    if (e.target.name !== 'purpose') return;
    const w = e.target.value === 'cert' ? '試験' : e.target.value === 'school' ? 'テスト' : '入試';
    view.querySelectorAll('[data-word]').forEach(el => { el.textContent = w; });
    view.querySelectorAll('#bufferDays option').forEach(o => { o.textContent = o.textContent.replace(/^(入試|試験|テスト)/, w); });
  });

  tabs.addEventListener('click', e => {
    const b = e.target.closest('.tab');
    if (!b) return;
    ui.tab = b.dataset.tab;
    ui.editing = null;
    render();
    view.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });

  // 日付が変わったら（アプリを開いたまま翌日になったとき）作り直す
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state && state.plan && state.plan.date !== today()) render();
  });

  // ホーム画面に追加したときのオフライン対応（https で公開したときだけ動く）
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  // 最初の表示: 文字のフォントが読み込まれるまでスケルトンを出しておく（最大1.2秒）
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  const authReady = new Promise(r => {
    if (window.Auth) r(); else window.addEventListener('auth-ready', r, { once: true });
  });
  Promise.all([Promise.race([fontsReady, new Promise(r => setTimeout(r, 1200))]), authReady]).then(() => {
    Auth.onChange(user => {
      ui.user = user;
      ui.editing = null;
      if (user) {
        storeKey = LEGACY_KEY + ':' + user.uid;
        state = load();
        ui.tab = 'today';
      } else {
        state = null;
      }
      render();
    });
  });
})();
