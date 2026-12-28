/**
 * MORES Ecosystem: the rulebook.
 * Every permission check and approval rule lives here, with no Google or browser calls,
 * so the live Apps Script app and the web demo run exactly the same logic.
 *
 * Core.handle(db, email, action, payload, clock) changes `db` in place, records what changed
 * in db.dirty as [table, row], and returns the view that this one person may see.
 */
var Core = (function () {
  'use strict';

  var MODULES = ['hr', 'finance', 'project', 'report', 'settings'];
  var ITEMS = MODULES.concat('payroll'); // everything that has a role: the menus, plus payroll on its own
  var ROLES = ['user', 'approval', 'admin'];
  var LEAVE_TYPES = ['Annual leave', 'Sick leave', 'Special leave', 'Unpaid leave'];
  var MEDICAL_TYPES = ['Outpatient', 'Medicine', 'Dental', 'Optical', 'Inpatient', 'Other'];
  var FINANCE_TYPES = ['Fund request', 'Reimbursement', 'Vendor payment', 'Operational'];
  var BUDGET_TYPES = ['Direct cost', 'Non-direct / technical cost', 'Material / vendor / subcontract', 'Commitment / other cost']; // same order as the Excel template
  var KINDS = ['project', 'initiative', 'office'];
  var INITIATIVE_TEAMS = ['research', 'creative']; // only these two run initiatives
  var BACKGROUNDS = ['lagoon', 'dusk', 'aurora', 'ember', 'mist', 'graphite'];
  var FILE_TYPES = [ // what a file starts with, in base64. The name a person gave it is never trusted.
    { start: 'JVBERi0', type: 'application/pdf', ext: ['pdf'] }, { start: '/9j/', type: 'image/jpeg', ext: ['jpg', 'jpeg'] }, { start: 'iVBORw0KGgo', type: 'image/png', ext: ['png'] },
    { start: 'UEsDB', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: ['xlsx'] }, { start: 'UEsDB', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: ['docx'] }
  ];
  var MAX_FILE = 5 * 1024 * 1024;
  var PROJECT_STATUS = ['Planning', 'Active', 'On hold', 'Closed'];
  var INVOICE_STATUS = ['Planned', 'Invoiced', 'Paid'];
  var TRIP_TYPES = ['Transport', 'Lodging', 'Daily allowance', 'Other'];
  var TRIP_PAY = ['Advance before the trip', 'Claim after the trip'];
  var TASK_STATUS = ['To do', 'Doing', 'Review', 'Done'];
  var ASSET_TYPES = ['Laptop', 'Phone', 'Camera', 'AR headset', 'Vehicle', 'Furniture', 'Other'];
  var ASSET_STATUS = ['In use', 'In storage', 'In repair', 'Retired'];
  var PREFIX = { leave: 'LV', medical: 'MD', finance: 'FN', budget: 'BG', trip: 'BT', project: 'PJ' };

  // Column order and type of every table. The Sheets adapter reads this too.
  var SCHEMA = {
    users: { id: 's', name: 's', title: 's', team: 's', joined: 's', active: 'b', leaveQuota: 'n?', medicalQuota: 'n?', access: 'j', prefs: 'j', level: 's', bod: 'b' },
    requests: { id: 's', type: 's', owner: 's', title: 's', category: 's', amount: 'n', start: 's', end: 's', days: 'n', projectId: 's', lines: 'j', link: 's', note: 's', status: 's', step: 'n', steps: 'j', decisions: 'j', createdAt: 's', updatedAt: 's', paidAt: 's', paidBy: 's', settle: 'j', budgetLine: 's', file: 'j' },
    projects: { id: 's', name: 's', client: 's', status: 's', lead: 's', members: 'j', start: 's', end: 's', value: 'n', progress: 'n', budget: 'j', createdAt: 's', spentBefore: 'n', kind: 's', division: 's', goal: 's' },
    invoices: { id: 's', projectId: 's', label: 's', amount: 'n', due: 's', status: 's' },
    payruns: { id: 's', period: 's', status: 's', by: 's', decidedBy: 's', decidedAt: 's', note: 's', createdAt: 's', paidAt: 's', sign: 's' },
    payslips: { id: 's', runId: 's', who: 's', projectId: 's', lines: 'j', net: 'n' },
    assets: { id: 's', name: 's', category: 's', serial: 's', status: 's', holder: 's', bought: 's', value: 'n', note: 's' },
    tasks: { id: 's', projectId: 's', title: 's', detail: 's', assignee: 's', due: 's', status: 's', comments: 'j', createdBy: 's', createdAt: 's', updatedAt: 's' },
    meetings: { id: 's', title: 's', date: 's', time: 's', place: 's', projectId: 's', host: 's', invited: 'j', code: 's', present: 'j', minutes: 's', status: 's', eventId: 's' },
    joborders: { id: 's', kind: 's', projectId: 's', name: 's', client: 's', division: 's', brief: 's', lead: 's', start: 's', end: 's', value: 'n', by: 's', status: 's', note: 's', sign: 's', createdAt: 's', answeredAt: 's' },
    settings: { id: 's', value: 'j' },
    audit: { id: 's', at: 's', by: 's', action: 's', target: 's', detail: 's' }
  };

  var DEFAULTS = {
    // levels run from lowest to highest. adds: what the team may propose. lead: the division lead, set in Settings.
    teams: [
      { id: 'consultant', name: 'Consultant Team', levels: ['G1', 'G2', 'G3'], adds: ['project'], lead: '' },
      { id: 'research', name: 'Research Team', levels: ['Research Officer', 'Program Director'], adds: ['initiative'], lead: '' },
      { id: 'creative', name: 'Creative Team', levels: ['Junior Creative', 'Creative Specialist', 'Head of Creative'], adds: ['initiative'], lead: '' },
      { id: 'ae', name: 'AE / Marcom Team', levels: ['Junior AE', 'Senior AE'], adds: ['project'], lead: '' },
      { id: 'hq', name: 'HQ Team', levels: ['Officer', 'Specialist / SPV', 'Manager'], adds: ['office'], lead: '' }
    ],
    leaveQuota: 12,
    medicalQuota: 5000000,
    oneBodUpTo: 100000000, // above this, two BOD members sign
    holidays: [],
    startedOn: '', // the day this app took over from the Mores App
    emailNotices: false,
    calendars: [], // company calendars shown in the agenda: { id, name }
    calendarOut: '', // the one that meetings planned here are added to, or none
    background: { id: 'lagoon', file: '' } // the wallpaper behind the glass: a built-in name, or 'custom' with an uploaded picture
  };

  // ---------- small helpers ----------
  function fail(message) { var e = new Error(message); e.userError = true; throw e; }
  function rank(role) { return ROLES.indexOf(role); }
  function has(user, module, role) { return !!user && user.active && rank((user.access || {})[module] || 'user') >= rank(role); }
  function text(v, label, max, optional) {
    var s = v == null ? '' : String(v).trim();
    if (!s && !optional) fail(label + ' is required.');
    if (s.length > max) fail(label + ' is too long (max ' + max + ' characters).');
    return s;
  }
  function pick(v, list, label) { if (list.indexOf(v) < 0) fail('Choose a valid ' + label + '.'); return v; }
  function amount(v, label, allowZero) {
    var n = Number(v);
    if (v === '' || v == null || !isFinite(n) || Math.floor(n) !== n || n < 0 || n > 1e13 || (!allowZero && n === 0)) fail(label + ' must be a whole number' + (allowZero ? '.' : ' above zero.'));
    return n;
  }
  function date(v, label) {
    var s = String(v || '');
    var t = Date.parse(s + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || isNaN(t) || new Date(t).toISOString().slice(0, 10) !== s) fail(label + ' is not a valid date.');
    return s;
  }
  /** One uploaded document: { name, data in base64 }. Returns it checked, or null when it is optional and missing. */
  function upload(v, label, optional) {
    if (!v || !v.data) { if (optional) return null; fail(label + ' is required.'); }
    var data = String(v.data), name = String(v.name || '').replace(/[\u0000-\u001f\\/:*?"<>|]/g, ' ').trim().slice(-100), ext = name.split('.').pop().toLowerCase();
    if (data.length * 3 / 4 > MAX_FILE + 2) fail(label + ' is bigger than 5 MB. Make it smaller and try again.');
    var kind = FILE_TYPES.filter(function (t) { return data.indexOf(t.start) === 0 && t.ext.indexOf(ext) >= 0; })[0];
    if (!kind || data.length % 4 || !/^[A-Za-z0-9+\/]+={0,2}$/.test(data)) fail(label + ' must be a PDF, JPG, PNG, Excel or Word file.');
    return { name: name, type: kind.type, size: Math.round(data.length * 3 / 4), data: data };
  }
  /** db.store and db.fetch are given by the server (Google Drive) or the demo (memory). Only the id is kept in the record. */
  function keep(db, file, prefix) { return file ? { id: db.store({ name: prefix + ' ' + file.name, type: file.type, data: file.data }), name: file.name, type: file.type, size: file.size } : null; }
  function find(rows, id) { for (var i = 0; i < rows.length; i++) if (rows[i].id === id) return rows[i]; return null; }
  function addDays(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
  function workingDays(start, end, holidays) {
    var n = 0;
    for (var d = start; d <= end; d = addDays(d, 1)) {
      var w = new Date(d + 'T00:00:00Z').getUTCDay();
      if (w !== 0 && w !== 6 && holidays.indexOf(d) < 0) n++;
    }
    return n;
  }
  function setting(db, key) { var r = find(db.settings, key); return r ? r.value : DEFAULTS[key]; }
  function touch(db, table, row) { db.dirty = db.dirty || []; if (!db.dirty.some(function (x) { return x[1] === row; })) db.dirty.push([table, row]); }
  function insert(db, table, row) { db[table].push(row); touch(db, table, row); return row; }
  function putSetting(db, key, value) {
    var r = find(db.settings, key);
    if (r) { r.value = value; touch(db, 'settings', r); } else insert(db, 'settings', { id: key, value: value });
  }
  function nextId(rows, prefix) {
    var max = 0;
    rows.forEach(function (r) { if (r.id.indexOf(prefix) === 0) max = Math.max(max, parseInt(r.id.slice(prefix.length), 10) || 0); });
    return prefix + ('00' + (max + 1)).slice(-Math.max(3, String(max + 1).length));
  }
  function log(db, clock, by, action, target, detail) {
    insert(db, 'audit', { id: nextId(db.audit, 'A'), at: clock.now, by: by, action: action, target: target || '', detail: detail || '' });
  }

  // ---------- connected to the Mores App ----------
  // db.mores is set when this app fronts the existing Mores apps. They keep owning these records,
  // so filing them here is refused: two books would mean two balances.
  var STAYS_IN_MORES = { submitLeave: 1, submitMedical: 1, submitFinance: 1, markPaid: 1, submitTrip: 1, fileTripCosts: 1, settleTrip: 1, savePayroll: 1, sendPayroll: 1, decidePayroll: 1, payPayroll: 1, saveAsset: 1, saveTask: 1, saveMeeting: 1 };
  function moresProject(db, id) { return db.mores ? find(db.mores.projects || [], id) : null; }
  function moresMoney(db, me, p) {
    var out = { spent: 0, waiting: 0, spending: [], months: {}, closed: { count: 0, amount: 0 } };
    if (db.mores.problem) { out.problem = true; return out; }
    Mores.charged(db.mores, p.id).forEach(function (x) {
      var r = x.request;
      var m = String(r.createdAt || '').slice(0, 7);
      if (r.status === 'Pending') out.waiting += x.line.amount; else { out.spent += x.line.amount; out.months[m] = (out.months[m] || 0) + x.line.amount; }
      // Project money viewers get totals. Line details stay with the people Mores lets open the request.
      if (Mores.mayOpen(db.mores, r, me.id)) out.spending.push({ id: r.id, title: x.line.item || r.category, category: x.line.category, amount: x.line.amount, status: r.status, owner: r.owner, at: r.createdAt });
      else { out.closed.count++; out.closed.amount += x.line.amount; }
    });
    out.spending.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
    return out;
  }
  function moresRequest(m, r, email) {
    return { id: r.id, type: 'finance', ext: true, owner: r.owner, title: r.title, category: r.category, amount: r.amount, start: r.start, end: r.start, days: 0, createdAt: r.createdAt, status: r.status, link: r.link,
      lines: r.lines, levels: r.levels, waitingFor: r.pending, canDecide: Mores.mayDecide(r, email), canCancel: false, canPay: false,
      projectName: r.lines.map(function (l) { return l.project; }).filter(function (n, i, all) { return n && all.indexOf(n) === i; }).join('; ') };
  }

  // ---------- shared facts ----------
  function quota(db, user, kind) {
    var own = kind === 'leave' ? user.leaveQuota : user.medicalQuota;
    return own === '' || own == null ? setting(db, kind === 'leave' ? 'leaveQuota' : 'medicalQuota') : own;
  }
  /** Pending requests hold their share of the allowance, so nobody can file past it. */
  function balance(db, user, kind, year) {
    var used = 0, held = 0;
    db.requests.forEach(function (r) {
      if (r.owner !== user.id || r.type !== kind || r.start.slice(0, 4) !== year) return;
      if (kind === 'leave' && r.category !== 'Annual leave') return;
      var n = kind === 'leave' ? r.days : r.amount;
      if (r.status === 'Pending') held += n; else if (r.status === 'Approved' || r.status === 'Paid') used += n;
    });
    var q = quota(db, user, kind);
    return { quota: q, used: used, held: held, left: q - used - held };
  }
  /** Who holds a signing step. New projects are signed by the settings admin. 'project' is kept for proposals sent before that rule. */
  function holds(user, step) { return step === 'admin' ? admin(user) : has(user, step, 'approval'); }
  function admin(user) { return has(user, 'settings', 'admin'); }
  function kindOf(p) { return p.kind || 'project'; }
  function live(p) { return p.status !== 'Proposed' && p.status !== 'Declined'; }
  /** What this person may propose: what their team adds, or anything but an initiative for someone who oversees projects. */
  function addsFor(db, user) {
    var t = find(setting(db, 'teams'), user.team), own = (t && t.adds) || [], any = has(user, 'project', 'approval');
    return KINDS.filter(function (k) { return k === 'initiative' ? own.indexOf(k) >= 0 && INITIATIVE_TEAMS.indexOf(user.team) >= 0 : any || own.indexOf(k) >= 0; });
  }
  function onProject(p, user) { return p.lead === user.id || p.members.indexOf(user.id) >= 0; }
  function leadsDivision(db, user, p) { var t = find(setting(db, 'teams'), p.division); return !!t && t.lead === user.id; }
  /** Progress, budget, spending and billing: the project manager and the division lead, plus those who sign or review money. */
  function seesDash(db, user, p) { return p.lead === user.id || leadsDivision(db, user, p) || user.bod === true || admin(user) || has(user, 'finance', 'approval') || has(user, 'project', 'approval'); }
  function seesProject(db, user, p) { return onProject(p, user) || seesDash(db, user, p); }
  /** Files requests, tasks and meetings on it. */
  function worksOn(user, p) { return onProject(p, user) || has(user, 'project', 'approval'); }
  function editsProject(user, p) { return live(p) && (p.lead === user.id || has(user, 'project', 'approval')); }
  function openProject(db, me, id) { // for tasks
    var p = find(db.projects, id); if (!p || !worksOn(me, p)) fail('Choose a project you are on.');
    if (!live(p)) fail('That project is not approved yet.');
    if (p.status === 'Closed') fail('That project is closed.');
    return p;
  }
  /** Everything charged to a project: submissions, trips at their real cost once settled, project fees, and what was spent before this app. */
  function spending(db, p) {
    var out = db.requests.filter(function (r) { return (r.type === 'finance' || r.type === 'trip') && r.projectId === p.id && (r.status === 'Approved' || r.status === 'Paid' || r.status === 'Pending'); }).map(function (r) {
      return { id: r.id, title: r.title, category: r.type === 'trip' ? 'Business trip' : r.category, amount: r.settle && r.settle.status === 'Settled' ? r.settle.amount : r.amount, status: r.status, owner: r.owner, createdAt: r.createdAt, line: r.budgetLine || '', on: r.paidAt || (r.status === 'Approved' && r.decisions.length ? r.decisions[r.decisions.length - 1].at : r.createdAt) };
    });
    db.payruns.forEach(function (run) { // one total per month, so no single person's fee is named
      var fees = run.status === 'Approved' || run.status === 'Paid' ? sum(slipsOf(db, run.id).filter(function (x) { return x.projectId === p.id; }), 'net') : 0;
      if (fees) out.push({ id: run.id, title: 'Project fees, ' + monthName(run.period), category: 'Project fees', amount: fees, status: run.status, owner: run.by, createdAt: run.createdAt, on: run.period + '-25' });
    });
    if (p.spentBefore) out.push({ id: p.id, title: 'Spent before the switch', category: 'Carried over', amount: p.spentBefore, status: 'Paid', owner: p.lead, createdAt: p.createdAt, on: setting(db, 'startedOn') || p.createdAt });
    return out;
  }
  /** Every budget item with what was used, what is waiting and what is left. A waiting request already holds its share. */
  function itemsOf(db, p, skip) {
    var all = spending(db, p).filter(function (x) { return x.id !== skip; });
    return (p.budget || []).map(function (l, i) {
      var id = l.id || 'L' + (i + 1), mine = all.filter(function (x) { return x.line === id; }), wait = sum(mine.filter(function (x) { return x.status === 'Pending'; }), 'amount'), used = sum(mine, 'amount') - wait;
      return { id: id, item: l.item, category: l.category, detail: l.detail || '', amount: l.amount, used: used, waiting: wait, left: l.amount - used - wait };
    });
  }
  /** Anyone may charge an office budget. A project or initiative is for its own people. */
  function mayCharge(user, p) { return live(p) && p.status !== 'Closed' && (kindOf(p) === 'office' || worksOn(user, p)); }
  /** Finds the budget item a request is paid from, and refuses more than what is left. */
  function charge(db, me, p, value) {
    var pr = find(db.projects, p.projectId);
    if (!pr) fail('Choose the project, initiative or office budget this is paid from.');
    if (!live(pr)) fail('That project is not approved yet.');
    if (pr.status === 'Closed') fail('That project is closed.');
    if (!mayCharge(me, pr)) fail('Choose a project you are on.');
    if (!pr.budget.length) fail(pr.name + ' has no approved budget yet, so there is nothing to pay this from. Its project manager sends the budget first.');
    var list = itemsOf(db, pr), it = find(list, String(p.budgetLine || ''));
    if (!it) fail('Choose the budget item this is paid from.');
    var left = Math.max(0, Math.min(it.left, sum(pr.budget, 'amount') - sum(spending(db, pr), 'amount')));
    if (value > left) fail(seesDash(db, me, pr) ? 'Only Rp ' + left.toLocaleString('id-ID') + ' is left for "' + it.item + '" in ' + pr.name + '.' : 'That is more than what is left for "' + it.item + '" in ' + pr.name + '. Ask the project manager.');
    return it.id;
  }
  /** What was spent in each month, as { '2026-12': amount }. */
  function byMonth(rows) { var out = {}; rows.forEach(function (x) { var m = String(x.on || '').slice(0, 7); out[m] = (out[m] || 0) + x.amount; }); return out; }
  function sum(rows, key) { return rows.reduce(function (n, r) { return n + (r[key] || 0); }, 0); }

  // ---------- approvals ----------
  // Steps: lead (project manager), upper (one level up in the team), hr, finance, admin, bod.
  function leadsOf(db, id) {
    var out = [];
    db.projects.forEach(function (p) { var u = p.members.indexOf(id) >= 0 && p.lead !== id && live(p) && p.status !== 'Closed' && find(db.users, p.lead); if (u && u.active && out.indexOf(u.id) < 0) out.push(u.id); });
    return out;
  }
  /** The nearest level above that has someone in it. A person without a level answers to the top of their team. */
  function uppers(db, u) {
    var t = u && find(setting(db, 'teams'), u.team), levels = (t && t.levels) || [], at = u ? levels.indexOf(u.level) : -1, ids = [];
    if (!u || u.bod) return ids;
    for (var i = at < 0 ? levels.length - 1 : at + 1; i < levels.length && !ids.length; i++) ids = db.users.filter(function (x) { return x.active && !x.bod && x.id !== u.id && x.team === u.team && x.level === levels[i]; }).map(function (x) { return x.id; });
    return ids;
  }
  /** Everyone who could sign this step for this requester. Never the requester. */
  function signers(db, owner, step) {
    var line = step === 'lead' || step === 'upper', ids = step === 'lead' ? leadsOf(db, owner) : [];
    if (line && !ids.length) ids = uppers(db, find(db.users, owner));
    if (ids.length) return ids;
    return db.users.filter(function (x) { return x.id !== owner && x.active && (line || step === 'bod' ? x.bod === true : holds(x, step)); }).map(function (x) { return x.id; });
  }
  /** Every step needs its own person. */
  function staffed(db, owner, steps, taken) {
    return !steps.length || signers(db, owner, steps[0]).some(function (id) { return taken.indexOf(id) < 0 && staffed(db, owner, steps.slice(1), taken.concat(id)); });
  }
  function stepsFor(db, me, type, value) {
    var money = value > setting(db, 'oneBodUpTo') ? ['finance', 'bod', 'bod'] : ['finance', 'bod'];
    var steps = { leave: ['hr', 'bod'], medical: ['hr', 'finance'], trip: ['hr'].concat(money), finance: money, budget: money, project: ['admin'] }[type].map(function (s) {
      // The only person who holds a role cannot sign for themselves, so a BOD member signs that step.
      return s !== 'bod' && holds(me, s) && !signers(db, me.id, s).length ? 'bod' : s;
    });
    if (type !== 'leave') return steps;
    var first = me.team !== 'hq' && leadsOf(db, me.id).length ? 'lead' : uppers(db, me).length ? 'upper' : '';
    // Skipped at the top of a team, or when that person is also the only one who can sign a later step.
    return first && staffed(db, me.id, [first].concat(steps), []) ? [first].concat(steps) : steps;
  }
  function mayDecide(db, user, r) {
    if (r.status !== 'Pending' || r.owner === user.id) return false;
    var done = r.decisions.map(function (d) { return d.by; }), who = signers(db, r.owner, r.steps[r.step]).filter(function (id) { return done.indexOf(id) < 0; }), rest = r.steps.slice(r.step + 1);
    if (who.indexOf(user.id) < 0) return false;
    // Do not let someone use up the signature that only they can give at a later step.
    var fits = function (id) { return staffed(db, r.owner, rest, done.concat(id)); };
    return fits(user.id) || !who.some(fits);
  }
  function waitingFor(db, r) { return r.status === 'Pending' ? signers(db, r.owner, r.steps[r.step]).filter(function (id) { return mayDecide(db, find(db.users, id), r); }) : []; }
  function seesRequest(db, me, r) {
    return r.owner === me.id || admin(me) || r.decisions.some(function (d) { return d.by === me.id; }) || r.steps.some(function (s) {
      return s === 'bod' ? me.bod === true : s === 'lead' || s === 'upper' ? signers(db, r.owner, s).indexOf(me.id) >= 0 : holds(me, s);
    });
  }
  /** A signature drawn by hand, kept as pen strokes on a 300 by 90 sheet. */
  function ink(v) {
    var s = String(v || '');
    if (s.length > 6000 || !/^(M\d{1,3} \d{1,3}(L\d{1,3} \d{1,3})*)+$/.test(s) || s.match(/[ML]/g).length < 8) fail('Draw your signature in the box to approve.');
    return s;
  }
  function newRequest(db, me, clock, r) {
    r.steps = stepsFor(db, me, r.type, r.amount || 0);
    if (!staffed(db, me.id, r.steps, [])) fail('This needs ' + (r.steps.length > 1 ? r.steps.length + ' different approvers' : 'an approver') + ' other than you, and there are not enough. Ask an admin to set role access and BOD members.');
    var full = { id: nextId(db.requests, PREFIX[r.type] + '-' + clock.today.slice(2, 4) + clock.today.slice(5, 7) + '-'), type: r.type, owner: me.id, title: '', category: '', amount: 0, start: '', end: '', days: 0, projectId: '', lines: [], link: '', note: '', status: 'Pending', step: 0, steps: [], decisions: [], createdAt: clock.now, updatedAt: clock.now, paidAt: '', paidBy: '', settle: null, budgetLine: '', file: null };
    for (var k in r) full[k] = r[k];
    full.file = keep(db, r.file, full.id);
    insert(db, 'requests', full);
    log(db, clock, me.id, 'Submitted', full.id, full.title);
    return full;
  }

  // ---------- actions ----------
  var ACTIONS = {
    view: function () {},
    signatures: function () {}, file: function () {}, wallpaper: function () {}, calendar: function () {}, // answered in handle()

    savePrefs: function (db, me, p) {
      me.prefs = { theme: pick(p.theme, ['dark', 'light'], 'theme'), size: pick(p.size, ['small', 'normal', 'large', 'xlarge'], 'font size'), lang: pick(p.lang || 'id', ['id', 'en'], 'language') };
      touch(db, 'users', me);
    },

    submitLeave: function (db, me, p, clock) {
      var type = pick(p.category, LEAVE_TYPES, 'leave type'), start = date(p.start, 'First day'), end = date(p.end, 'Last day');
      if (end < start) fail('The last day is before the first day.');
      if (start.slice(0, 4) !== end.slice(0, 4)) fail('This crosses into a new year. File one request per year, because allowances reset.');
      // For two weeks after the switch, leave the old app already approved can be entered even if it has begun.
      var began = setting(db, 'startedOn'), moving = began && clock.today <= addDays(began, 14) && start >= began;
      if (type !== 'Sick leave' && start < clock.today && !moving) fail('Only sick leave can start in the past.');
      var days = workingDays(start, end, setting(db, 'holidays'));
      if (!days) fail('Those dates are all weekends or holidays.');
      if (db.requests.some(function (r) { return r.owner === me.id && r.type === 'leave' && (r.status === 'Pending' || r.status === 'Approved') && r.start <= end && r.end >= start; })) fail('You already have leave filed inside those dates.');
      var left = balance(db, me, 'leave', start.slice(0, 4)).left;
      if (type === 'Annual leave' && days > left) fail('That is ' + days + ' working days and you have ' + left + ' left.');
      return newRequest(db, me, clock, { type: 'leave', title: type, category: type, start: start, end: end, days: days, note: text(p.note, 'Note', 500, true) });
    },

    submitMedical: function (db, me, p, clock) {
      var when = date(p.start, 'Receipt date'), value = amount(p.amount, 'Amount');
      if (when > clock.today) fail('The receipt date is in the future.');
      // This app does not know what was claimed in the old one, so an earlier year would look unspent.
      if (when.slice(0, 4) < setting(db, 'startedOn').slice(0, 4)) fail('Receipts from ' + when.slice(0, 4) + ' are claimed in the old Mores App, which knows what you already used that year.');
      if (Number(when.slice(0, 4)) < Number(clock.today.slice(0, 4)) - 1) fail('That receipt is too old to claim.');
      var left = balance(db, me, 'medical', when.slice(0, 4)).left;
      if (value > left) fail('That is more than your remaining medical allowance for ' + when.slice(0, 4) + ' (Rp ' + left.toLocaleString('id-ID') + ').');
      var cat = pick(p.category, MEDICAL_TYPES, 'category');
      return newRequest(db, me, clock, { type: 'medical', title: cat + ' claim', category: cat, amount: value, start: when, end: when, file: upload(p.file, 'The receipt'), note: text(p.note, 'Note', 500, true) });
    },

    submitFinance: function (db, me, p, clock) {
      var cat = pick(p.category, FINANCE_TYPES, 'type'), value = amount(p.amount, 'Amount'), v = { type: 'finance', title: text(p.title, 'What it is for', 120), category: cat, amount: value, start: date(p.start, 'Needed by'), note: text(p.note, 'Note', 500, true) };
      v.file = upload(p.file, cat === 'Reimbursement' ? 'The receipt' : 'The document', cat !== 'Reimbursement');
      v.budgetLine = charge(db, me, p, value); v.projectId = p.projectId;
      return newRequest(db, me, clock, v);
    },

    submitBudget: function (db, me, p, clock) {
      var pr = find(db.projects, p.projectId);
      if (db.mores && db.mores.problem) fail('The Mores sheets cannot be read right now, so spending cannot be checked. Try again later.');
      if (!pr || pr.lead !== me.id) fail('Only the project manager can set this budget.');
      if (!live(pr)) fail('That project is not approved yet.');
      if (db.requests.some(function (r) { return r.type === 'budget' && r.projectId === pr.id && r.status === 'Pending'; })) fail('A budget for this project is already waiting for approval.');
      if (!Array.isArray(p.lines) || !p.lines.length || p.lines.length > 60) fail('Add between 1 and 60 budget lines.');
      var lines = p.lines.map(function (l) { return { category: pick(l.category, BUDGET_TYPES, 'budget category'), item: text(l.item, 'Budget item', 120), amount: amount(l.amount, 'Budget amount'), detail: text(l.detail, 'Detail', 160, true), id: String(l.id || '') }; });
      nameLines(db, pr, lines);
      return newRequest(db, me, clock, { type: 'budget', title: (pr.budget.length ? 'Revised budget: ' : 'Budget: ') + pr.name, category: 'Project budget', amount: sum(lines, 'amount'), start: clock.today, projectId: pr.id, lines: lines, note: text(p.note, 'Note', 500, true) });
    },

    decide: function (db, me, p, clock) {
      var r = find(db.requests, p.id);
      if (!r || !mayDecide(db, me, r)) fail('This request is not waiting for you.');
      var approve = p.approve === true, note = text(p.note, 'A reason', 500, approve);
      r.decisions.push({ by: me.id, at: clock.now, approved: approve, note: note, step: r.steps[r.step], sign: approve ? ink(p.sign) : '' });
      if (!approve) r.status = 'Rejected';
      else { r.step++; if (r.step >= r.steps.length) r.status = 'Approved'; }
      if (r.status === 'Approved' && r.type === 'budget') { var pr = find(db.projects, r.projectId); if (pr) { pr.budget = r.lines; touch(db, 'projects', pr); } }
      if (r.type === 'project' && r.status !== 'Pending') answerProject(db, r, approve);
      r.updatedAt = clock.now; touch(db, 'requests', r);
      log(db, clock, me.id, approve ? 'Approved' : 'Rejected', r.id, r.title);
      return r;
    },

    cancel: function (db, me, p, clock) {
      var r = find(db.requests, p.id);
      if (!r || !mayCancel(me, r, clock)) fail('This request can no longer be cancelled.');
      r.status = 'Cancelled'; r.updatedAt = clock.now; touch(db, 'requests', r);
      if (r.type === 'project') answerProject(db, r, false);
      log(db, clock, me.id, 'Cancelled', r.id, r.title);
    },

    markPaid: function (db, me, p, clock) {
      var r = find(db.requests, p.id);
      if (!r || !mayPay(me, r)) fail('Only a finance admin can mark this paid, and never their own request.');
      r.status = 'Paid'; r.paidAt = clock.now; r.paidBy = me.id; r.updatedAt = clock.now; touch(db, 'requests', r);
      log(db, clock, me.id, 'Marked paid', r.id, r.title);
      return r;
    },

    /** A new project, initiative or office budget waits for the admin. One from the Mores list was approved there. */
    saveProject: function (db, me, p, clock) {
      var row = p.id ? find(db.projects, p.id) : null, kind = row ? kindOf(row) : pick(p.kind || 'project', KINDS, 'kind');
      if (p.id && (!row || !editsProject(me, row))) fail('You cannot edit this project.');
      if (!row && addsFor(db, me).indexOf(kind) < 0) fail('Your team does not add ' + { project: 'projects', initiative: 'initiatives', office: 'office budgets' }[kind] + '.');
      var source = moresProject(db, p.id || p.code);
      if (db.mores && !row && kind === 'project') {
        if (!source) fail('Choose a project from the Mores project list.');
        if (find(db.projects, source.id)) fail('That project is already set up here.');
      }
      if (source) { p.name = source.name.slice(0, 120); p.client = (source.client || 'Not set').slice(0, 120); }
      if (kind !== 'project') { p.client = 'Internal'; p.value = 0; }
      var division = find(setting(db, 'teams'), p.division || (row ? row.division : me.team));
      if (!division || (kind !== 'project' && (division.adds || []).indexOf(kind) < 0)) fail('Choose a division that has ' + { project: 'projects', initiative: 'initiatives', office: 'office budgets' }[kind] + '.');
      if (kind === 'initiative' && INITIATIVE_TEAMS.indexOf(division.id) < 0) fail('Only the Research and Creative teams run initiatives.');
      var lead = String(p.lead || me.id), members = Array.isArray(p.members) ? p.members.map(String) : [];
      members.concat(lead).forEach(function (id) { var u = find(db.users, id); if (!u || (!u.active && !(row && (row.lead === id || row.members.indexOf(id) >= 0)))) fail('Someone on the team list is not an active user.'); if (kind === 'initiative' && INITIATIVE_TEAMS.indexOf(u.team) < 0 && !(row && (row.lead === id || row.members.indexOf(id) >= 0))) fail(u.name + ' is not in the Research or Creative team.'); });
      var v = { name: text(p.name, 'Name', 120), client: text(p.client, 'Client', 120), division: division.id, goal: text(p.goal, 'Goal', 500, true), lead: lead, members: members.filter(function (m, i) { return m !== lead && members.indexOf(m) === i; }), start: date(p.start, 'Start date'), end: date(p.end, 'End date'), value: amount(p.value, 'Contract value', true), progress: amount(p.progress || 0, 'Progress', true) };
      if (v.end < v.start) fail('The end date is before the start date.');
      if (v.progress > 100) fail('Progress goes from 0 to 100.');
      if (row || source) v.status = pick(p.status, PROJECT_STATUS, 'status');
      var sent = row;
      if (!row) {
        var id = source ? source.id : nextId(db.projects, { project: 'PRJ', initiative: 'INI', office: 'OFC' }[kind] + clock.today.slice(2, 4) + '-');
        if (!source) { v.status = 'Proposed'; sent = newRequest(db, me, clock, { type: 'project', title: { project: 'New project: ', initiative: 'New initiative: ', office: 'New office budget: ' }[kind] + v.name, category: division.name, start: v.start, end: v.end, projectId: id, note: v.goal }); }
        row = { id: id, budget: [], createdAt: clock.now, spentBefore: 0, kind: kind }; db.projects.push(row);
      }
      for (var k in v) row[k] = v[k];
      touch(db, 'projects', row);
      log(db, clock, me.id, p.id ? 'Edited project' : source ? 'Added project' : 'Proposed project', row.id, row.name);
      return sent || row;
    },

    saveInvoice: function (db, me, p, clock) {
      var row = p.id ? find(db.invoices, p.id) : null;
      if (p.id && !row) fail('That invoice no longer exists.');
      var pr = find(db.projects, row ? row.projectId : p.projectId), finance = has(me, 'finance', 'approval');
      if (!pr || kindOf(pr) !== 'project' || !live(pr) || !(finance || editsProject(me, pr))) fail('You cannot edit billing for this project.');
      var status = pick(p.status, INVOICE_STATUS, 'status');
      if ((status === 'Paid') !== !!(row && row.status === 'Paid') && !finance) fail('Only finance can confirm or undo an invoice payment.');
      if (row && row.status === 'Paid' && !finance) fail('This invoice is already paid. Ask finance to change it.');
      var v = { label: text(p.label, 'Invoice name', 120), amount: amount(p.amount, 'Amount'), due: date(p.due, 'Due date'), status: status };
      if (!row) { row = { id: nextId(db.invoices, 'INV' + clock.today.slice(2, 4) + '-'), projectId: pr.id }; db.invoices.push(row); }
      for (var k in v) row[k] = v[k];
      touch(db, 'invoices', row);
      log(db, clock, me.id, 'Saved invoice', row.id, row.label + ' (' + status + ')');
    },

    saveUser: function (db, me, p, clock) {
      if (!has(me, 'settings', 'admin')) fail('Only a settings admin can change people and roles.');
      var id = String(p.id || '').trim().toLowerCase(), row = find(db.users, id);
      if (p.isNew && row) fail('That email is already in the list.');
      if (!p.isNew && !row) fail('That person no longer exists.');
      if (p.isNew && !/^[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+$/.test(id)) fail('Enter a valid email address.');
      var team = find(setting(db, 'teams'), p.team); if (!team) fail('Choose a team.');
      if (p.level && (team.levels || []).indexOf(p.level) < 0) fail('Choose a level that exists in ' + team.name + '.');
      var access = {};
      ITEMS.forEach(function (m) { access[m] = pick((p.access || {})[m] || (m === 'payroll' ? 'user' : ''), ROLES, 'role for every menu'); });
      var v = { name: text(p.name, 'Name', 80), title: text(p.title, 'Job title', 80, true), team: p.team, level: p.bod === true ? '' : String(p.level || ''), bod: p.bod === true, active: p.active === true, access: access,
        leaveQuota: p.leaveQuota === '' || p.leaveQuota == null ? '' : amount(p.leaveQuota, 'Leave days', true),
        medicalQuota: p.medicalQuota === '' || p.medicalQuota == null ? '' : amount(p.medicalQuota, 'Medical allowance', true) };
      var otherAdmin = db.users.some(function (u) { return u.id !== id && has(u, 'settings', 'admin'); });
      if (!otherAdmin && !(v.active && access.settings === 'admin')) fail('At least one active settings admin has to stay, or nobody could manage the app.');
      if (!row) row = insert(db, 'users', { id: id, joined: clock.today, prefs: {} });
      for (var k in v) row[k] = v[k];
      touch(db, 'users', row);
      log(db, clock, me.id, p.isNew ? 'Added person' : 'Edited person', id, ITEMS.map(function (m) { return m + ':' + access[m]; }).join(' ') + (v.bod ? ' BOD' : v.level ? ' level:' + v.level : ''));
    },

    saveTeams: function (db, me, p, clock) {
      if (!has(me, 'settings', 'admin')) fail('Only a settings admin can change teams.');
      if (!Array.isArray(p.teams) || !p.teams.length || p.teams.length > 12) fail('Keep between 1 and 12 teams.');
      var old = setting(db, 'teams'), n = 0, seen = {};
      var teams = p.teams.map(function (t) {
        var name = text(t.name, 'Team name', 40), key = name.toLowerCase();
        if (seen[key]) fail('Two teams have the same name.');
        seen[key] = 1;
        var id = find(old, t.id) ? t.id : 'team' + clock.now.replace(/\D/g, '') + (n++);
        var levels = (Array.isArray(t.levels) ? t.levels : []).map(function (l) { return text(l, 'Level', 40); }).filter(function (l, i, all) { return all.indexOf(l) === i; }), lead = String(t.lead || '');
        if (levels.length > 8) fail('A team can have up to 8 levels.');
        db.users.forEach(function (u) { if (u.team === id && u.level && levels.indexOf(u.level) < 0) fail(u.name + ' is still at level ' + u.level + ' in ' + name + '. Change that person first.'); });
        if (lead && !(find(db.users, lead) || {}).active) fail('Choose an active person to lead ' + name + '.');
        return { id: id, name: name, levels: levels, adds: KINDS.filter(function (k) { return (t.adds || []).indexOf(k) >= 0 && (k !== 'initiative' || INITIATIVE_TEAMS.indexOf(id) >= 0); }), lead: lead };
      });
      old.forEach(function (t) { if (!find(teams, t.id) && db.users.some(function (u) { return u.team === t.id; })) fail(t.name + ' still has members. Move them first.'); });
      putSetting(db, 'teams', teams);
      log(db, clock, me.id, 'Changed teams', '', teams.map(function (t) { return t.name; }).join(', '));
    },

    /** Adds everyone in the Mores finance access list who is not here yet, with the lowest role on every menu. */
    importPeople: function (db, me, p, clock) {
      if (!has(me, 'settings', 'admin')) fail('Only a settings admin can add people.');
      if (!db.mores || db.mores.problem) fail('The Mores sheets cannot be opened right now.');
      var teams = setting(db, 'teams'), rest = find(teams, 'hq') || teams[0], added = [];
      Object.keys(db.mores.users).forEach(function (e) {
        if (find(db.users, e) || !/^[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+$/.test(e)) return;
        var u = db.mores.users[e], access = {}; ITEMS.forEach(function (m) { access[m] = 'user'; });
        var team = teams.filter(function (t) { return t.name.toLowerCase().replace(/ team$/, '') === u.division.toLowerCase(); })[0] || rest;
        insert(db, 'users', { id: e, name: u.name.slice(0, 80), title: u.title.slice(0, 80), team: team.id, joined: '', active: true, leaveQuota: '', medicalQuota: '', access: access, prefs: {}, level: '', bod: false });
        added.push(e);
      });
      if (!added.length) fail('Everyone in the Mores list is already here.');
      log(db, clock, me.id, 'Added people from Mores', '', added.join(', '));
    },

    /** Each menu's own admin owns its rules. */
    saveRules: function (db, me, p, clock) {
      var changed = [];
      function put(module, key, value) { if (!has(me, module, 'admin')) fail('You are not an admin of that menu.'); putSetting(db, key, value); changed.push(key); }
      if ('leaveQuota' in p) put('hr', 'leaveQuota', amount(p.leaveQuota, 'Leave days', true));
      if ('medicalQuota' in p) put('hr', 'medicalQuota', amount(p.medicalQuota, 'Medical allowance', true));
      if ('holidays' in p) put('hr', 'holidays', (Array.isArray(p.holidays) ? p.holidays : []).map(function (d) { return date(d, 'Holiday ' + d); }).sort());
      if ('oneBodUpTo' in p) put('finance', 'oneBodUpTo', amount(p.oneBodUpTo, 'The one-BOD limit'));
      if ('emailNotices' in p) put('settings', 'emailNotices', p.emailNotices === true);
      if ('calendars' in p) {
        var cals = (Array.isArray(p.calendars) ? p.calendars : []).map(function (c) { return { id: text(c.id, 'Calendar ID', 200), name: text(c.name, 'Calendar name', 60) }; });
        if (cals.length > 5) fail('Keep it to 5 calendars.');
        cals.forEach(function (c, i) { if (!/^[^\s@"'<>]+@[^\s@"'<>]+$/.test(c.id)) fail('"' + c.id + '" is not a calendar ID. Copy it from the calendar settings in Google Calendar.'); if (cals.some(function (x, j) { return j < i && x.id === c.id; })) fail('That calendar is listed twice.'); });
        put('settings', 'calendars', cals); put('settings', 'calendarOut', find(cals, p.calendarOut) ? p.calendarOut : '');
      }
      if ('background' in p) {
        var bg = p.background || {}, pic = bg.id === 'custom' ? upload(bg.file, 'The picture') : null;
        if (pic && pic.type.indexOf('image/')) fail('The picture must be a JPG or PNG.');
        put('settings', 'background', { id: pic ? 'custom' : pick(bg.id, BACKGROUNDS, 'background'), file: pic && has(me, 'settings', 'admin') ? keep(db, pic, 'Background').id : '' });
      }
      if (!changed.length) fail('Nothing to save.');
      log(db, clock, me.id, 'Changed rules', '', changed.join(', '));
    }
  };

  /** Items keep their id through a revision, so what was already spent stays on the right one. An Excel file has no ids: match by name. */
  function nameLines(db, pr, lines) {
    var old = itemsOf(db, pr), taken = {}, n = old.length, same = function (l) { return l.category + '|' + l.item.toLowerCase(); };
    lines.forEach(function (l) { if (l.id && find(old, l.id) && !taken[l.id]) taken[l.id] = 1; else l.id = ''; });
    lines.forEach(function (l) { if (l.id) return; var o = old.filter(function (x) { return !taken[x.id] && same(x) === same(l); })[0]; if (o) { l.id = o.id; taken[o.id] = 1; } });
    old.forEach(function (o) { n = Math.max(n, Number(o.id.slice(1)) || 0); });
    lines.forEach(function (l) { if (!l.id) l.id = 'L' + (++n); });
    old.forEach(function (o) {
      var now = find(lines, o.id), gone = o.used + o.waiting; if (!gone) return;
      if (!now) fail('"' + o.item + '" already has Rp ' + gone.toLocaleString('id-ID') + ' charged to it, so it has to stay in the budget.');
      if (now.amount < gone) fail('"' + o.item + '" already has Rp ' + gone.toLocaleString('id-ID') + ' charged to it. It cannot go below that.');
    });
  }
  function answerProject(db, r, yes) { var p = find(db.projects, r.projectId); if (p && p.status === 'Proposed') { p.status = yes ? 'Planning' : 'Declined'; touch(db, 'projects', p); } }
  function mayCancel(me, r, clock) { return r.owner === me.id && (r.status === 'Pending' || ((r.type === 'leave' || r.type === 'trip') && r.status === 'Approved' && r.start > clock.today)); }
  function mayPay(me, r) { return r.status === 'Approved' && (r.type === 'finance' || r.type === 'medical' || (r.type === 'trip' && r.category === TRIP_PAY[0])) && r.owner !== me.id && has(me, 'finance', 'admin'); }

  // ---------- business trips ----------
  function tripLines(list, label) {
    if (!Array.isArray(list) || !list.length || list.length > 40) fail('Add between 1 and 40 ' + label + ' lines.');
    return list.map(function (l) { return { category: pick(l.category, TRIP_TYPES, 'cost type'), item: text(l.item, 'Item', 120), amount: amount(l.amount, 'Amount') }; });
  }
  function mayFileCosts(me, r, clock) {
    return r.type === 'trip' && r.owner === me.id && r.start <= clock.today && (!r.settle || r.settle.status === 'Returned') && r.status === (r.category === TRIP_PAY[0] ? 'Paid' : 'Approved');
  }
  function maySettle(me, r) { return r.type === 'trip' && !!r.settle && r.settle.status === 'Waiting' && r.owner !== me.id && has(me, 'finance', 'admin'); }

  ACTIONS.submitTrip = function (db, me, p, clock) {
    var start = date(p.start, 'First day'), end = date(p.end, 'Last day'), pid = text(p.projectId, 'Project', 40, true);
    if (end < start) fail('The last day is before the first day.');
    if (start < clock.today) fail('Ask for approval before you travel.');
    var lines = tripLines(p.lines, 'cost'), item = pid ? charge(db, me, p, sum(lines, 'amount')) : '';
    return newRequest(db, me, clock, { type: 'trip', budgetLine: item, title: text(p.title, 'Where and why', 120), category: pick(p.category, TRIP_PAY, 'way to pay'), amount: sum(lines, 'amount'), start: start, end: end, projectId: pid, lines: lines, note: text(p.note, 'Note', 500, true) });
  };
  ACTIONS.fileTripCosts = function (db, me, p, clock) {
    var r = find(db.requests, p.id);
    if (!r || !mayFileCosts(me, r, clock)) fail('Costs can be filed once the trip has started and any advance is paid.');
    var lines = tripLines(p.lines, 'cost');
    r.settle = { lines: lines, amount: sum(lines, 'amount'), file: keep(db, upload(p.file, 'The receipts'), r.id + ' costs'), at: clock.now, status: 'Waiting', by: '', note: '' };
    r.updatedAt = clock.now; touch(db, 'requests', r); log(db, clock, me.id, 'Filed trip costs', r.id, r.title);
    return r;
  };
  /** Finance compares real costs with the advance. The difference goes one way or the other, then the trip is closed. */
  ACTIONS.settleTrip = function (db, me, p, clock) {
    var r = find(db.requests, p.id);
    if (!r || !maySettle(me, r)) fail('Only a finance admin can settle a trip, and never their own.');
    var yes = p.approve === true, note = text(p.note, 'A reason', 500, yes), sign = yes ? ink(p.sign) : '';
    r.settle.note = note; r.settle.sign = sign; r.settle.by = me.id;
    r.settle.status = yes ? 'Settled' : 'Returned';
    if (yes && r.status === 'Approved') { r.status = 'Paid'; r.paidAt = clock.now; r.paidBy = me.id; }
    r.updatedAt = clock.now; touch(db, 'requests', r); log(db, clock, me.id, yes ? 'Settled trip' : 'Returned trip costs', r.id, r.title);
    return r;
  };

  // ---------- payroll ----------
  // Its own role, because deciding a taxi claim is no reason to see salaries. The app never works out tax or BPJS.
  function payNumber(cell, row) {
    var s = cell.replace(/rp|\s/gi, ''); if (!s || s === '-') return 0;
    var neg = /^-|^\(.*\)$/.test(s); s = s.replace(/^-|[()]/g, '');
    if (!/^\d{1,3}([.,]\d{3})+$|^\d+$/.test(s) || s.length > 18) fail('"' + cell.slice(0, 30) + '" in row ' + row + ' is not a whole rupiah amount.');
    return Number(s.replace(/[.,]/g, '')) * (neg ? -1 : 1);
  }
  function parsePay(db, raw) {
    var rows = String(raw || '').split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (rows.length < 2) fail('Paste a header row and at least one person.');
    if (rows.length > 401) fail('Keep it to 400 people at a time.');
    var cut = rows[0].indexOf('\t') >= 0 ? '\t' : rows[0].indexOf(';') >= 0 ? ';' : ',';
    var head = rows[0].split(cut).map(function (h) { return h.trim(); }), seen = {};
    if (head.length < 2 || head.length > 25) fail('The header needs the person first, then 1 to 24 pay columns.');
    head.forEach(function (h, i) { if (i) { var k = text(h, 'Column ' + (i + 1) + ' name', 60).toLowerCase(); if (seen['h' + k]) fail('Two columns are called "' + h + '".'); seen['h' + k] = 1; } });
    return rows.slice(1).map(function (l, n) {
      var c = l.split(cut), row = n + 2, who = text(c[0], 'The person in row ' + row, 80), project = '', lines = [];
      if (c.length > head.length) fail('Row ' + row + ' has more cells than the header.' + (cut === ',' ? ' Paste straight from the spreadsheet, or use ; between cells.' : ''));
      if (who.indexOf('@') >= 0) { who = who.toLowerCase(); if (!find(db.users, who)) fail(who + ' in row ' + row + ' is not in the people list.'); }
      for (var i = 1; i < head.length; i++) {
        var cell = (c[i] || '').trim();
        if (/^(project|proyek)$/i.test(head[i])) { if (cell && !find(db.projects, cell)) fail('Project "' + cell.slice(0, 40) + '" in row ' + row + ' does not exist. Use its code.'); project = cell; continue; }
        var v = payNumber(cell, row); if (v) lines.push({ label: head[i], amount: v });
      }
      var net = sum(lines, 'amount'), key = 'p' + who.toLowerCase() + '|' + project;
      if (!lines.length) fail('Row ' + row + ' has no amounts.');
      if (net < 0) fail('Row ' + row + ' comes out below zero.');
      if (seen[key]) fail(who + ' is listed twice.'); seen[key] = 1;
      return { who: who, projectId: project, lines: lines, net: net };
    });
  }
  function slipsOf(db, id) { return db.payslips.filter(function (s) { return s.runId === id && s.who; }); }
  function mayApprovePay(me, r) { return r.status === 'Waiting' && r.by !== me.id && has(me, 'payroll', 'approval'); }
  function monthName(period) { return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(period.slice(5)) - 1] + ' ' + period.slice(0, 4); }

  ACTIONS.savePayroll = function (db, me, p, clock) {
    if (!has(me, 'payroll', 'admin')) fail('Only a payroll admin can prepare payroll.');
    var period = String(p.period || ''); if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(period)) fail('Choose a month.');
    var id = 'PAY-' + period, run = find(db.payruns, id), rows = parsePay(db, p.text);
    if (run && run.status !== 'Draft') fail('That month is already ' + run.status.toLowerCase() + '. It can no longer change.');
    if (!run) run = insert(db, 'payruns', { id: id, period: period, status: 'Draft', by: me.id, decidedBy: '', decidedAt: '', note: '', createdAt: clock.now, paidAt: '', sign: '' });
    run.by = me.id; run.decidedBy = run.decidedAt = ''; touch(db, 'payruns', run);
    // Rows are never deleted from the Sheet, so a shorter list blanks the ones it no longer needs.
    var old = db.payslips.filter(function (s) { return s.runId === id; });
    rows.forEach(function (r, i) { var s = old[i] || insert(db, 'payslips', { id: id + '-' + ('00' + (i + 1)).slice(-3), runId: id }); for (var k in r) s[k] = r[k]; touch(db, 'payslips', s); });
    old.slice(rows.length).forEach(function (s) { s.who = s.projectId = ''; s.lines = []; s.net = 0; touch(db, 'payslips', s); });
    log(db, clock, me.id, 'Prepared payroll', id, rows.length + ' people');
    return run;
  };
  ACTIONS.sendPayroll = function (db, me, p, clock) {
    var r = find(db.payruns, p.id);
    if (!r || r.status !== 'Draft' || !has(me, 'payroll', 'admin')) fail('Only a payroll admin can send a draft.');
    if (!db.users.some(function (u) { return u.id !== r.by && has(u, 'payroll', 'approval'); })) fail('Nobody else can approve payroll yet. Give a second person the payroll role first.');
    r.status = 'Waiting'; r.note = ''; touch(db, 'payruns', r); log(db, clock, me.id, 'Sent payroll for approval', r.id, '');
  };
  ACTIONS.decidePayroll = function (db, me, p, clock) {
    var r = find(db.payruns, p.id);
    if (!r || !mayApprovePay(me, r)) fail('This payroll is not waiting for you. Whoever prepared it cannot approve it.');
    var yes = p.approve === true, note = text(p.note, 'A reason', 500, yes), sign = yes ? ink(p.sign) : '';
    r.note = note; r.sign = sign;
    r.status = yes ? 'Approved' : 'Draft'; r.decidedBy = me.id; r.decidedAt = clock.now; touch(db, 'payruns', r);
    log(db, clock, me.id, yes ? 'Approved payroll' : 'Returned payroll', r.id, '');
  };
  ACTIONS.payPayroll = function (db, me, p, clock) {
    var r = find(db.payruns, p.id);
    if (!r || r.status !== 'Approved' || !has(me, 'payroll', 'admin')) fail('Only a payroll admin can mark an approved payroll as paid.');
    r.status = 'Paid'; r.paidAt = clock.now; touch(db, 'payruns', r); log(db, clock, me.id, 'Paid payroll', r.id, '');
  };

  // ---------- company assets ----------
  ACTIONS.saveAsset = function (db, me, p, clock) {
    if (!has(me, 'hr', 'approval')) fail('Only HR can change company assets.');
    var row = p.id ? find(db.assets, p.id) : null; if (p.id && !row) fail('That asset no longer exists.');
    var status = pick(p.status, ASSET_STATUS, 'status'), holder = status === 'In use' ? String(p.holder || '') : '', u = find(db.users, holder);
    if (status === 'In use' && !(u && (u.active || (row && row.holder === holder)))) fail('Choose who has it.');
    var v = { name: text(p.name, 'Asset name', 120), category: pick(p.category, ASSET_TYPES, 'type'), serial: text(p.serial, 'Serial number', 80, true), status: status, holder: holder, bought: p.bought ? date(p.bought, 'Date bought') : '', value: amount(p.value || 0, 'Price', true), note: text(p.note, 'Note', 500, true) };
    if (!row) row = insert(db, 'assets', { id: nextId(db.assets, 'AST-') });
    for (var k in v) row[k] = v[k];
    touch(db, 'assets', row); log(db, clock, me.id, p.id ? 'Edited asset' : 'Added asset', row.id, row.name + (holder ? ', with ' + holder : ''));
  };

  // ---------- project tasks ----------
  function seesTask(db, me, t) { var p = t.projectId && find(db.projects, t.projectId); return t.assignee === me.id || t.createdBy === me.id || !!(p && worksOn(me, p)); }
  function editsTask(db, me, t) { var p = t.projectId && find(db.projects, t.projectId); return t.assignee === me.id || t.createdBy === me.id || !!(p && editsProject(me, p)); }
  ACTIONS.saveTask = function (db, me, p, clock) {
    var row = p.id ? find(db.tasks, p.id) : null, pid = row ? row.projectId : text(p.projectId, 'Project', 40, true), pr = pid ? find(db.projects, pid) : null;
    if (p.id && (!row || !editsTask(db, me, row))) fail('You cannot edit this task.');
    if (!row && pid) openProject(db, me, pid);
    // A project task may wait on the board until someone on the project takes it.
    var free = p.assignee === '' && !!pr, who = free ? { id: '' } : find(db.users, String(p.assignee || me.id));
    if (!free && (!who || !who.active)) fail('Choose who does this.');
    if (pr && !free && !onProject(pr, who) && !(row && row.assignee === who.id)) fail(who.name + ' is not on that project.');
    var v = { title: text(p.title, 'Task', 160), detail: text(p.detail, 'Details', 2000, true), assignee: who.id, due: p.due ? date(p.due, 'Due date') : '', status: pick(p.status || TASK_STATUS[0], TASK_STATUS, 'status') };
    if (!row) row = insert(db, 'tasks', { id: nextId(db.tasks, 'TSK-'), projectId: pid, comments: [], createdBy: me.id, createdAt: clock.now });
    for (var k in v) row[k] = v[k];
    row.updatedAt = clock.now; touch(db, 'tasks', row);
  };
  ACTIONS.moveTask = function (db, me, p, clock) {
    var t = find(db.tasks, p.id); if (!t || !editsTask(db, me, t)) fail('You cannot move this task.');
    t.status = pick(p.status, TASK_STATUS, 'status'); t.updatedAt = clock.now; touch(db, 'tasks', t);
  };
  function mayTake(db, me, t) { var p = t.projectId && find(db.projects, t.projectId); return !t.assignee && t.status !== 'Done' && !!p && p.status !== 'Closed' && onProject(p, me); }
  ACTIONS.takeTask = function (db, me, p, clock) {
    var t = find(db.tasks, p.id); if (!t || !mayTake(db, me, t)) fail('Someone already took this task, or you are not on its project.');
    t.assignee = me.id; if (t.status === TASK_STATUS[0]) t.status = TASK_STATUS[1]; t.updatedAt = clock.now; touch(db, 'tasks', t);
  };
  ACTIONS.commentTask = function (db, me, p, clock) {
    var t = find(db.tasks, p.id); if (!t || !seesTask(db, me, t)) fail('You cannot comment on this task.');
    if (t.comments.length >= 60) fail('This task is full of comments. Start a new one.');
    t.comments = t.comments.concat({ by: me.id, at: clock.now, text: text(p.text, 'Comment', 500) }); t.updatedAt = clock.now; touch(db, 'tasks', t);
  };

  // ---------- job orders ----------
  /** A BOD member hands new work, or a running project, to a project manager. The BOD signature stands in for the admin's approval. */
  ACTIONS.saveJob = function (db, me, p, clock) {
    if (me.bod !== true) fail('Only a BOD member can give a job order.');
    var old = p.projectId ? find(db.projects, p.projectId) : null, kind = old ? kindOf(old) : pick(p.kind, ['project', 'initiative'], 'kind of work'), lead = find(db.users, String(p.lead || ''));
    if (p.projectId && (!old || !live(old) || old.status === 'Declined' || old.status === 'Closed')) fail('Choose a project that is still open.');
    if (!lead || !lead.active) fail('Choose who will run it.');
    if (lead.id === me.id) fail('Choose someone else. A job order hands the work to another person.');
    if (kind === 'initiative' && INITIATIVE_TEAMS.indexOf(lead.team) < 0) fail(lead.name + ' is not in the Research or Creative team.');
    var v;
    if (old) {
      if (old.lead === lead.id) fail(lead.name + ' already runs this.');
      if (db.joborders.some(function (j) { return j.projectId === old.id && j.status === 'Sent'; })) fail('This project already has a job order waiting for an answer.');
      v = { name: old.name, client: old.client, division: old.division, start: old.start, end: old.end, value: old.value };
    } else {
      if (db.mores && kind === 'project') fail('Register a new client project in the Mores App first. After it is set up here, you can hand it over.');
      var d = find(setting(db, 'teams'), p.division); if (!d || (kind === 'initiative' && INITIATIVE_TEAMS.indexOf(d.id) < 0)) fail('Choose a division.');
      v = { name: text(p.name, 'Name', 120), client: kind === 'project' ? text(p.client, 'Client', 120) : 'Internal', division: d.id, start: date(p.start, 'Start date'), end: date(p.end, 'End date'), value: kind === 'project' ? amount(p.value || 0, 'Contract value', true) : 0 };
      if (v.end < v.start) fail('The end date is before the start date.');
    }
    v.id = nextId(db.joborders, 'JO' + clock.today.slice(2, 4) + '-'); v.kind = kind; v.projectId = old ? old.id : ''; v.brief = text(p.brief, 'The instruction', 500); v.lead = lead.id; v.sign = ink(p.sign);
    v.by = me.id; v.status = 'Sent'; v.note = ''; v.createdAt = clock.now; v.answeredAt = '';
    log(db, clock, me.id, 'Gave job order', v.id, v.name + ', to ' + lead.name);
    return insert(db, 'joborders', v);
  };
  ACTIONS.answerJob = function (db, me, p, clock) {
    var j = find(db.joborders, p.id); if (!j || j.lead !== me.id || j.status !== 'Sent') fail('This job order is not waiting for you.');
    var yes = p.approve === true, note = text(p.note, 'A reason', 500, yes), pr = j.projectId ? find(db.projects, j.projectId) : null;
    if (yes && j.projectId && (!pr || pr.status === 'Closed')) fail('That project is closed.');
    j.note = note; j.status = yes ? 'Accepted' : 'Returned'; j.answeredAt = clock.now;
    if (yes) {
      if (pr) { pr.members = pr.members.filter(function (m) { return m !== me.id && m !== pr.lead; }).concat(pr.lead); pr.lead = me.id; }
      else {
        pr = { id: nextId(db.projects, { project: 'PRJ', initiative: 'INI' }[j.kind] + clock.today.slice(2, 4) + '-'), name: j.name, client: j.client, status: 'Planning', lead: me.id, members: [], start: j.start, end: j.end, value: j.value, progress: 0, budget: [], createdAt: clock.now, spentBefore: 0, kind: j.kind, division: j.division, goal: j.brief };
        db.projects.push(pr); j.projectId = pr.id;
      }
      touch(db, 'projects', pr);
    }
    touch(db, 'joborders', j); log(db, clock, me.id, yes ? 'Accepted job order' : 'Returned job order', j.id, j.name);
    return j;
  };
  ACTIONS.cancelJob = function (db, me, p, clock) {
    var j = find(db.joborders, p.id); if (!j || me.bod !== true || j.status !== 'Sent') fail('This job order can no longer be withdrawn.');
    j.status = 'Cancelled'; j.answeredAt = clock.now; touch(db, 'joborders', j); log(db, clock, me.id, 'Withdrew job order', j.id, j.name);
  };
  function seesJob(me, j) { return me.bod === true || j.lead === me.id; }

  // ---------- agenda ----------
  function seesMeeting(me, m) { return m.host === me.id || m.invited.indexOf(me.id) >= 0; }
  function ownMeeting(db, me, id) { var m = find(db.meetings, id); if (!m || m.host !== me.id) fail('Only the host can change this meeting.'); if (m.status === 'Cancelled') fail('This meeting was cancelled.'); return m; }
  ACTIONS.saveMeeting = function (db, me, p, clock) {
    var row = p.id ? ownMeeting(db, me, p.id) : null, pid = text(p.projectId, 'Project', 40, true), pr = pid ? find(db.projects, pid) : null;
    if (pid && (!pr || !worksOn(me, pr))) fail('Choose a project you are on.');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(p.time || ''))) fail('Choose a start time.');
    var invited = (Array.isArray(p.invited) ? p.invited.map(String) : []).filter(function (e, i, all) { return e !== me.id && all.indexOf(e) === i; });
    if (!invited.length) fail('Invite at least one person.');
    invited.forEach(function (e) { var u = find(db.users, e); if (!u || (!u.active && !(row && row.invited.indexOf(e) >= 0))) fail('Someone you invited is not an active user.'); });
    var v = { title: text(p.title, 'Meeting title', 160), date: date(p.date, 'Date'), time: p.time, place: text(p.place, 'Place or link', 300, true), projectId: pid, invited: invited };
    if (v.date < clock.today && !(row && row.date === v.date)) fail('That date has passed.');
    if (!row) row = insert(db, 'meetings', { id: nextId(db.meetings, 'MTG-'), host: me.id, code: String(100000 + Math.floor(Math.random() * 900000)), present: [], minutes: '', status: 'Planned', eventId: '' });
    for (var k in v) row[k] = v[k];
    toCalendar(db, row); touch(db, 'meetings', row);
  };
  /** Copies a meeting to the company calendar the admin chose. The meeting is saved even when the calendar cannot be reached. */
  function toCalendar(db, m) { var out = setting(db, 'calendarOut'); if (out && db.pushEvent) m.eventId = db.pushEvent(out, m) || ''; }
  /** The host reads the code out in the room, so checking in means having been there. */
  ACTIONS.checkIn = function (db, me, p, clock) {
    var m = find(db.meetings, p.id); if (!m || !seesMeeting(me, m) || m.status === 'Cancelled') fail('You are not invited to this meeting.');
    if (m.date !== clock.today) fail('Check in opens on the day of the meeting.');
    if (m.host !== me.id && String(p.code || '').trim() !== m.code) fail('That code is not right. Ask the host.');
    if (m.present.indexOf(me.id) < 0) { m.present = m.present.concat(me.id); touch(db, 'meetings', m); }
  };
  ACTIONS.saveMinutes = function (db, me, p, clock) {
    var m = ownMeeting(db, me, p.id); if (m.date > clock.today) fail('This meeting has not happened yet.');
    m.minutes = text(p.minutes, 'Minutes', 10000); m.present = (Array.isArray(p.present) ? p.present : []).filter(function (e, i, all) { return (e === m.host || m.invited.indexOf(e) >= 0) && all.indexOf(e) === i; });
    m.status = 'Done'; touch(db, 'meetings', m);
  };
  ACTIONS.cancelMeeting = function (db, me, p) { var m = ownMeeting(db, me, p.id); if (m.status === 'Done') fail('This meeting already has minutes.'); m.status = 'Cancelled'; toCalendar(db, m); touch(db, 'meetings', m); };

  /**
   * The last step before leaving the Mores App: keeps each project's spending total from the old finance sheet.
   * Run from the script editor by switchOver() in Server.gs, which then disconnects the old sheets.
   */
  ACTIONS.switchOver = function (db, me, p, clock) {
    if (!has(me, 'settings', 'admin')) fail('Only a settings admin can do this.');
    if (!db.mores || db.mores.problem) fail('The Mores sheets are not connected, so there is nothing to carry over.');
    db.projects.forEach(function (x) { x.spentBefore = moresMoney(db, me, x).spent; touch(db, 'projects', x); });
    putSetting(db, 'startedOn', clock.today);
    log(db, clock, me.id, 'Left the Mores App', '', db.projects.length + ' projects carried over');
  };

  /** Everything from this section that one person may see. */
  function roomsFor(db, me, view, clock) {
    var copy = function (o) { return JSON.parse(JSON.stringify(o)); }, pay = has(me, 'payroll', 'approval');
    view.tasks = db.tasks.filter(function (t) { return seesTask(db, me, t); }).map(function (t) { var o = copy(t); o.canEdit = editsTask(db, me, t); o.canTake = mayTake(db, me, t); return o; });
    view.meetings = db.meetings.filter(function (m) { return seesMeeting(me, m); }).map(function (m) { var o = copy(m); if (m.host !== me.id) delete o.code; return o; }).sort(function (a, b) { return a.date + a.time < b.date + b.time ? -1 : 1; });
    view.jobs = db.joborders.filter(function (j) { return seesJob(me, j); }).map(function (j) { var o = copy(j); delete o.sign; o.canAnswer = j.status === 'Sent' && j.lead === me.id; o.canCancel = j.status === 'Sent' && me.bod === true; return o; }).sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });
    view.assets = db.assets.filter(function (a) { return a.holder === me.id || has(me, 'hr', 'approval'); }).map(function (a) { var o = copy(a); if (!has(me, 'hr', 'approval')) { delete o.value; delete o.note; } return o; });
    view.payslips = db.payslips.filter(function (s) { var r = find(db.payruns, s.runId); return s.who === me.id && r && r.status === 'Paid'; }).map(function (s) { var r = find(db.payruns, s.runId); return { id: s.id, period: r.period, paidAt: r.paidAt, lines: s.lines, net: s.net }; }).sort(function (a, b) { return a.period < b.period ? 1 : -1; });
    if (pay) view.payruns = db.payruns.map(function (r) { var o = copy(r); o.slips = slipsOf(db, r.id).map(copy); o.total = sum(o.slips, 'net'); o.signed = !!o.sign; delete o.sign; o.canDecide = mayApprovePay(me, r); return o; }).sort(function (a, b) { return a.period < b.period ? 1 : -1; });
  }

  // ---------- what one person may see ----------
  function viewFor(db, me, clock) {
    var year = clock.today.slice(0, 4), teams = setting(db, 'teams'), boss = admin(me);

    var people = db.users.filter(function (u) { return u.active || boss; }).map(function (u) {
      var off = db.requests.filter(function (r) { return r.type === 'leave' && r.owner === u.id && r.status === 'Approved' && r.start <= clock.today && r.end >= clock.today; })[0];
      var out = { id: u.id, name: u.name, title: u.title, team: u.team, level: u.level || '', bod: u.bod === true, joined: u.joined, status: !u.active ? 'Inactive' : db.mores ? 'Active' : off ? 'On leave' : 'Working', until: off ? off.end : '', projects: db.projects.filter(function (p) { return live(p) && p.status !== 'Closed' && onProject(p, u); }).length };
      out.role = u.bod ? 'bod' : ROLES[Math.max.apply(null, ITEMS.map(function (m) { return rank((u.access || {})[m] || 'user'); }))];
      if (boss) { out.active = u.active; out.access = u.access; out.leaveQuota = u.leaveQuota; out.medicalQuota = u.medicalQuota; }
      return out;
    });

    var requests = db.requests.filter(function (r) {
      return seesRequest(db, me, r);
    }).map(function (r) {
      var o = JSON.parse(JSON.stringify(r));
      o.canDecide = mayDecide(db, me, r); o.canCancel = mayCancel(me, r, clock); o.canPay = mayPay(me, r); o.waitingFor = waitingFor(db, r); o.canFileCosts = mayFileCosts(me, r, clock); o.canSettle = maySettle(me, r);
      // Signatures are heavy and personal, so they are fetched only when someone opens the request.
      o.decisions.forEach(function (d) { d.signed = !!d.sign; delete d.sign; }); if (o.settle) { o.settle.signed = !!o.settle.sign; delete o.settle.sign; }
      // Health details stay between the employee and HR. Finance sees the amount and the receipt only.
      if (r.type === 'medical' && r.owner !== me.id && !has(me, 'hr', 'approval')) { o.note = ''; o.category = 'Medical'; o.title = 'Medical claim'; o.redacted = true; if (!has(me, 'finance', 'approval')) o.file = null; o.decisions.forEach(function (d) { if (d.step === 'hr') d.note = ''; }); }
      if (r.projectId) {
        var p = find(db.projects, r.projectId); o.projectName = p ? p.name : r.projectId;
        var it = p && r.budgetLine && find(itemsOf(db, p), r.budgetLine); if (it) o.budgetItem = it.item;
        // Whoever signs sees what every item has left before this request.
        if (p && !db.mores && r.status === 'Pending' && r.type !== 'project' && (o.canDecide || seesDash(db, me, p))) o.items = itemsOf(db, p, r.id);
      }
      return o;
    });
    if (db.mores) {
      requests = requests.filter(function (r) { return r.type === 'budget' || r.type === 'project'; });
      if (!db.mores.problem) requests = requests.concat(db.mores.requests.filter(function (r) { return Mores.mayOpen(db.mores, r, me.id); }).map(function (r) { return moresRequest(db.mores, r, me.id); }));
    }
    requests.sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });

    var projects = db.projects.filter(function (p) { return p.status !== 'Declined' && seesProject(db, me, p); }).map(function (p) {
      var o = { id: p.id, name: p.name, client: p.client, status: p.status, lead: p.lead, members: p.members, start: p.start, end: p.end, kind: kindOf(p), division: p.division || '', goal: p.goal || '', mine: onProject(p, me), canEdit: editsProject(me, p), canBudget: live(p) && p.lead === me.id };
      if (seesDash(db, me, p)) {
        o.progress = p.progress;
        var s = spending(db, p), done = s.filter(function (r) { return r.status !== 'Pending'; });
        o.money = { value: p.value, budget: p.budget, planned: sum(p.budget, 'amount'), spent: sum(done, 'amount'), waiting: sum(s, 'amount') - sum(done, 'amount'),
          spending: s.map(function (r) { return { id: r.id, title: r.title, category: r.category, amount: r.amount, status: r.status, owner: r.owner, at: r.createdAt, on: r.on, line: r.line || '' }; }), months: byMonth(done),
          invoices: db.invoices.filter(function (i) { return i.projectId === p.id; }).sort(function (a, b) { return a.due < b.due ? -1 : 1; }),
          budgetPending: db.requests.some(function (r) { return r.type === 'budget' && r.projectId === p.id && r.status === 'Pending'; }) };
        if (!db.mores) o.money.items = itemsOf(db, p);
        if (db.mores) { var real = moresMoney(db, me, p); for (var k in real) o.money[k] = real[k]; }
      }
      return o;
    });

    var ahead = addDays(clock.today, 13);
    var view = {
      today: clock.today,
      me: { id: me.id, name: me.name, title: me.title, team: me.team, level: me.level || '', bod: me.bod === true, access: me.access, prefs: me.prefs || {}, leave: balance(db, me, 'leave', year), medical: balance(db, me, 'medical', year),
        can: { adds: addsFor(db, me), addProject: addsFor(db, me).indexOf('project') >= 0, reviewAll: boss, seeCompany: has(me, 'report', 'approval') || me.bod === true || boss, exportCompany: has(me, 'report', 'admin') || boss },
        division: teams.filter(function (t) { return t.lead === me.id; }).map(function (t) { return t.id; }) },
      // Where a request can be paid from. Only people who may open the budget see what is left.
      charge: db.mores ? [] : db.projects.filter(function (p) { return mayCharge(me, p); }).map(function (p) { var open = seesDash(db, me, p); return { id: p.id, name: p.name, kind: kindOf(p), items: itemsOf(db, p).map(function (l) { var o = { id: l.id, item: l.item, category: l.category }; if (open) o.left = l.left; return o; }) }; }),
      background: setting(db, 'background'),
      teams: teams, people: people, requests: requests, projects: projects,
      off: db.requests.filter(function (r) { var u = find(db.users, r.owner); return u && u.active && r.type === 'leave' && r.status === 'Approved' && r.end >= clock.today && r.start <= ahead; }).map(function (r) { return { who: r.owner, start: r.start, end: r.end }; }),
      rules: { leaveQuota: setting(db, 'leaveQuota'), medicalQuota: setting(db, 'medicalQuota'), oneBodUpTo: setting(db, 'oneBodUpTo'), holidays: setting(db, 'holidays'), emailNotices: setting(db, 'emailNotices'), calendars: boss ? setting(db, 'calendars') : [], calendarOut: boss ? setting(db, 'calendarOut') : '' },
      lists: { leave: LEAVE_TYPES, medical: MEDICAL_TYPES, finance: FINANCE_TYPES, budget: BUDGET_TYPES, project: PROJECT_STATUS, invoice: INVOICE_STATUS, trip: TRIP_TYPES, tripPay: TRIP_PAY, task: TASK_STATUS, asset: ASSET_TYPES, assetStatus: ASSET_STATUS, backgrounds: BACKGROUNDS, initiativeTeams: INITIATIVE_TEAMS, modules: MODULES, items: ITEMS, roles: ROLES }
    };
    if (view.me.can.seeCompany) view.company = db.users.filter(function (u) { return u.active; }).map(function (u) {
      return { id: u.id, leave: db.mores ? null : balance(db, u, 'leave', year), medical: db.mores ? null : balance(db, u, 'medical', year), projects: db.projects.filter(function (p) { return live(p) && p.status !== 'Closed' && onProject(p, u); }).length };
    });
    if (db.mores) {
      var m = db.mores, bad = !!m.problem, names = {};
      view.me.leave = view.me.medical = null; view.off = [];
      requests.forEach(function (r) { if (r.ext) [r.owner].concat(r.waitingFor).concat(r.levels.reduce(function (a, l) { return a.concat(l.by); }, [])).forEach(function (e) { if (m.users[e]) names[e] = m.users[e].name; }); });
      view.mores = { links: m.links || {}, names: names, finance: !bad && Mores.isFinance(m, me.id), approver: !bad && Mores.isApprover(m, me.id) };
      if (bad) view.mores.problem = boss ? m.problem : 'The Mores sheets cannot be read right now. Finance and project spending are hidden until an admin fixes the connection.';
      if (!bad && view.me.can.addProject) view.mores.projects = m.projects.filter(function (p) { return p.status !== 'Portfolio' && !/tolak|batal/i.test(p.status) && !find(db.projects, p.id); }).reverse();
      if (!bad && boss) view.mores.toImport = Object.keys(m.users).filter(function (e) { return !find(db.users, e); }).length;
    }
    roomsFor(db, me, view, clock);
    if (has(me, 'settings', 'approval')) view.audit = db.audit.slice(-200).reverse();
    return view;
  }

  /** Drawn signatures of one request or payroll, for people who may open it. */
  function signatures(db, me, p) {
    var run = has(me, 'payroll', 'approval') && find(db.payruns, p.id), r = find(db.requests, p.id);
    var job = find(db.joborders, p.id);
    if (run) return { ok: true, signs: [run.sign || ''], settle: '' };
    if (job && seesJob(me, job)) return { ok: true, signs: [job.sign || ''], settle: '' };
    if (!r || !seesRequest(db, me, r)) fail('You cannot open this request.');
    return { ok: true, signs: r.decisions.map(function (d) { return d.sign || ''; }), settle: (r.settle && r.settle.sign) || '' };
  }

  /** One uploaded document, for people who may open the request. A medical receipt is for the owner, HR and finance only. */
  function readFile(db, me, p) {
    var r = find(db.requests, p.id), f = r && seesRequest(db, me, r) ? (p.part === 'costs' ? r.settle && r.settle.file : r.file) : null;
    if (f && r.type === 'medical' && r.owner !== me.id && !has(me, 'hr', 'approval') && !has(me, 'finance', 'approval')) f = null;
    if (!f) fail('You cannot open this file.');
    return { ok: true, name: f.name, type: f.type, data: db.fetch(f.id) };
  }
  function wallpaper(db) { var b = setting(db, 'background'); if (!b.file) fail('No picture is set.'); return { ok: true, id: b.file, data: db.fetch(b.file) }; }

  /** One week or more of the company calendars. db.events is given by the server (Google Calendar) or the demo. Never holds up the rest of the app. */
  function calendar(db, me, p) {
    var list = setting(db, 'calendars'), from = date(p.from, 'Date'), n = Math.min(42, Math.max(1, Number(p.days) || 7)), got = list.length && db.events ? db.events(list, from, addDays(from, n - 1)) : { events: [], failed: [] };
    return { ok: true, from: from, names: list.map(function (c) { return c.name; }), events: got.events, failed: got.failed };
  }

  function handle(db, email, action, payload, clock) {
    db.dirty = [];
    try {
      var me = find(db.users, String(email || '').trim().toLowerCase());
      if (!me || !me.active) return { ok: false, denied: true, message: 'This Google account is not registered in the app yet.', email: email || '' };
      if (!Object.prototype.hasOwnProperty.call(ACTIONS, action)) fail('Unknown action.');
      if (action === 'signatures') return signatures(db, me, payload || {});
      if (action === 'file') return readFile(db, me, payload || {});
      if (action === 'wallpaper') return wallpaper(db);
      if (action === 'calendar') return calendar(db, me, payload || {});
      if (db.mores && STAYS_IN_MORES[action]) fail('This is still filed in the Mores App, so there is only one record of it.');
      var touched = ACTIONS[action](db, me, payload || {}, clock);
      return { ok: true, view: viewFor(db, me, clock), id: touched && touched.id };
    } catch (e) {
      db.dirty = [];
      if (e.userError) return { ok: false, message: e.message };
      throw e;
    }
  }

  function firstAdmin(email, name, today) {
    var access = {}; ITEMS.forEach(function (m) { access[m] = 'admin'; });
    return { id: email.toLowerCase(), name: name, title: '', team: 'hq', joined: today, active: true, leaveQuota: '', medicalQuota: '', access: access, prefs: {}, level: '', bod: false };
  }

  return { SCHEMA: SCHEMA, DEFAULTS: DEFAULTS, BUDGET_TYPES: BUDGET_TYPES, MODULES: MODULES, ROLES: ROLES, handle: handle, waitingFor: waitingFor, signers: signers, stepsFor: stepsFor, itemsOf: itemsOf, firstAdmin: firstAdmin, workingDays: workingDays, addDays: addDays, find: find, setting: setting };
})();
if (typeof module !== 'undefined') module.exports = Core;
