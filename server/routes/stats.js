const express = require('express');
const router = express.Router();
const { db } = require('../db');

router.get('/user/:user_id/daily', (req, res) => {
  try {
    const { user_id } = req.params;
    const { date } = req.query;
    const targetDate = date || new Date().toISOString().split('T')[0];

    const result = {
      date: targetDate,
      meals: { total: { calories: 0, protein: 0, carbs: 0, fat: 0 }, by_meal: {} },
      workouts: { duration: 0, calories_burned: 0, exercises: 0 }
    };

    const rows = db.prepare(
      `SELECT meal_type, SUM(calories) as c, SUM(protein) as p, SUM(carbs) as cb, SUM(fat) as f
       FROM meal_records WHERE user_id = ? AND DATE(meal_time) = ? GROUP BY meal_type`
    ).all(user_id, targetDate);

    ['早餐', '午餐', '晚餐', '加餐'].forEach(mt => {
      result.meals.by_meal[mt] = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    });

    rows.forEach(r => {
      if (result.meals.by_meal[r.meal_type]) {
        result.meals.by_meal[r.meal_type] = {
          calories: Math.round(r.c * 10) / 10,
          protein: Math.round(r.p * 10) / 10,
          carbs: Math.round(r.cb * 10) / 10,
          fat: Math.round(r.f * 10) / 10
        };
      }
      result.meals.total.calories += r.c;
      result.meals.total.protein += r.p;
      result.meals.total.carbs += r.cb;
      result.meals.total.fat += r.f;
    });

    Object.keys(result.meals.total).forEach(k => {
      result.meals.total[k] = Math.round(result.meals.total[k] * 10) / 10;
    });

    const row = db.prepare(
      `SELECT COUNT(*) as cnt, COALESCE(SUM(duration),0) as dur, COALESCE(SUM(calories_burned),0) as cal
       FROM workout_logs WHERE user_id = ? AND log_date = ?`
    ).get(user_id, targetDate);

    result.workouts = {
      duration: row.dur,
      calories_burned: Math.round(row.cal * 10) / 10,
      exercises: row.cnt
    };

    const user = db.prepare('SELECT tdee, goal FROM users WHERE id = ?').get(user_id);
    if (user) {
      let budget = user.tdee;
      if (user.goal === '减脂') budget = Math.round(budget * 0.8);
      if (user.goal === '增肌') budget = Math.round(budget * 1.15);
      result.calories_budget = budget;
      result.net_calories = result.meals.total.calories - result.workouts.calories_burned - budget;
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/user/:user_id/weekly', (req, res) => {
  try {
    const { user_id } = req.params;
    const { weeks = 4 } = req.query;

    const today = new Date();
    const endDate = new Date(today);
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - (parseInt(weeks) * 7));

    const fmt = d => d.toISOString().split('T')[0];

    const meals = db.prepare(
      `SELECT DATE(meal_time) as date, SUM(calories) as calories, SUM(protein) as protein,
       SUM(carbs) as carbs, SUM(fat) as fat
       FROM meal_records WHERE user_id = ? AND DATE(meal_time) >= ? AND DATE(meal_time) <= ?
       GROUP BY DATE(meal_time) ORDER BY date ASC`
    ).all(user_id, fmt(startDate), fmt(endDate));

    const workouts = db.prepare(
      `SELECT log_date as date, SUM(duration) as duration, SUM(calories_burned) as calories_burned,
       COUNT(*) as exercises
       FROM workout_logs WHERE user_id = ? AND log_date >= ? AND log_date <= ?
       GROUP BY log_date ORDER BY date ASC`
    ).all(user_id, fmt(startDate), fmt(endDate));

    const weights = db.prepare(
      `SELECT record_date as date, weight FROM weight_records
       WHERE user_id = ? AND record_date >= ? AND record_date <= ?
       ORDER BY date ASC`
    ).all(user_id, fmt(startDate), fmt(endDate));

    const dateMap = {};
    for (let i = 0; i <= parseInt(weeks) * 7; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      const df = fmt(d);
      dateMap[df] = {
        date: df,
        calories: 0, protein: 0, carbs: 0, fat: 0,
        workout_duration: 0, calories_burned: 0, workout_count: 0,
        weight: null
      };
    }

    meals.forEach(m => {
      if (dateMap[m.date]) {
        dateMap[m.date].calories = Math.round(m.calories * 10) / 10;
        dateMap[m.date].protein = Math.round(m.protein * 10) / 10;
        dateMap[m.date].carbs = Math.round(m.carbs * 10) / 10;
        dateMap[m.date].fat = Math.round(m.fat * 10) / 10;
      }
    });

    workouts.forEach(w => {
      if (dateMap[w.date]) {
        dateMap[w.date].workout_duration = w.duration;
        dateMap[w.date].calories_burned = Math.round(w.calories_burned * 10) / 10;
        dateMap[w.date].workout_count = w.exercises;
      }
    });

    weights.forEach(w => {
      if (dateMap[w.date]) dateMap[w.date].weight = w.weight;
    });

    const data = Object.values(dateMap).sort((a, b) => a.date.localeCompare(b.date));

    const summary = {
      avg_calories: 0,
      avg_protein: 0,
      avg_carbs: 0,
      avg_fat: 0,
      total_workout_duration: 0,
      total_calories_burned: 0,
      total_workouts: 0,
      active_days: 0,
      meal_days: 0
    };

    const weekByWeek = {};
    data.forEach(d => {
      if (d.calories > 0) {
        summary.avg_calories += d.calories;
        summary.avg_protein += d.protein;
        summary.avg_carbs += d.carbs;
        summary.avg_fat += d.fat;
        summary.meal_days++;
      }
      if (d.workout_count > 0) {
        summary.total_workout_duration += d.workout_duration;
        summary.total_calories_burned += d.calories_burned;
        summary.total_workouts += d.workout_count;
        summary.active_days++;
      }

      const weekKey = d.date.substring(0, 7);
      if (!weekByWeek[weekKey]) {
        weekByWeek[weekKey] = {
          week: weekKey,
          calories: 0, workouts: 0, duration: 0, burned: 0, days: 0
        };
      }
      weekByWeek[weekKey].calories += d.calories;
      weekByWeek[weekKey].workouts += d.workout_count;
      weekByWeek[weekKey].duration += d.workout_duration;
      weekByWeek[weekKey].burned += d.calories_burned;
      weekByWeek[weekKey].days++;
    });

    if (summary.meal_days > 0) {
      summary.avg_calories = Math.round(summary.avg_calories / summary.meal_days);
      summary.avg_protein = Math.round(summary.avg_protein / summary.meal_days * 10) / 10;
      summary.avg_carbs = Math.round(summary.avg_carbs / summary.meal_days * 10) / 10;
      summary.avg_fat = Math.round(summary.avg_fat / summary.meal_days * 10) / 10;
    }

    Object.values(weekByWeek).forEach(w => {
      if (w.days > 0) w.avg_calories = Math.round(w.calories / w.days);
    });

    res.json({
      daily_data: data,
      summary,
      weekly_data: Object.values(weekByWeek),
      weights,
      start_date: fmt(startDate),
      end_date: fmt(endDate)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/user/:user_id/workout_calendar', (req, res) => {
  try {
    const { user_id } = req.params;
    const { year, month } = req.query;

    const y = year || new Date().getFullYear();
    const m = month || (new Date().getMonth() + 1);

    const startStr = `${y}-${String(m).padStart(2, '0')}-01`;
    const lastDay = new Date(y, m, 0).getDate();
    const endStr = `${y}-${String(m).padStart(2, '0')}-${lastDay}`;

    const rows = db.prepare(
      `SELECT log_date, COUNT(*) as count, SUM(duration) as duration, SUM(calories_burned) as burned
       FROM workout_logs WHERE user_id = ? AND log_date >= ? AND log_date <= ?
       GROUP BY log_date ORDER BY log_date`
    ).all(user_id, startStr, endStr);

    const calendar = {};
    rows.forEach(r => {
      calendar[r.log_date] = {
        completed: true,
        exercises: r.count,
        duration: r.duration,
        calories_burned: Math.round(r.burned * 10) / 10
      };
    });
    res.json({
      year: y,
      month: m,
      first_day: startStr,
      last_day: endStr,
      total_workouts: rows.length,
      total_duration: rows.reduce((s, r) => s + r.duration, 0),
      total_burned: Math.round(rows.reduce((s, r) => s + r.burned, 0) * 10) / 10,
      calendar
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/user/:user_id/nutrient_ratios', (req, res) => {
  try {
    const { user_id } = req.params;
    const { start_date, end_date, date } = req.query;

    let query = `SELECT SUM(protein) as p, SUM(carbs) as c, SUM(fat) as f, SUM(calories) as cal
                 FROM meal_records WHERE user_id = ?`;
    const params = [user_id];

    if (date) {
      query += ' AND DATE(meal_time) = ?';
      params.push(date);
    } else {
      if (start_date) { query += ' AND DATE(meal_time) >= ?'; params.push(start_date); }
      if (end_date) { query += ' AND DATE(meal_time) <= ?'; params.push(end_date); }
    }

    const row = db.prepare(query).get(...params);
    const p = row.p || 0, c = row.c || 0, f = row.f || 0;
    const totalCal = (p * 4 + c * 4 + f * 9) || 1;
    res.json({
      protein_grams: Math.round(p * 10) / 10,
      carbs_grams: Math.round(c * 10) / 10,
      fat_grams: Math.round(f * 10) / 10,
      total_calories: Math.round((row.cal || totalCal) * 10) / 10,
      protein_calories: Math.round(p * 4),
      carbs_calories: Math.round(c * 4),
      fat_calories: Math.round(f * 9),
      protein_percent: Math.round((p * 4 / totalCal) * 100),
      carbs_percent: Math.round((c * 4 / totalCal) * 100),
      fat_percent: Math.round((f * 9 / totalCal) * 100)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/user/:user_id/progress_report', (req, res) => {
  try {
    const { user_id } = req.params;
    const { type = 'week' } = req.query;

    const today = new Date();
    const days = type === 'month' ? 30 : type === 'quarter' ? 90 : 7;
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - days);
    const fmt = d => d.toISOString().split('T')[0];

    const meals = db.prepare(`SELECT DATE(meal_time) as date, SUM(calories) as c, SUM(protein) as p
            FROM meal_records WHERE user_id = ? AND DATE(meal_time) >= ?
            GROUP BY DATE(meal_time) ORDER BY date DESC`
    ).all(user_id, fmt(startDate));

    const workouts = db.prepare(`SELECT log_date as date, COUNT(*) as cnt, SUM(duration) as dur, SUM(calories_burned) as b
            FROM workout_logs WHERE user_id = ? AND log_date >= ?
            GROUP BY log_date ORDER BY date DESC`
    ).all(user_id, fmt(startDate));

    const weights = db.prepare(`SELECT * FROM weight_records WHERE user_id = ? AND record_date >= ? ORDER BY record_date DESC`
    ).all(user_id, fmt(startDate));

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(user_id);

    const report = {
      period_type: type,
      period_days: days,
      start_date: fmt(startDate),
      end_date: fmt(today),
      meals_summary: {
        total_records: meals.length,
        total_calories: meals.reduce((s, r) => s + r.c, 0),
        avg_calories: meals.length ? Math.round(meals.reduce((s, r) => s + r.c, 0) / meals.length) : 0,
        total_protein: Math.round(meals.reduce((s, r) => s + (r.p || 0), 0) * 10) / 10
      },
      workouts_summary: {
        total_sessions: workouts.reduce((s, r) => s + r.cnt, 0),
        active_days: workouts.length,
        total_minutes: workouts.reduce((s, r) => s + r.dur, 0),
        total_burned: Math.round(workouts.reduce((s, r) => s + r.b, 0) * 10) / 10
      },
      weight_summary: null,
      target_progress: null,
      achievements: []
    };

    if (weights.length >= 2) {
      const startW = weights[weights.length - 1].weight;
      const endW = weights[0].weight;
      const change = endW - startW;
      report.weight_summary = {
        start_weight: startW,
        current_weight: endW,
        change: Math.round(change * 10) / 10,
        change_percent: Math.round((change / startW) * 1000) / 10,
        trend: change < -0.1 ? '下降' : change > 0.1 ? '上升' : '稳定'
      };
    } else if (weights.length === 1) {
      report.weight_summary = {
        start_weight: weights[0].weight,
        current_weight: weights[0].weight,
        change: 0,
        change_percent: 0,
        trend: '稳定'
      };
    }

    if (user && weights.length) {
      const currentW = weights[0].weight;
      const initW = weights[weights.length - 1].weight;
      const totalNeeded = initW - user.target_weight;
      const totalLost = initW - currentW;
      const percent = totalNeeded !== 0 ? Math.min(100, Math.max(0, Math.round((totalLost / totalNeeded) * 100))) : 0;

      report.target_progress = {
        goal: user.goal,
        initial_weight: initW,
        current_weight: currentW,
        target_weight: user.target_weight,
        remaining: Math.round((currentW - user.target_weight) * 10) / 10,
        completion_percent: percent
      };

      if (percent >= 25) report.achievements.push({ type: 'progress_25', name: '四分之一达成', icon: '🏅' });
      if (percent >= 50) report.achievements.push({ type: 'progress_50', name: '半程达成', icon: '🥈' });
      if (percent >= 75) report.achievements.push({ type: 'progress_75', name: '即将胜利', icon: '🥉' });
      if (percent >= 100) report.achievements.push({ type: 'progress_100', name: '目标达成!', icon: '🏆' });
    }

    if (workouts.length >= 5) report.achievements.push({ type: 'workout_streak', name: '运动达人', icon: '💪' });
    if (workouts.reduce((s, r) => s + r.dur, 0) >= 300) report.achievements.push({ type: 'duration_master', name: '耐力之星', icon: '🔥' });

    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
