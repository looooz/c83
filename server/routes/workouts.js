const express = require('express');
const router = express.Router();
const { db } = require('../db');

const PRESET_PLANS = {
  '减脂计划': {
    name: '减脂计划',
    description: '每周5天，有氧+核心训练，快速燃烧脂肪塑造身材',
    frequency: '每周5天',
    exercises: {
      1: [
        { name: '跑步', sets: 1, reps: '40分钟', description: '中等强度有氧' },
        { name: '开合跳', sets: 4, reps: '30次', description: '全身热身' },
        { name: '平板支撑', sets: 4, reps: '45秒', description: '核心稳定' },
        { name: '卷腹', sets: 4, reps: '20次', description: '腹部训练' }
      ],
      2: [
        { name: '椭圆机', sets: 1, reps: '45分钟', description: '低冲击有氧' },
        { name: '高抬腿', sets: 4, reps: '30次', description: '腿部+心肺' },
        { name: '俄罗斯转体', sets: 4, reps: '20次/边', description: '腹斜肌' },
        { name: '登山跑', sets: 4, reps: '20次', description: '核心+有氧' }
      ],
      3: [
        { name: '跳绳', sets: 1, reps: '30分钟', description: '高效燃脂' },
        { name: '深蹲跳', sets: 4, reps: '15次', description: '下肢爆发' },
        { name: '仰卧起坐', sets: 4, reps: '25次', description: '腹肌' },
        { name: '侧平板支撑', sets: 3, reps: '30秒/边', description: '侧腹' }
      ],
      4: [
        { name: '动感单车', sets: 1, reps: '50分钟', description: '间歇有氧' },
        { name: '波比跳', sets: 4, reps: '12次', description: '全身燃脂' },
        { name: '反向卷腹', sets: 4, reps: '15次', description: '下腹肌' },
        { name: '俯卧撑', sets: 4, reps: '15次', description: '上肢力量' }
      ],
      5: [
        { name: '游泳', sets: 1, reps: '45分钟', description: '全身有氧' },
        { name: '箭步蹲', sets: 4, reps: '15次/边', description: '腿部塑形' },
        { name: '哑铃划船', sets: 4, reps: '15次', description: '背部训练' },
        { name: '站立提踵', sets: 4, reps: '25次', description: '小腿塑形' }
      ]
    }
  },
  '增肌计划': {
    name: '增肌计划',
    description: '每周4天，分部位力量训练，科学增肌',
    frequency: '每周4天',
    exercises: {
      1: [
        { name: '杠铃卧推', sets: 5, reps: '8-10次', description: '胸大肌主训练' },
        { name: '上斜哑铃卧推', sets: 4, reps: '10-12次', description: '上胸训练' },
        { name: '龙门架夹胸', sets: 3, reps: '12-15次', description: '胸肌中缝' },
        { name: '哑铃肩推', sets: 4, reps: '10次', description: '三角肌前束' },
        { name: '侧平举', sets: 4, reps: '15次', description: '三角肌中束' },
        { name: '三头下压', sets: 4, reps: '12次', description: '肱三头肌' }
      ],
      2: [
        { name: '深蹲', sets: 5, reps: '8-10次', description: '腿部主力训练' },
        { name: '腿举', sets: 4, reps: '10-12次', description: '股四头肌' },
        { name: '罗马尼亚硬拉', sets: 4, reps: '10次', description: '腘绳肌+臀' },
        { name: '腿弯举', sets: 3, reps: '12次', description: '腘绳肌孤立' },
        { name: '坐姿提踵', sets: 4, reps: '15-20次', description: '小腿' },
        { name: '悬垂举腿', sets: 4, reps: '15次', description: '下腹肌' }
      ],
      3: [
        { name: '引体向上', sets: 5, reps: '8-10次', description: '背部宽度' },
        { name: '杠铃划船', sets: 4, reps: '10次', description: '背部厚度' },
        { name: '坐姿划船', sets: 4, reps: '12次', description: '中背训练' },
        { name: '高位下拉', sets: 4, reps: '12次', description: '背阔肌' },
        { name: '二头弯举', sets: 4, reps: '12次', description: '肱二头肌' },
        { name: '锤式弯举', sets: 3, reps: '12次', description: '肱肌' }
      ],
      4: [
        { name: '硬拉', sets: 5, reps: '5-8次', description: '全身力量' },
        { name: '臀推', sets: 4, reps: '12次', description: '臀大肌' },
        { name: '哑铃弓步蹲', sets: 4, reps: '12次/边', description: '下肢综合' },
        { name: '面拉', sets: 4, reps: '15次', description: '后束+上背' },
        { name: '农夫行走', sets: 3, reps: '40米', description: '核心+握力' },
        { name: '负重平板支撑', sets: 4, reps: '60秒', description: '核心稳定' }
      ]
    }
  },
  '居家计划': {
    name: '居家计划',
    description: '每周5天，HIIT+徒手训练，无器械也能练',
    frequency: '每周5天',
    exercises: {
      1: [
        { name: '开合跳', sets: 5, reps: '40次', description: '全身热身有氧' },
        { name: '标准俯卧撑', sets: 4, reps: '15次', description: '胸部+三头' },
        { name: '徒手深蹲', sets: 4, reps: '20次', description: '腿部训练' },
        { name: '平板支撑', sets: 4, reps: '60秒', description: '核心训练' },
        { name: '登山跑', sets: 4, reps: '30次', description: '核心+有氧' }
      ],
      2: [
        { name: '波比跳', sets: 5, reps: '12次', description: '全身燃脂' },
        { name: '跪姿俯卧撑', sets: 4, reps: '15次', description: '上肢力量' },
        { name: '箭步蹲', sets: 4, reps: '15次/边', description: '腿部塑形' },
        { name: '仰卧起坐', sets: 4, reps: '25次', description: '腹肌训练' },
        { name: '开合跳', sets: 4, reps: '50次', description: '心肺训练' }
      ],
      3: [
        { name: '高抬腿', sets: 5, reps: '40次', description: '腿部+心肺' },
        { name: '靠墙静蹲', sets: 4, reps: '60秒', description: '大腿耐力' },
        { name: '臂屈伸(椅子)', sets: 4, reps: '15次', description: '肱三头肌' },
        { name: '俄罗斯转体', sets: 4, reps: '30次', description: '腹斜肌' },
        { name: '原地跳跃', sets: 4, reps: '30次', description: '爆发训练' }
      ],
      4: [
        { name: '跳绳', sets: 5, reps: '100次', description: '高效燃脂有氧' },
        { name: '宽距俯卧撑', sets: 4, reps: '12次', description: '胸肌外侧' },
        { name: '臀桥', sets: 4, reps: '25次', description: '臀部训练' },
        { name: '卷腹', sets: 4, reps: '20次', description: '上腹肌' },
        { name: '俯卧撑跳', sets: 4, reps: '10次', description: '爆发+力量' }
      ],
      5: [
        { name: 'Tabata训练', sets: 8, reps: '20秒+10秒', description: '高强度间歇' },
        { name: '超人式', sets: 4, reps: '15次', description: '下背+臀' },
        { name: '侧平板支撑', sets: 3, reps: '45秒/边', description: '侧腹训练' },
        { name: '爬楼梯', sets: 5, reps: '3层', description: '有氧+臀腿' },
        { name: '婴儿式拉伸', sets: 2, reps: '60秒', description: '放松恢复' }
      ]
    }
  },
  '新手入门': {
    name: '新手入门计划',
    description: '每周3天，基础动作学习，循序渐进建立运动习惯',
    frequency: '每周3天',
    exercises: {
      1: [
        { name: '快走热身', sets: 1, reps: '10分钟', description: '轻度热身' },
        { name: '墙壁俯卧撑', sets: 3, reps: '12次', description: '俯卧撑入门' },
        { name: '半蹲', sets: 3, reps: '15次', description: '深蹲基础' },
        { name: '跪姿平板支撑', sets: 3, reps: '30秒', description: '核心基础' },
        { name: '伸展放松', sets: 1, reps: '5分钟', description: '全身拉伸' }
      ],
      2: [
        { name: '原地踏步', sets: 1, reps: '10分钟', description: '热身运动' },
        { name: '椅子辅助深蹲', sets: 3, reps: '12次', description: '腿部训练入门' },
        { name: '推墙训练', sets: 3, reps: '15次', description: '上肢训练入门' },
        { name: '简易卷腹', sets: 3, reps: '15次', description: '腹部训练' },
        { name: '散步放松', sets: 1, reps: '5分钟', description: '恢复放松' }
      ],
      3: [
        { name: '关节环绕热身', sets: 1, reps: '5分钟', description: '关节活动' },
        { name: '站立俯卧撑', sets: 3, reps: '12次', description: '过渡训练' },
        { name: '坐姿抬腿', sets: 3, reps: '15次', description: '腿部力量' },
        { name: '屈膝仰卧起坐', sets: 3, reps: '15次', description: '腹肌入门' },
        { name: '深呼吸放松', sets: 1, reps: '5分钟', description: '身心放松' }
      ]
    }
  }
};

