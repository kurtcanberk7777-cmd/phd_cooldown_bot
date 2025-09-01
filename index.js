// index.js
import 'dotenv/config';
import { Bot } from 'grammy';

const token = process.env.BOT_TOKEN;
if (!token) throw new Error('BOT_TOKEN is missing');

const TARGET_IDS = (process.env.TARGET_USER_ID || '')
  .split(',')
  .map(s => Number(s.trim()))
  .filter(Boolean);

if (TARGET_IDS.length === 0) {
  console.warn('TARGET_USER_ID not set; bot will not throttle anyone.');
}

const COOLDOWN_MS = Number(process.env.COOLDOWN_SECONDS || 30) * 1000;

// chatId -> Map<userId, lastTimestampMs>
const lastByChat = new Map();

const bot = new Bot(token);

bot.on('message', async ctx => {
  try {
    const { from, chat, message } = ctx;
    if (!from || !chat || (chat.type !== 'group' && chat.type !== 'supergroup')) return;

    // застосовуємо правило лише до вказаних користувачів
    if (!TARGET_IDS.includes(from.id)) return;

    const now = Date.now();
    const usersMap = lastByChat.get(chat.id) || new Map();
    const last = usersMap.get(from.id) || 0;

    // якщо раніше ніж через COOLDOWN_MS — видаляємо повідомлення
    if (now - last < COOLDOWN_MS) {
      await ctx.api.deleteMessage(chat.id, message.message_id).catch(() => {});
      // (необов'язково) коротке попередження:
      // const warn = await ctx.reply('Зачекайте перед наступним повідомленням.', { reply_to_message_id: message.message_id }).catch(() => null);
      // if (warn) setTimeout(() => ctx.api.deleteMessage(chat.id, warn.message_id).catch(() => {}), 2000);
      return;
    }

    // дозволено — оновлюємо час
    usersMap.set(from.id, now);
    lastByChat.set(chat.id, usersMap);
  } catch (e) {
    console.error('Handler error:', e);
  }
});

bot.catch(err => console.error('Bot error:', err));
bot.start();
console.log('LexLimiter is running…');
