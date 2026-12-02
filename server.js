[03.12.2026 3:30] BYTEFIX: const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const BOT_TOKEN = process.env.BOT_TOKEN || '9087012213:AAEJsTTg32E_ZpgiOkkNxKBuvCEtZnytYoQ';
const ADMIN_ID = Number(process.env.ADMIN_ID || 5539767277);
const JSONBIN_BIN_ID = process.env.JSONBIN_BIN_ID || '';
const JSONBIN_API_KEY = process.env.JSONBIN_API_KEY || '';

const API_BASE = https://api.telegram.org/bot${BOT_TOKEN};
const DATA_FILE = path.join(__dirname, 'data.json');

const DEFAULT_APPROVED_REVIEWS = [
{
id: 'rev_1',
author: 'Артём Соколов',
rating: 5,
device: 'Acer Nitro 5 · Чистка и термопаста',
text: 'Ноутбук грелся до 95° и выключался в играх. Мастер приехал в выбранное время, почистил систему охлаждения, заменил термопасту и показал температуры под нагрузкой.',
date: '2 дня назад',
status: 'published',
},
{
id: 'rev_2',
author: 'Екатерина Морозова',
rating: 5,
device: 'HP Pavilion · Установка Windows 11',
text: 'Система зависала после обновления. Специалист приехал домой, бережно перенёс фотографии и документы, установил чистую Windows и нужные программы.',
date: '5 дней назад',
status: 'published',
},
{
id: 'rev_3',
author: 'Илья Волков',
rating: 5,
device: 'Домашний ПК · Установка NVMe SSD',
text: 'Быстро и по делу. Поставили SSD, клонировали систему — компьютер стал загружаться за 8 секунд вместо полутора минут.',
date: '1 неделю назад',
status: 'published',
},
];

function normalizeDb(raw) {
return {
leads: Array.isArray(raw && raw.leads) ? raw.leads : [],
reviews: Array.isArray(raw && raw.reviews) ? raw.reviews : DEFAULT_APPROVED_REVIEWS,
};
}

function readLocalDb() {
try {
if (!fs.existsSync(DATA_FILE)) {
const initial = { leads: [], reviews: DEFAULT_APPROVED_REVIEWS };
fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
return initial;
}
return normalizeDb(JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')));
} catch {
return { leads: [], reviews: DEFAULT_APPROVED_REVIEWS };
}
}

function writeLocalDb(db) {
try {
fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8');
} catch {}
}

async function loadData() {
if (JSONBIN_BIN_ID && JSONBIN_API_KEY) {
try {
const res = await fetch(https://api.jsonbin.io/v3/b/${encodeURIComponent(JSONBIN_BIN_ID)}/latest, {
headers: { 'X-Master-Key': JSONBIN_API_KEY },
});
if (res.ok) {
const json = await res.json();
const db = normalizeDb(json.record);
writeLocalDb(db);
return db;
}
} catch {}
}
return readLocalDb();
}

async function saveData(db) {
writeLocalDb(db);
if (JSONBIN_BIN_ID && JSONBIN_API_KEY) {
try {
await fetch(https://api.jsonbin.io/v3/b/${encodeURIComponent(JSONBIN_BIN_ID)}, {
method: 'PUT',
headers: {
'Content-Type': 'application/json',
'X-Master-Key': JSONBIN_API_KEY,
},
body: JSON.stringify(db),
});
} catch {}
}
}

function isAuthorized(userId) {
return Number(userId) === ADMIN_ID;
}

