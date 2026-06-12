const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'health.db');

let _SQL = null;
let _db = null;
let _inTransaction = false;

function save() {
  if (_inTransaction) return;
  try {
    const data = _db.export();
    fs.writeFileSync(dbPath, Buffer.from(data));
  } catch (e) {
    console.error('保存数据库失败:', e.message);
  }
}

function lastInsertRowid() {
  try {
    const stmt = _db.prepare('SELECT last_insert_rowid() AS id');
    let result = 0;
    if (stmt.step()) {
      result = stmt.getAsObject().id;
    }
    stmt.free();
    return Number(result) || 0;
  } catch { return 0; }
}

function rowsModified() {
  try {
    const stmt = _db.prepare('SELECT changes() AS c');
    let result = 0;
    if (stmt.step()) {
      result = stmt.getAsObject().c;
    }
    stmt.free();
    return Number(result) || 0;
  } catch { return 0; }
}

function normalizeParams(args) {
  if (args.length === 0) return [];
  if (args.length === 1 && Array.isArray(args[0])) return args[0];
  return Array.from(args);
}

function prepare(sql) {
  return {
    run(...args) {
      const params = normalizeParams(args);
      try {
        const stmt = _db.prepare(sql);
        if (params && params.length) stmt.bind(params);
        while (stmt.step()) {}
        stmt.free();
        const changes = rowsModified();
        const id = lastInsertRowid();
        save();
        return { changes, lastInsertRowid: id };
      } catch (e) {
        console.error('[run error]', sql, params, e.message);
        throw e;
      }
    },
    get(...args) {
      const params = normalizeParams(args);
      try {
        const stmt = _db.prepare(sql);
        if (params && params.length) stmt.bind(params);
        let result = null;
        if (stmt.step()) {
          result = stmt.getAsObject();
          // 转换 BigInt to number
          Object.keys(result).forEach(k => {
            if (typeof result[k] === 'bigint') result[k] = Number(result[k]);
          });
        }
        stmt.free();
        return result;
      } catch (e) {
        console.error('[get error]', sql, params, e.message);
        throw e;
      }
    },
    all(...args) {
      const params = normalizeParams(args);
      try {
        const stmt = _db.prepare(sql);
        if (params && params.length) stmt.bind(params);
        const results = [];
        while (stmt.step()) {
          const row = stmt.getAsObject();
          Object.keys(row).forEach(k => {
            if (typeof row[k] === 'bigint') row[k] = Number(row[k]);
          });
          results.push(row);
        }
        stmt.free();
        return results;
      } catch (e) {
        console.error('[all error]', sql, params, e.message);
        throw e;
      }
    }
  };
}

function exec(sql) {
  try {
    const statements = sql.split(';').filter(s => s.trim());
    for (const stmtSql of statements) {
      if (!stmtSql.trim()) continue;
      const stmt = _db.prepare(stmtSql);
      while (stmt.step()) {}
      stmt.free();
    }
    save();
  } catch (e) {
    console.error('[exec error]', sql, e.message);
    throw e;
  }
}

function runSql(sql) {
  const stmt = _db.prepare(sql);
  while (stmt.step()) {}
  stmt.free();
}

function transaction(fn) {
  return (...args) => {
    _inTransaction = true;
    runSql('BEGIN TRANSACTION');
    try {
      const result = fn(...args);
      runSql('COMMIT');
      _inTransaction = false;
      save();
      return result;
    } catch (e) {
      _inTransaction = false;
      try { runSql('ROLLBACK'); } catch {}
      throw e;
    }
  };
}

const db = {
  prepare,
  exec,
  transaction,
  pragma() {}
};

async function init() {
  if (_db) return db;
  _SQL = await initSqlJs();
  if (fs.existsSync(dbPath)) {
    try {
      const buf = fs.readFileSync(dbPath);
      _db = new _SQL.Database(buf);
    } catch (e) {
      console.warn('加载已有数据库失败，重新创建:', e.message);
      _db = new _SQL.Database();
    }
  } else {
    _db = new _SQL.Database();
  }
  initializeDatabase();
  return db;
}

/* ============== 初始化函数 ============== */

