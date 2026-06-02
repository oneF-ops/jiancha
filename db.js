const sqlite3 = require("sqlite3").verbose();
const db = new sqlite3.Database("./data.sqlite");

// 初始化表
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS keywords (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      word TEXT UNIQUE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS blacklist (
      user_id INTEGER PRIMARY KEY
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      username TEXT,
      chat_id INTEGER,
      chat_title TEXT,
      keyword TEXT,
      text TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
});

module.exports = db;