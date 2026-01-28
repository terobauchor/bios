const express = require("express");
const session = require("express-session");
const sqlite3 = require("sqlite3").verbose();
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const app = express();
const db = new sqlite3.Database("./database.db");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

app.use(session({
  secret: "change-this-secret",
  resave: false,
  saveUninitialized: false
}));

// DB init
db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS config (
      key TEXT PRIMARY KEY,
      value TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      username TEXT PRIMARY KEY,
      password TEXT
    )
  `);

  // default admin (CHANGE AFTER LOGIN)
  db.run(`
    INSERT OR IGNORE INTO users VALUES ('dell', 'ilovecarrots')
  `);
});

// Auth middleware
function auth(req, res, next) {
  if (!req.session.user) return res.status(401).end();
  next();
}

// Login
app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  db.get(
    "SELECT * FROM users WHERE username=? AND password=?",
    [username, password],
    (err, row) => {
      if (!row) return res.status(403).end();
      req.session.user = username;
      res.json({ ok: true });
    }
  );
});

// Save config
app.post("/api/config", auth, (req, res) => {
  const entries = Object.entries(req.body);
  const stmt = db.prepare("REPLACE INTO config VALUES (?, ?)");

  entries.forEach(([k, v]) => stmt.run(k, v));
  stmt.finalize();

  res.json({ saved: true });
});

// Load config
app.get("/api/config", (req, res) => {
  db.all("SELECT * FROM config", (err, rows) => {
    const obj = {};
    rows.forEach(r => obj[r.key] = r.value);
    res.json(obj);
  });
});

// Uploads
const upload = multer({ dest: "public/uploads" });
app.post("/api/upload", auth, upload.single("file"), (req, res) => {
  res.json({ path: `/uploads/${req.file.filename}` });
});

app.listen(3000, () => console.log("Running on http://localhost:3000"));