function initializeDatabase() {
  _db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT DEFAULT '用户',
      height REAL NOT NULL,
      weight REAL NOT NULL,
      age INTEGER NOT NULL,
      gender TEXT NOT NULL,
      activity_level TEXT NOT NULL,
      goal TEXT NOT NULL,
      target_weight REAL NOT NULL,
      tdee REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS weight_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      weight REAL NOT NULL,
      record_date DATE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, record_date)
    );

    CREATE TABLE IF NOT EXISTS foods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT,
      calories_per_100g REAL NOT NULL,
      protein_per_100g REAL DEFAULT 0,
      carbs_per_100g REAL DEFAULT 0,
      fat_per_100g REAL DEFAULT 0,
      default_unit TEXT DEFAULT '克',
      is_custom INTEGER DEFAULT 0,
      user_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS meal_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      meal_type TEXT NOT NULL,
      food_id INTEGER,
      food_name TEXT NOT NULL,
      portion REAL NOT NULL,
      unit TEXT DEFAULT '克',
      calories REAL NOT NULL,
      protein REAL DEFAULT 0,
      carbs REAL DEFAULT 0,
      fat REAL DEFAULT 0,
      photo TEXT,
      meal_time DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS workout_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      plan_type TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      frequency TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS workout_exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_id INTEGER NOT NULL,
      day_of_week INTEGER NOT NULL,
      name TEXT NOT NULL,
      sets INTEGER DEFAULT 3,
      reps TEXT DEFAULT '12',
      gif_url TEXT,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS workout_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      exercise_id INTEGER,
      exercise_name TEXT NOT NULL,
      sets_completed INTEGER DEFAULT 0,
      duration INTEGER DEFAULT 0,
      calories_burned REAL DEFAULT 0,
      log_date DATE NOT NULL,
      completed INTEGER DEFAULT 1,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      meal_type TEXT NOT NULL,
      goal_type TEXT NOT NULL,
      ingredients TEXT NOT NULL,
      steps TEXT NOT NULL,
      calories REAL DEFAULT 0,
      protein REAL DEFAULT 0,
      carbs REAL DEFAULT 0,
      fat REAL DEFAULT 0,
      substitutions TEXT,
      image TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS recent_foods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      food_id INTEGER NOT NULL,
      food_name TEXT NOT NULL,
      use_count INTEGER DEFAULT 1,
      last_used DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, food_id)
    );
  `);

  insertInitialFoods();
  insertInitialRecipes();
  save();
  console.log('✅ 数据库初始化成功');
}

const FOODS = [
  ['白米饭', '主食', 116, 2.6, 25.6, 0.3],
  ['糙米饭', '主食', 111, 2.6, 23.0, 0.9],
  ['面条(煮)', '主食', 109, 3.9, 22.0, 0.4],
  ['全麦面包', '主食', 246, 13.0, 41.0, 4.2],
  ['燕麦片', '主食', 367, 15.0, 61.0, 7.0],
  ['红薯', '主食', 86, 1.6, 20.1, 0.1],
  ['玉米', '主食', 112, 4.0, 22.8, 1.2],
  ['紫薯', '主食', 82, 1.4, 18.3, 0.1],
  ['藜麦', '主食', 368, 14.1, 64.2, 6.1],
  ['小米粥', '主食', 46, 1.4, 8.4, 0.7],
  ['鸡胸肉', '肉类', 133, 19.4, 2.5, 5.0],
  ['鸡腿肉', '肉类', 181, 16.0, 0, 13.0],
  ['牛肉(瘦)', '肉类', 125, 20.2, 1.2, 4.2],
  ['猪肉(瘦)', '肉类', 143, 20.3, 1.5, 6.2],
  ['羊肉(瘦)', '肉类', 118, 20.5, 0, 3.9],
  ['三文鱼', '肉类', 139, 17.2, 0, 7.8],
  ['金枪鱼', '肉类', 144, 23.3, 0, 4.9],
  ['虾', '肉类', 93, 18.6, 2.8, 0.8],
  ['清蒸鱼', '肉类', 113, 18.0, 0, 4.3],
  ['螃蟹', '肉类', 103, 17.5, 2.3, 2.6],
  ['鸡蛋', '蛋奶', 144, 13.3, 2.8, 8.8],
  ['水煮蛋', '蛋奶', 151, 13.0, 1.2, 10.6],
  ['牛奶', '蛋奶', 54, 3.0, 3.4, 3.2],
  ['酸奶', '蛋奶', 72, 2.5, 9.3, 2.7],
  ['希腊酸奶', '蛋奶', 59, 10.0, 3.6, 0.4],
  ['奶酪', '蛋奶', 328, 25.7, 3.5, 23.5],
  ['蛋白粉', '蛋奶', 370, 75.0, 5.0, 5.0],
  ['豆浆', '蛋奶', 31, 3.0, 1.2, 1.6],
  ['豆腐', '豆制品', 81, 8.1, 3.8, 3.7],
  ['豆腐干', '豆制品', 140, 16.2, 11.5, 3.6],
  ['黄豆', '豆制品', 359, 35.1, 34.2, 16.0],
  ['绿豆', '豆制品', 316, 21.6, 55.6, 0.8],
  ['红豆', '豆制品', 309, 20.2, 55.7, 0.6],
  ['西兰花', '蔬菜', 36, 2.8, 6.6, 0.4],
  ['菠菜', '蔬菜', 24, 2.9, 3.6, 0.3],
  ['生菜', '蔬菜', 15, 1.1, 2.9, 0.2],
  ['黄瓜', '蔬菜', 15, 0.9, 2.9, 0.2],
  ['西红柿', '蔬菜', 20, 0.9, 4.0, 0.2],
  ['胡萝卜', '蔬菜', 41, 0.9, 9.6, 0.2],
  ['白菜', '蔬菜', 17, 1.5, 2.7, 0.1],
  ['青菜', '蔬菜', 15, 1.5, 2.7, 0.3],
  ['芹菜', '蔬菜', 20, 1.2, 4.8, 0.2],
  ['洋葱', '蔬菜', 40, 1.1, 9.3, 0.2],
  ['蘑菇', '蔬菜', 27, 2.7, 5.3, 0.1],
  ['香菇', '蔬菜', 26, 2.2, 5.2, 0.3],
  ['金针菇', '蔬菜', 32, 2.4, 6.0, 0.4],
  ['木耳', '蔬菜', 27, 1.5, 6.5, 0.2],
  ['海带', '蔬菜', 12, 1.2, 2.1, 0.1],
  ['紫菜', '蔬菜', 207, 26.7, 44.1, 1.1],
  ['芦笋', '蔬菜', 19, 2.2, 4.9, 0.1],
  ['青椒', '蔬菜', 22, 1.0, 5.4, 0.2],
  ['茄子', '蔬菜', 23, 1.1, 4.9, 0.2],
  ['土豆', '蔬菜', 81, 2.6, 17.8, 0.2],
  ['山药', '蔬菜', 57, 1.9, 13.4, 0.2],
  ['莲藕', '蔬菜', 70, 1.9, 16.4, 0.2],
  ['苹果', '水果', 54, 0.2, 13.5, 0.2],
  ['香蕉', '水果', 93, 1.4, 22.0, 0.2],
  ['橙子', '水果', 47, 0.8, 11.1, 0.2],
  ['葡萄', '水果', 44, 0.5, 10.3, 0.2],
  ['蓝莓', '水果', 57, 0.7, 14.5, 0.3],
  ['草莓', '水果', 32, 1.0, 7.1, 0.2],
  ['牛油果', '水果', 161, 2.0, 7.4, 15.3],
  ['猕猴桃', '水果', 56, 0.8, 14.5, 0.6],
  ['芒果', '水果', 32, 0.6, 8.3, 0.2],
  ['西瓜', '水果', 25, 0.6, 5.8, 0.1],
  ['菠萝', '水果', 41, 0.5, 10.8, 0.1],
  ['柚子', '水果', 42, 0.8, 9.1, 0.2],
  ['柠檬', '水果', 35, 1.1, 6.2, 1.2],
  ['梨', '水果', 51, 0.4, 13.3, 0.2],
  ['桃', '水果', 48, 0.9, 12.2, 0.1],
  ['花生', '坚果', 574, 24.8, 16.1, 44.3],
  ['核桃', '坚果', 627, 14.9, 9.6, 58.8],
  ['杏仁', '坚果', 578, 22.5, 20.0, 51.4],
  ['腰果', '坚果', 552, 17.3, 24.0, 36.7],
  ['开心果', '坚果', 562, 20.6, 27.2, 45.0],
  ['葵花籽', '坚果', 584, 23.9, 13.0, 49.9],
  ['南瓜子', '坚果', 566, 36.0, 3.8, 46.1],
  ['芝麻', '坚果', 531, 19.1, 24.0, 46.1],
  ['橄榄油', '油脂', 899, 0, 0, 99.9],
  ['花生油', '油脂', 899, 0, 0, 99.9],
  ['菜籽油', '油脂', 899, 0, 0, 99.9],
  ['玉米油', '油脂', 899, 0, 0, 99.9],
  ['椰子油', '油脂', 899, 0, 0, 99.9],
  ['黄油', '油脂', 888, 1.4, 1.4, 98.0],
  ['蜂蜜', '调味品', 321, 0.4, 75.6, 1.9],
  ['酱油', '调味品', 63, 5.6, 10.1, 0.1],
  ['醋', '调味品', 31, 2.1, 4.8, 0.3],
  ['番茄酱', '调味品', 83, 1.5, 18.7, 0.2],
  ['沙拉酱', '调味品', 378, 2.4, 11.4, 36.2],
  ['辣椒酱', '调味品', 135, 4.8, 18.4, 4.7],
  ['花生酱', '调味品', 594, 25.0, 20.0, 50.0],
  ['巧克力', '零食', 546, 4.9, 61.2, 31.0],
  ['薯片', '零食', 521, 7.5, 50.0, 32.5],
  ['饼干', '零食', 435, 9.0, 70.0, 12.0],
  ['蛋糕', '零食', 348, 7.2, 67.8, 5.9],
  ['冰淇淋', '零食', 207, 3.5, 24.3, 10.3],
  ['可乐', '饮料', 43, 0, 10.6, 0],
  ['果汁', '饮料', 45, 0.5, 10.6, 0.1],
  ['咖啡(黑)', '饮料', 1, 0.1, 0, 0],
  ['咖啡(拿铁)', '饮料', 42, 1.9, 4.0, 2.1],
  ['奶茶', '饮料', 150, 2.0, 20.0, 7.0],
  ['啤酒', '饮料', 43, 0.4, 3.6, 0],
  ['红酒', '饮料', 85, 0.1, 2.6, 0],
  ['矿泉水', '饮料', 0, 0, 0, 0],
  ['绿茶', '饮料', 1, 0, 0.2, 0],
  ['茉莉花茶', '饮料', 1, 0, 0.2, 0],
  ['鸡胸肉沙拉', '餐食', 250, 30.0, 15.0, 8.0],
  ['牛肉汉堡', '餐食', 540, 25.0, 45.0, 28.0],
  ['披萨', '餐食', 266, 11.0, 33.0, 10.0],
  ['寿司', '餐食', 150, 6.0, 28.0, 2.0],
  ['炒饭', '餐食', 175, 5.0, 28.0, 5.0],
  ['盖浇饭', '餐食', 300, 15.0, 40.0, 10.0],
  ['三明治', '餐食', 280, 15.0, 30.0, 12.0],
  ['热狗', '餐食', 290, 10.0, 25.0, 18.0],
  ['炸鸡', '餐食', 290, 20.0, 15.0, 18.0],
  ['烤红薯', '餐食', 90, 2.0, 20.0, 0.5],
  ['蒸蛋羹', '餐食', 80, 7.0, 2.0, 5.0],
  ['红烧肉', '餐食', 450, 15.0, 8.0, 40.0],
  ['宫保鸡丁', '餐食', 245, 20.0, 18.0, 12.0],
  ['麻婆豆腐', '餐食', 190, 12.0, 15.0, 10.0],
  ['鱼香肉丝', '餐食', 280, 18.0, 20.0, 15.0],
  ['糖醋里脊', '餐食', 310, 20.0, 25.0, 14.0],
  ['回锅肉', '餐食', 420, 18.0, 12.0, 32.0],
  ['水煮鱼', '餐食', 350, 25.0, 10.0, 22.0],
  ['酸菜鱼', '餐食', 220, 22.0, 8.0, 11.0],
  ['剁椒鱼头', '餐食', 180, 18.0, 5.0, 9.0],
  ['全麦吐司', '主食', 250, 12.0, 42.0, 4.5],
  ['燕麦粥', '主食', 70, 2.5, 12.0, 1.5],
  ['水煮西兰花', '蔬菜', 33, 2.8, 6.6, 0.4],
  ['蒸鸡胸肉', '肉类', 120, 22.0, 0, 3.0],
  ['烤牛肉', '肉类', 250, 26.0, 0, 15.0],
  ['煮鸡蛋', '蛋奶', 155, 13.0, 1.1, 11.0],
  ['牛奶燕麦', '蛋奶', 120, 5.0, 18.0, 3.5],
  ['蛋白奶昔', '蛋奶', 200, 25.0, 10.0, 3.0],
  ['香蕉牛奶', '蛋奶', 130, 4.0, 22.0, 3.0],
  ['凉拌黄瓜', '蔬菜', 25, 0.9, 4.5, 0.5],
  ['蒜蓉菠菜', '蔬菜', 45, 3.0, 5.0, 2.0],
  ['清炒时蔬', '蔬菜', 65, 2.5, 8.0, 3.0],
  ['菌菇汤', '汤类', 40, 2.5, 5.0, 1.5],
  ['番茄蛋汤', '汤类', 55, 3.5, 4.0, 2.5],
  ['紫菜蛋汤', '汤类', 45, 3.0, 3.5, 2.0],
  ['鸡胸肉卷', '餐食', 280, 28.0, 18.0, 10.0],
  ['牛油果三明治', '餐食', 350, 15.0, 30.0, 18.0],
  ['藜麦沙拉', '餐食', 220, 10.0, 28.0, 8.0],
  ['三文鱼沙拉', '餐食', 300, 22.0, 12.0, 18.0],
  ['红薯粥', '主食', 65, 1.5, 15.0, 0.3],
  ['南瓜粥', '主食', 50, 1.2, 11.0, 0.2],
  ['小米饭', '主食', 110, 3.0, 23.0, 1.0],
  ['黑米粥', '主食', 60, 2.0, 12.0, 0.5],
  ['绿豆汤', '汤类', 45, 3.0, 8.0, 0.2],
  ['银耳汤', '汤类', 50, 0.5, 12.0, 0.1],
  ['罗非鱼', '肉类', 98, 18.5, 0, 2.5],
  ['鲈鱼', '肉类', 105, 18.6, 0, 3.4],
  ['鳕鱼', '肉类', 88, 20.4, 0, 0.5],
  ['龙利鱼', '肉类', 83, 17.5, 0, 1.5],
  ['虾仁', '肉类', 96, 20.0, 2.0, 0.7],
  ['扇贝', '肉类', 88, 15.0, 2.5, 1.2],
  ['牡蛎', '肉类', 81, 9.3, 4.7, 1.5],
  ['鱿鱼', '肉类', 75, 17.0, 0, 0.8],
  ['全麦面条', '主食', 125, 5.5, 24.0, 1.5],
  ['荞麦面', '主食', 110, 5.0, 22.0, 1.0],
  ['意大利面', '主食', 130, 4.5, 25.0, 1.2],
  ['黑面包', '主食', 230, 9.0, 40.0, 3.5],
  ['贝果', '主食', 250, 10.0, 48.0, 1.5],
  ['可颂', '主食', 406, 7.5, 45.8, 21.0],
  ['甜甜圈', '零食', 430, 5.0, 50.0, 25.0],
  ['松饼', '零食', 300, 5.0, 42.0, 12.0],
  ['布丁', '零食', 150, 4.0, 25.0, 4.0],
  ['果冻', '零食', 70, 1.5, 15.0, 0.5],
  ['山楂片', '零食', 350, 1.0, 80.0, 2.0],
  ['果脯', '零食', 320, 1.5, 75.0, 1.0],
  ['葡萄干', '坚果', 299, 3.1, 79.9, 0.5],
  ['蔓越莓干', '坚果', 325, 0.5, 82.0, 0.3],
  ['芒果干', '坚果', 310, 1.5, 78.0, 0.5],
  ['碧根果', '坚果', 691, 9.2, 13.9, 72.4],
  ['夏威夷果', '坚果', 718, 7.9, 9.2, 75.8],
  ['巴旦木', '坚果', 575, 22.0, 20.0, 50.0],
  ['花生(炒)', '坚果', 585, 26.0, 20.0, 45.0],
  ['运动饮料', '饮料', 30, 0, 7.5, 0],
  ['功能饮料', '饮料', 45, 0, 11.0, 0],
  ['柠檬水', '饮料', 10, 0, 2.5, 0],
  ['蜂蜜水', '饮料', 65, 0.3, 16.0, 0],
  ['热可可', '饮料', 200, 3.0, 25.0, 9.0],
  ['红豆沙', '甜点', 240, 4.5, 52.0, 1.5],
  ['绿豆沙', '甜点', 180, 3.5, 40.0, 1.0],
  ['双皮奶', '甜点', 120, 6.0, 18.0, 3.5],
  ['姜汁撞奶', '甜点', 90, 4.0, 12.0, 2.5],
  ['凉粉', '甜点', 50, 0.2, 12.0, 0.1],
  ['烧仙草', '甜点', 120, 1.5, 28.0, 0.5],
  ['芋圆', '甜点', 180, 1.0, 42.0, 0.5],
  ['卤蛋', '蛋奶', 143, 12.5, 2.0, 9.5],
  ['茶叶蛋', '蛋奶', 140, 12.5, 2.0, 9.0],
  ['皮蛋', '蛋奶', 171, 14.2, 4.5, 10.7],
  ['咸鸭蛋', '蛋奶', 190, 14.0, 6.0, 12.5],
  ['鹌鹑蛋', '蛋奶', 160, 12.8, 2.1, 11.1],
  ['腐竹', '豆制品', 485, 44.6, 21.3, 26.0],
  ['油皮', '豆制品', 446, 44.6, 18.8, 23.0],
  ['素鸡', '豆制品', 192, 16.5, 3.6, 12.5],
  ['豆腐脑', '豆制品', 48, 2.6, 3.0, 1.8],
  ['日式豆腐', '豆制品', 70, 5.0, 4.0, 3.5],
  ['千张', '豆制品', 260, 24.5, 5.5, 15.0],
  ['毛豆', '豆制品', 131, 13.1, 10.5, 5.0],
  ['蚕豆', '豆制品', 111, 8.8, 19.5, 0.4],
  ['豌豆', '豆制品', 107, 7.4, 21.2, 0.3]
];

function insertInitialFoods() {
  const c = prepare('SELECT COUNT(*) as c FROM foods').get();
  if (c && c.c > 0) return;
  const stmt = prepare('INSERT INTO foods (name, category, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g, default_unit, is_custom) VALUES (?, ?, ?, ?, ?, ?, ?, 0)');
  for (const f of FOODS) stmt.run(f[0], f[1], f[2], f[3], f[4], f[5], '克');
  console.log(`已初始化 ${FOODS.length} 种食物数据`);
}

const RECIPES = [
  {
    name: '燕麦粥配水煮蛋蓝莓', meal_type: '早餐', goal_type: '减脂',
    ingredients: JSON.stringify([
      { name: '燕麦片', amount: 50, unit: '克' }, { name: '牛奶', amount: 200, unit: '毫升' },
      { name: '鸡蛋', amount: 1, unit: '个' }, { name: '蓝莓', amount: 30, unit: '克' }
    ]),
    steps: JSON.stringify([
      '将燕麦片放入碗中，加入牛奶浸泡5分钟',
      '鸡蛋冷水下锅，水开后煮6分钟，取出过凉水剥壳',
      '将燕麦粥和水煮蛋摆盘，撒上蓝莓即可'
    ]),
    calories: 380, protein: 24, carbs: 48, fat: 11,
    substitutions: JSON.stringify([
      { original: '牛奶', substitute: '豆浆', note: '适合乳糖不耐受者' },
      { original: '蓝莓', substitute: '草莓', note: '可按喜好替换其他莓果' }
    ])
  },
  {
    name: '全麦面包配花生酱香蕉', meal_type: '早餐', goal_type: '增肌',
    ingredients: JSON.stringify([
      { name: '全麦面包', amount: 2, unit: '片' }, { name: '花生酱', amount: 20, unit: '克' },
      { name: '香蕉', amount: 1, unit: '根' }, { name: '蛋白粉', amount: 30, unit: '克' },
      { name: '牛奶', amount: 250, unit: '毫升' }
    ]),
    steps: JSON.stringify([
      '全麦面包烤至微金黄色', '在面包上均匀涂抹花生酱',
      '香蕉切片放在花生酱上', '蛋白粉与牛奶混合摇匀，配餐食用'
    ]),
    calories: 680, protein: 45, carbs: 78, fat: 20,
    substitutions: JSON.stringify([
      { original: '花生酱', substitute: '杏仁酱', note: '风味更佳' },
      { original: '牛奶', substitute: '杏仁奶', note: '减少乳糖摄入' }
    ])
  },
  {
    name: '鸡胸肉糙米饭配西兰花', meal_type: '午餐', goal_type: '减脂',
    ingredients: JSON.stringify([
      { name: '鸡胸肉', amount: 150, unit: '克' }, { name: '糙米', amount: 80, unit: '克(生)' },
      { name: '西兰花', amount: 150, unit: '克' }, { name: '橄榄油', amount: 5, unit: '毫升' },
      { name: '蒜', amount: 3, unit: '瓣' }
    ]),
    steps: JSON.stringify([
      '糙米提前浸泡2小时，加水煮熟', '鸡胸肉切片，用盐、黑胡椒腌制10分钟',
      '西兰花切小朵，焯水备用', '热锅加橄榄油，爆香蒜末，下鸡胸肉炒熟',
      '加入西兰花翻炒，调味后出锅', '与糙米饭一起装盘'
    ]),
    calories: 480, protein: 42, carbs: 55, fat: 10,
    substitutions: JSON.stringify([
      { original: '鸡胸肉', substitute: '龙利鱼', note: '更嫩的蛋白质' },
      { original: '糙米', substitute: '藜麦', note: '氨基酸更全面' }
    ])
  },
  {
    name: '牛肉红薯配菠菜牛油果', meal_type: '午餐', goal_type: '增肌',
    ingredients: JSON.stringify([
      { name: '牛里脊', amount: 200, unit: '克' }, { name: '红薯', amount: 200, unit: '克' },
      { name: '菠菜', amount: 100, unit: '克' }, { name: '牛油果', amount: 0.5, unit: '个' },
      { name: '橄榄油', amount: 10, unit: '毫升' }
    ]),
    steps: JSON.stringify([
      '红薯切块，蒸20分钟至熟软', '牛里脊切片，用少许盐、黑胡椒腌制15分钟',
      '平底锅加橄榄油，热锅后下牛肉快速翻炒至变色', '菠菜焯水后挤干水分切段',
      '牛油果切片', '所有食材装盘，淋少许柠檬汁提味'
    ]),
    calories: 720, protein: 52, carbs: 65, fat: 28,
    substitutions: JSON.stringify([
      { original: '牛肉', substitute: '三文鱼', note: 'Omega-3更丰富' },
      { original: '红薯', substitute: '紫薯', note: '花青素含量更高' }
    ])
  },
  {
    name: '清蒸鱼配菌菇汤绿叶菜', meal_type: '晚餐', goal_type: '减脂',
    ingredients: JSON.stringify([
      { name: '鲈鱼', amount: 200, unit: '克' }, { name: '香菇', amount: 50, unit: '克' },
      { name: '金针菇', amount: 50, unit: '克' }, { name: '青菜', amount: 150, unit: '克' },
      { name: '姜葱', amount: 10, unit: '克' }
    ]),
    steps: JSON.stringify([
      '鲈鱼处理干净，两面划几刀，铺姜片上蒸锅', '水开后蒸8分钟，取出淋蒸鱼豉油，撒葱花',
      '香菇切片，金针菇去根，加清水煮10分钟成菌菇汤', '青菜焯水后清炒装盘',
      '全部上桌即可享用'
    ]),
    calories: 320, protein: 38, carbs: 18, fat: 10,
    substitutions: JSON.stringify([
      { original: '鲈鱼', substitute: '鳕鱼', note: '脂肪更低' },
      { original: '青菜', substitute: '菠菜', note: '铁质更丰富' }
    ])
  },
  {
    name: '三文鱼藜麦配芦笋', meal_type: '晚餐', goal_type: '增肌',
    ingredients: JSON.stringify([
      { name: '三文鱼', amount: 200, unit: '克' }, { name: '藜麦', amount: 80, unit: '克(生)' },
      { name: '芦笋', amount: 100, unit: '克' }, { name: '柠檬', amount: 0.5, unit: '个' },
      { name: '橄榄油', amount: 10, unit: '毫升' }
    ]),
    steps: JSON.stringify([
      '藜麦洗净，加水1:2比例煮15分钟，焖5分钟', '三文鱼用盐、黑胡椒腌10分钟',
      '平底锅加橄榄油，三文鱼两面各煎3分钟', '芦笋焯水后煎至微焦',
      '所有食材装盘，挤柠檬汁提鲜'
    ]),
    calories: 650, protein: 42, carbs: 55, fat: 26,
    substitutions: JSON.stringify([
      { original: '三文鱼', substitute: '金枪鱼', note: '蛋白质更密集' },
      { original: '藜麦', substitute: '糙米', note: '成本更低' }
    ])
  },
  {
    name: '希腊酸奶配坚果', meal_type: '加餐', goal_type: '减脂',
    ingredients: JSON.stringify([
      { name: '希腊酸奶', amount: 150, unit: '克' }, { name: '杏仁', amount: 15, unit: '克' },
      { name: '蓝莓', amount: 20, unit: '克' }
    ]),
    steps: JSON.stringify([
      '希腊酸奶倒入碗中', '加入杏仁碎和蓝莓', '轻轻拌匀即可食用'
    ]),
    calories: 200, protein: 18, carbs: 12, fat: 8,
    substitutions: JSON.stringify([
      { original: '希腊酸奶', substitute: '无糖酸奶', note: '更易获取' },
      { original: '杏仁', substitute: '核桃', note: 'Omega-3来源' }
    ])
  },
  {
    name: '鸡胸肉配红薯', meal_type: '加餐', goal_type: '增肌',
    ingredients: JSON.stringify([
      { name: '鸡胸肉', amount: 100, unit: '克' }, { name: '红薯', amount: 150, unit: '克' }
    ]),
    steps: JSON.stringify([
      '红薯洗净蒸熟或烤熟', '鸡胸肉煎熟或水煮后切片',
      '搭配食用即可，可加少许黑胡椒调味'
    ]),
    calories: 290, protein: 25, carbs: 30, fat: 5,
    substitutions: JSON.stringify([
      { original: '鸡胸肉', substitute: '金枪鱼罐头', note: '即食更方便' },
      { original: '红薯', substitute: '玉米', note: '携带方便' }
    ])
  }
];

function insertInitialRecipes() {
  const c = prepare('SELECT COUNT(*) as c FROM recipes').get();
  if (c && c.c > 0) return;
  const stmt = prepare('INSERT INTO recipes (name, meal_type, goal_type, ingredients, steps, calories, protein, carbs, fat, substitutions) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  for (const r of RECIPES) {
    stmt.run(r.name, r.meal_type, r.goal_type, r.ingredients, r.steps, r.calories, r.protein, r.carbs, r.fat, r.substitutions);
  }
  console.log(`已初始化 ${RECIPES.length} 个食谱数据`);
}

module.exports = { db, init, initializeDatabase };
