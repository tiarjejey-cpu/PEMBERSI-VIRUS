const WebSocket = require('ws');
const fs = require('fs');

const PORT = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port: PORT });
const admins = new Set();
const clients = new Map();

let users = {};
if (fs.existsSync('users.json')) {
    users = JSON.parse(fs.readFileSync('users.json'));
}

wss.on('connection', ws => {
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }

    if (m.type === 'login') {
      if (users[m.user] && users[m.user].pass === m.pass) {
        const today = new Date().toISOString().split('T')[0]; 
        if (users[m.user].expired && users[m.user].expired < today) {
          ws.send(JSON.stringify({ type: 'auth_error', msg: 'AKUN EXPIRED! Silakan hubungi Admin.' }));
          return;
        }
        ws.send(JSON.stringify({ type: 'auth_success', user: m.user, role: users[m.user].role, expired: users[m.user].expired }));
      } else {
        ws.send(JSON.stringify({ type: 'auth_error', msg: 'Username/Password salah!' }));
      }
      return;
    }

    if (m.type === 'register') {
      if (users[m.user]) {
        ws.send(JSON.stringify({ type: 'auth_error', msg: 'Username sudah dipakai!' }));
      } else {
        const expDate = new Date();
        expDate.setDate(expDate.getDate() + 7);
        const expStr = expDate.toISOString().split('T')[0];

        users[m.user] = { pass: m.pass, role: 'user', expired: expStr };
        fs.writeFileSync('users.json', JSON.stringify(users, null, 2));
        ws.send(JSON.stringify({ type: 'auth_success', user: m.user, role: 'user', expired: expStr }));
      }
      return;
    }

    if (m.type === 'admin') { admins.add(ws); ws.role = 'admin'; return; }
    
    if (m.type === 'register_target') {
      const id = 'C' + Math.floor(Math.random() * 999);
      ws.clientId = id; clients.set(id, ws);
      admins.forEach(a => { if (a.readyState === 1) a.send(JSON.stringify({ type: 'new_client', id: id })) });
      return;
    }
    
    if (ws.role === 'admin') {
      const t = clients.get(m.to);
      if (t && t.readyState === 1) t.send(JSON.stringify(m));
      return;
    }
    
    if (ws.clientId) {
      admins.forEach(a => { if (a.readyState === 1) { m.from = ws.clientId; a.send(JSON.stringify(m)); } });
    }
  });
});

console.log('SaaS Server jalan di port ' + PORT);
