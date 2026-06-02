require("dotenv").config();
const { Telegraf } = require("telegraf");
const db = require("./db");

const bot = new Telegraf(process.env.BOT_TOKEN);

// ================= CONFIG =================
const ADMIN_ID = Number(process.env.ADMIN_ID);
const REPORT_GROUP_ID = Number(process.env.REPORT_GROUP_ID);

//关键词捕捉
const KEYWORDS = [
  "大",
  "小",
  "单",
  "双",
  "大单",
"大双",
"小单",
"小双",
"d",
"x",
"dan",
"s",
"dd",
"ds",
"xd",
"xs"
];

//监控群ID
const MONITOR_GROUPS = [
  -1002177529387,
  -1003967754187,
  -1003927090518,
  -1002590532299,
  -1003053391671,
  -1003288642773,
  -1003550734176,
  -1002665316087,
  -1003232393652,
  -1003939792491,
  -1003310821067,
  -1002384290178,
  -1003965771323,
  -1003834207657,
  -1002404570073  
];

// ===== 工具 =====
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

// ================= 管理员指令 =================
bot.command("addkw", async (ctx) => {
  if (!isAdmin(ctx)) return;

  const word = ctx.message.text.split(" ")[1];
  if (!word) return ctx.reply("用法：/addkw 关键词");

  await run("INSERT OR IGNORE INTO keywords(word) VALUES (?)", [word]);

  ctx.reply("已添加关键词：" + word);
});

bot.command("delkw", async (ctx) => {
  if (!isAdmin(ctx)) return;

  const word = ctx.message.text.split(" ")[1];
  if (!word) return;

  await run("DELETE FROM keywords WHERE word=?", [word]);

  ctx.reply("已删除关键词：" + word);
});

bot.command("ban", async (ctx) => {
  if (!isAdmin(ctx)) return;

  const uid = ctx.message.text.split(" ")[1];
  if (!uid) return;

  await run("INSERT OR IGNORE INTO blacklist(user_id) VALUES (?)", [uid]);

  ctx.reply("已拉黑用户：" + uid);
});

bot.command("unban", async (ctx) => {
  if (!isAdmin(ctx)) return;

  const uid = ctx.message.text.split(" ")[1];
  if (!uid) return;

  await run("DELETE FROM blacklist WHERE user_id=?", [uid]);

  ctx.reply("已解除拉黑：" + uid);
});

let keywordCache = [];
let blacklistCache = new Set();

async function refreshCache() {
  const kw = await all("SELECT word FROM keywords");
  keywordCache = kw.map(k => k.word);

  const bl = await all("SELECT user_id FROM blacklist");
  blacklistCache = new Set(bl.map(b => b.user_id));
}

// 立即加载一次
refreshCache();

// 每5秒刷新
setInterval(async () => {
  try {
    await refreshCache();
  } catch (e) {
    console.error("cache error:", e);
  }
}, 5000);

// ===== 消息监控核心 =====
bot.on("text", async (ctx) => {
  try {
    if (!MONITOR_GROUPS.includes(ctx.chat.id)) return;
    if (!ctx.message?.text) return;
    if (ctx.from?.is_bot) return;

    const text = ctx.message.text;

    // 🚫 黑名单（用缓存）
    if (blacklistCache.has(ctx.from.id)) return;

    // 🔍 关键词匹配（用缓存）
    const hit = keywordCache.find(k => text.includes(k));
    if (!hit) return;

    // 写日志
    await run(
      `INSERT INTO logs (user_id, username, chat_id, chat_title, keyword, text)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        ctx.from.id,
        ctx.from.first_name || "",
        ctx.chat.id,
        ctx.chat.title || "",
        hit,
        text
      ]
    );

    // 上报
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

bot.launch();
console.log("Bot started");
