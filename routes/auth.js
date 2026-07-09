const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const router = express.Router();

router.get('/login', (req, res) => {
  if (req.session?.userId) return res.redirect('/dashboard');
  res.send(loginPage());
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1 AND is_active = true', [email.toLowerCase().trim()]);
    const user = result.rows[0];
    if (!user) return res.send(loginPage('Invalid email or password.'));
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.send(loginPage('Invalid email or password.'));
    await pool.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);
    req.session.userId = user.id;
    req.session.email = user.email;
    req.session.role = user.role;
    res.redirect('/dashboard');
  } catch (err) {
    console.error(err);
    res.send(loginPage('Something went wrong. Try again.'));
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/login'));
});

function loginPage(error = '') {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Cash Map — Login</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{background:#0a0a0a;font-family:'Inter',sans-serif;color:#efefef;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
.card{width:100%;max-width:420px;background:#141414;border:1px solid #222;border-radius:14px;padding:48px 40px}
.logo{font-size:28px;font-weight:700;color:#c9a84c;letter-spacing:-0.5px;margin-bottom:8px}
.sub{font-size:14px;color:#555;margin-bottom:40px}
label{display:block;font-size:12px;font-weight:600;color:#555;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:8px}
input{width:100%;background:#0f0f0f;border:1px solid #222;border-radius:8px;padding:12px 16px;font-size:15px;color:#efefef;font-family:'Inter',sans-serif;outline:none;margin-bottom:20px}
input:hover,input:focus{border-color:#c9a84c}
button{width:100%;background:#c9a84c;color:#0a0a0a;border:none;border-radius:8px;padding:14px;font-size:15px;font-weight:700;font-family:'Inter',sans-serif;cursor:pointer;margin-top:4px}
button:hover{background:#b8962e}
.error{background:#1a0a0a;border:1px solid #c0392b;border-radius:8px;padding:12px 16px;font-size:13px;color:#e74c3c;margin-bottom:20px}
</style>
</head>
<body>
<div class="card">
  <div class="logo">Cash Map</div>
  <div class="sub">Performance Dashboard</div>
  ${error ? `<div class="error">${error}</div>` : ''}
  <form method="POST" action="/login">
    <label>Email</label>
    <input type="email" name="email" placeholder="you@example.com" required autofocus>
    <label>Password</label>
    <input type="password" name="password" placeholder="••••••••" required>
    <button type="submit">Sign in →</button>
  </form>
</div>
</body>
</html>`;
}

module.exports = router;