router.get('/presets', (req, res) => {
  const planList = Object.keys(PRESET_PLANS).map(key => ({
    type: key,
    name: PRESET_PLANS[key].name,
    description: PRESET_PLANS[key].description,
    frequency: PRESET_PLANS[key].frequency
  }));
  res.json(planList);
});

router.get('/user/:user_id', (req, res) => {
  try {
    const { user_id } = req.params;
    const rows = db.prepare(
      `SELECT wp.*, 
        (SELECT COUNT(*) FROM workout_exercises we WHERE we.plan_id = wp.id) as exercise_count
       FROM workout_plans wp WHERE user_id = ? ORDER BY created_at DESC`
    ).all(user_id);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:plan_id', (req, res) => {
  try {
    const { plan_id } = req.params;
    const plan = db.prepare('SELECT * FROM workout_plans WHERE id = ?').get(plan_id);
    if (!plan) return res.status(404).json({ error: '计划不存在' });

    const exercises = db.prepare('SELECT * FROM workout_exercises WHERE plan_id = ? ORDER BY day_of_week ASC, id ASC').all(plan_id);
    const grouped = {};
    exercises.forEach(e => {
      if (!grouped[e.day_of_week]) grouped[e.day_of_week] = [];
      grouped[e.day_of_week].push(e);
    });
    plan.exercises = grouped;
    plan.exercise_list = exercises;
    res.json(plan);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/assign', (req, res) => {
  try {
    const { user_id, plan_type } = req.body;
    if (!user_id || !plan_type || !PRESET_PLANS[plan_type]) {
      return res.status(400).json({ error: '参数错误或计划类型不存在' });
    }

    const preset = PRESET_PLANS[plan_type];

    const createPlanWithExercises = db.transaction(() => {
      const planInfo = db.prepare(
        'INSERT INTO workout_plans (user_id, plan_type, name, description, frequency) VALUES (?, ?, ?, ?, ?)'
      ).run(user_id, plan_type, preset.name, preset.description, preset.frequency);
      const planId = planInfo.lastInsertRowid;

      const stmt = db.prepare(
        'INSERT INTO workout_exercises (plan_id, day_of_week, name, sets, reps, description) VALUES (?, ?, ?, ?, ?, ?)'
      );

      Object.keys(preset.exercises).forEach(day => {
        preset.exercises[day].forEach(ex => {
          stmt.run(planId, parseInt(day), ex.name, ex.sets, ex.reps, ex.description || '');
        });
      });

      return planId;
    });

    const planId = createPlanWithExercises();
    res.json({ id: planId, message: '计划分配成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { user_id, plan_type, name, description, frequency, exercises } = req.body;

    if (!user_id || !name || !exercises) {
      return res.status(400).json({ error: '必填项缺失' });
    }

    const createPlanWithExercises = db.transaction(() => {
      const planInfo = db.prepare(
        'INSERT INTO workout_plans (user_id, plan_type, name, description, frequency) VALUES (?, ?, ?, ?, ?)'
      ).run(user_id, plan_type || '自定义', name, description || '', frequency || '自定义');
      const planId = planInfo.lastInsertRowid;

      if (exercises && exercises.length) {
        const stmt = db.prepare(
          'INSERT INTO workout_exercises (plan_id, day_of_week, name, sets, reps, description, gif_url) VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        exercises.forEach(ex => {
          stmt.run(planId, ex.day_of_week || 1, ex.name, ex.sets || 3, ex.reps || '12', ex.description || '', ex.gif_url || null);
        });
      }

      return planId;
    });

    const planId = createPlanWithExercises();
    res.json({ id: planId, message: '计划创建成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:plan_id', (req, res) => {
  try {
    const { plan_id } = req.params;
    const info = db.prepare('DELETE FROM workout_plans WHERE id = ?').run(plan_id);
    if (info.changes === 0) return res.status(404).json({ error: '计划不存在' });
    res.json({ message: '计划删除成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/log', (req, res) => {
  try {
    const { user_id, exercise_id, exercise_name, sets_completed, duration, calories_burned, log_date, completed, notes } = req.body;

    if (!user_id || !exercise_name || !log_date) {
      return res.status(400).json({ error: '必填项缺失' });
    }

    const info = db.prepare(
      `INSERT INTO workout_logs (user_id, exercise_id, exercise_name, sets_completed, duration,
       calories_burned, log_date, completed, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(user_id, exercise_id || null, exercise_name, sets_completed || 0, duration || 0,
      calories_burned || 0, log_date, completed !== undefined ? completed : 1, notes || '');
    res.json({ id: info.lastInsertRowid, message: '训练打卡成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/logs/user/:user_id', (req, res) => {
  try {
    const { user_id } = req.params;
    const { start_date, end_date, date } = req.query;
    let query = 'SELECT * FROM workout_logs WHERE user_id = ?';
    const params = [user_id];

    if (date) {
      query += ' AND log_date = ?';
      params.push(date);
    }
    if (start_date) {
      query += ' AND log_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      query += ' AND log_date <= ?';
      params.push(end_date);
    }
    query += ' ORDER BY log_date DESC, created_at DESC';

    const rows = db.prepare(query).all(...params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/logs/summary/user/:user_id', (req, res) => {
  try {
    const { user_id } = req.params;
    const { start_date, end_date } = req.query;
    let query = `SELECT log_date, COUNT(*) as exercises, SUM(duration) as duration, 
      SUM(calories_burned) as calories, SUM(sets_completed) as sets
      FROM workout_logs WHERE user_id = ?`;
    const params = [user_id];

    if (start_date) {
      query += ' AND log_date >= ?';
      params.push(start_date);
    }
    if (end_date) {
      query += ' AND log_date <= ?';
      params.push(end_date);
    }
    query += ' GROUP BY log_date ORDER BY log_date DESC';

    const rows = db.prepare(query).all(...params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/logs/:log_id', (req, res) => {
  try {
    const { log_id } = req.params;
    const info = db.prepare('DELETE FROM workout_logs WHERE id = ?').run(log_id);
    if (info.changes === 0) return res.status(404).json({ error: '记录不存在' });
    res.json({ message: '训练记录删除成功' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
