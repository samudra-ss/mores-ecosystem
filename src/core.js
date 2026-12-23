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
  var FINANCE_TYPES = ['Reimbursement', 'Cash advance', 'Vendor payment', 'Operational'];
  var BUDGET_TYPES = ['People', 'Fieldwork', 'Travel', 'Production', 'Tools and data', 'Other'];
  var PROJECT_STATUS = ['Planning', 'Active', 'On hold', 'Closed'];
  var INVOICE_STATUS = ['Planned', 'Invoiced', 'Paid'];
  var TRIP_TYPES = ['Transport', 'Lodging', 'Daily allowance', 'Other'];
  var TRIP_PAY = ['Advance before the trip', 'Claim after the trip'];
  var TASK_STATUS = ['To do', 'Doing', 'Review', 'Done'];
  var ASSET_TYPES = ['Laptop', 'Phone', 'Camera', 'AR headset', 'Vehicle', 'Furniture', 'Other'];
  var ASSET_STATUS = ['In use', 'In storage', 'In repair', 'Retired'];
  var PREFIX = { leave: 'LV', medical: 'MD', finance: 'FN', budget: 'BG', trip: 'BT' };

  // Column order and type of every table. The Sheets adapter reads this too.
  var SCHEMA = {
    users: { id: 's', name: 's', title: 's', team: 's', joined: 's', active: 'b', leaveQuota: 'n?', medicalQuota: 'n?', access: 'j', prefs: 'j' },
    requests: { id: 's', type: 's', owner: 's', title: 's', category: 's', amount: 'n', start: 's', end: 's', days: 'n', projectId: 's', lines: 'j', link: 's', note: 's', status: 's', step: 'n', steps: 'j', decisions: 'j', createdAt: 's', updatedAt: 's', paidAt: 's', paidBy: 's', settle: 'j' },
    projects: { id: 's', name: 's', client: 's', status: 's', lead: 's', members: 'j', start: 's', end: 's', value: 'n', progress: 'n', budget: 'j', createdAt: 's', spentBefore: 'n' },
    invoices: { id: 's', projectId: 's', label: 's', amount: 'n', due: 's', status: 's' },
    payruns: { id: 's', period: 's', status: 's', by: 's', decidedBy: 's', decidedAt: 's', note: 's', createdAt: 's', paidAt: 's' },
    payslips: { id: 's', runId: 's', who: 's', projectId: 's', lines: 'j', net: 'n' },
    assets: { id: 's', name: 's', category: 's', serial: 's', status: 's', holder: 's', bought: 's', value: 'n', note: 's' },
    tasks: { id: 's', projectId: 's', title: 's', detail: 's', assignee: 's', due: 's', status: 's', comments: 'j', createdBy: 's', createdAt: 's', updatedAt: 's' },
    meetings: { id: 's', title: 's', date: 's', time: 's', place: 's', projectId: 's', host: 's', invited: 'j', code: 's', present: 'j', minutes: 's', status: 's' },
    settings: { id: 's', value: 'j' },
    audit: { id: 's', at: 's', by: 's', action: 's', target: 's', detail: 's' }
  };

  var DEFAULTS = {
    teams: [
      { id: 'consultant', name: 'Consultant Team', runsProjects: true },
      { id: 'research', name: 'Research Team', runsProjects: false },
      { id: 'creative', name: 'Creative Team', runsProjects: false },
      { id: 'ar', name: 'AR Team', runsProjects: false },
      { id: 'hq', name: 'HQ Team', runsProjects: false }
    ],
    leaveQuota: 12,
    medicalQuota: 5000000,
    dualApprovalFrom: 100000000,
    holidays: [],
    startedOn: '', // the day this app took over from the Mores App
    emailNotices: false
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
  function link(v, label, optional) {
    var s = text(v, label, 500, optional);
    if (s && !/^https:\/\/[^\s"'<>]+$/.test(s)) fail(label + ' must start with https://');
    return s;
  }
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
    var out = { spent: 0, waiting: 0, spending: [], closed: { count: 0, amount: 0 } };
    if (db.mores.problem) { out.problem = true; return out; }
    Mores.charged(db.mores, p.id).forEach(function (x) {
      var r = x.request;
      if (r.status === 'Pending') out.waiting += x.line.amount; else out.spent += x.line.amount;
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
  function runsProjects(db, user) {
    var t = find(setting(db, 'teams'), user.team);
    return has(user, 'project', 'approval') || !!(t && t.runsProjects);
  }
  function onProject(p, user) { return p.lead === user.id || p.members.indexOf(user.id) >= 0; }
  function seesProject(user, p) { return onProject(p, user) || has(user, 'project', 'approval'); }
  /** Contract value, budget and billing: the people who run the project, plus finance and project approvers. */
  function seesMoney(db, user, p) {
    return has(user, 'project', 'approval') || has(user, 'finance', 'approval') || p.lead === user.id || (onProject(p, user) && runsProjects(db, user));
  }
  function editsProject(db, user, p) { return has(user, 'project', 'approval') || (onProject(p, user) && runsProjects(db, user)); }
  /** Everything charged to a project: submissions, trips at their real cost once settled, project fees, and what was spent before this app. */
  function spending(db, p) {
    var out = db.requests.filter(function (r) { return (r.type === 'finance' || r.type === 'trip') && r.projectId === p.id && (r.status === 'Approved' || r.status === 'Paid' || r.status === 'Pending'); }).map(function (r) {
      return { id: r.id, title: r.title, category: r.type === 'trip' ? 'Business trip' : r.category, amount: r.settle && r.settle.status === 'Settled' ? r.settle.amount : r.amount, status: r.status, owner: r.owner, createdAt: r.createdAt };
    });
    db.payruns.forEach(function (run) { // one total per month, so no single person's fee is named
      var fees = run.status === 'Approved' || run.status === 'Paid' ? sum(slipsOf(db, run.id).filter(function (x) { return x.projectId === p.id; }), 'net') : 0;
      if (fees) out.push({ id: run.id, title: 'Project fees, ' + monthName(run.period), category: 'Project fees', amount: fees, status: run.status, owner: run.by, createdAt: run.createdAt });
    });
    if (p.spentBefore) out.push({ id: p.id, title: 'Spent before the switch', category: 'Carried over', amount: p.spentBefore, status: 'Paid', owner: p.lead, createdAt: p.createdAt });
    return out;
  }
  function sum(rows, key) { return rows.reduce(function (n, r) { return n + (r[key] || 0); }, 0); }

  // ---------- approvals ----------
  function stepsFor(db, type, value) {
    if (type === 'leave') return ['hr'];
    if (type === 'medical' || type === 'trip') return ['hr', 'finance'];
    if (type === 'budget') return ['project', 'finance'];
    return value >= setting(db, 'dualApprovalFrom') ? ['finance', 'finance'] : ['finance'];
  }
  function mayDecide(user, r) {
    return r.status === 'Pending' && r.owner !== user.id && has(user, r.steps[r.step], 'approval') &&
      !r.decisions.some(function (d) { return d.by === user.id; });
  }
  function waitingFor(db, r) { return r.status === 'Pending' ? db.users.filter(function (u) { return mayDecide(u, r); }).map(function (u) { return u.id; }) : []; }
  /** Every step needs its own person, never the requester. Refuse up front instead of leaving a request stuck. */
  function canBeStaffed(db, owner, steps) {
    function go(i, taken) {
      if (i === steps.length) return true;
      return db.users.some(function (u) { return u.id !== owner && taken.indexOf(u.id) < 0 && has(u, steps[i], 'approval') && go(i + 1, taken.concat(u.id)); });
    }
    return go(0, []);
  }
  function newRequest(db, me, clock, r) {
    r.steps = stepsFor(db, r.type, r.amount);
    if (!canBeStaffed(db, me.id, r.steps)) fail('This needs ' + (r.steps.length > 1 ? r.steps.length + ' different approvers' : 'an approver') + ' other than you, and there are not enough. Ask an admin to set role access.');
    var full = { id: nextId(db.requests, PREFIX[r.type] + '-' + clock.today.slice(2, 4) + clock.today.slice(5, 7) + '-'), type: r.type, owner: me.id, title: '', category: '', amount: 0, start: '', end: '', days: 0, projectId: '', lines: [], link: '', note: '', status: 'Pending', step: 0, steps: [], decisions: [], createdAt: clock.now, updatedAt: clock.now, paidAt: '', paidBy: '', settle: null };
    for (var k in r) full[k] = r[k];
    insert(db, 'requests', full);
    log(db, clock, me.id, 'Submitted', full.id, full.title);
    return full;
  }

  // ---------- actions ----------
  var ACTIONS = {
    view: function () {},

    savePrefs: function (db, me, p) {
      me.prefs = { theme: pick(p.theme, ['dark', 'light'], 'theme'), size: pick(p.size, ['small', 'normal', 'large', 'xlarge'], 'font size') };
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
      return newRequest(db, me, clock, { type: 'medical', title: cat + ' claim', category: cat, amount: value, start: when, end: when, link: link(p.link, 'Receipt link'), note: text(p.note, 'Note', 500, true) });
    },

    submitFinance: function (db, me, p, clock) {
      var pid = text(p.projectId, 'Project', 40, true);
      if (pid) { var pr = find(db.projects, pid); if (!pr || !seesProject(me, pr)) fail('Choose a project you are on.'); if (pr.status === 'Closed') fail('That project is closed.'); }
      return newRequest(db, me, clock, { type: 'finance', title: text(p.title, 'What it is for', 120), category: pick(p.category, FINANCE_TYPES, 'type'), amount: amount(p.amount, 'Amount'), start: date(p.start, 'Needed by'), projectId: pid, link: link(p.link, 'Document link', true), note: text(p.note, 'Note', 500, true) });
    },

    submitBudget: function (db, me, p, clock) {
      var pr = find(db.projects, p.projectId);
      if (db.mores && db.mores.problem) fail('The Mores sheets cannot be read right now, so spending cannot be checked. Try again later.');
      if (!pr || !editsProject(db, me, pr)) fail('Only the consultants on this project can set its budget.');
      if (db.requests.some(function (r) { return r.type === 'budget' && r.projectId === pr.id && r.status === 'Pending'; })) fail('A budget for this project is already waiting for approval.');
      if (!Array.isArray(p.lines) || !p.lines.length || p.lines.length > 40) fail('Add between 1 and 40 budget lines.');
      var lines = p.lines.map(function (l) { return { category: pick(l.category, BUDGET_TYPES, 'budget category'), item: text(l.item, 'Budget item', 120), amount: amount(l.amount, 'Budget amount') }; });
      return newRequest(db, me, clock, { type: 'budget', title: (pr.budget.length ? 'Revised budget: ' : 'Budget: ') + pr.name, category: 'Project budget', amount: sum(lines, 'amount'), start: clock.today, projectId: pr.id, lines: lines, note: text(p.note, 'Note', 500, true) });
    },

    decide: function (db, me, p, clock) {
      var r = find(db.requests, p.id);
      if (!r || !mayDecide(me, r)) fail('This request is not waiting for you.');
      var approve = p.approve === true, note = text(p.note, 'A reason', 500, approve);
      r.decisions.push({ by: me.id, at: clock.now, approved: approve, note: note, step: r.steps[r.step] });
      if (!approve) r.status = 'Rejected';
      else { r.step++; if (r.step >= r.steps.length) r.status = 'Approved'; }
      if (r.status === 'Approved' && r.type === 'budget') { var pr = find(db.projects, r.projectId); if (pr) { pr.budget = r.lines; touch(db, 'projects', pr); } }
      r.updatedAt = clock.now; touch(db, 'requests', r);
      log(db, clock, me.id, approve ? 'Approved' : 'Rejected', r.id, r.title);
      return r;
    },

    cancel: function (db, me, p, clock) {
      var r = find(db.requests, p.id);
      if (!r || !mayCancel(me, r, clock)) fail('This request can no longer be cancelled.');
      r.status = 'Cancelled'; r.updatedAt = clock.now; touch(db, 'requests', r);
      log(db, clock, me.id, 'Cancelled', r.id, r.title);
    },

    markPaid: function (db, me, p, clock) {
      var r = find(db.requests, p.id);
      if (!r || !mayPay(me, r)) fail('Only a finance admin can mark this paid, and never their own request.');
      r.status = 'Paid'; r.paidAt = clock.now; r.paidBy = me.id; r.updatedAt = clock.now; touch(db, 'requests', r);
      log(db, clock, me.id, 'Marked paid', r.id, r.title);
      return r;
    },

    saveProject: function (db, me, p, clock) {
      var row = p.id ? find(db.projects, p.id) : null;
      if (p.id && (!row || !editsProject(db, me, row))) fail('You cannot edit this project.');
      if (!p.id && !runsProjects(db, me)) fail('Only consultants and project approvers can add projects.');
      var source = moresProject(db, p.id || p.code);
      if (db.mores && !p.id) {
        if (!source) fail('Choose a project from the Mores project list.');
        if (find(db.projects, source.id)) fail('That project is already set up here.');
      }
      if (source) { p.name = source.name.slice(0, 120); p.client = (source.client || 'Not set').slice(0, 120); }
      var lead = String(p.lead || me.id), members = Array.isArray(p.members) ? p.members.map(String) : [];
      members.concat(lead).forEach(function (id) { var u = find(db.users, id); if (!u || (!u.active && !(row && (row.lead === id || row.members.indexOf(id) >= 0)))) fail('Someone on the team list is not an active user.'); });
      var v = { name: text(p.name, 'Project name', 120), client: text(p.client, 'Client', 120), status: pick(p.status, PROJECT_STATUS, 'status'), lead: lead, members: members.filter(function (m, i) { return m !== lead && members.indexOf(m) === i; }), start: date(p.start, 'Start date'), end: date(p.end, 'End date'), value: amount(p.value, 'Contract value', true), progress: amount(p.progress, 'Progress', true) };
      if (v.end < v.start) fail('The end date is before the start date.');
      if (v.progress > 100) fail('Progress goes from 0 to 100.');
      if (!row) { row = { id: source ? source.id : nextId(db.projects, 'PRJ' + clock.today.slice(2, 4) + '-'), budget: [], createdAt: clock.now, spentBefore: 0 }; db.projects.push(row); }
      for (var k in v) row[k] = v[k];
      touch(db, 'projects', row);
      log(db, clock, me.id, p.id ? 'Edited project' : 'Added project', row.id, row.name);
      return row;
    },

    saveInvoice: function (db, me, p, clock) {
      var row = p.id ? find(db.invoices, p.id) : null;
      if (p.id && !row) fail('That invoice no longer exists.');
      var pr = find(db.projects, row ? row.projectId : p.projectId), finance = has(me, 'finance', 'approval');
      if (!pr || !(finance || editsProject(db, me, pr))) fail('You cannot edit billing for this project.');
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
      if (p.isNew && row) fail('That email is already registered.');
      if (!p.isNew && !row) fail('That person no longer exists.');
      if (p.isNew && !/^[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+$/.test(id)) fail('Enter a valid email address.');
      if (!find(setting(db, 'teams'), p.team)) fail('Choose a team.');
      var access = {};
      ITEMS.forEach(function (m) { access[m] = pick((p.access || {})[m] || (m === 'payroll' ? 'user' : ''), ROLES, 'role for each menu'); });
      var v = { name: text(p.name, 'Name', 80), title: text(p.title, 'Job title', 80, true), team: p.team, active: p.active === true, access: access,
        leaveQuota: p.leaveQuota === '' || p.leaveQuota == null ? '' : amount(p.leaveQuota, 'Leave days', true),
        medicalQuota: p.medicalQuota === '' || p.medicalQuota == null ? '' : amount(p.medicalQuota, 'Medical allowance', true) };
      var otherAdmin = db.users.some(function (u) { return u.id !== id && has(u, 'settings', 'admin'); });
      if (!otherAdmin && !(v.active && access.settings === 'admin')) fail('Keep at least one active settings admin, or nobody can get back in.');
      if (!row) row = insert(db, 'users', { id: id, joined: clock.today, prefs: {} });
      for (var k in v) row[k] = v[k];
      touch(db, 'users', row);
      log(db, clock, me.id, p.isNew ? 'Added person' : 'Edited person', id, ITEMS.map(function (m) { return m + ':' + access[m]; }).join(' '));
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
        return { id: id, name: name, runsProjects: t.runsProjects === true };
      });
      old.forEach(function (t) { if (!find(teams, t.id) && db.users.some(function (u) { return u.team === t.id; })) fail(t.name + ' still has people in it. Move them first.'); });
      putSetting(db, 'teams', teams);
      log(db, clock, me.id, 'Changed teams', '', teams.map(function (t) { return t.name; }).join(', '));
    },

    /** Adds everyone in the Mores finance access list who is not here yet, with the lowest role on every menu. */
    importPeople: function (db, me, p, clock) {
      if (!has(me, 'settings', 'admin')) fail('Only a settings admin can add people.');
      if (!db.mores || db.mores.problem) fail('The Mores sheets are not available right now.');
      var teams = setting(db, 'teams'), rest = find(teams, 'hq') || teams.filter(function (t) { return !t.runsProjects; })[0] || teams[0], added = [];
      Object.keys(db.mores.users).forEach(function (e) {
        if (find(db.users, e) || !/^[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+$/.test(e)) return;
        var u = db.mores.users[e], access = {}; ITEMS.forEach(function (m) { access[m] = 'user'; });
        var team = teams.filter(function (t) { return t.name.toLowerCase().replace(/ team$/, '') === u.division.toLowerCase(); })[0] || rest;
        insert(db, 'users', { id: e, name: u.name.slice(0, 80), title: u.title.slice(0, 80), team: team.id, joined: '', active: true, leaveQuota: '', medicalQuota: '', access: access, prefs: {} });
        added.push(e);
      });
      if (!added.length) fail('Everyone in the Mores list is already here.');
      log(db, clock, me.id, 'Added people from Mores', '', added.join(', '));
    },

    /** Each menu's own admin owns its rules. */
    saveRules: function (db, me, p, clock) {
      var changed = [];
      function put(module, key, value) { if (!has(me, module, 'admin')) fail('You are not an admin for that menu.'); putSetting(db, key, value); changed.push(key); }
      if ('leaveQuota' in p) put('hr', 'leaveQuota', amount(p.leaveQuota, 'Leave days', true));
      if ('medicalQuota' in p) put('hr', 'medicalQuota', amount(p.medicalQuota, 'Medical allowance', true));
      if ('holidays' in p) put('hr', 'holidays', (Array.isArray(p.holidays) ? p.holidays : []).map(function (d) { return date(d, 'Holiday ' + d); }).sort());
      if ('dualApprovalFrom' in p) put('finance', 'dualApprovalFrom', amount(p.dualApprovalFrom, 'Two-approver limit'));
      if ('emailNotices' in p) put('settings', 'emailNotices', p.emailNotices === true);
      if (!changed.length) fail('Nothing to save.');
      log(db, clock, me.id, 'Changed rules', '', changed.join(', '));
    }
  };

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
    if (pid) { var pr = find(db.projects, pid); if (!pr || !seesProject(me, pr)) fail('Choose a project you are on.'); if (pr.status === 'Closed') fail('That project is closed.'); }
    var lines = tripLines(p.lines, 'cost');
    return newRequest(db, me, clock, { type: 'trip', title: text(p.title, 'Where and why', 120), category: pick(p.category, TRIP_PAY, 'way to pay'), amount: sum(lines, 'amount'), start: start, end: end, projectId: pid, lines: lines, note: text(p.note, 'Note', 500, true) });
  };
  ACTIONS.fileTripCosts = function (db, me, p, clock) {
    var r = find(db.requests, p.id);
    if (!r || !mayFileCosts(me, r, clock)) fail('Costs can be filed once the trip has started and any advance is paid.');
    var lines = tripLines(p.lines, 'cost');
    r.settle = { lines: lines, amount: sum(lines, 'amount'), link: link(p.link, 'Receipts link'), at: clock.now, status: 'Waiting', by: '', note: '' };
    r.updatedAt = clock.now; touch(db, 'requests', r); log(db, clock, me.id, 'Filed trip costs', r.id, r.title);
    return r;
  };
  /** Finance compares real costs with the advance. The difference goes one way or the other, then the trip is closed. */
  ACTIONS.settleTrip = function (db, me, p, clock) {
    var r = find(db.requests, p.id);
    if (!r || !maySettle(me, r)) fail('Only a finance admin can settle a trip, and never their own.');
    var yes = p.approve === true; r.settle.note = text(p.note, 'A reason', 500, yes); r.settle.by = me.id;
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
    if (!run) run = insert(db, 'payruns', { id: id, period: period, status: 'Draft', by: me.id, decidedBy: '', decidedAt: '', note: '', createdAt: clock.now, paidAt: '' });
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
    var yes = p.approve === true; r.note = text(p.note, 'A reason', 500, yes);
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
  function seesTask(db, me, t) { var p = t.projectId && find(db.projects, t.projectId); return t.assignee === me.id || t.createdBy === me.id || !!(p && seesProject(me, p)); }
  function editsTask(db, me, t) { var p = t.projectId && find(db.projects, t.projectId); return t.assignee === me.id || t.createdBy === me.id || !!(p && editsProject(db, me, p)); }
  ACTIONS.saveTask = function (db, me, p, clock) {
    var row = p.id ? find(db.tasks, p.id) : null, pid = row ? row.projectId : text(p.projectId, 'Project', 40, true), pr = pid ? find(db.projects, pid) : null;
    if (p.id && (!row || !editsTask(db, me, row))) fail('You cannot edit this task.');
    if (!row && pid && (!pr || !seesProject(me, pr))) fail('Choose a project you are on.');
    if (!row && pr && pr.status === 'Closed') fail('That project is closed.');
    var who = find(db.users, String(p.assignee || me.id));
    if (!who || !who.active) fail('Choose who does this.');
    if (pr && !onProject(pr, who) && !(row && row.assignee === who.id)) fail(who.name + ' is not on that project.');
    var v = { title: text(p.title, 'Task', 160), detail: text(p.detail, 'Details', 2000, true), assignee: who.id, due: p.due ? date(p.due, 'Due date') : '', status: pick(p.status || TASK_STATUS[0], TASK_STATUS, 'status') };
    if (!row) row = insert(db, 'tasks', { id: nextId(db.tasks, 'TSK-'), projectId: pid, comments: [], createdBy: me.id, createdAt: clock.now });
    for (var k in v) row[k] = v[k];
    row.updatedAt = clock.now; touch(db, 'tasks', row);
  };
  ACTIONS.moveTask = function (db, me, p, clock) {
    var t = find(db.tasks, p.id); if (!t || !editsTask(db, me, t)) fail('You cannot move this task.');
    t.status = pick(p.status, TASK_STATUS, 'status'); t.updatedAt = clock.now; touch(db, 'tasks', t);
  };
  ACTIONS.commentTask = function (db, me, p, clock) {
    var t = find(db.tasks, p.id); if (!t || !seesTask(db, me, t)) fail('You cannot comment on this task.');
    if (t.comments.length >= 60) fail('This task is full of comments. Start a new one.');
    t.comments = t.comments.concat({ by: me.id, at: clock.now, text: text(p.text, 'Comment', 500) }); t.updatedAt = clock.now; touch(db, 'tasks', t);
  };

  // ---------- agenda ----------
  function seesMeeting(me, m) { return m.host === me.id || m.invited.indexOf(me.id) >= 0; }
  function ownMeeting(db, me, id) { var m = find(db.meetings, id); if (!m || m.host !== me.id) fail('Only the host can change this meeting.'); if (m.status === 'Cancelled') fail('This meeting was cancelled.'); return m; }
  ACTIONS.saveMeeting = function (db, me, p, clock) {
    var row = p.id ? ownMeeting(db, me, p.id) : null, pid = text(p.projectId, 'Project', 40, true), pr = pid ? find(db.projects, pid) : null;
    if (pid && (!pr || !seesProject(me, pr))) fail('Choose a project you are on.');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(p.time || ''))) fail('Choose a start time.');
    var invited = (Array.isArray(p.invited) ? p.invited.map(String) : []).filter(function (e, i, all) { return e !== me.id && all.indexOf(e) === i; });
    if (!invited.length) fail('Invite at least one person.');
    invited.forEach(function (e) { var u = find(db.users, e); if (!u || (!u.active && !(row && row.invited.indexOf(e) >= 0))) fail('Someone you invited is not an active user.'); });
    var v = { title: text(p.title, 'Meeting title', 160), date: date(p.date, 'Date'), time: p.time, place: text(p.place, 'Place or link', 300, true), projectId: pid, invited: invited };
    if (v.date < clock.today && !(row && row.date === v.date)) fail('That date has passed.');
    if (!row) row = insert(db, 'meetings', { id: nextId(db.meetings, 'MTG-'), host: me.id, code: String(100000 + Math.floor(Math.random() * 900000)), present: [], minutes: '', status: 'Planned' });
    for (var k in v) row[k] = v[k];
    touch(db, 'meetings', row);
  };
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
  ACTIONS.cancelMeeting = function (db, me, p) { var m = ownMeeting(db, me, p.id); if (m.status === 'Done') fail('This meeting already has minutes.'); m.status = 'Cancelled'; touch(db, 'meetings', m); };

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
    view.tasks = db.tasks.filter(function (t) { return seesTask(db, me, t); }).map(function (t) { var o = copy(t); o.canEdit = editsTask(db, me, t); return o; });
    view.meetings = db.meetings.filter(function (m) { return seesMeeting(me, m); }).map(function (m) { var o = copy(m); if (m.host !== me.id) delete o.code; return o; }).sort(function (a, b) { return a.date + a.time < b.date + b.time ? -1 : 1; });
    view.assets = db.assets.filter(function (a) { return a.holder === me.id || has(me, 'hr', 'approval'); }).map(function (a) { var o = copy(a); if (!has(me, 'hr', 'approval')) { delete o.value; delete o.note; } return o; });
    view.payslips = db.payslips.filter(function (s) { var r = find(db.payruns, s.runId); return s.who === me.id && r && r.status === 'Paid'; }).map(function (s) { var r = find(db.payruns, s.runId); return { id: s.id, period: r.period, paidAt: r.paidAt, lines: s.lines, net: s.net }; }).sort(function (a, b) { return a.period < b.period ? 1 : -1; });
    if (pay) view.payruns = db.payruns.map(function (r) { var o = copy(r); o.slips = slipsOf(db, r.id).map(copy); o.total = sum(o.slips, 'net'); o.canDecide = mayApprovePay(me, r); return o; }).sort(function (a, b) { return a.period < b.period ? 1 : -1; });
  }

  // ---------- what one person may see ----------
  function viewFor(db, me, clock) {
    var year = clock.today.slice(0, 4), teams = setting(db, 'teams'), admin = has(me, 'settings', 'admin');

    var people = db.users.filter(function (u) { return u.active || admin; }).map(function (u) {
      var off = db.requests.filter(function (r) { return r.type === 'leave' && r.owner === u.id && r.status === 'Approved' && r.start <= clock.today && r.end >= clock.today; })[0];
      var out = { id: u.id, name: u.name, title: u.title, team: u.team, joined: u.joined, status: !u.active ? 'Inactive' : db.mores ? 'Active' : off ? 'On leave' : 'Working', until: off ? off.end : '', projects: db.projects.filter(function (p) { return p.status !== 'Closed' && onProject(p, u); }).length };
      out.role = ROLES[Math.max.apply(null, ITEMS.map(function (m) { return rank((u.access || {})[m] || 'user'); }))];
      if (admin) { out.active = u.active; out.access = u.access; out.leaveQuota = u.leaveQuota; out.medicalQuota = u.medicalQuota; }
      return out;
    });

    var requests = db.requests.filter(function (r) {
      return r.owner === me.id || r.steps.some(function (m) { return has(me, m, 'approval'); });
    }).map(function (r) {
      var o = JSON.parse(JSON.stringify(r));
      o.canDecide = mayDecide(me, r); o.canCancel = mayCancel(me, r, clock); o.canPay = mayPay(me, r); o.waitingFor = waitingFor(db, r); o.canFileCosts = mayFileCosts(me, r, clock); o.canSettle = maySettle(me, r);
      // Health details stay between the employee and HR. Finance sees the amount and the receipt only.
      if (r.type === 'medical' && r.owner !== me.id && !has(me, 'hr', 'approval')) { o.note = ''; o.category = 'Medical'; o.title = 'Medical claim'; o.redacted = true; o.decisions.forEach(function (d) { if (d.step === 'hr') d.note = ''; }); }
      if (r.projectId) {
        var p = find(db.projects, r.projectId); o.projectName = p ? p.name : r.projectId;
        if (p && (r.type === 'finance' || r.type === 'trip') && r.status === 'Pending' && p.budget.length && seesMoney(db, me, p)) o.budgetLeft = sum(p.budget, 'amount') - sum(spending(db, p).filter(function (x) { return x.id !== r.id && x.status !== 'Pending'; }), 'amount');
      }
      return o;
    });
    if (db.mores) {
      requests = requests.filter(function (r) { return r.type === 'budget'; });
      if (!db.mores.problem) requests = requests.concat(db.mores.requests.filter(function (r) { return Mores.mayOpen(db.mores, r, me.id); }).map(function (r) { return moresRequest(db.mores, r, me.id); }));
    }
    requests.sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; });

    var projects = db.projects.filter(function (p) { return seesProject(me, p) || has(me, 'finance', 'approval'); }).map(function (p) {
      var o = { id: p.id, name: p.name, client: p.client, status: p.status, lead: p.lead, members: p.members, start: p.start, end: p.end, progress: p.progress, mine: onProject(p, me), canEdit: editsProject(db, me, p) };
      if (seesMoney(db, me, p)) {
        var s = spending(db, p), done = s.filter(function (r) { return r.status !== 'Pending'; });
        o.money = { value: p.value, budget: p.budget, planned: sum(p.budget, 'amount'), spent: sum(done, 'amount'), waiting: sum(s, 'amount') - sum(done, 'amount'),
          spending: s.map(function (r) { return { id: r.id, title: r.title, category: r.category, amount: r.amount, status: r.status, owner: r.owner, at: r.createdAt }; }),
          invoices: db.invoices.filter(function (i) { return i.projectId === p.id; }).sort(function (a, b) { return a.due < b.due ? -1 : 1; }),
          budgetPending: db.requests.some(function (r) { return r.type === 'budget' && r.projectId === p.id && r.status === 'Pending'; }) };
        if (db.mores) { var live = moresMoney(db, me, p); for (var k in live) o.money[k] = live[k]; }
      }
      return o;
    });

    var ahead = addDays(clock.today, 13);
    var view = {
      today: clock.today,
      me: { id: me.id, name: me.name, title: me.title, team: me.team, access: me.access, prefs: me.prefs || {}, leave: balance(db, me, 'leave', year), medical: balance(db, me, 'medical', year),
        can: { addProject: runsProjects(db, me), seeCompany: has(me, 'report', 'approval'), exportCompany: has(me, 'report', 'admin') } },
      teams: teams, people: people, requests: requests, projects: projects,
      off: db.requests.filter(function (r) { var u = find(db.users, r.owner); return u && u.active && r.type === 'leave' && r.status === 'Approved' && r.end >= clock.today && r.start <= ahead; }).map(function (r) { return { who: r.owner, start: r.start, end: r.end }; }),
      rules: { leaveQuota: setting(db, 'leaveQuota'), medicalQuota: setting(db, 'medicalQuota'), dualApprovalFrom: setting(db, 'dualApprovalFrom'), holidays: setting(db, 'holidays'), emailNotices: setting(db, 'emailNotices') },
      lists: { leave: LEAVE_TYPES, medical: MEDICAL_TYPES, finance: FINANCE_TYPES, budget: BUDGET_TYPES, project: PROJECT_STATUS, invoice: INVOICE_STATUS, trip: TRIP_TYPES, tripPay: TRIP_PAY, task: TASK_STATUS, asset: ASSET_TYPES, assetStatus: ASSET_STATUS, modules: MODULES, items: ITEMS, roles: ROLES }
    };
    if (view.me.can.seeCompany) view.company = db.users.filter(function (u) { return u.active; }).map(function (u) {
      return { id: u.id, leave: db.mores ? null : balance(db, u, 'leave', year), medical: db.mores ? null : balance(db, u, 'medical', year), projects: db.projects.filter(function (p) { return p.status !== 'Closed' && onProject(p, u); }).length };
    });
    if (db.mores) {
      var m = db.mores, bad = !!m.problem, names = {};
      view.me.leave = view.me.medical = null; view.off = [];
      requests.forEach(function (r) { if (r.ext) [r.owner].concat(r.waitingFor).concat(r.levels.reduce(function (a, l) { return a.concat(l.by); }, [])).forEach(function (e) { if (m.users[e]) names[e] = m.users[e].name; }); });
      view.mores = { links: m.links || {}, names: names, finance: !bad && Mores.isFinance(m, me.id), approver: !bad && Mores.isApprover(m, me.id) };
      if (bad) view.mores.problem = admin ? m.problem : 'The Mores sheets cannot be read right now. Finance and project spending are hidden until an admin fixes the connection.';
      if (!bad && view.me.can.addProject) view.mores.projects = m.projects.filter(function (p) { return p.status !== 'Portfolio' && !/tolak|batal/i.test(p.status) && !find(db.projects, p.id); }).reverse();
      if (!bad && admin) view.mores.toImport = Object.keys(m.users).filter(function (e) { return !find(db.users, e); }).length;
    }
    roomsFor(db, me, view, clock);
    if (has(me, 'settings', 'approval')) view.audit = db.audit.slice(-200).reverse();
    return view;
  }

  function handle(db, email, action, payload, clock) {
    db.dirty = [];
    try {
      var me = find(db.users, String(email || '').trim().toLowerCase());
      if (!me || !me.active) return { ok: false, denied: true, message: 'This Google account is not registered in the app yet.', email: email || '' };
      if (!Object.prototype.hasOwnProperty.call(ACTIONS, action)) fail('Unknown action.');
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
    return { id: email.toLowerCase(), name: name, title: '', team: 'hq', joined: today, active: true, leaveQuota: '', medicalQuota: '', access: access, prefs: {} };
  }

  return { SCHEMA: SCHEMA, DEFAULTS: DEFAULTS, MODULES: MODULES, ROLES: ROLES, handle: handle, waitingFor: waitingFor, firstAdmin: firstAdmin, workingDays: workingDays, addDays: addDays, find: find, setting: setting };
})();
if (typeof module !== 'undefined') module.exports = Core;
