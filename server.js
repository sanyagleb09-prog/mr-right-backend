import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import dotenv from "dotenv";
import db from "./db.js";

dotenv.config();

const app = express();

const PORT = process.env.PORT || 8080;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";

app.use(helmet());
app.use(morgan("tiny"));
app.use(express.json({ limit: "50kb" }));

app.use(
  cors({
    origin: ALLOWED_ORIGIN === "*" ? true : ALLOWED_ORIGIN,
    methods: ["GET", "POST"],
  })
);

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

function cleanPhone(phone) {
  return String(phone || "").replace(/[^\d+]/g, "").trim();
}

function isValidPhone(phone) {
  // простая проверка: минимум 10 цифр
  const digits = phone.replace(/[^\d]/g, "");
  return digits.length >= 10;
}

async function sendTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const body = {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true
  };

  // node 18+ имеет fetch
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const t = await resp.text();
    console.error("Telegram send failed:", t);
  }
}

app.post("/api/book", (req, res) => {
  const service = (req.body.service || "").toString().slice(0, 120);
  const name = (req.body.name || "").toString().trim().slice(0, 80);
  const phone = cleanPhone(req.body.phone);
  const comment = (req.body.comment || "").toString().trim().slice(0, 500);

  if (!name) return res.status(400).json({ ok: false, error: "Имя обязательно" });
  if (!phone) return res.status(400).json({ ok: false, error: "Телефон обязателен" });
  if (!isValidPhone(phone)) return res.status(400).json({ ok: false, error: "Телефон некорректный" });

  const createdAt = new Date().toISOString();

  db.run(
    `INSERT INTO bookings (created_at, service, name, phone, comment) VALUES (?, ?, ?, ?, ?)`,
    [createdAt, service, name, phone, comment],
    async function (err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ ok: false, error: "Ошибка сервера" });
      }

      // Telegram (опционально)
      try {
        const msg =
          `✂️ <b>Новая запись</b>\n` +
          `<b>Услуга:</b> ${service || "—"}\n` +
          `<b>Имя:</b> ${name}\n` +
          `<b>Телефон:</b> ${phone}\n` +
          `<b>Комментарий:</b> ${comment || "—"}\n` +
          `<b>Время:</b> ${createdAt}`;
        await sendTelegram(msg);
      } catch (e) {
        console.error("Telegram error:", e);
      }

      res.json({ ok: true, id: this.lastID });
    }
  );
});

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});