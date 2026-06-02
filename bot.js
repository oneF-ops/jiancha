require("dotenv").config();
const { Telegraf } = require("telegraf");
const db = require("./db");

const bot = new Telegraf(process.env.BOT_TOKEN);

const ADMIN_ID = Number(process.env.ADMIN_ID);
const REPORT_GROUP_ID = Number(process.env.REPORT_GROUP_ID);

// ===== 工具 =====
const isAdmin = (ctx) => ctx.from.id === ADMIN_ID;

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

// ===== 消息监控核心 =====
bot.on("text", async (ctx) => {
  try {
    const text = ctx.message.text || "";
    const chatId = ctx.chat.id;

    const keywords = await all("SELECT word FROM keywords");
    const blacklist = await all("SELECT user_id FROM blacklist");

    const kwList = keywords.map(k => k.word);
    const blSet = new Set(blacklist.map(b => b.user_id));

    // 黑名单过滤
    if (blSet.has(ctx.from.id)) return;

    // 关键词匹配
    const hit = kwList.find(k => text.includes(k));
    if (!hit) return;

    // 写入日志
    await run(
      `INSERT INTO logs (user_id, username, chat_id, chat_title, keyword, text)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        ctx.from.id,
        ctx.from.first_name || "",
        chatId,
        ctx.chat.title || "",
        hit,
        text
      ]
    );

    // 上报管理群
    await bot.telegram.sendMessage(
      REPORT_GROUP_ID,
      `🚨关键词命中

群：${ctx.chat.title}
用户：${ctx.from.first_name}
ID：${ctx.from.id}
关键词：${hit}

内容：
${text}`
    );

  } catch (err) {
    console.error(err);
  }
});