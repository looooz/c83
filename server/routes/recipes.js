const express = require('express');
const router = express.Router();
const { db } = require('../db');

router.get('/', (req, res) => {
  try {
    const { goal_type, meal_type, search } = req.query;
    let query = 'SELECT * FROM recipes WHERE 1=1';
    const params = [];

    if (goal_type) {
      query += ' AND goal_type = ?';
      params.push(goal_type);
    }
    if (meal_type) {
      query += ' AND meal_type = ?';
      params.push(meal_type);
    }
    if (search) {
      query += ' AND name LIKE ?';
      params.push(`%${search}%`);
    }
    query += ' ORDER BY goal_type, meal_type';

    const rows = db.prepare(query).all(...params);
    rows.forEach(r => {
      try {
        r.ingredients = JSON.parse(r.ingredients);
        r.steps = JSON.parse(r.steps);
        if (r.substitutions) r.substitutions = JSON.parse(r.substitutions);
      } catch (e) {
        console.error('解析食谱数据失败', e);
      }
    });
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const row = db.prepare('SELECT * FROM recipes WHERE id = ?').get(id);
    if (!row) return res.status(404).json({ error: '食谱不存在' });
    try {
      row.ingredients = JSON.parse(row.ingredients);
      row.steps = JSON.parse(row.steps);
      if (row.substitutions) row.substitutions = JSON.parse(row.substitutions);
    } catch (e) {
      console.error('解析食谱数据失败', e);
    }
    res.json(row);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { name, meal_type, goal_type, ingredients, steps, calories, protein, carbs, fat, substitutions } = req.body;

    if (!name || !meal_type || !goal_type || !ingredients || !steps) {
      return res.status(400).json({ error: '必填项缺失' });
    }

    const info = db.prepare(
      `INSERT INTO recipes (name, meal_type, goal_type, ingredients, steps, calories, protein, carbs, fat, substitutions)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(name, meal_type, goal_type,
      typeof ingredients === 'string' ? ingredients : JSON.stringify(ingredients),
      typeof steps === 'string' ? steps : JSON.stringify(steps),
      calories || 0, protein || 0, carbs || 0, fat || 0,
      substitutions ? (typeof substitutions === 'string' ? substitutions : JSON.stringify(substitutions)) : null);
    res.json({ id: info.lastInsertRowid, message: '食谱添加成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { name, meal_type, goal_type, ingredients, steps, calories, protein, carbs, fat, substitutions } = req.body;

    const info = db.prepare(
      `UPDATE recipes SET name = ?, meal_type = ?, goal_type = ?, ingredients = ?, steps = ?,
       calories = ?, protein = ?, carbs = ?, fat = ?, substitutions = ? WHERE id = ?`
    ).run(name, meal_type, goal_type,
      typeof ingredients === 'string' ? ingredients : JSON.stringify(ingredients),
      typeof steps === 'string' ? steps : JSON.stringify(steps),
      calories, protein, carbs, fat,
      substitutions ? (typeof substitutions === 'string' ? substitutions : JSON.stringify(substitutions)) : null,
      id);
    if (info.changes === 0) return res.status(404).json({ error: '食谱不存在' });
    res.json({ message: '食谱更新成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const info = db.prepare('DELETE FROM recipes WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: '食谱不存在' });
    res.json({ message: '食谱删除成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/suggest/:user_id', (req, res) => {
  try {
    const { user_id } = req.params;

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(user_id);
    if (!user) return res.status(404).json({ error: '用户不存在' });

    const goal = user.goal;
    let caloriesBudget, proteinRatio, carbsRatio, fatRatio;

    switch (goal) {
      case '减脂':
        caloriesBudget = Math.round(user.tdee * 0.8);
        proteinRatio = { p: 35, c: 40, f: 25 };
        break;
      case '增肌':
        caloriesBudget = Math.round(user.tdee * 1.15);
        proteinRatio = { p: 30, c: 50, f: 20 };
        break;
      default:
        caloriesBudget = user.tdee;
        proteinRatio = { p: 25, c: 50, f: 25 };
    }

    const proteinGrams = Math.round((caloriesBudget * proteinRatio.p / 100) / 4);
    const carbsGrams = Math.round((caloriesBudget * proteinRatio.c / 100) / 4);
    const fatGrams = Math.round((caloriesBudget * proteinRatio.f / 100) / 9);

    const mealCalories = {
      '早餐': Math.round(caloriesBudget * 0.3),
      '午餐': Math.round(caloriesBudget * 0.4),
      '晚餐': Math.round(caloriesBudget * 0.2),
      '加餐': Math.round(caloriesBudget * 0.1)
    };

    const suggestions = {
      tips: [],
      daily_allocation: {
        calories: caloriesBudget,
        protein: proteinGrams,
        carbs: carbsGrams,
        fat: fatGrams,
        ratios: proteinRatio
      },
      meal_allocation: mealCalories,
      recipes: {}
    };

    if (goal === '减脂') {
      suggestions.tips = [
        '每日保持300-500大卡热量缺口，避免极端节食',
        '蛋白质摄入保持每公斤体重1.6-2.2克，维持肌肉量',
        '多吃高纤维蔬菜增加饱腹感',
        '选择低GI碳水化合物，稳定血糖',
        '每周进行3-5次有氧运动，每次30-45分钟',
        '加入力量训练提高基础代谢',
        '保证7-8小时睡眠，有助于减脂和恢复'
      ];
    } else if (goal === '增肌') {
      suggestions.tips = [
        '每日保持250-500大卡热量盈余，避免过度增脂',
        '蛋白质摄入保持每公斤体重1.6-2.2克',
        '训练前后及时补充蛋白质和碳水化合物',
        '以复合动作为主，渐进式增加训练重量',
        '保证充足休息，肌肉在休息时生长',
        '每周训练4-5次，给每个肌群足够刺激',
        '避免过度有氧，以免影响热量盈余'
      ];
    } else {
      suggestions.tips = [
        '均衡摄入三大营养素，保持饮食多样化',
        '多吃全谷物、蔬果、优质蛋白质',
        '每周进行3-4次中等强度运动',
        '保持良好作息，规律饮食',
        '多喝水，每日至少2000ml',
        '定期检测体重和体脂，及时调整饮食',
        '保持积极心态，健康是长期投资'
      ];
    }

    const mealTypes = ['早餐', '午餐', '晚餐', '加餐'];
    mealTypes.forEach(mt => {
      const rows = db.prepare(
        'SELECT * FROM recipes WHERE goal_type = ? AND meal_type = ? LIMIT 3'
      ).all(goal, mt);
      suggestions.recipes[mt] = rows || [];
      suggestions.recipes[mt].forEach(r => {
        try {
          r.ingredients = JSON.parse(r.ingredients);
          r.steps = JSON.parse(r.steps);
          if (r.substitutions) r.substitutions = JSON.parse(r.substitutions);
        } catch (e) { }
      });
    });

    res.json(suggestions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
