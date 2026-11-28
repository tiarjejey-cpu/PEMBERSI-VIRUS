const WebSocket = require('ws');
const wss = new WebSocket.Server({ port: 8080 });
const admins = new Set();
const clients = new Map();
let n = 1;
wss.on('connection', ws => {
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.type === 'admin') { admins.add(ws); ws.role = 'admin'; return; }
    if (m.type === 'register') {
      const id = 'C' + n++; ws.clientId = id; clients.set(id, ws);
      ws.send(JSON.stringify({ type: 'registered', id }));
      admins.forEach(a => a.readyState === 1 && a.send(JSON.stringify({ type: 'new_client', id, meta: m.meta })));
      return;
    }
    if (ws.role === 'admin') {
      const t = clients.get(m.to); if (t && t.readyState === 1) t.send(JSON.stringify(m)); return;
    }
    if (ws.clientId) { admins.forEach(a => { if (a.readyState === 1) { m.from = ws.clientId; a.send(JSON.stringify(m)); } }); }
  });
});
console.log('Relay jalan di 8080');