function escapeHtml(str) {
return String(str ?? '')
.replace(/&/g, '&')
.replace(/</g, '<')
.replace(/>/g, '>')
.replace(/"/g, '"');
}

async function tgRequest(method, body) {
const res = await fetch(${API_BASE}/${method}, {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(body),
});
return res.json();
}

const STATUS_LABELS = {
pending: '⏳ В ожидании',
active: '🔥 Активная',
archive: '📦 В архиве',
};

function getMainMenuKeyboard() {
return {
inline_keyboard: [
[
{ text: '⏳ В ожидании', callback_data: 'leads_tab:pending:0' },
{ text: '🔥 Активные', callback_data: 'leads_tab:active:0' },
{ text: '📦 Архив', callback_data: 'leads_tab:archive:0' },
],
[
{ text: '📝 Отзывы на проверке', callback_data: 'reviews_pending:0' },
],
],
};
}

function getLeadDetailKeyboard(lead) {
const rows = [];
if (lead.status !== 'active') {
rows.push([{ text: '🔥 В активные', callback_data: lead_set:${lead.id}:active }]);
}
if (lead.status !== 'pending') {
rows.push([{ text: '⏳ В ожидании', callback_data: lead_set:${lead.id}:pending }]);
}
if (lead.status !== 'archive') {
rows.
[03.12.2026 3:30] BYTEFIX: push([{ text: '📦 В архив', callback_data: lead_set:${lead.id}:archive }]);
}
rows.push([{ text: '⬅️ К списку раздела', callback_data: leads_tab:${lead.status}:0 }]);
return { inline_keyboard: rows };
}

function getReviewModerationKeyboard(reviewId) {
return {
inline_keyboard: [
[
{ text: '✅ Опубликовать', callback_data: rev_mod:${reviewId}:publish },
{ text: '🗑 Удалить', callback_data: rev_mod:${reviewId}:delete },
],
],
};
}

function formatFullLeadCard(lead) {
return [
<b>Заявка #${escapeHtml(lead.shortCode)}</b> · <b>${STATUS_LABELS[lead.status] || lead.status}</b>,
``,
<b>Имя:</b> ${escapeHtml(lead.name)},
<b>Телефон:</b> <code>${escapeHtml(lead.phone)}</code>,
<b>Станция метро:</b> ${escapeHtml(lead.metro)},
<b>Устройство:</b> ${escapeHtml(lead.device)},
<b>Описание проблемы:</b> ${escapeHtml(lead.problem)},
<b>Когда позвонить:</b> ${escapeHtml(lead.callTime)},
<b>Согласие с политикой:</b> ${lead.privacyAgreed ? 'Да' : 'Нет'},
<b>Создана:</b> ${escapeHtml(lead.createdAt)},
].join('\n');
}

function formatReviewModerationCard(rev) {
const stars = '★'.repeat(rev.rating) + '☆'.repeat(5 - rev.rating);
return [
<b>Новый отзыв на верификацию</b>,
``,
<b>Автор:</b> ${escapeHtml(rev.author)},
<b>Оценка:</b> ${stars} (${rev.rating}/5),
<b>Устройство / услуга:</b> ${escapeHtml(rev.device || 'Не указано')},
<b>Текст отзыва:</b>,
<blockquote>${escapeHtml(rev.text)}</blockquote>,
<b>Дата:</b> ${escapeHtml(rev.date)},
].join('\n');
}

async function sendAdminMessage(text, replyMarkup) {
await tgRequest('sendMessage', {
chat_id: ADMIN_ID,
text,
parse_mode: 'HTML',
reply_markup: replyMarkup,
});
}

async function showLeadsTab(chatId, messageId, status, page = 0) {
const db = await loadData();
const list = db.leads.filter((l) => l.status === status);
const pageSize = 5;
const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
const safePage = Math.max(0, Math.min(page, totalPages - 1));
const slice = list.slice(safePage * pageSize, safePage * pageSize + pageSize);

const title = ${STATUS_LABELS[status] || status} (${list.length});
const text = slice.length
? <b>${title}</b>\nНажмите на заявку, чтобы открыть полную карточку или сменить статус:
: <b>${title}</b>\nВ этом разделе пока нет заявок.;

const keyboardRows = slice.map((lead) => ([
{
text: #${lead.shortCode} · ${lead.name} · ${lead.metro},
callback_data: lead_view:${lead.id},
},
]));

if (totalPages > 1) {
const nav = [];
if (safePage > 0) nav.push({ text: '‹ Назад', callback_data: leads_tab:${status}:${safePage - 1} });
nav.push({ text: ${safePage + 1}/${totalPages}, callback_data: 'noop' });
if (safePage < totalPages - 1) nav.push({ text: 'Вперёд ›', callback_data: leads_tab:${status}:${safePage + 1} });
keyboardRows.push(nav);
}

keyboardRows.push([
{ text: '⏳ В ожидании', callback_data: 'leads_tab:pending:0' },
{ text: '🔥 Активные', callback_data: 'leads_tab:active:0' },
{ text: '📦 Архив', callback_data: 'leads_tab:archive:0' },
]);
keyboardRows.push([{ text: '🏠 Главное меню', callback_data: 'main_menu' }]);

await tgRequest('editMessageText', {
chat_id: chatId,
message_id: messageId,
text,
parse_mode: 'HTML',
reply_markup: { inline_keyboard: keyboardRows },
});
}

async function showPendingReviews(chatId, messageId, page = 0) {
const db = await loadData();
const pending = db.reviews.filter((r) => r.status === 'pending');

if (!pending.length) {
await tgRequest('editMessageText', {
chat_id: chatId,
message_id: messageId,
text: '<b>📝 Отзывы на проверке</b>\nНовых отзывов на модерации сейчас нет.',
parse_mode: 'HTML',
reply_markup: getMainMenuKeyboard(),
});
return;
}

const safePage = Math.max(0, Math.min(page, pending.length - 1));
const rev = pending[safePage];

const rows = [
[
{ text: '✅ Опубликовать', callback_data: rev_mod:${rev.id}:publish },
{ text: '🗑 Удалить', callback_data: rev_mod:${rev.id}:delete },
],
];

if (pending.length > 1) {
const nav = [];
if (safePage > 0) nav.push({ text: '‹ Пред.', callback_data: reviews_pending:${safePage - 1} });
nav.push({ text: ${safePage + 1} из ${pending.length}, callback_data: 'noop' });
[03.12.2026 3:30] BYTEFIX: if (safePage < pending.length - 1) nav.push({ text: 'След. ›', callback_data: reviews_pending:${safePage + 1} });
rows.push(nav);
}

rows.push([{ text: '🏠 Главное меню', callback_data: 'main_menu' }]);

await tgRequest('editMessageText', {
chat_id: chatId,
message_id: messageId,
text: formatReviewModerationCard(rev),
parse_mode: 'HTML',
reply_markup: { inline_keyboard: rows },
});
}

let pollOffset = 0;

async function pollTelegram() {
while (true) {
try {
const resp = await fetch(${API_BASE}/getUpdates?timeout=25&offset=${pollOffset});
const data = await resp.json();

  if (data.ok && Array.isArray(data.result)) {
    for (const update of data.result) {
      pollOffset = update.update_id + 1;

      if (update.message && update.message.from) {
        if (!isAuthorized(update.message.from.id)) continue;
        const text = (update.message.text || '').trim();
        if (text === '/start' || text === '/menu') {
          await sendAdminMessage(
            '<b>Micro Center · Панель управления</b>\nВыберите раздел:',
            getMainMenuKeyboard()
          );
        }
      }

      if (update.callback_query && update.callback_query.from) {
        const cq = update.callback_query;
        if (!isAuthorized(cq.from.id)) continue;

        const action = cq.data || '';
        const msg = cq.message;
        const chatId = msg ? msg.chat.id : ADMIN_ID;
        const messageId = msg ? msg.message_id : null;

        await tgRequest('answerCallbackQuery', { callback_query_id: cq.id });

        if (action === 'noop') continue;

        if (action === 'main_menu' && messageId) {
          await tgRequest('editMessageText', {
            chat_id: chatId,
            message_id: messageId,
            text: '<b>Micro Center · Панель управления</b>\nВыберите раздел:',
            parse_mode: 'HTML',
            reply_markup: getMainMenuKeyboard(),
          });
          continue;
        }

        if (action.startsWith('leads_tab:') && messageId) {
          const [, status, pageStr] = action.split(':');
          await showLeadsTab(chatId, messageId, status, Number(pageStr) || 0);
          continue;
        }

        if (action.startsWith('lead_view:') && messageId) {
          const leadId = action.split(':')[1];
          const db = await loadData();
          const lead = db.leads.find((l) => l.id === leadId);
          if (lead) {
            await tgRequest('editMessageText', {
              chat_id: chatId,
              message_id: messageId,
              text: formatFullLeadCard(lead),
              parse_mode: 'HTML',
              reply_markup: getLeadDetailKeyboard(lead),
            });
          }
          continue;
        }

        if (action.startsWith('lead_set:')) {
          const [, leadId, newStatus] = action.split(':');
          if (['pending', 'active', 'archive'].includes(newStatus)) {
            const db = await loadData();
            const lead = db.leads.find((l) => l.id === leadId);
            if (lead) {
              lead.status = newStatus;
              await saveData(db);
              if (messageId) {
                await tgRequest('editMessageText', {
                  chat_id: chatId,
                  message_id: messageId,
                  text: formatFullLeadCard(lead),
                  parse_mode: 'HTML',
                  reply_markup: getLeadDetailKeyboard(lead),
                });
              }
            }
          }
          continue;
        }

        if (action.startsWith('reviews_pending:') && messageId) {
          const pageStr = action.split(':')[1];
          await showPendingReviews(chatId, messageId, Number(pageStr) || 0);
          continue;
        }

        if (action.startsWith('rev_mod:')) {
          const [, revId, decision] = action.split(':');
          const db = await loadData();
          const idx = db.reviews.findIndex((r) => r.id === revId);
          if (idx !== -1) {
            const rev = db.reviews[idx];
            if (decision === 'publish') {
              rev.status = 'published';
              await saveData(db);
[03.12.2026 3:30] BYTEFIX: if (messageId) {
                await tgRequest('editMessageText', {
                  chat_id: chatId,
                  message_id: messageId,
                  text: ✅ <b>Отзыв опубликован на сайте</b>\n\n<b>Автор:</b> ${escapeHtml(rev.author)}\n<b>Оценка:</b> ${rev.rating}/5\n<b>Текст:</b> ${escapeHtml(rev.text)},
                  parse_mode: 'HTML',
                  reply_markup: getMainMenuKeyboard(),
                });
              }
            } else if (decision === 'delete') {
              db.reviews.splice(idx, 1);
              await saveData(db);
              if (messageId) {
                await tgRequest('editMessageText', {
                  chat_id: chatId,
                  message_id: messageId,
                  text:ss.env.JSONBIN_API_KEY || '';

const API_BASE = https://api.
                  parse_mode: 'HTML',
                  reply_markup: getMainMenuKeyboard(),
                });
              }
            }
          }
          continue;
        }
      }
    }
  }
} catch {
  await new Promise((r) => setTimeout(r, 3000));
}
}
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '64kb' }));

