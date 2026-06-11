const express = require('express');
const router = express.Router();
const { db } = require('../db');

function calculateTDEE(user) {
  const { height, weight, age, gender, activity_level } = user;
  
  let bmr;
  if (gender === '男') {
    bmr = 88.362 + (13.397 * weight) + (4.799 * height) - (5.677 * age);
  } else {
    bmr = 447.593 + (9.247 * weight) + (3.098 * height) - (4.330 * age);
  }

  const activityMultipliers = {
    '久坐': 1.2,
    '轻度': 1.375,
    '中度': 1.55,
    '重度': 1.725
  };

  const multiplier = activityMultipliers[activity_level] || 1.2;
  return Math.round(bmr * multiplier);
}

function adjustCaloriesByGoal(tdee, goal) {
  switch (goal) {
    case '减脂': return Math.round(tdee * 0.8);
    case '增肌': return Math.round(tdee * 1.15);
    case '保持健康': return tdee;
    default: return tdee;
  }
}

router.get('/:id?', (req, res) => {
  try {
    const { id } = req.params;
    if (id) {
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
      if (!row) return res.status(404).json({ error: '用户不存在' });
      row.daily_calories_budget = adjustCaloriesByGoal(row.tdee || calculateTDEE(row), row.goal);
      res.json(row);
    } else {
      const rows = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all();
      rows.forEach(r => {
        r.daily_calories_budget = adjustCaloriesByGoal(r.tdee || calculateTDEE(r), r.goal);
      });
      res.json(rows);
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { name, height, weight, age, gender, activity_level, goal, target_weight } = req.body;
    
    if (!height || !weight || !age || !gender || !activity_level || !goal || !target_weight) {
      return res.status(400).json({ error: '请填写所有必填字段' });
    }

    const tdee = calculateTDEE(req.body);

    const insertTransaction = db.transaction((userId) => {
      db.prepare(
        'INSERT INTO weight_records (user_id, weight, record_date) VALUES (?, ?, ?)'
      ).run(userId, weight, new Date().toISOString().split('T')[0]);
    });

    const info = db.prepare(
      `INSERT INTO users (name, height, weight, age, gender, activity_level, goal, target_weight, tdee)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(name || '用户', height, weight, age, gender, activity_level, goal, target_weight, tdee);

    try {
      insertTransaction(info.lastInsertRowid);
    } catch (err2) {
      console.error('保存初始体重记录失败:', err2);
    }

    const dailyBudget = adjustCaloriesByGoal(tdee, goal);
    res.json({
      id: info.lastInsertRowid,
      tdee,
      daily_calories_budget: dailyBudget,
      message: '用户档案创建成功'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { name, height, weight, age, gender, activity_level, goal, target_weight } = req.body;

    const oldUser = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!oldUser) return res.status(404).json({ error: '用户不存在' });

    const newUser = {
      name: name || oldUser.name,
      height: height || oldUser.height,
      weight: weight || oldUser.weight,
      age: age || oldUser.age,
      gender: gender || oldUser.gender,
      activity_level: activity_level || oldUser.activity_level,
      goal: goal || oldUser.goal,
      target_weight: target_weight || oldUser.target_weight
    };

    const tdee = calculateTDEE(newUser);

    db.prepare(
      `UPDATE users SET name = ?, height = ?, weight = ?, age = ?, gender = ?, 
       activity_level = ?, goal = ?, target_weight = ?, tdee = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(newUser.name, newUser.height, newUser.weight, newUser.age, newUser.gender,
      newUser.activity_level, newUser.goal, newUser.target_weight, tdee, id);

    if (weight && weight !== oldUser.weight) {
      const today = new Date().toISOString().split('T')[0];
      db.prepare(
        'INSERT OR IGNORE INTO weight_records (user_id, weight, record_date) VALUES (?, ?, ?)'
      ).run(id, weight, today);
      db.prepare(
        'UPDATE weight_records SET weight = ? WHERE user_id = ? AND record_date = ?'
      ).run(weight, id, today);
    }

    const dailyBudget = adjustCaloriesByGoal(tdee, newUser.goal);
    res.json({
      tdee,
      daily_calories_budget: dailyBudget,
      message: '用户档案更新成功'
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const info = db.prepare('DELETE FROM users WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: '用户不存在' });
    res.json({ message: '用户删除成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/weight-records', (req, res) => {
  try {
    const { id } = req.params;
    const { start_date, end_date } = req.query;
    let query = 'SELECT * FROM weight_records WHERE user_id = ?';
    const params = [id];

    if (start_date) {
      query += ' AND record_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      query += ' AND record_date <= ?';
      params.push(end_date);
    }
    query += ' ORDER BY record_date ASC';

    const rows = db.prepare(query).all(...params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/weight-records', (req, res) => {
  try {
    const { id } = req.params;
    const { weight, record_date } = req.body;

    if (!weight || !record_date) {
      return res.status(400).json({ error: '体重和记录日期不能为空' });
    }

    const info = db.prepare(
      `INSERT INTO weight_records (user_id, weight, record_date) VALUES (?, ?, ?)
       ON CONFLICT(user_id, record_date) DO UPDATE SET weight = excluded.weight`
    ).run(id, weight, record_date);
    res.json({ id: info.lastInsertRowid, message: '体重记录保存成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/progress', (req, res) => {
  try {
    const { id } = req.params;
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!user) return res.status(404).json({ error: '用户不存在' });

    const records = db.prepare('SELECT * FROM weight_records WHERE user_id = ? ORDER BY record_date ASC').all(id);

    const startWeight = records.length > 0 ? records[0].weight : user.weight;
    const currentWeight = records.length > 0 ? records[records.length - 1].weight : user.weight;
    const weightChange = currentWeight - user.target_weight;
    const totalNeeded = startWeight - user.target_weight;
    const totalLost = startWeight - currentWeight;

    let completionPercent = 0;
    if (totalNeeded !== 0) {
      completionPercent = Math.min(100, Math.max(0, Math.round((totalLost / totalNeeded) * 100)));
    }

    let estimatedDate = null;
    if (records.length >= 2 && totalLost !== 0 && completionPercent < 100) {
      const daysPassed = Math.ceil(
        (new Date(records[records.length - 1].record_date) - new Date(records[0].record_date))
        / (1000 * 60 * 60 * 24)
      ) || 1;
      const dailyRate = totalLost / daysPassed;
      const remainingWeight = currentWeight - user.target_weight;
      const daysNeeded = Math.ceil(Math.abs(remainingWeight / dailyRate));
      const estDate = new Date();
      estDate.setDate(estDate.getDate() + daysNeeded);
      estimatedDate = estDate.toISOString().split('T')[0];
    }

    const milestones = [];
    const milestonesPercents = [25, 50, 75, 100];
    milestonesPercents.forEach(p => {
      if (completionPercent >= p) {
        milestones.push({ percent: p, achieved: true });
      }
    });

    res.json({
      start_weight: startWeight,
      current_weight: currentWeight,
      target_weight: user.target_weight,
      weight_change: weightChange,
      total_lost: totalLost,
      completion_percent: completionPercent,
      estimated_date: estimatedDate,
      milestones,
      records
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
