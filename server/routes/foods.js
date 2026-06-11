const express = require('express');
const router = express.Router();
const { db } = require('../db');

router.get('/', (req, res) => {
  try {
    const { search, category, user_id, limit = 200, offset = 0 } = req.query;
    let query = `SELECT * FROM foods WHERE (is_custom = 0`;
    const params = [];

    if (user_id) {
      query += ` OR (is_custom = 1 AND user_id = ?)`;
      params.push(user_id);
    }
    query += `)`;

    if (search) {
      query += ` AND name LIKE ?`;
      params.push(`%${search}%`);
    }
    if (category) {
      query += ` AND category = ?`;
      params.push(category);
    }

    query += ` ORDER BY is_custom ASC, name ASC LIMIT ? OFFSET ?`;
    params.push(parseInt(limit), parseInt(offset));

    const rows = db.prepare(query).all(...params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/categories', (req, res) => {
  try {
    const rows = db.prepare('SELECT DISTINCT category FROM foods WHERE category IS NOT NULL ORDER BY category').all();
    res.json(rows.map(r => r.category));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const row = db.prepare('SELECT * FROM foods WHERE id = ?').get(id);
    if (!row) return res.status(404).json({ error: '食物不存在' });
    res.json(row);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { name, category, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g, default_unit, user_id } = req.body;

    if (!name || !calories_per_100g) {
      return res.status(400).json({ error: '食物名称和热量为必填项' });
    }

    const info = db.prepare(
      `INSERT INTO foods (name, category, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g, default_unit, is_custom, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
    ).run(name, category || '自定义', calories_per_100g, protein_per_100g || 0, carbs_per_100g || 0,
      fat_per_100g || 0, default_unit || '克', user_id || null);
    res.json({ id: info.lastInsertRowid, message: '自定义食物添加成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { name, category, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g, default_unit } = req.body;

    const food = db.prepare('SELECT * FROM foods WHERE id = ?').get(id);
    if (!food) return res.status(404).json({ error: '食物不存在' });

    db.prepare(
      `UPDATE foods SET name = ?, category = ?, calories_per_100g = ?, protein_per_100g = ?,
       carbs_per_100g = ?, fat_per_100g = ?, default_unit = ? WHERE id = ?`
    ).run(name || food.name, category || food.category, calories_per_100g || food.calories_per_100g,
      protein_per_100g || food.protein_per_100g, carbs_per_100g || food.carbs_per_100g,
      fat_per_100g || food.fat_per_100g, default_unit || food.default_unit, id);
    res.json({ message: '食物信息更新成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const info = db.prepare('DELETE FROM foods WHERE id = ? AND is_custom = 1').run(id);
    if (info.changes === 0) return res.status(404).json({ error: '只能删除自定义食物' });
    res.json({ message: '自定义食物删除成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/user/:user_id/recent', (req, res) => {
  try {
    const { user_id } = req.params;
    const { limit = 10 } = req.query;
    const rows = db.prepare(
      `SELECT f.*, rf.use_count, rf.last_used FROM recent_foods rf
       JOIN foods f ON rf.food_id = f.id
       WHERE rf.user_id = ?
       ORDER BY rf.last_used DESC, rf.use_count DESC
       LIMIT ?`
    ).all(user_id, parseInt(limit));
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