app.get('/health', (req, res) => {
res.json({ ok: true });
});

app.post('/api/leads', async (req, res) => {
const { name, phone, metro, device, problem, callTime, privacyAgreed } = req.body || {};
if (!name  !phone  !metro  !device  !problem || !callTime) {
return res.status(400).json({ ok: false, error: 'Заполнены не все обязательные поля' });
}

const db = await loadData();
const id = 'lead_' + crypto.randomBytes(4).toString('hex');
const shortCode = String(1000 + ((db.leads.length + 1) * 7) % 9000);
const createdAt = new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' });

const lead = {
id,
shortCode,
name: String(name).trim(),
phone: String(phone).trim(),
metro: String(metro).trim(),
device: String(device).trim(),
problem: String(problem).trim(),
callTime: String(callTime).trim(),
privacyAgreed: Boolean(privacyAgreed),
status: 'pending',
createdAt,
};

db.leads.unshift(lead);
await saveData(db);
await sendAdminMessage(formatFullLeadCard(lead), getLeadDetailKeyboard(lead));

return res.json({ ok: true, id: lead.id, shortCode: lead.shortCode });
});

app.get('/api/reviews', async (req, res) => {
const db = await loadData();
const published = db.reviews
.filter((r) => r.status === 'published')
.map(({ status, ...rest }) => rest);
return res.json({ ok: true, reviews: published });
});

app.post('/api/reviews', async (req, res) => {
const { author, rating, device, text } = req.body || {};
if (!author || !text) {
return res.status(400).json({ ok: false, error: 'Укажите имя и текст отзыва' });
}

const safeRating = Math.min(5, Math.max(1, Number(rating) || 5));
const db = await loadData();
const rev = {
id: 'rev_' + crypto.randomBytes(4).toString('hex'),
author: String(author).trim(),
rating: safeRating,
device: String(device || '').trim(),
text: String(text).trim(),
date: new Date().toLocaleDateString('ru-RU', { timeZone: 'Europe/Moscow' }),
status: 'pending',
};

db.reviews.unshift(rev);
await saveData(db);
await sendAdminMessage(formatReviewModerationCard(rev), getReviewModerationKeyboard(rev.id));

return res.json({ ok: true, id: rev.id, moderation: true });
});

app.listen(PORT, () => {
console.log(Micro Center server running on port ${PORT} for admin ${ADMIN_ID});
pollTelegram();
});