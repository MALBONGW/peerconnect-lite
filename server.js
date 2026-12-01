const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const session = require('express-session');
const path = require('path');

const app = express();
const db = new sqlite3.Database('peerconnect.db');

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));
app.use(session({ secret: 'peerconnect-secret', resave: false, saveUninitialized: false }));

// Create tables
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT, email TEXT UNIQUE, password TEXT, course TEXT
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT, content TEXT, module TEXT, author TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
});

// Home - show posts
app.get('/api/posts', (req, res) => {
  db.all('SELECT * FROM posts ORDER BY created_at DESC', [], (err, rows) => {
    res.json(rows || []);
  });
});

// Register
app.post('/api/register', async (req, res) => {
  const { name, email, password, course } = req.body;
  const hashed = await bcrypt.hash(password, 10);
  db.run('INSERT INTO users (name, email, password, course) VALUES (?,?,?,?)',
    [name, email, hashed, course], (err) => {
      if (err) return res.json({ success: false, message: 'Email already exists' });
      res.json({ success: true });
    });
});

// Login
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
    if (!user) return res.json({ success: false, message: 'User not found' });
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.json({ success: false, message: 'Wrong password' });
    req.session.user = user.name;
    res.json({ success: true, name: user.name });
  });
});

// Create post
app.post('/api/posts', (req, res) => {
  const { title, content, module } = req.body;
  const author = req.session.user || 'Guest';
  db.run('INSERT INTO posts (title, content, module, author) VALUES (?,?,?,?)',
    [title, content, module, author], () => {
      res.json({ success: true });
    });
});

app.listen(3000, () => console.log('PeerConnect running on http://localhost:3000'));