const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), vm = require('vm');
const Core = require('../src/core.js'), Mores = require('../src/mores.js'); global.Core = Core; global.Mores = Mores;
const Demo = require('../src/demo.js');
const T = '2026-06-15', clock = { now: T + 'T04:00:00.000Z', today: T }, em = k => k + '@demo.example';
const fresh = () => { const db = Demo.front(T); db.mores = Mores.read(Demo.sheets(T)); return db; };
const run = (db, who, a, p) => Core.handle(db, em(who), a, p, clock);
const view = (db, who) => { const r = run(db, who, 'view'); assert.equal(r.ok, true, r.message); return r.view; };
const no = (db, who, a, p, re) => { const r = run(db, who, a, p); assert.equal(r.ok, false, 'should be refused'); assert.match(r.message, re); assert.equal(db.dirty.length, 0); };
const ext = v => v.requests.filter(r => r.ext);

test('finance requests follow the Mores rule, not the roles here', () => {
  const db = fresh(), all = db.mores.requests.length;
  assert.equal(ext(view(db, 'bima')).length, all);                                   // finance team
  assert.ok(ext(view(db, 'laras')).every(r => r.owner === em('laras')));             // requester only
  assert.equal(ext(view(db, 'sekar')).length, 0);                                    // nobody's business
  Core.find(db.users, em('sekar')).access.finance = 'admin';
  assert.equal(ext(view(db, 'sekar')).length, 0, 'a role here must not open Mores requests');
  db.mores.cc['Project Allocation'] = [em('sekar')]; assert.ok(ext(view(db, 'sekar')).length > 0);
});
test('waiting list: named directors, then level signers, and signed ones drop out', () => {
  const db = fresh(), q = k => ext(view(db, k)).filter(r => r.canDecide).map(r => r.lines[0].item).sort();
  assert.deepEqual(q('bima'), ['Taxi and tolls, client visits']);
  assert.deepEqual(q('raka'), ['Enumerator fees, batch 2']);                         // already signed the headset
  assert.deepEqual(q('galih'), ['AR headset rental', 'Enumerator fees, batch 2']);
  assert.ok(ext(view(db, 'galih')).every(r => !r.canPay && !r.canCancel));
});
test('nothing Mores owns can be filed here a second time', () => {
  const db = fresh();
  for (const a of ['submitLeave', 'submitMedical', 'submitFinance', 'markPaid']) no(db, 'bima', a, {}, /Mores App/);
  no(db, 'galih', 'decide', { id: db.mores.requests.at(-1).id, approve: true }, /not waiting/);
  const v = view(db, 'laras'); assert.equal(v.me.leave, null); assert.equal(v.me.medical, null); assert.deepEqual(v.off, []);
  assert.ok(v.people.every(p => p.status !== 'Working'), 'leave is unknown here, so no claim about who is in');
});
test('project spending comes from Mores, refused requests cost nothing, closed lines stay closed', () => {
  const db = fresh(), p = (k, id) => view(db, k).projects.find(x => x.id === id).money;
  const m = p('laras', 'STC90001');
  assert.equal(m.spent, 92e6 + 194e5 + 9e6 + 385e5); assert.equal(m.waiting, 86e4 + 74e6);
  assert.ok(m.spending.every(l => l.owner === em('laras')));
  assert.equal(m.spending.reduce((n, l) => n + l.amount, 0) + m.closed.amount, m.spent + m.waiting);
  assert.equal(p('bima', 'STC90001').closed.count, 0);
  assert.equal(p('bima', 'STC90004').spent, 0);
  assert.equal(p('bima', 'INF90003').waiting, 125e6);
});
test('projects are set up from the Mores list, with its name and code', () => {
  const db = fresh(), d = { status: 'Active', lead: em('laras'), members: [], start: T, end: T, value: 0, progress: 0, name: 'Fake', client: 'Fake' };
  no(db, 'laras', 'saveProject', d, /Mores project list/); no(db, 'laras', 'saveProject', { ...d, code: 'STC90001' }, /already set up/); no(db, 'arga', 'saveProject', { ...d, code: 'STC90006' }, /does not add projects/);
  const offered = view(db, 'laras').mores.projects.map(p => p.id); assert.deepEqual(offered.sort(), ['INF90007', 'STC90006']);
  assert.equal(run(db, 'laras', 'saveProject', { ...d, code: 'STC90006' }).ok, true);
  const row = Core.find(db.projects, 'STC90006'); assert.equal(row.name, 'Harbour visitor study'); assert.equal(row.client, 'Teluk Biru Port');
  assert.equal(run(db, 'laras', 'saveProject', { ...d, id: 'STC90006', progress: 5 }).ok, true); assert.equal(row.name, 'Harbour visitor study');
  assert.equal(view(db, 'arga').mores.projects, undefined);
});
test('people from Mores arrive with the lowest role, once, by an admin', () => {
  const db = fresh(); no(db, 'bima', 'importPeople', {}, /settings admin/);
  assert.equal(view(db, 'dimas').mores.toImport, 1); assert.equal(run(db, 'dimas', 'importPeople', {}).ok, true);
  const u = Core.find(db.users, em('dewi')); assert.ok(Core.MODULES.every(m => u.access[m] === 'user')); assert.equal(u.team, 'hq'); assert.equal(u.bod, false);
  no(db, 'dimas', 'importPeople', {}, /already here/);
});
test('a changed or missing sheet is reported, never shown as empty', () => {
  const t = Demo.sheets(T); t.requests[0][t.requests[0].indexOf('Overall Status')] = 'Status Akhir';
  assert.throws(() => Mores.read(t), /"Data" no longer has a column called "Overall Status"/);
  const db = fresh(); db.mores = { problem: 'Sheet gone', links: {} };
  assert.equal(view(db, 'dimas').mores.problem, 'Sheet gone'); assert.match(view(db, 'laras').mores.problem, /cannot be read/); assert.ok(!view(db, 'laras').mores.problem.includes('gone'));
  no(db, 'laras', 'submitFinance', {}, /Mores App/); no(db, 'laras', 'submitBudget', { projectId: 'STC90001', lines: [] }, /cannot be read/);
});

