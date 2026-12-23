const API = "https://api.telegram.org";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8" }
});

const parseIds = (value = "") => value.split(",").map(x => x.trim()).filter(Boolean);
const isAdmin = (userId, env) =>
  String(userId) === String(env.OWNER_ID || "") ||
  parseIds(env.ADMIN_IDS).includes(String(userId));

async function telegram(env, method, payload) {
  const response = await fetch(`${API}/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!data.ok) throw new Error(data.description || "Telegram API error");
  return data.result;
}

async function send(env, chatId, text, replyMarkup) {
  return telegram(env, "sendMessage", {
    chat_id: chatId,
    text,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {})
  });
}

const mainKeyboard = (env) => ({
  inline_keyboard: [
    [{ text: "🛍️ Áruház", url: env.STORE_URL || "https://brizseko.mozello.shop" }],
    [{ text: "🎟️ Kuponok", callback_data: "menu:coupons" }, { text: "📢 Hírek", callback_data: "menu:news" }],
    [{ text: "ℹ️ Információk", callback_data: "menu:info" }, { text: "☎️ Kapcsolat", callback_data: "menu:contact" }],
    [{ text: "🧾 Rendelés", url: env.STORE_URL || "https://brizseko.mozello.shop" }]
  ]
});

const adminKeyboard = () => ({
  inline_keyboard: [
    [{ text: "📣 Hír küldése", callback_data: "admin:broadcast" }],
    [{ text: "📊 Statisztikák", callback_data: "admin:stats" }],
    [{ text: "↩️ Vásárlói menü", callback_data: "menu:home" }]
  ]
});

async function rememberSubscriber(env, chatId) {
  const key = "subscribers";
  const current = await env.BOT_KV.get(key, "json") || [];
  if (!current.includes(String(chatId))) {
    current.push(String(chatId));
    await env.BOT_KV.put(key, JSON.stringify(current));
  }
}

async function answerCallback(env, callbackId, text = "") {
  await telegram(env, "answerCallbackQuery", {
    callback_query_id: callbackId,
    ...(text ? { text } : {})
  });
}

async function handleMessage(update, env) {
  const message = update.message;
  if (!message?.chat?.id || !message.from) return;
  const chatId = String(message.chat.id);
  const userId = String(message.from.id);
  const text = String(message.text || "").trim();

  await rememberSubscriber(env, chatId);

  if (text === "/start" || text === "/menu") {
    await send(env, chatId, "🥤 Üdvözöl a Brizséko!
Egy korty különlegesség.\n\nMiben segíthetünk?", mainKeyboard(env));
    if (isAdmin(userId, env)) {
      await send(env, chatId, "🔐 Adminisztrátori menü:", adminKeyboard());
    }
    return;
  }

  if (text === "/help") {
    await send(env, chatId, "Használd az alábbi menüt az áruház, kuponok és hírek eléréséhez.\nAdminoknak: /admin", mainKeyboard(env));
    return;
  }

  if (text === "/admin") {
    if (!isAdmin(userId, env)) {
      await send(env, chatId, "Ehhez a menühöz nincs jogosultságod.");
      return;
    }
    await send(env, chatId, "🔐 Brizséko Admin", adminKeyboard());
    return;
  }

  if (isAdmin(userId, env)) {
    const pending = await env.BOT_KV.get(`broadcast:${userId}`);
    if (pending === "waiting") {
      if (!text || text.startsWith("/")) {
        await send(env, chatId, "Kérlek, küldd el a hír szövegét egy sima üzenetben.");
        return;
      }
      await env.BOT_KV.put(`broadcast-preview:${userId}`, text, { expirationTtl: 600 });
      await env.BOT_KV.delete(`broadcast:${userId}`);
      await send(env, chatId, "👀 Hír előnézete:\n\n" + text + "\n\nElküldjem minden feliratkozónak?", {
        inline_keyboard: [[
          { text: "✅ Küldés", callback_data: "admin:broadcast-confirm" },
          { text: "❌ Mégse", callback_data: "admin:broadcast-cancel" }
        ]]
      });
      return;
    }
  }

  await send(env, chatId, "A menü használatához válassz egy gombot:", mainKeyboard(env));
}

async function handleCallback(update, env) {
  const query = update.callback_query;
  if (!query) return;
  const chatId = String(query.message?.chat?.id || "");
  const userId = String(query.from?.id || "");
  const data = String(query.data || "");
  await answerCallback(env, query.id);

  if (data.startsWith("admin:") && !isAdmin(userId, env)) {
    await send(env, chatId, "Ehhez a művelethez nincs jogosultságod.");
    return;
  }

  if (data === "menu:home") {
    await send(env, chatId, "🥤 Brizséko – Egy korty különlegesség", mainKeyboard(env));
  } else if (data === "menu:coupons") {
    await send(env, chatId, env.COUPONS_TEXT || "Jelenleg nincs aktív kupon. Nézz vissza később! 🎟️", mainKeyboard(env));
  } else if (data === "menu:news") {
    await send(env, chatId, "📢 Brizséko hírekért látogass el a weboldalunkra.", {
      inline_keyboard: [[{ text: "Brizséko weboldal", url: env.STORE_URL || "https://brizseko.mozello.shop" }]]
    });
  } else if (data === "menu:info") {
    await send(env, chatId, "🥤 Brizséko – Egy korty különlegesség.\nA termékek és az aktuális információk a webáruházban találhatók.", mainKeyboard(env));
  } else if (data === "menu:contact") {
    await send(env, chatId, env.CONTACT_TEXT || "Kapcsolat: a Brizséko webáruház Kapcsolat oldalán.", {
      inline_keyboard: [[{ text: "Kapcsolat oldal", url: (env.STORE_URL || "https://brizseko.mozello.shop") + "/kapcsolat" }]]
    });
  } else if (data === "admin:broadcast") {
    await env.BOT_KV.put(`broadcast:${userId}`, "waiting", { expirationTtl: 600 });
    await send(env, chatId, "Írd meg a hírt egyetlen üzenetben. Először csak előnézetet készítek; küldés előtt még jóvá kell hagynod.");
  } else if (data === "admin:broadcast-confirm") {
    const announcement = await env.BOT_KV.get(`broadcast-preview:${userId}`);
    if (!announcement) {
      await send(env, chatId, "Az előnézet lejárt. Indíts új hírküldést.");
      return;
    }
    const subscribers = await env.BOT_KV.get("subscribers", "json") || [];
    let sent = 0;
    for (const target of subscribers) {
      try {
        await send(env, target, announcement);
        sent++;
      } catch {
        // A hibás vagy letiltott címzettek nem állíthatják meg a többi küldést.
      }
    }
    await env.BOT_KV.delete(`broadcast-preview:${userId}`);
    await send(env, chatId, `✅ Hírküldés befejezve. Sikeres kézbesítések: ${sent}/${subscribers.length}.`, adminKeyboard());
  } else if (data === "admin:broadcast-cancel") {
    await env.BOT_KV.delete(`broadcast-preview:${userId}`);
    await env.BOT_KV.delete(`broadcast:${userId}`);
    await send(env, chatId, "A hírküldést megszakítottam.", adminKeyboard());
  } else if (data === "admin:stats") {
    const subscribers = await env.BOT_KV.get("subscribers", "json") || [];
    await send(env, chatId, `📊 Brizséko bot statisztika\nFeliratkozott beszélgetések: ${subscribers.length}\nAdminisztrátori jogosultság: aktív`, adminKeyboard());
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") {
      return json({ service: "Brizséko Telegram Bot", status: "ok" });
    }
    if (request.method !== "POST" || url.pathname !== "/telegram/webhook") {
      return json({ error: "Not found" }, 404);
    }
    const suppliedSecret = request.headers.get("X-Telegram-Bot-Api-Secret-Token") || "";
    if (!env.TELEGRAM_WEBHOOK_SECRET || suppliedSecret !== env.TELEGRAM_WEBHOOK_SECRET) {
      return json({ error: "Unauthorized" }, 401);
    }
    let update;
    try { update = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
    try {
      if (update.message) await handleMessage(update, env);
      if (update.callback_query) await handleCallback(update, env);
      return json({ ok: true });
    } catch (error) {
      return json({ error: "Bot processing failed" }, 500);
    }
  }
};
