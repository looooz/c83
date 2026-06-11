const express = require('express');
const router = express.Router();
const { db } = require('../db');

function calculateNutrition(food, portion) {
  const ratio = portion / 100;
  return {
    calories: Math.round(food.calories_per_100g * ratio * 10) / 10,
    protein: Math.round((food.protein_per_100g || 0) * ratio * 10) / 10,
    carbs: Math.round((food.carbs_per_100g || 0) * ratio * 10) / 10,
    fat: Math.round((food.fat_per_100g || 0) * ratio * 10) / 10
  };
}

function updateRecentFood(userId, foodId, foodName) {
  db.prepare(
    `INSERT INTO recent_foods (user_id, food_id, food_name, use_count, last_used)
     VALUES (?, ?, ?, 1, CURRENT_TIMESTAMP)
     ON CONFLICT(user_id, food_id) DO UPDATE SET
     use_count = use_count + 1, last_used = CURRENT_TIMESTAMP, food_name = excluded.food_name`
  ).run(userId, foodId, foodName);
}

router.get('/user/:user_id', (req, res) => {
  try {
    const { user_id } = req.params;
    const { date, meal_type, start_date, end_date } = req.query;
    let query = 'SELECT * FROM meal_records WHERE user_id = ?';
    const params = [user_id];

    if (date) {
      query += ' AND DATE(meal_time) = ?';
      params.push(date);
    }
    if (start_date) {
      query += ' AND DATE(meal_time) >= ?';
      params.push(start_date);
    }
    if (end_date) {
      query += ' AND DATE(meal_time) <= ?';
      params.push(end_date);
    }
    if (meal_type) {
      query += ' AND meal_type = ?';
      params.push(meal_type);
    }
    query += ' ORDER BY meal_time DESC';

    const rows = db.prepare(query).all(...params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/user/:user_id/summary', (req, res) => {
  try {
    const { user_id } = req.params;
    const { date } = req.query;
    const targetDate = date || new Date().toISOString().split('T')[0];

    const rows = db.prepare(
      `SELECT meal_type, SUM(calories) as calories, SUM(protein) as protein,
       SUM(carbs) as carbs, SUM(fat) as fat FROM meal_records
       WHERE user_id = ? AND DATE(meal_time) = ?
       GROUP BY meal_type`
    ).all(user_id, targetDate);

    const total = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    const byMeal = {
      '早餐': { calories: 0, protein: 0, carbs: 0, fat: 0 },
      '午餐': { calories: 0, protein: 0, carbs: 0, fat: 0 },
      '晚餐': { calories: 0, protein: 0, carbs: 0, fat: 0 },
      '加餐': { calories: 0, protein: 0, carbs: 0, fat: 0 }
    };

    rows.forEach(r => {
      if (byMeal[r.meal_type]) {
        byMeal[r.meal_type] = {
          calories: Math.round(r.calories * 10) / 10,
          protein: Math.round(r.protein * 10) / 10,
          carbs: Math.round(r.carbs * 10) / 10,
          fat: Math.round(r.fat * 10) / 10
        };
      }
      total.calories += r.calories;
      total.protein += r.protein;
      total.carbs += r.carbs;
      total.fat += r.fat;
    });

    Object.keys(total).forEach(k => total[k] = Math.round(total[k] * 10) / 10);

    res.json({ total, by_meal: byMeal, date: targetDate });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const row = db.prepare('SELECT * FROM meal_records WHERE id = ?').get(id);
    if (!row) return res.status(404).json({ error: '记录不存在' });
    res.json(row);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { user_id, meal_type, food_id, food_name, portion, unit,
      calories, protein, carbs, fat, photo, meal_time } = req.body;

    if (!user_id || !meal_type || !food_name || !portion || !meal_time) {
      return res.status(400).json({ error: '请填写所有必填字段' });
    }

    let cal = calories, prot = protein, carb = carbs, ft = fat;

    if (!cal && food_id) {
      const food = db.prepare('SELECT * FROM foods WHERE id = ?').get(food_id);
      if (food) {
        const nutr = calculateNutrition(food, portion);
        cal = nutr.calories;
        prot = nutr.protein;
        carb = nutr.carbs;
        ft = nutr.fat;
      }
    }

    const info = db.prepare(
      `INSERT INTO meal_records (user_id, meal_type, food_id, food_name, portion, unit,
       calories, protein, carbs, fat, photo, meal_time)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(user_id, meal_type, food_id || null, food_name, portion, unit || '克',
      cal || 0, prot || 0, carb || 0, ft || 0, photo || null, meal_time);

    if (food_id) updateRecentFood(user_id, food_id, food_name);
    res.json({ id: info.lastInsertRowid, message: '饮食记录保存成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/batch', (req, res) => {
  try {
    const { records } = req.body;
    if (!records || !records.length) {
      return res.status(400).json({ error: '记录不能为空' });
    }

    const stmt = db.prepare(
      `INSERT INTO meal_records (user_id, meal_type, food_id, food_name, portion, unit,
       calories, protein, carbs, fat, photo, meal_time)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const insertMany = db.transaction((recs) => {
      const ids = [];
      for (const r of recs) {
        const info = stmt.run(
          r.user_id, r.meal_type, r.food_id || null, r.food_name, r.portion, r.unit || '克',
          r.calories || 0, r.protein || 0, r.carbs || 0, r.fat || 0, r.photo || null, r.meal_time
        );
        ids.push(info.lastInsertRowid);
        if (r.food_id) updateRecentFood(r.user_id, r.food_id, r.food_name);
      }
      return ids;
    });

    const ids = insertMany(records);
    res.json({ ids, message: `成功添加${records.length}条记录` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { meal_type, food_name, portion, unit, calories, protein, carbs, fat, photo, meal_time } = req.body;

    const record = db.prepare('SELECT * FROM meal_records WHERE id = ?').get(id);
    if (!record) return res.status(404).json({ error: '记录不存在' });

    db.prepare(
      `UPDATE meal_records SET meal_type = ?, food_name = ?, portion = ?, unit = ?,
       calories = ?, protein = ?, carbs = ?, fat = ?, photo = ?, meal_time = ?
       WHERE id = ?`
    ).run(meal_type || record.meal_type, food_name || record.food_name, portion || record.portion,
      unit || record.unit, calories !== undefined ? calories : record.calories,
      protein !== undefined ? protein : record.protein, carbs !== undefined ? carbs : record.carbs,
      fat !== undefined ? fat : record.fat, photo !== undefined ? photo : record.photo,
      meal_time || record.meal_time, id);
    res.json({ message: '饮食记录更新成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const info = db.prepare('DELETE FROM meal_records WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: '记录不存在' });
    res.json({ message: '饮食记录删除成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
