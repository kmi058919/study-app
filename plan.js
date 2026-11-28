// 計画づくりの中心になる処理（画面とは切り離してある）
// ブラウザでは window.Plan、Node ではテスト用に module.exports で使える
(function (root) {
  'use strict';

  const DAY_MS = 24 * 60 * 60 * 1000;
  const MAX_TASKS = 5;

  // ---- 日付の小道具（タイムゾーンのずれを避けるため "YYYY-MM-DD" の文字列で扱う） ----
  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }
  function parseYmd(s) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  function addDays(s, n) {
    const d = parseYmd(s);
    d.setDate(d.getDate() + n);
    return ymd(d);
  }
  function daysBetween(from, to) {
    return Math.round((parseYmd(to) - parseYmd(from)) / DAY_MS);
  }
  function isWeekend(s) {
    const w = parseYmd(s).getDay();
    return w === 0 || w === 6;
  }

  // ---- 教材 ----
  function totalUnits(m) { return Math.max(0, m.end - m.start + 1); }
  function remainingUnits(m) { return Math.max(0, totalUnits(m) - m.done); }

  // 教材の締切。指定がなければ「入試日の◯日前」（最後は過去問や総復習に使うため）
  function deadlineFor(m, settings) {
    if (m.deadline) return m.deadline;
    return addDays(settings.examDate, -(settings.bufferDays ?? 14));
  }

  // 今日をふくめて締切まで何日あるか（最低1日）
  function daysLeft(today, deadline) {
    return Math.max(1, daysBetween(today, deadline) + 1);
  }

  function budgetFor(today, settings) {
    return isWeekend(today) ? settings.weekendMin : settings.weekdayMin;
  }

  // ---- 今日やることを作る ----
  // 残りの量を締切までの日数で割り、1日分を出す。
  // 終わらなかった分は教材の残りに残るので、次の日に自動で配り直される。
  function buildToday(today, settings, materials) {
    const budget = budgetFor(today, settings);

    const candidates = materials
      .filter(m => !m.paused && remainingUnits(m) > 0)
      .map(m => {
        const rem = remainingUnits(m);
        const deadline = deadlineFor(m, settings);
        const overdue = daysBetween(today, deadline) < 0;
        // 締切を過ぎた教材は、1日に詰め込まず入試日までに分けて配る
        const days = daysLeft(today, overdue ? settings.examDate : deadline);
        const amount = Math.min(rem, Math.ceil(rem / days));
        return {
          material: m,
          amount,
          rem,
          load: rem / days,      // 1日あたりに必要な量（大きいほど急ぐ）
          deadline,
          overdue,
        };
      })
      // ピン止め → 締切を過ぎたもの → 1日の負担が大きいもの → 締切が近いもの の順
      .sort((a, b) =>
        (!!b.material.pinned - !!a.material.pinned) ||
        (b.overdue - a.overdue) ||
        (b.load * b.material.minPerUnit - a.load * a.material.minPerUnit) ||
        a.deadline.localeCompare(b.deadline));

    const needMinutes = candidates.reduce((sum, c) => sum + c.amount * c.material.minPerUnit, 0);

    // 時間に余裕がある日は、最大2倍まで先に進めておく（あとで休める余裕になる）
    if (needMinutes > 0 && needMinutes < budget) {
      const factor = Math.min(2, budget / needMinutes);
      for (const c of candidates) {
        c.amount = Math.min(c.rem, Math.max(c.amount, Math.floor(c.amount * factor)));
      }
    }
    // 時間が足りない日は、1冊に偏らないよう全部の教材を同じ割合で減らす
    if (needMinutes > budget && budget > 0) {
      const share = budget / needMinutes;
      for (const c of candidates) {
        c.amount = Math.max(1, Math.floor(c.amount * share));
      }
    }

    const tasks = [];
    let left = budget;
    for (const c of candidates) {
      if (tasks.length >= MAX_TASKS) break;
      const per = c.material.minPerUnit;
      let amount = c.amount;
      if (amount * per > left) {
        // 時間が足りないときは、入る分だけに減らす（10分未満しか残っていなければ入れない）
        if (left < 10 && tasks.length > 0) continue;
        amount = Math.max(1, Math.floor(left / per));
      }
      const from = c.material.start + c.material.done;
      tasks.push({
        id: c.material.id + '@' + today,
        materialId: c.material.id,
        name: c.material.name,
        subject: c.material.subject,
        unit: c.material.unit,
        from,
        to: from + amount - 1,
        amount,
        minutes: Math.round(amount * per),
        done: false,
      });
      left -= amount * per;
      if (left <= 0) break;
    }

    return {
      date: today,
      budget,
      needMinutes: Math.round(needMinutes),
      overloaded: needMinutes > budget * 1.15,
      tasks,
    };
  }

  // ---- 完了・取り消し ----
  function completeTask(state, task) {
    const m = state.materials.find(x => x.id === task.materialId);
    if (!m || task.done) return;
    m.done = Math.min(totalUnits(m), m.done + task.amount);
    task.done = true;
    state.history.push({ date: state.plan.date, materialId: m.id, amount: task.amount, unit: m.unit });
  }

  function undoTask(state, task) {
    const m = state.materials.find(x => x.id === task.materialId);
    if (!m || !task.done) return;
    m.done = Math.max(0, m.done - task.amount);
    task.done = false;
    const i = state.history.findIndex(h => h.date === state.plan.date && h.materialId === m.id && h.amount === task.amount);
    if (i >= 0) state.history.splice(i, 1);
  }

  // ---- 足跡（これまでの集計） ----
  function footprints(state, today) {
    const days = [...new Set(state.history.map(h => h.date))].sort();
    const pages = state.history.filter(h => h.unit === 'ページ').reduce((s, h) => s + h.amount, 0);
    const finishedBooks = state.materials.filter(m => remainingUnits(m) === 0).length;

    // 連続日数: 今日か昨日から、さかのぼって途切れるまで数える
    let streak = 0;
    const set = new Set(days);
    let cursor = set.has(today) ? today : addDays(today, -1);
    while (set.has(cursor)) { streak++; cursor = addDays(cursor, -1); }

    // 直近7日の完了数
    const week = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDays(today, -i);
      week.push({ date: d, count: state.history.filter(h => h.date === d).length });
    }

    return {
      firstDay: days[0] || null,
      studyDays: days.length,
      tasksDone: state.history.length,
      pages,
      finishedBooks,
      streak,
      week,
    };
  }

  // ---- マスコットのひと言（あらかじめ書いたセリフから選ぶ） ----
  function message(state, today) {
    const plan = state.plan;
    const fp = footprints(state, today);
    const left = plan.tasks.filter(t => !t.done).length;
    const toExam = daysBetween(today, state.settings.examDate);

    if (plan.tasks.length === 0) return '教材を登録すると、今日やることを決めるよ。';
    if (left === 0) return '今日の分は全部おわり！おつかれさま。';
    if (state.lastPlanDate && state.lastPlanHadLeftover) return '昨日の残りは、これからの日に組み直しておいたよ。';
    if (plan.overloaded) return '今のペースだと少しきついかも。後回しにする教材を決めてもいいよ。';
    const purpose = state.profile ? state.profile.purpose : 'high';
    const word = purpose === 'cert' ? '試験' : purpose === 'school' ? 'テスト' : '入試';
    if (toExam <= 30 && toExam >= 0) return word + 'まであと' + toExam + '日。今日の' + left + 'つで、また一歩近づくよ。';
    if (fp.streak >= 3) return fp.streak + '日連続で歩いてるね。今日もこの調子で。';
    if (isWeekend(today)) return '休みの日だね。まずは1つ目だけ始めてみよう。';
    return '今日は' + left + 'つだけ。上から順にいこう。';
  }

  const Plan = {
    ymd, parseYmd, addDays, daysBetween, isWeekend,
    totalUnits, remainingUnits, deadlineFor, buildToday,
    completeTask, undoTask, footprints, message,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Plan;
  else root.Plan = Plan;
})(typeof window !== 'undefined' ? window : globalThis);