// Header rows copied from the real sheets on 23 December 2026. Rows below them are invented.
const REAL = {
  requests: ['Timestamp Pengajuan', 'Email Pengaju', 'ID Pengajuan', 'Nama', 'Jenis Pengajuan', 'Total', 'Ceklis Pernyataan', 'Auth Token', 'Status L1', 'Timestamp L1', 'Signer Email L1', 'Catatan L1', 'Tanda Tangan L1', 'Status L2', 'Timestamp L2', 'Signer Email L2', 'Catatan L2', 'Tanda Tangan L2', 'Status L3', 'Timestamp L3', 'Signer Email L3', 'Catatan L3', 'Tanda Tangan L3', 'Status L4', 'Timestamp L4', 'Signer Email L4', 'Catatan L4', 'Tanda Tangan L4', 'Status L5', 'Timestamp L5', 'Signer Email L5', 'Catatan L5', 'Tanda Tangan L5', 'QR Code Link', 'Generated PDF Form', 'Generated PDF Form (File Name)', 'Overall Status', 'Generated PDF Form (File Name) Windows Version', 'Timestamp Reminder'],
  items: ['ID Pengajuan', 'Proyek', 'Kategori Transaksi', 'Deskripsi', 'Nominal', 'Qty', 'Total Sub Item', 'Bukti Transaksi/Lampiran', 'Bukti Transaksi/Lampiran (File Name)', 'Bukti Transaksi/Lampiran (File Name) (Windows Version)', 'Bukti Transfer (URL)', 'Nama File Bukti Transfer (URL)', 'Waktu Transfer', 'Status Transfer'],
  users: ['Email', 'Nama', 'Divisi', 'Posisi/Jabatan', 'Finance Page?'],
  projects: ['', 'ID', 'Project Name', 'Client', 'Subclient', 'Desk/Divisi', 'Year', 'Status', 'Administasi', 'Keuangan', 'Subs', 'url_adm', 'url_fin', 'url_subs']
};
function real() {
  const r = Array(39).fill(''); r[0] = new Date('2026-12-01T20:00:00Z'); r[1] = 'Ana@co.example'; r[2] = 'A/26/001'; r[3] = 'Ana'; r[4] = 'Project Allocation'; r[5] = 'Rp 150.000.000';
  r[8] = 'Approved'; r[9] = new Date('2026-12-02T03:00:00Z'); r[10] = 'fin@co.example'; r[13] = 'Pending Level 2 BOD (two@co.example)'; r[14] = '02/12/2026 10:15:00'; r[15] = 'one@co.example'; r[36] = r[13]; r[34] = 'javascript:alert(1)';
  return { requests: [REAL.requests, r], items: [REAL.items, ['A/26/001', 'STC25001TBD - Client - CDA', 'Vendor', 'Survey', 15e7, 1, 15e7, 'https://drive.google.com/x', '', '', '', '', '', '']], users: [REAL.users, ['Fin@co.example', 'Fin', 'Finance', 'Manager', true], ['one@co.example', 'One', 'BOD', '', ''], ['two@co.example', 'Two', 'BOD', '', '']],
    approvals: [['Jenis Pengajuan', 'Level', 'Email'], ['Project Allocation', 1, 'fin@co.example'], ['Project Allocation', 2, 'one@co.example, two@co.example']], general: [['Sheetcode', 'Key', 'Value']], projects: [[], REAL.projects, ['', 'STC25001TBD', 'CDA', 'Client', '', 'Stracom', '2025', '02. On Going']] };
}
test('reads the real sheet layout: text amounts, both date styles, unsafe links dropped', () => {
  const r = Mores.read(real()).requests[0];
  assert.equal(r.amount, 15e7); assert.equal(r.start, '2026-12-02'); assert.equal(r.link, ''); assert.equal(r.status, 'Pending'); assert.deepEqual(r.pending, ['two@co.example']);
  assert.equal(r.levels[1].at, '2026-12-02T03:15:00.000Z'); assert.equal(r.lines[0].code, 'STC25001TBD');
});
test('Google adapter: reads the Mores sheets, never writes to them, and survives losing them', () => {
  const t = real(), own = {}, props = { DB_ID: 'OWN', MORES_FINANCE_SHEET: 'FIN', MORES_PROJECT_SHEET: 'PRJ', MORES_APP_URL: 'https://script.google.com/x', MORES_FINANCE_URL: 'https://script.google.com/y' }; let active = 'ana@co.example', gone = false;
  const readOnly = rows => new Proxy({ getDataRange: () => ({ getValues: () => rows }) }, { get(o, k) { if (!(k in o)) throw new Error('touched Mores: ' + String(k)); return o[k]; } });
  const books = { FIN: { Data: t.requests, 'Item Details': t.items, Config_UserAccess: t.users, Config_ApprovalLevel: t.approvals, Config_General: t.general }, PRJ: { 'Project List': t.projects } };
  Object.keys(Core.SCHEMA).forEach(n => own[n] = [Object.keys(Core.SCHEMA[n])]);
  const user = (id, x) => Object.keys(Core.SCHEMA.users).map(k => ({ id, name: id.split('@')[0], team: 'consultant', active: 'true', access: JSON.stringify(Object.fromEntries(Core.MODULES.map(m => [m, x]))), prefs: '{}' }[k] ?? ''));
  own.users.push(user('ana@co.example', 'user'), user('boss@co.example', 'admin'));
  const mine = { getSheetByName: n => ({ getDataRange: () => ({ getValues: () => own[n] }), getMaxRows: () => 1000, getRange: (r, c) => ({ setValues: v => { own[n][r - 1] = v[0].map(x => String(x).replace(/^'/, '')); } }) }) };
  const ctx = vm.createContext({ console: { log() {}, error() {} }, SpreadsheetApp: { openById: id => { if (id === 'OWN') return mine; if (gone) throw new Error('No permission'); return { getSheetByName: n => books[id][n] ? readOnly(books[id][n]) : null }; }, flush() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k], getProperties: () => props, deleteProperty: k => { delete props[k]; } }) },
    Session: { getActiveUser: () => ({ getEmail: () => active }) }, LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) }, Utilities: { formatDate: () => '2026-12-23' }, HtmlService: {} });
  vm.runInContext(['core.js', 'mores.js', 'Server.gs'].map(f => fs.readFileSync(__dirname + '/../src/' + f, 'utf8')).join('\n'), ctx);
  let v = ctx.api('view').view; assert.equal(v.requests[0].id, 'A/26/001'); assert.equal(v.mores.names['two@co.example'], 'Two'); assert.ok(!JSON.stringify(v).includes('Auth Token'));
  const made = ctx.api('saveProject', { code: 'STC25001TBD', status: 'Active', lead: active, members: [], start: '2026-01-01', end: '2026-12-31', value: 0, progress: 0 });
  assert.equal(made.ok, true, made.message); assert.equal(made.view.projects[0].money.waiting, 15e7); assert.equal(own.projects[1][0], 'STC25001TBD');
  active = 'boss@co.example'; assert.equal(ctx.api('view').view.requests.length, 0, 'an admin here is still a stranger to that request');
  gone = true; v = ctx.api('view').view; assert.equal(v.mores.problem, 'No permission'); assert.equal(ctx.api('submitFinance', {}).ok, false);
  assert.throws(() => ctx.switchOver(), /not connected/, 'no switch while the old sheets cannot be read'); gone = false;
  active = 'ana@co.example'; assert.throws(() => ctx.switchOver(), /settings admin/); assert.ok(props.MORES_FINANCE_SHEET);
  active = 'boss@co.example'; ctx.switchOver(); assert.equal(props.MORES_FINANCE_SHEET, undefined); v = ctx.api('view').view; assert.equal(v.mores, undefined);
  const paid = ctx.api('savePayroll', { period: '2026-12', text: 'Person\tPay\nana@co.example\t1000000' }); assert.equal(paid.ok, false, 'payroll needs its own role');
  assert.equal(ctx.api('saveTask', { title: 'First task', projectId: '', assignee: active }).ok, true); assert.equal(ctx.api('view').view.tasks[0].title, 'First task');
});
