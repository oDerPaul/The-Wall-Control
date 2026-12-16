// Kurztest für den LAN-Sync: Master und Slave auf diesem Rechner, echte UDP-Broadcasts über die Netzwerkkarte.
// Läuft im GitHub-Build unter Linux. Aufruf: node scripts/test-lansync.js
const assert = require('assert');
const { LanSync } = require('../src/main/lansync.js');

const port = 26464, got = { master: [], slave: [] }, events = [];
const make = (role, sf) => new LanSync({
  body: () => ({ sf, test: role }),
  packet: (p, m) => got[role].push([p.role, p.surface, m.test]),
  event: (e) => events.push([role, e.type]),
});
const master = make('master', 'wall'), slave = make('slave', 'ceiling');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  master.apply({ role: 'master', port, target: '' });
  slave.apply({ role: 'slave', port, target: '' });
  await wait(500);
  for (let i = 0; i < 10; i++) { master.send(); slave.send(); await wait(50); }
  master.event({ type: 'test' });
  await wait(300);
  const errors = [master, slave].map((s) => s.error || s.sendError).filter(Boolean);
  const peers = master.online(Date.now()).length + slave.online(Date.now()).length;
  master.close();
  slave.close();
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(peers, 2, 'Master und Slave sehen sich nicht');
  assert.deepStrictEqual(got.slave[0], ['master', 'wall', 'master']);
  assert.deepStrictEqual(got.master[0], ['slave', 'ceiling', 'slave']);
  assert.deepStrictEqual(events, [['slave', 'test']], 'Ereignis muss genau einmal ankommen');
  console.log(`LAN-Sync OK (${process.platform}): ${got.slave.length} / ${got.master.length} Pakete, Ereignis genau einmal`);
})().catch((e) => { console.error(e.message); process.exit(1); });
