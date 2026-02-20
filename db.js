import sqlite3 from "sqlite3";

const db = new sqlite3.Database("./data.sqlite");

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      service TEXT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      comment TEXT
    )
  `);
});

export default db;